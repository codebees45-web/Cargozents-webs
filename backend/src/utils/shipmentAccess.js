const Order = require('../models/Order');

// A shipment has exactly one "party": the shipper who posted it or the
// customer who booked it. These helpers work on raw ids or populated docs.
const idOf = (v) => (v && v._id ? v._id : v) || null;
const sameId = (a, b) => !!a && !!b && String(idOf(a)) === String(idOf(b));

/** The user who owns this shipment (shipper or customer). */
const partyId = (shipment) => idOf(shipment?.shipper) || idOf(shipment?.customer) || null;

const isParty = (shipment, userId) => sameId(partyId(shipment), userId);

const isAssignedDriver = (shipment, userId) => sameId(shipment?.assignedDriver, userId);

/** Buyer of the linked product order (they receive the goods). */
const isOrderBuyer = async (shipment, userId) => {
  if (!shipment?.order || !userId) return false;
  return !!(await Order.exists({ _id: idOf(shipment.order), buyer: idOf(userId) }));
};

/** Who may view a shipment: its party, the linked order's buyer, the driver, admins. */
const canViewShipment = async (shipment, user) => {
  if (!shipment || !user) return false;
  if (user.role === 'admin') return true;
  if (isParty(shipment, user._id) || isAssignedDriver(shipment, user._id)) return true;
  return isOrderBuyer(shipment, user._id);
};

module.exports = { idOf, sameId, partyId, isParty, isAssignedDriver, isOrderBuyer, canViewShipment };
