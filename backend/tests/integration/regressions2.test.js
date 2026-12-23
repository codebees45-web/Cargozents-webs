/**
 * Regression tests for the second bug batch: blank Razorpay keys, truck
 * capacity units, agency truck drivers, surge pricing, stock races,
 * cancelled-order payments/status, final price at assignment, buyer
 * tracking of linked shipments, and the GPS rate limit.
 */
const crypto = require('crypto');
const request = require('supertest');

// Razorpay mock; state on a plain object so resetMocks can't wipe it.
const mockRzp = { orders: {} };
jest.mock('razorpay', () =>
  function Razorpay() {
    return {
      orders: {
        create: async (opts) => {
          const id = `order_r2_${Object.keys(mockRzp.orders).length + 1}`;
          mockRzp.orders[id] = { id, ...opts };
          return mockRzp.orders[id];
        },
      },
      payments: { fetch: async () => ({}) },
    };
  }
);

const app = require('../../src/server');
const User = require('../../src/models/User');
const Order = require('../../src/models/Order');
const Product = require('../../src/models/Product');
const Shipment = require('../../src/models/Shipment');
const Vehicle = require('../../src/models/Vehicle');
const generateToken = require('../../src/utils/generateToken');
const { findMatches } = require('../../src/utils/matchingEngine');

const KEYS = { RAZORPAY_KEY_ID: 'rzp_test_key', RAZORPAY_KEY_SECRET: 'rzp_test_secret' };
const setKeys = () => Object.assign(process.env, KEYS);
const clearKeys = () => {
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
};
const sign = (orderId, paymentId) =>
  crypto.createHmac('sha256', KEYS.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');

let n = 0;
const makeUser = async (role, extra = {}) => {
  n += 1;
  const user = await User.create({
    name: `${role} ${n}`,
    email: `r2u${n}@test.com`,
    phone: `96${String(n).padStart(8, '0')}`,
    password: 'password123',
    role,
    isVerified: true,
    ...extra,
  });
  return { user, auth: { Authorization: `Bearer ${generateToken(user._id, user.role)}` } };
};

const MUMBAI = [72.8777, 19.076];
const PUNE = [73.8567, 18.5204];
const LONAVALA = [73.4074, 18.7546];
const place = (coords, city) => ({
  address: `${city} depot`,
  city,
  state: 'MH',
  pincode: '400001',
  location: { type: 'Point', coordinates: coords },
});

const makeShipment = (shipperId, extra = {}) =>
  Shipment.create({
    shipper: shipperId,
    source: 'manual',
    goodsType: 'Electronics',
    weight: 500,
    vehicleRequired: 'mini_truck',
    pickup: place(MUMBAI, 'Mumbai'),
    drop: place(PUNE, 'Pune'),
    scheduledDate: new Date(Date.now() + 86400000),
    ...extra,
  });

const makeProductOrder = async ({ buyer, shipper, status = 'placed', stock = 5, quantity = 1 }) => {
  const product = await Product.create({
    shipper: shipper.user._id,
    name: 'Cement bag',
    description: '50kg bag',
    category: 'Construction',
    price: 400,
    weightPerUnit: 50,
    stock,
  });
  const order = await Order.create({
    orderId: `R2-${Date.now()}-${Math.random()}`,
    buyer: buyer.user._id,
    shipper: shipper.user._id,
    orderType: 'product',
    items: [{ product: product._id, quantity, priceAtPurchase: 400 }],
    productTotal: 400 * quantity,
    status,
  });
  return { product, order };
};

beforeEach(setKeys);

describe('Blank Razorpay keys', () => {
  it('returns 503 from payment endpoints instead of crashing or accepting forged signatures', async () => {
    const buyer = await makeUser('buyer');
    const shipper = await makeUser('shipper');
    const { order } = await makeProductOrder({ buyer, shipper });

    clearKeys();
    await request(app).post(`/api/payments/${order._id}/create`).set(buyer.auth).expect(503);

    // A signature made with an empty secret must not be accepted.
    const forged = crypto.createHmac('sha256', '').update('order_x|pay_x').digest('hex');
    await request(app)
      .post('/api/payments/verify')
      .set(buyer.auth)
      .send({ razorpay_order_id: 'order_x', razorpay_payment_id: 'pay_x', razorpay_signature: forged, orderId: order._id.toString() })
      .expect(503);
    expect((await Order.findById(order._id)).productPaymentStatus).toBe('pending');
  });
});

describe('Agency trucks: units and drivers', () => {
  it('rejects a capacity entered in tons and stores kilograms', async () => {
    const agency = await makeUser('agency');
    await request(app)
      .post('/api/agency/trucks')
      .set(agency.auth)
      .send({ registrationNumber: 'MH01AA0001', type: 'mini_truck', capacityWeight: 10 })
      .expect(400);
    const ok = await request(app)
      .post('/api/agency/trucks')
      .set(agency.auth)
      .send({ registrationNumber: 'MH01AA0002', type: 'mini_truck', capacityWeight: 10000 })
      .expect(201);
    expect(ok.body.truck.capacityWeight).toBe(10000);
  });

  it('matches an agency truck once one of its drivers is assigned', async () => {
    const agency = await makeUser('agency');
    const shipper = await makeUser('shipper');
    const outsider = await makeUser('driver', { isApproved: true });
    const driver = await makeUser('driver', {
      isApproved: true,
      driverProfile: { agency: null, isAvailable: true, rating: 4 },
    });
    await User.updateOne({ _id: driver.user._id }, { $set: { 'driverProfile.agency': agency.user._id } });

    const truck = await Vehicle.create({
      agency: agency.user._id,
      registrationNumber: 'MH01AA0003',
      type: 'mini_truck',
      capacityWeight: 10000,
      isVerified: true,
      currentLocation: { type: 'Point', coordinates: MUMBAI },
    });
    await Vehicle.syncIndexes();
    const shipment = await makeShipment(shipper.user._id);

    expect(await findMatches(shipment)).toHaveLength(0);

    await request(app)
      .patch(`/api/agency/trucks/${truck._id}/driver`)
      .set(agency.auth)
      .send({ driverId: outsider.user._id.toString() })
      .expect(404);
    await request(app)
      .patch(`/api/agency/trucks/${truck._id}/driver`)
      .set(agency.auth)
      .send({ driverId: driver.user._id.toString() })
      .expect(200);

    const matches = await findMatches(shipment);
    expect(matches).toHaveLength(1);
    expect(matches[0].vehicle._id.toString()).toBe(truck._id.toString());
  });

  it('refuses an admin assignment to a truck with no driver', async () => {
    const agency = await makeUser('agency');
    const admin = await makeUser('admin');
    const shipper = await makeUser('shipper');
    const truck = await Vehicle.create({
      agency: agency.user._id,
      registrationNumber: 'MH01AA0004',
      type: 'mini_truck',
      capacityWeight: 10000,
      isVerified: true,
    });
    const shipment = await makeShipment(shipper.user._id);

    const res = await request(app)
      .patch(`/api/shipments/${shipment._id}/assign`)
      .set(admin.auth)
      .send({ vehicleId: truck._id.toString() })
      .expect(400);
    expect(res.body.message).toMatch(/no approved driver/i);
    expect((await Shipment.findById(shipment._id)).status).toBe('requested');
  });
});

describe('Surge pricing and final price', () => {
  it('GET /shipments/surge works and new shipments store the surge used', async () => {
    const shipper = await makeUser('shipper');
    await Shipment.syncIndexes();
    await makeShipment(shipper.user._id); // pending demand, no trucks nearby

    const surge = await request(app)
      .get(`/api/shipments/surge?lng=${MUMBAI[0]}&lat=${MUMBAI[1]}`)
      .set(shipper.auth)
      .expect(200);
    expect(surge.body.multiplier).toBe(1.5);

    const created = await request(app)
      .post('/api/shipments')
      .set(shipper.auth)
      .send({
        goodsType: 'Electronics',
        weight: 500,
        vehicleRequired: 'mini_truck',
        pickup: place(MUMBAI, 'Mumbai'),
        drop: place(PUNE, 'Pune'),
        scheduledDate: new Date(Date.now() + 86400000),
      })
      .expect(201);
    expect(created.body.shipment.surgeMultiplier).toBe(1.5);
  });

  it('keeps stops and surge in the final price set at assignment', async () => {
    const shipper = await makeUser('shipper');
    const admin = await makeUser('admin');
    const driver = await makeUser('driver', { isApproved: true, driverProfile: { isAvailable: true } });
    const { calculatePrice } = require('../../src/utils/pricingEngine');

    const stops = [place(LONAVALA, 'Lonavala')];
    const quoted = calculatePrice({
      pickupCoordinates: MUMBAI,
      dropCoordinates: PUNE,
      pickupState: 'MH',
      dropState: 'MH',
      weight: 500,
      vehicleType: 'mini_truck',
      surgeMultiplier: 1.5,
      intermediateStops: stops,
    }).estimatedPrice;

    const shipment = await makeShipment(shipper.user._id, {
      intermediateStops: stops,
      surgeMultiplier: 1.5,
      estimatedPrice: quoted,
    });
    const truck = await Vehicle.create({
      driver: driver.user._id,
      registrationNumber: 'MH01AA0005',
      type: 'mini_truck',
      capacityWeight: 2000,
      isVerified: true,
    });

    const res = await request(app)
      .patch(`/api/shipments/${shipment._id}/assign`)
      .set(admin.auth)
      .send({ vehicleId: truck._id.toString() })
      .expect(200);
    expect(res.body.shipment.finalPrice).toBe(quoted);
  });
});

describe('Stock', () => {
  it('lets only one of four simultaneous buyers take the last item, and cancelling restores it', async () => {
    const shipper = await makeUser('shipper');
    const buyers = await Promise.all([1, 2, 3, 4].map(() => makeUser('buyer')));
    const product = await Product.create({
      shipper: shipper.user._id,
      name: 'Last pallet',
      description: 'Only one left',
      category: 'Construction',
      price: 1000,
      weightPerUnit: 50,
      stock: 1,
    });

    const body = {
      items: [{ product: product._id.toString(), quantity: 1 }],
      deliveryAddress: { line1: '1 Main Road', city: 'Pune', state: 'MH', pincode: '411001' },
      productPaymentMethod: 'cod',
    };
    const results = await Promise.all(
      buyers.map((b) => request(app).post('/api/orders/product').set(b.auth).send(body))
    );

    const winners = results.filter((r) => r.statusCode === 201);
    expect(winners).toHaveLength(1);
    expect((await Product.findById(product._id)).stock).toBe(0);

    const winnerIndex = results.findIndex((r) => r.statusCode === 201);
    const orderId = winners[0].body.order._id;
    await request(app).patch(`/api/orders/${orderId}/cancel`).set(buyers[winnerIndex].auth).expect(200);
    expect((await Product.findById(product._id)).stock).toBe(1);

    // Cancelling again must not add stock a second time.
    await request(app).patch(`/api/orders/${orderId}/cancel`).set(buyers[winnerIndex].auth).expect(400);
    expect((await Product.findById(product._id)).stock).toBe(1);
  });

  it('restores stock when the shipper rejects an order', async () => {
    const shipper = await makeUser('shipper');
    const buyer = await makeUser('buyer');
    const { product, order } = await makeProductOrder({ buyer, shipper, stock: 3, quantity: 2 });
    await request(app).patch(`/api/orders/${order._id}/reject`).set(shipper.auth).expect(200);
    expect((await Product.findById(product._id)).stock).toBe(5);
  });
});

describe('Cancelled orders', () => {
  it('cannot be paid for, and a late payment is flagged for refund instead of completing the order', async () => {
    const shipper = await makeUser('shipper');
    const buyer = await makeUser('buyer');
    const { order } = await makeProductOrder({ buyer, shipper });

    const created = await request(app).post(`/api/payments/${order._id}/create`).set(buyer.auth).expect(200);
    const rzpOrderId = created.body.razorpayOrder.id;

    await request(app).patch(`/api/orders/${order._id}/cancel`).set(buyer.auth).expect(200);
    await request(app).post(`/api/payments/${order._id}/create`).set(buyer.auth).expect(400);

    await request(app)
      .post('/api/payments/verify')
      .set(buyer.auth)
      .send({
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: 'pay_late',
        razorpay_signature: sign(rzpOrderId, 'pay_late'),
        orderId: order._id.toString(),
      })
      .expect(409);

    const after = await Order.findById(order._id);
    expect(after.status).toBe('cancelled');
    expect(after.productPaymentStatus).toBe('pending');
    expect(after.payment.refundStatus).toBe('pending');
  });

  it('stops shippers marking orders delivered, and keeps cancelled orders cancelled', async () => {
    const shipper = await makeUser('shipper');
    const buyer = await makeUser('buyer');
    const { order } = await makeProductOrder({ buyer, shipper, status: 'confirmed_by_shipper' });

    await request(app).patch(`/api/orders/${order._id}/status`).set(shipper.auth).send({ status: 'delivered' }).expect(400);

    await request(app).patch(`/api/orders/${order._id}/cancel`).set(buyer.auth).expect(200);
    await request(app).patch(`/api/orders/${order._id}/status`).set(shipper.auth).send({ status: 'delivered' }).expect(400);
    expect((await Order.findById(order._id)).status).toBe('cancelled');
  });
});

describe('Buyer tracking of a linked shipment', () => {
  it('returns the truck, driver and pickup', async () => {
    const shipper = await makeUser('shipper');
    const buyer = await makeUser('buyer');
    const driver = await makeUser('driver', { isApproved: true });
    const { order } = await makeProductOrder({ buyer, shipper, status: 'shipment_requested' });
    const truck = await Vehicle.create({
      driver: driver.user._id,
      registrationNumber: 'MH01AA0006',
      type: 'mini_truck',
      capacityWeight: 2000,
      isVerified: true,
      currentLocation: { type: 'Point', coordinates: MUMBAI },
    });
    await makeShipment(shipper.user._id, {
      order: order._id,
      source: 'order',
      status: 'accepted',
      assignedDriver: driver.user._id,
      assignedVehicle: truck._id,
    });

    const res = await request(app).get(`/api/orders/${order._id}/tracking`).set(buyer.auth).expect(200);
    expect(res.body.tracking.vehicle.registrationNumber).toBe('MH01AA0006');
    expect(res.body.tracking.driver.name).toBe(driver.user.name);
    expect(res.body.tracking.pickup.city).toBe('Mumbai');
  });
});

describe('Live GPS rate limit', () => {
  it('limits each driver separately instead of sharing the per-IP API budget', async () => {
    const fast = await makeUser('driver');
    const other = await makeUser('driver');
    const ping = (u) =>
      request(app).patch('/api/drivers/location').set(u.auth).send({ coordinates: MUMBAI });

    for (let i = 0; i < 30; i += 1) {
      const r = await ping(fast);
      expect(r.statusCode).toBe(200);
    }
    expect((await ping(fast)).statusCode).toBe(429);
    expect((await ping(other)).statusCode).toBe(200);
  });
});
