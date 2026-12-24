/**
 * What a driver earns from delivered trips, and how much of it can be
 * withdrawn.
 *
 * - The driver's share of a trip is its price minus GST, minus the platform
 *   commission (PLATFORM_COMMISSION_PERCENT, read each time so it can change
 *   without a code change). There is no default: while it isn't set, shares
 *   can't be worked out and withdrawals are refused.
 * - Only trips the customer has paid for can be withdrawn. A freight booking
 *   is paid when its order is paid online; a shipper's shipment is paid when
 *   an admin records the payment (deliveryPaymentStatus). The rest are
 *   "waiting for customer payment".
 * - Shipper prices carry no GST (their 2% state tax is a trip cost and stays
 *   in the driver's share).
 */
const Shipment = require('../models/Shipment');
const Payout = require('../models/Payout');

const COMMISSION_ENV = 'PLATFORM_COMMISSION_PERCENT';

/** The platform's commission in percent, or null when it isn't set or isn't valid. */
const commissionPercent = () => {
  const raw = process.env[COMMISSION_ENV];
  if (raw == null || String(raw).trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n < 100 ? n : null;
};

const money = (n) => Math.round(n * 100) / 100;
// The trip's order, when it has one (populated by deliveredTrips).
const linkedOrder = (s) => (s.order && typeof s.populated === 'function' && s.populated('order') ? s.order : null);

/** Whether the customer has paid for this trip. */
const isTripPaid = (s) => {
  const order = linkedOrder(s);
  if (order) return order.payment?.status === 'paid' || (s.source === 'order' && order.productPaymentStatus === 'paid');
  return s.deliveryPaymentStatus === 'paid';
};

/** Price, GST, commission and the driver's share for one delivered trip. */
const tripEarning = (s, percent) => {
  const price = Number(s.finalPrice ?? s.estimatedPrice ?? 0) || 0;
  const order = linkedOrder(s);
  const gst = order && Number.isFinite(order.pricing?.gst) ? Math.min(order.pricing.gst, price) : 0;
  const base = Math.max(0, price - gst);
  const commission = percent == null ? null : money((base * percent) / 100);
  return {
    price,
    gst,
    commission,
    share: percent == null ? null : money(base - commission),
    paid: isTripPaid(s),
  };
};

/** The driver's delivered trips, with what's needed to tell paid from unpaid. */
const deliveredTrips = (driverId) =>
  Shipment.find({ assignedDriver: driverId, status: 'delivered' })
    .populate('order', 'pricing.gst payment.status productPaymentStatus')
    .sort({ updatedAt: -1 });

/** Payouts that count against the balance (a rejected one goes back). */
const withdrawnSoFar = async (driverId) => {
  const payouts = await Payout.find({ driver: driverId, status: { $ne: 'rejected' } }).select('amount');
  return money(payouts.reduce((sum, p) => sum + p.amount, 0));
};

/**
 * Totals for the wallet. When the commission isn't set, every amount that
 * depends on it is null.
 */
const summarize = (trips, percent, withdrawn) => {
  const rows = trips.map((s) => ({ s, e: tripEarning(s, percent) }));
  const known = percent != null;
  const sum = (filter) => money(rows.filter(filter).reduce((acc, r) => acc + (r.e.share || 0), 0));
  const paidTotal = sum((r) => r.e.paid);
  return {
    rows,
    paidTotal: known ? paidTotal : null,
    waitingTotal: known ? sum((r) => !r.e.paid) : null,
    waitingTrips: rows.filter((r) => !r.e.paid).length,
    available: known ? money(paidTotal - withdrawn) : null,
  };
};

module.exports = {
  COMMISSION_ENV,
  commissionPercent,
  isTripPaid,
  tripEarning,
  deliveredTrips,
  withdrawnSoFar,
  summarize,
};
