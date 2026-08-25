const mongoose = require('mongoose');

const promoCodeSchema = new mongoose.Schema({
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
  },
  discountType: {
    type: String,
    enum: ['percentage', 'fixed'],
    required: true,
  },
  discountValue: {
    type: Number,
    required: true,
  },
  maxDiscountAmount: {
    type: Number, // Applicable if discountType is 'percentage'
    default: null,
  },
  minOrderValue: {
    type: Number,
    default: 0,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  expiryDate: {
    type: Date,
    default: null,
  },
  usageLimit: {
    type: Number, // Total times this promo can be used globally
    default: null,
  },
  usedCount: {
    type: Number,
    default: 0,
  },
  userLimit: {
    type: Number, // Max times a single user can use it
    default: 1,
  },
}, { timestamps: true });

module.exports = mongoose.model('PromoCode', promoCodeSchema);
