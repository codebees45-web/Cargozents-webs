const { parseIndianAddress } = require('../utils/indianAddress');
const { buildFreightShipment } = require('../utils/tripSync');
const { getVehicleClass } = require('../config/vehicleCatalog');

const OPEN = ['Draft', 'Submitted', 'Admin Review', 'Approved'];
const OLD_DRIVER_FLOW = ['Driver Assigned', 'Driver Accepted'];

const placeFrom = (point) => {
  if (!point) return { missing: ['address'] };
  const parsed = point.pincode && point.city && point.state
    ? { city: point.city, state: point.state, pincode: point.pincode, missing: [] }
    : parseIndianAddress(point.address);
  const missing = [...parsed.missing];
  if (!Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) missing.push('coordinates');
  return { ...point, city: parsed.city, state: parsed.state, pincode: parsed.pincode, missing };
};

/**
 * Works out, without writing anything, which freight orders get a shipment.
 * Returns the shipment documents to create plus a row per order for the report.
 */
const planFreightMigration = async ({ Order, Shipment, now = new Date() }) => {
  const orders = await Order.find({
    orderType: { $ne: 'product' },
    'tracking.currentStatus': { $in: [...OPEN, ...OLD_DRIVER_FLOW] },
  }).lean();

  const rows = [];
  const toCreate = [];
  let skipped = 0;
  let oldDriverFlow = 0;
  let alreadyLinked = 0;

  for (const order of orders) {
    const id = order.orderId || String(order._id);
    if (await Shipment.exists({ order: order._id, status: { $ne: 'cancelled' } })) {
      alreadyLinked += 1;
      rows.push({ orderId: id, outcome: 'already has a trip' });
      continue;
    }
    if (OLD_DRIVER_FLOW.includes(order.tracking?.currentStatus) || order.driver) {
      oldDriverFlow += 1;
      rows.push({ orderId: id, outcome: 'left alone', reason: 'driver set by the old assign-driver flow; finish or cancel by hand' });
      continue;
    }

    const pickup = placeFrom(order.pickup);
    const delivery = placeFrom(order.delivery);
    const problems = [
      ...pickup.missing.map((m) => `pickup ${m}`),
      ...delivery.missing.map((m) => `delivery ${m}`),
    ];
    if (!getVehicleClass(order.vehicle?.name)) problems.push(`truck class "${order.vehicle?.name || 'none'}" is not offered any more`);
    if (!(Number(order.goods?.weight) > 0)) problems.push('weight');
    if (!(order.pricing?.totalAmount > 0)) problems.push('price');

    if (problems.length) {
      skipped += 1;
      rows.push({ orderId: id, outcome: 'skipped', reason: `missing or invalid: ${problems.join(', ')}` });
      continue;
    }

    const doc = buildFreightShipment({ ...order, pickup, delivery }, now);
    // Let the server's offer tick release it, so drivers are notified once it runs.
    doc.offer = { ...doc.offer, releaseAt: doc.offer.releaseAt, startedAt: null };
    toCreate.push(doc);
    rows.push({ orderId: id, outcome: 'will create a trip' });
  }

  return { rows, toCreate, skipped, oldDriverFlow, alreadyLinked };
};

module.exports = { planFreightMigration };
