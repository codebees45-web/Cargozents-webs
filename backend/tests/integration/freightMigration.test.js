const User = require('../../src/models/User');
const Order = require('../../src/models/Order');
const Shipment = require('../../src/models/Shipment');
const { parseIndianAddress } = require('../../src/utils/indianAddress');
const { planFreightMigration } = require('../../src/scripts/freightMigrationPlan');

describe('parseIndianAddress', () => {
  it('reads city, state and pincode from an OpenStreetMap address', () => {
    expect(
      parseIndianAddress('Andheri Kurla Road, Andheri East, Mumbai, Mumbai Suburban, Maharashtra, 400069, India')
    ).toEqual({ city: 'Mumbai', state: 'Maharashtra', pincode: '400069', missing: [] });
  });

  it('reports what it cannot find instead of guessing', () => {
    expect(parseIndianAddress('Near the old bus stand').missing).toEqual(['city', 'state', 'pincode']);
    expect(parseIndianAddress('Hinjewadi, Pune, Maharashtra').missing).toEqual(['pincode']);
  });
});

describe('freight migration plan (dry run)', () => {
  it('plans trips only for open bookings with complete data, and writes nothing', async () => {
    const buyer = await User.create({ name: 'B', email: 'fm@test.com', phone: '9100000001', password: 'password123', role: 'buyer' });
    const base = {
      buyer: buyer._id,
      orderType: 'shipment',
      goods: { name: 'Rods', category: 'Construction Materials', weight: 800 },
      vehicle: { name: 'Mini Truck' },
      pricing: { totalAmount: 5000, gst: 238 },
      tracking: { currentStatus: 'Submitted' },
    };
    const good = await Order.create({
      ...base,
      orderId: 'FM-1',
      pickup: { address: 'Andheri East, Mumbai, Mumbai Suburban, Maharashtra, 400069, India', latitude: 19.11, longitude: 72.87 },
      delivery: { address: 'Hinjewadi, Pune, Maharashtra, 411057, India', latitude: 18.59, longitude: 73.74 },
    });
    await Order.create({
      ...base,
      orderId: 'FM-2',
      pickup: { address: 'Near the old bus stand', latitude: 19.11, longitude: 72.87 },
      delivery: { address: 'Hinjewadi, Pune, Maharashtra, 411057, India', latitude: 18.59, longitude: 73.74 },
    });
    await Order.create({
      ...base,
      orderId: 'FM-3',
      vehicle: { name: 'Bike' },
      pickup: good.pickup,
      delivery: good.delivery,
    });
    await Order.create({ ...base, orderId: 'FM-4', tracking: { currentStatus: 'Delivered' }, pickup: good.pickup, delivery: good.delivery });

    const plan = await planFreightMigration({ Order, Shipment });
    expect(plan.toCreate).toHaveLength(1);
    expect(plan.toCreate[0]).toMatchObject({
      source: 'freight',
      vehicleRequired: 'mini_truck',
      estimatedPrice: 5000,
      pickup: { city: 'Mumbai', state: 'Maharashtra', pincode: '400069' },
    });
    expect(String(plan.toCreate[0].customer)).toBe(String(buyer._id));
    expect(plan.skipped).toBe(2);
    const reasons = Object.fromEntries(plan.rows.map((r) => [r.orderId, r.reason || r.outcome]));
    expect(reasons['FM-2']).toMatch(/pickup city, pickup state, pickup pincode/);
    expect(reasons['FM-3']).toMatch(/Bike/);
    expect(reasons['FM-4']).toBeUndefined(); // delivered orders are not considered
    expect(await Shipment.countDocuments()).toBe(0);
  });
});
