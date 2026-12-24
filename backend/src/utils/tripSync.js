const Shipment = require('../models/Shipment');
const Order = require('../models/Order');
const { getVehicleClass } = require('../config/vehicleCatalog');
const { initialOffer } = require('./offerScheduler');

// Freight Order <-> Shipment. A customer's freight booking creates one
// Shipment (source 'freight'); the shipment drives the trip and this module
// is the only thing that writes the order's tracking status from it.

const FREIGHT_STATUS = {
  requested: 'Submitted',
  assigned: 'Driver Assigned',
  accepted: 'Driver Accepted',
  picked_up: 'Picked Up',
  in_transit: 'In Transit',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
const FREIGHT_MESSAGE = {
  requested: 'Looking for a driver',
  assigned: 'A driver has been assigned',
  accepted: 'A driver accepted your booking',
  picked_up: 'Goods picked up',
  in_transit: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Booking cancelled',
};

// Product orders keep their own lowercase status set.
const PRODUCT_STATUS = {
  picked_up: 'out_for_delivery',
  in_transit: 'out_for_delivery',
  delivered: 'delivered',
};

const FREIGHT_FINAL = ['Cancelled', 'Completed', 'Delivered'];

/**
 * Copy a shipment's status onto its linked order. Never revives a finished
 * order. Emits the order room's status-update when a socket server is given.
 */
const syncOrderFromShipment = async (shipment, { io, actor } = {}) => {
  if (!shipment?.order) return null;
  const orderId = shipment.order._id || shipment.order;

  if (shipment.source === 'freight') {
    const status = FREIGHT_STATUS[shipment.status];
    if (!status) return null;
    const set = { 'tracking.currentStatus': status };
    if (['accepted', 'assigned', 'picked_up', 'in_transit', 'delivered'].includes(shipment.status)) {
      set.driver = shipment.assignedDriver || null;
    }
    if (shipment.status === 'requested') set.driver = null;
    const updated = await Order.findOneAndUpdate(
      { _id: orderId, 'tracking.currentStatus': { $nin: FREIGHT_FINAL.filter((s) => s !== status) } },
      {
        $set: set,
        $push: {
          'tracking.timeline': {
            status,
            message: FREIGHT_MESSAGE[shipment.status],
            createdAt: new Date(),
            ...(actor ? { updatedBy: actor } : {}),
          },
        },
      },
      { returnDocument: 'after' }
    );
    if (updated && io) io.to(String(orderId)).emit('status-update', { bookingId: orderId, status });
    return updated;
  }

  const status = PRODUCT_STATUS[shipment.status];
  if (!status) return null;
  return Order.findOneAndUpdate(
    { _id: orderId, status: { $nin: ['cancelled', 'delivered'] } },
    { $set: { status } },
    { returnDocument: 'after' }
  );
};

const parsePickupTime = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const place = (p) => ({
  address: p.address,
  city: p.city,
  state: p.state,
  pincode: p.pincode,
  location: { type: 'Point', coordinates: [Number(p.longitude), Number(p.latitude)] },
});

/** The shipment for a freight order. Price is the order's server-computed fare. */
const buildFreightShipment = (order, now = new Date()) => {
  const vehicleClass = getVehicleClass(order.vehicle?.name);
  if (!vehicleClass) throw Object.assign(new Error('Unsupported vehicle type'), { statusCode: 400 });
  const pickupAt = parsePickupTime(order.shipment?.pickupSchedule);

  return {
    customer: order.buyer,
    order: order._id,
    source: 'freight',
    // What the load is, as the customer named it; the category is extra detail.
    goodsType: order.goods?.name?.trim() || order.goods?.category || 'General',
    goodsCategory: order.goods?.name?.trim() ? order.goods?.category || undefined : undefined,
    weight: Number(order.goods?.weight),
    vehicleRequired: vehicleClass.vehicleType,
    pickup: place(order.pickup),
    drop: {
      ...place(order.delivery),
      contactName: order.delivery?.contactName || undefined,
      contactPhone: order.delivery?.contactPhone || undefined,
    },
    scheduledDate: pickupAt || now,
    specialInstructions: order.goods?.notes || '',
    insuranceOpted: !!order.pricing?.insuranceCharge,
    deliveryPaidBy: 'buyer',
    estimatedPrice: order.pricing?.totalAmount,
    surgeMultiplier: null,
    offer: initialOffer(pickupAt, now),
    trackingHistory: [{ status: 'requested', timestamp: now }],
  };
};

const createFreightShipment = (order, now = new Date()) => Shipment.create(buildFreightShipment(order, now));

/** The live (non-cancelled) shipment for an order, newest first. */
const findOrderShipment = (orderId, projection) =>
  Shipment.findOne({ order: orderId, status: { $ne: 'cancelled' } }, projection).sort({ createdAt: -1 });

const PRE_PICKUP = ['requested', 'assigned', 'accepted', 'rejected'];

/**
 * Cancel an order's shipment if it hasn't been picked up yet. Clears trip
 * codes. Returns { ok, shipment } — ok=false means it is already on its way.
 */
const cancelOrderShipment = async (orderId) => {
  const live = await findOrderShipment(orderId, '_id status');
  if (!live) return { ok: true, shipment: null };
  const cancelled = await Shipment.findOneAndUpdate(
    { _id: live._id, status: { $in: PRE_PICKUP } },
    {
      $set: { status: 'cancelled', codes: null, needsAdmin: false },
      $push: { trackingHistory: { status: 'cancelled', timestamp: new Date() } },
    },
    { returnDocument: 'after' }
  );
  return cancelled ? { ok: true, shipment: cancelled } : { ok: false, shipment: live };
};

module.exports = {
  FREIGHT_STATUS,
  syncOrderFromShipment,
  buildFreightShipment,
  createFreightShipment,
  findOrderShipment,
  cancelOrderShipment,
  PRE_PICKUP,
};
