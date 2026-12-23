const crypto = require('crypto');
const razorpay = require('../config/razorpay');
const Subscription = require('../models/Subscription');
const PLANS = require('../config/plans');
const logger = require('../utils/logger');


/**
 * GET /api/subscriptions/plans
 * Public-ish (still requires login, but no role restriction) — returns
 * the static plan catalogue so the frontend never hardcodes prices.
 */
const getPlans = async (req, res, next) => {
  try {
    res.status(200).json({ success: true, plans: Object.values(PLANS) });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/subscriptions/me
 * Returns the shipper's current (most recent) subscription.
 * If none exists yet, treats them as being on the free plan implicitly.
 */
const getMySubscription = async (req, res, next) => {
  try {
    const subscription = await Subscription.findOne({ shipper: req.user._id }).sort({ createdAt: -1 });

    if (!subscription) {
      return res.status(200).json({
        success: true,
        subscription: { plan: 'free', status: 'active', expiresAt: null },
      });
    }

    // Auto-expire: if a paid plan's date has passed, report it as expired
    // rather than silently continuing to grant paid features.
    if (subscription.expiresAt && subscription.expiresAt < new Date() && subscription.status === 'active') {
      subscription.status = 'expired';
      await subscription.save();
    }

    res.status(200).json({ success: true, subscription });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/subscriptions/create-order
 * Body: { plan: 'basic' | 'premium' }
 * Creates a Razorpay order for the chosen paid plan. The frontend opens
 * Razorpay Checkout with the returned order — no money moves until the
 * user completes payment there, and no subscription record is created yet.
 */
const createOrder = async (req, res, next) => {
  try {
    const { plan } = req.body;

    if (!plan || !['basic', 'premium'].includes(plan)) {
      return res.status(400).json({ success: false, message: 'plan must be "basic" or "premium"' });
    }

    const planDetails = PLANS[plan];

    const order = await razorpay.orders.create({
      amount: planDetails.price * 100, // Razorpay expects paise
      currency: 'INR',
      receipt: `sub_${req.user._id.toString().slice(-10)}_${Date.now().toString().slice(-8)}`, // stays under Razorpay's 40-char receipt limit
      notes: { shipperId: req.user._id.toString(), plan },
    });

    res.status(201).json({
      success: true,
      order,
      plan: planDetails,
      keyId: process.env.RAZORPAY_KEY_ID, // safe to expose — it's the public key
    });
  } catch (err) {
    if (err?.statusCode === 503) {
      return res.status(503).json({ success: false, message: err.message });
    }
    const razorpayReason = err?.error?.description || err?.message || JSON.stringify(err);
    logger.error(`Razorpay order creation failed: ${razorpayReason}`);
    return res.status(400).json({ success: false, message: `Razorpay error: ${razorpayReason}` });
  }
};

/**
 * POST /api/subscriptions/verify
 * Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature, plan }
 * Called by the frontend after Razorpay Checkout succeeds. Verifies the
 * payment signature server-side (never trust the client alone) before
 * activating the subscription.
 */
const verifyPayment = async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Missing payment verification fields' });
    }

    // With a blank secret anyone could compute a "valid" signature.
    if (!razorpay.isConfigured()) {
      return res.status(503).json({ success: false, message: 'Online payments are not configured on this server' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET.trim())
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'hex');
    const providedBuf = Buffer.from(String(razorpay_signature), 'hex');
    const signaturesMatch =
      expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

    if (!signaturesMatch) {
      logger.error(`Razorpay signature mismatch for order ${razorpay_order_id}`);
      return res.status(400).json({ success: false, message: 'Payment verification failed' });
    }

    // A payment can only ever activate one subscription.
    const alreadyUsed = await Subscription.findOne({
      $or: [{ razorpayOrderId: razorpay_order_id }, { razorpayPaymentId: razorpay_payment_id }],
    });
    if (alreadyUsed) {
      if (alreadyUsed.shipper.equals(req.user._id)) {
        // Retried request from the same shipper: idempotent success.
        return res.status(200).json({ success: true, message: 'Subscription already activated', subscription: alreadyUsed });
      }
      return res.status(409).json({ success: false, message: 'This payment has already been used' });
    }

    // The signature only proves Razorpay issued this order/payment pair.
    // The plan, the amount and the account it was bought for must come from
    // the order WE created, never from the request body.
    let rzpOrder;
    let rzpPayment;
    try {
      [rzpOrder, rzpPayment] = await Promise.all([
        razorpay.orders.fetch(razorpay_order_id),
        razorpay.payments.fetch(razorpay_payment_id),
      ]);
    } catch (fetchErr) {
      if (fetchErr?.statusCode === 503) {
        return res.status(503).json({ success: false, message: fetchErr.message });
      }
      const reason = fetchErr?.error?.description || fetchErr?.message || 'unknown error';
      logger.error(`Could not fetch Razorpay order/payment ${razorpay_order_id}: ${reason}`);
      return res.status(502).json({ success: false, message: 'Could not confirm the payment with Razorpay. Please try again.' });
    }

    const plan = rzpOrder?.notes?.plan;
    const planDetails = ['basic', 'premium'].includes(plan) ? PLANS[plan] : null;

    if (!planDetails) {
      return res.status(400).json({ success: false, message: 'This payment is not for a subscription plan' });
    }
    if (rzpOrder.notes?.shipperId !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'This payment belongs to a different account' });
    }

    const expectedPaise = planDetails.price * 100;
    if (
      Number(rzpOrder.amount) !== expectedPaise ||
      rzpOrder.currency !== 'INR' ||
      rzpPayment?.order_id !== razorpay_order_id ||
      Number(rzpPayment?.amount) !== expectedPaise ||
      !['captured', 'authorized'].includes(rzpPayment?.status)
    ) {
      logger.error(
        `Subscription payment mismatch: order ${razorpay_order_id} amount=${rzpOrder.amount} ` +
          `payment status=${rzpPayment?.status} amount=${rzpPayment?.amount} plan=${plan}`
      );
      return res.status(400).json({ success: false, message: 'Payment amount does not match the plan' });
    }

    const expiresAt = new Date(Date.now() + planDetails.durationDays * 24 * 60 * 60 * 1000);

    let subscription;
    try {
      subscription = await Subscription.create({
        shipper: req.user._id,
        plan,
        status: 'active',
        amount: planDetails.price,
        startedAt: new Date(),
        expiresAt,
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
      });
    } catch (createErr) {
      // Unique indexes on the Razorpay ids stop two parallel requests from
      // both activating a plan with the same payment.
      if (createErr?.code === 11000) {
        return res.status(409).json({ success: false, message: 'This payment has already been used' });
      }
      throw createErr;
    }

    logger.info(`Subscription activated: shipper ${req.user._id} -> ${plan}`);

    res.status(201).json({ success: true, message: 'Subscription activated', subscription });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/subscriptions/cancel
 * Marks the current active subscription as cancelled. Access to paid
 * features should be checked against status==='active' && !expired.
 */
const cancelSubscription = async (req, res, next) => {
  try {
    const subscription = await Subscription.findOne({ shipper: req.user._id, status: 'active' }).sort({
      createdAt: -1,
    });

    if (!subscription) {
      return res.status(404).json({ success: false, message: 'No active subscription to cancel' });
    }

    subscription.status = 'cancelled';
    await subscription.save();

    res.status(200).json({ success: true, message: 'Subscription cancelled', subscription });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getPlans,
  getMySubscription,
  createOrder,
  verifyPayment,
  cancelSubscription,
};