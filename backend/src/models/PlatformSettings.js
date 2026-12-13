const mongoose = require('mongoose');

// Single document holding platform-wide admin settings.
const platformSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'platform', unique: true },
    platform: {
      newRegistrations: { type: Boolean, default: true },
      autoVerifyReturningDrivers: { type: Boolean, default: false },
      maintenanceMode: { type: Boolean, default: false },
    },
    moderation: {
      autoEscalateComplaints: { type: Boolean, default: true },
      requireDocReviewBeforeDispatch: { type: Boolean, default: true },
    },
    security: {
      twoFactor: { type: Boolean, default: false },
    },
    preferences: {
      timezone: { type: String, enum: ['IST', 'EST', 'GMT'], default: 'IST' },
      currency: { type: String, enum: ['INR', 'USD', 'EUR'], default: 'INR' },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PlatformSettings', platformSettingsSchema);
