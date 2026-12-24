const mongoose = require('mongoose');

const geoPointSchema = new mongoose.Schema(
  {
    address: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    // Person at this point (freight drop: the receiver). The phone reaches
    // the driver only while the trip is under way (see redactForDriver).
    contactName: { type: String },
    contactPhone: { type: String },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] }, // [lng, lat]
    },
  },
  { _id: false }
);

// One trip code (pickup PIN or delivery OTP). The code itself is stored
// encrypted (see utils/tripCodes) so its holder can see it again; the whole
// `codes` path is select:false and stripped from JSON, so it never reaches
// a driver's app.
const tripCodeSchema = new mongoose.Schema(
  {
    cipher: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    lockedAt: { type: Date, default: null },
    usedAt: { type: Date, default: null },
  },
  { _id: false }
);

const shipmentSchema = new mongoose.Schema(
  {
    // Exactly one of shipper / customer is set (validated below):
    // shipper for shipper-posted and product-order shipments, customer for
    // freight bookings made by a customer.
    shipper: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    // Set only when this shipment originated from a Buyer order
    // (Swiggy-style flow). Null for raw/manual postings.
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    source: {
      type: String,
      enum: ['order', 'manual', 'freight'],
      required: true,
    },

    goodsType: { type: String, required: true },
    // Optional extra detail, e.g. 'Food Grains' for 'Rice bags'.
    goodsCategory: { type: String },
    weight: { type: Number, required: true }, // kg
    volume: { type: Number }, // cubic meters, optional

    vehicleRequired: {
      type: String,
      enum: ['mini_truck', 'tempo', 'container', 'trailer', 'open_body'],
      required: true,
    },

    pickup: { type: geoPointSchema, required: true },
    drop: { type: geoPointSchema, required: true },
    intermediateStops: { type: [geoPointSchema], default: [] },

    scheduledDate: { type: Date, required: true },
    scheduledTime: { type: String }, // e.g. "14:00"
    specialInstructions: { type: String, default: '' },
    insuranceOpted: { type: Boolean, default: false },

    estimatedPrice: { type: Number },
    finalPrice: { type: Number },
    // Surge multiplier the quote was priced with, so the final price set at
    // assignment uses the same one. null on shipments created before it
    // was stored.
    surgeMultiplier: { type: Number, default: null },

    // Delivery payment — kept separate from Order.productPaymentStatus
    deliveryPaymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    deliveryPaidBy: {
      type: String,
      enum: ['buyer', 'shipper'],
      default: 'shipper',
    },
    // A shipper's payment is recorded by an admin (freight bookings are paid
    // online through their order instead).
    deliveryPaidAt: { type: Date, default: null },
    deliveryPaymentMarkedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

    // Lifecycle: request -> admin assigns driver -> driver accepts ->
    // pickup -> delivery
    status: {
      type: String,
      enum: [
        'requested',       // shipper submitted, awaiting admin action
        'assigned',        // admin picked a driver, awaiting driver response
        'accepted',        // driver accepted
        'rejected',        // driver rejected, needs reassignment
        'picked_up',
        'in_transit',
        'delivered',
        'cancelled',
      ],
      default: 'requested',
    },

    assignedDriver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedVehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      default: null,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // admin who made the assignment
      default: null,
    },
    assignedAt: { type: Date, default: null },

    // Flagged true when this shipment fills a truck's empty return leg —
    // core to the backhaul-matching feature.
    isBackhaulMatch: { type: Boolean, default: false },
    // Flagged true when this shipment was pre-booked to a truck that was
    // still in-transit on another delivery at the time of assignment.
    isPrebooking: { type: Boolean, default: false },
    priorityScore: { type: Number, default: 0 },

    // Auto-offer to nearby drivers (utils/offerScheduler). Shipments made
    // before offers existed have no `offer` and are shown at the max radius.
    offer: {
      releaseAt: { type: Date, default: undefined }, // not shown to drivers before this
      startedAt: { type: Date, default: undefined }, // when offering began
      radiusKm: { type: Number, default: undefined }, // current search radius
    },
    // Drivers who declined this offer; it is hidden from them only.
    declinedBy: { type: [mongoose.Schema.Types.ObjectId], ref: 'User', default: [] },
    // Nobody accepted in time: shown in the admin queue.
    needsAdmin: { type: Boolean, default: false, index: true },
    escalatedAt: { type: Date, default: null },

    // Pickup PIN and delivery OTP, created when a driver accepts.
    codes: {
      type: new mongoose.Schema(
        {
          pickup: { type: tripCodeSchema, required: true },
          delivery: { type: tripCodeSchema, required: true },
          driver: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          issuedAt: { type: Date },
        },
        { _id: false }
      ),
      default: null,
      select: false,
    },

    promoCode: { type: String, default: null },
    promoDiscount: { type: Number, default: 0 },

    trackingHistory: [
      {
        status: String,
        location: {
          type: { type: String, enum: ['Point'] },
          coordinates: [Number],
        },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

shipmentSchema.index({ 'pickup.location': '2dsphere' });
shipmentSchema.index({ 'drop.location': '2dsphere' });
shipmentSchema.index({ status: 1, shipper: 1 });
shipmentSchema.index({ status: 1, customer: 1 });
shipmentSchema.index({ order: 1 });

shipmentSchema.pre('validate', function requireOneParty() {
  const hasShipper = !!this.shipper;
  const hasCustomer = !!this.customer;
  if (hasShipper === hasCustomer) {
    this.invalidate('shipper', 'A shipment needs exactly one of shipper or customer');
  }
});

// Defence in depth: trip codes never leave the server inside a shipment.
const stripCodes = (doc, ret) => {
  delete ret.codes;
  return ret;
};
shipmentSchema.set('toJSON', { transform: stripCodes });
shipmentSchema.set('toObject', { transform: stripCodes });

module.exports = mongoose.model('Shipment', shipmentSchema);
