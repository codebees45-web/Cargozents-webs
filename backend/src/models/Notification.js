const mongoose = require('mongoose');

// A single broadcast record. Rather than fanning out a copy per recipient,
// each doc represents one announcement plus who it's for — recipients query
// by their own role (or 'all') to build their feed.
const notificationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: 120,
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
      trim: true,
      maxlength: 1000,
    },
    audience: {
      type: String,
      enum: ['all', 'buyer', 'shipper', 'driver', 'agency'],
      default: 'all',
    },
    // Admin who sent a broadcast; empty for system messages.
    sentBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // Set for a message to one user (e.g. "no driver has accepted yet").
    // Broadcasts leave it empty and use `audience`.
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    link: { type: String, default: '' },
  },
  { timestamps: true }
);

notificationSchema.index({ audience: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);