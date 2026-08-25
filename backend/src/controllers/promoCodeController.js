const PromoCode = require('../models/PromoCode');

// Apply a promo code
const applyPromoCode = async (req, res) => {
  try {
    const { code, orderValue } = req.body;
    if (!code) {
      return res.status(400).json({ success: false, message: 'Promo code is required' });
    }

    const promo = await PromoCode.findOne({ code: code.toUpperCase(), isActive: true });
    
    if (!promo) {
      return res.status(404).json({ success: false, message: 'Invalid or inactive promo code' });
    }

    if (promo.expiryDate && new Date() > promo.expiryDate) {
      return res.status(400).json({ success: false, message: 'Promo code has expired' });
    }

    if (promo.usageLimit && promo.usedCount >= promo.usageLimit) {
      return res.status(400).json({ success: false, message: 'Promo code usage limit reached' });
    }

    if (orderValue && orderValue < promo.minOrderValue) {
      return res.status(400).json({ success: false, message: `Minimum order value of ${promo.minOrderValue} required` });
    }

    // Calculate discount amount for preview
    let discountAmount = 0;
    if (promo.discountType === 'fixed') {
      discountAmount = promo.discountValue;
    } else if (promo.discountType === 'percentage') {
      discountAmount = (orderValue || 0) * (promo.discountValue / 100);
      if (promo.maxDiscountAmount && discountAmount > promo.maxDiscountAmount) {
        discountAmount = promo.maxDiscountAmount;
      }
    }

    res.status(200).json({
      success: true,
      promo,
      discountAmount,
    });
  } catch (error) {
    console.error('Apply Promo Code Error:', error);
    res.status(500).json({ success: false, message: 'Server error applying promo code' });
  }
};

module.exports = { applyPromoCode };
