/**
 * Regression tests for: payment marking orders delivered, client-set freight
 * prices, subscription plan/payment reuse, destructive seed cleanup, public
 * document uploads, and concurrent driver withdrawals.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const request = require('supertest');

process.env.RAZORPAY_KEY_ID = 'rzp_test_key';
process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret';

// Razorpay mock. State lives on a plain object so `resetMocks` can't wipe it.
const mockRzp = { orders: {}, payments: {}, nextOrder: null };
jest.mock('razorpay', () =>
  function Razorpay() {
    return {
      orders: {
        create: async (opts) => {
          const id = `order_${Object.keys(mockRzp.orders).length + 1}_${Date.now()}`;
          const order = { id, ...opts };
          mockRzp.orders[id] = order;
          return order;
        },
        fetch: async (id) => {
          if (!mockRzp.orders[id]) throw new Error('not found');
          return mockRzp.orders[id];
        },
      },
      payments: {
        fetch: async (id) => {
          if (!mockRzp.payments[id]) throw new Error('not found');
          return mockRzp.payments[id];
        },
      },
    };
  }
);

const app = require('../../src/server');
const User = require('../../src/models/User');
const Order = require('../../src/models/Order');
const Shipment = require('../../src/models/Shipment');
const Product = require('../../src/models/Product');
const Payout = require('../../src/models/Payout');
const Subscription = require('../../src/models/Subscription');
const DocumentModel = require('../../src/models/Document');
const generateToken = require('../../src/utils/generateToken');
const { PRIVATE_DOCUMENT_DIR, PUBLIC_UPLOAD_DIR } = require('../../src/utils/upload');
const { removeSeedData } = require('../../src/scripts/seedSafety');

const sign = (orderId, paymentId) =>
  crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');

let n = 0;
const makeUser = async (role, extra = {}) => {
  n += 1;
  const user = await User.create({
    name: `${role} ${n}`,
    email: `reg${n}@test.com`,
    phone: `97${String(n).padStart(8, '0')}`,
    password: 'password123',
    role,
    isVerified: true,
    ...extra,
  });
  return { user, auth: { Authorization: `Bearer ${generateToken(user._id, user.role)}` } };
};

const freightBody = (overrides = {}) => ({
  pickup: {
    address: 'Andheri East, Mumbai',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400069',
    latitude: 19.1136,
    longitude: 72.8697,
  },
  delivery: {
    address: 'Hinjewadi, Pune',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411057',
    contactName: 'Receiver',
    contactPhone: '9876543210',
    latitude: 18.5913,
    longitude: 73.7389,
  },
  goods: {
    name: 'Steel rods',
    category: 'Construction Materials',
    quantity: 10,
    weight: 1000,
    fragile: false,
    hazardous: false,
    refrigerated: false,
    stackable: true,
  },
  shipment: { deliveryType: 'Standard' },
  vehicle: { name: 'Mini Truck', type: 'other' },
  insurance: 'Standard',
  pricing: { totalAmount: 1 },
  ...overrides,
});

describe('Payment does not advance the order lifecycle', () => {
  it('keeps a product order "placed" and lets the shipper confirm it after payment', async () => {
    const buyer = await makeUser('buyer');
    const shipper = await makeUser('shipper');
    const order = await Order.create({
      orderId: 'P-1',
      buyer: buyer.user._id,
      shipper: shipper.user._id,
      orderType: 'product',
      productTotal: 500,
      status: 'placed',
    });

    const created = await request(app).post(`/api/payments/${order._id}/create`).set(buyer.auth).expect(200);
    const rzpOrderId = created.body.razorpayOrder.id;
    expect(created.body.razorpayOrder.amount).toBe(50000);

    await request(app)
      .post('/api/payments/verify')
      .set(buyer.auth)
      .send({
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: 'pay_1',
        razorpay_signature: sign(rzpOrderId, 'pay_1'),
        orderId: order._id.toString(),
      })
      .expect(200);

    const paid = await Order.findById(order._id);
    expect(paid.productPaymentStatus).toBe('paid');
    expect(paid.status).toBe('placed');

    await request(app).patch(`/api/orders/${order._id}/confirm`).set(shipper.auth).expect(200);
  });

  it('keeps a freight order at its current tracking status after payment', async () => {
    const buyer = await makeUser('buyer');
    const created = await request(app).post('/api/orders').set(buyer.auth).send(freightBody()).expect(201);
    const orderId = created.body.order._id;

    const pay = await request(app).post(`/api/payments/${orderId}/create`).set(buyer.auth).expect(200);
    const rzpOrderId = pay.body.razorpayOrder.id;
    await request(app)
      .post('/api/payments/verify')
      .set(buyer.auth)
      .send({
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: 'pay_2',
        razorpay_signature: sign(rzpOrderId, 'pay_2'),
        orderId,
      })
      .expect(200);

    const paid = await Order.findById(orderId);
    expect(paid.payment.status).toBe('paid');
    expect(paid.tracking.currentStatus).toBe('Submitted');
  });
});

describe('Freight price is computed by the server', () => {
  it('ignores a client-sent ₹1 price', async () => {
    const buyer = await makeUser('buyer');
    const res = await request(app).post('/api/orders').set(buyer.auth).send(freightBody()).expect(201);
    expect(res.body.order.pricing.totalAmount).toBeGreaterThan(1000);
    expect(res.body.order.vehicle.name).toBe('Mini Truck');
  });

  it('takes vehicle type and class limit from the catalog, not the client', async () => {
    const buyer = await makeUser('buyer');
    const body = freightBody({ vehicle: { name: 'Mini Truck', type: 'trailer', capacity: 99999 } });
    const res = await request(app).post('/api/orders').set(buyer.auth).send(body).expect(201);
    expect(res.body.order.vehicle.type).toBe('mini_truck');
    expect(res.body.order.vehicle.capacity).toBe(1500);
  });

  it('refuses Bike for freight', async () => {
    const buyer = await makeUser('buyer');
    await request(app).post('/api/orders').set(buyer.auth).send(freightBody({ vehicle: { name: 'Bike' } })).expect(400);
  });

  it('rejects a 12-tonne load on a vehicle that cannot carry it', async () => {
    const buyer = await makeUser('buyer');
    const body = freightBody();
    body.goods.weight = 12000;
    const res = await request(app).post('/api/orders').set(buyer.auth).send(body).expect(400);
    expect(res.body.message).toMatch(/exceeds maximum capacity/i);
  });

  it('never bills less than the straight-line distance, even if the client claims 1 km', async () => {
    const buyer = await makeUser('buyer');
    const honest = await request(app).post('/api/orders').set(buyer.auth).send(freightBody()).expect(201);
    const cheat = await request(app)
      .post('/api/orders')
      .set(buyer.auth)
      .send(freightBody({ distanceKm: 1 }))
      .expect(201);
    expect(cheat.body.order.pricing.totalAmount).toBe(honest.body.order.pricing.totalAmount);
  });

  it('rejects unknown vehicles and missing coordinates', async () => {
    const buyer = await makeUser('buyer');
    await request(app).post('/api/orders').set(buyer.auth).send(freightBody({ vehicle: { name: 'constructor' } })).expect(400);
    const body = freightBody();
    delete body.pickup.latitude;
    await request(app).post('/api/orders').set(buyer.auth).send(body).expect(400);
  });
});

describe('Subscription verification', () => {
  const buyPlan = async (shipper, plan) => {
    const res = await request(app).post('/api/subscriptions/create-order').set(shipper.auth).send({ plan }).expect(201);
    return res.body.order;
  };
  const capture = (rzpOrder, paymentId) => {
    mockRzp.payments[paymentId] = {
      id: paymentId,
      order_id: rzpOrder.id,
      amount: rzpOrder.amount,
      status: 'captured',
    };
  };

  it('activates the plan that was paid for, not the one in the request body', async () => {
    const shipper = await makeUser('shipper');
    const rzpOrder = await buyPlan(shipper, 'basic');
    capture(rzpOrder, 'pay_sub_1');

    const res = await request(app)
      .post('/api/subscriptions/verify')
      .set(shipper.auth)
      .send({
        razorpay_order_id: rzpOrder.id,
        razorpay_payment_id: 'pay_sub_1',
        razorpay_signature: sign(rzpOrder.id, 'pay_sub_1'),
        plan: 'premium',
      })
      .expect(201);

    expect(res.body.subscription.plan).toBe('basic');
    expect(res.body.subscription.amount).toBe(499);
  });

  it('refuses to reuse a payment on a second account', async () => {
    const first = await makeUser('shipper');
    const second = await makeUser('shipper');
    const rzpOrder = await buyPlan(first, 'basic');
    capture(rzpOrder, 'pay_sub_2');
    const body = {
      razorpay_order_id: rzpOrder.id,
      razorpay_payment_id: 'pay_sub_2',
      razorpay_signature: sign(rzpOrder.id, 'pay_sub_2'),
    };

    await request(app).post('/api/subscriptions/verify').set(first.auth).send(body).expect(201);
    await request(app).post('/api/subscriptions/verify').set(second.auth).send(body).expect(409);
    expect(await Subscription.countDocuments({ shipper: second.user._id })).toBe(0);
  });

  it("refuses another shipper's unused payment", async () => {
    const owner = await makeUser('shipper');
    const thief = await makeUser('shipper');
    const rzpOrder = await buyPlan(owner, 'premium');
    capture(rzpOrder, 'pay_sub_3');
    await request(app)
      .post('/api/subscriptions/verify')
      .set(thief.auth)
      .send({
        razorpay_order_id: rzpOrder.id,
        razorpay_payment_id: 'pay_sub_3',
        razorpay_signature: sign(rzpOrder.id, 'pay_sub_3'),
      })
      .expect(403);
  });
});

describe('Seed cleanup only touches seed accounts', () => {
  it('leaves real users and their data alone', async () => {
    const real = await makeUser('shipper');
    const seed = await makeUser('shipper', { email: 'seed-shipper@cargozents.test' });
    await Product.collection.insertMany([
      { name: 'Real product', shipper: real.user._id },
      { name: 'Seed product', shipper: seed.user._id },
    ]);
    await Order.create({ orderId: 'REAL-1', buyer: real.user._id, orderType: 'product' });
    await Order.create({ orderId: 'SEED-1', buyer: seed.user._id, orderType: 'product' });

    await removeSeedData(['seed-shipper@cargozents.test'], { User, Product, Order, Shipment });

    expect(await User.findById(real.user._id)).not.toBeNull();
    expect(await User.findById(seed.user._id)).toBeNull();
    expect(await Product.collection.countDocuments({ shipper: real.user._id })).toBe(1);
    expect(await Product.collection.countDocuments({ shipper: seed.user._id })).toBe(0);
    expect(await Order.countDocuments({ orderId: 'REAL-1' })).toBe(1);
    expect(await Order.countDocuments({ orderId: 'SEED-1' })).toBe(0);
  });
});

describe('Verification documents are private', () => {
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
  const created = [];

  afterAll(() => {
    for (const f of created) fs.rmSync(f, { force: true });
  });

  it('rejects an HTML file disguised as a PDF', async () => {
    const driver = await makeUser('driver');
    await request(app)
      .post('/api/users/documents')
      .set(driver.auth)
      .field('type', 'rc')
      .attach('document', Buffer.from('<html><script>alert(1)</script></html>'), {
        filename: 'rc.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);
    expect(await DocumentModel.countDocuments({ owner: driver.user._id })).toBe(0);
  });

  it('stores documents privately and serves them only to the owner or an admin', async () => {
    const driver = await makeUser('driver');
    const stranger = await makeUser('driver');
    const admin = await makeUser('admin');

    const res = await request(app)
      .post('/api/users/documents')
      .set(driver.auth)
      .field('type', 'driving_license')
      .attach('document', pdf, { filename: 'licence.pdf', contentType: 'application/pdf' })
      .expect(200);

    const doc = await DocumentModel.findById(res.body.document._id);
    const stored = path.join(PRIVATE_DOCUMENT_DIR, doc.storedFile);
    created.push(stored);
    expect(fs.existsSync(stored)).toBe(true);
    expect(fs.existsSync(path.join(PUBLIC_UPLOAD_DIR, doc.storedFile))).toBe(false);

    const fileUrl = `/api/users/documents/${doc._id}/file`;
    expect(doc.fileUrl).toBe(fileUrl);

    await request(app).get(fileUrl).expect(401);
    await request(app).get(fileUrl).set(stranger.auth).expect(403);
    const ok = await request(app).get(fileUrl).set(driver.auth).expect(200);
    expect(ok.headers['content-type']).toMatch(/application\/pdf/);
    expect(ok.headers['x-content-type-options']).toBe('nosniff');
    await request(app).get(fileUrl).set(admin.auth).expect(200);

    // Not reachable through the public static folder under any name.
    await request(app).get(`/uploads/${doc.storedFile}`).expect(404);
  });

  it('no longer serves old documents or non-images from /uploads', async () => {
    fs.mkdirSync(PUBLIC_UPLOAD_DIR, { recursive: true });
    const legacyDoc = path.join(PUBLIC_UPLOAD_DIR, 'document-123-456.pdf');
    const legacyHtml = path.join(PUBLIC_UPLOAD_DIR, 'profilePhoto-123-456.html');
    fs.writeFileSync(legacyDoc, pdf);
    fs.writeFileSync(legacyHtml, '<script>alert(1)</script>');
    created.push(legacyDoc, legacyHtml);

    await request(app).get('/uploads/document-123-456.pdf').expect(404);
    await request(app).get('/uploads/profilePhoto-123-456.html').expect(404);
  });
});

describe('Driver withdrawals', () => {
  const savedRate = process.env.PLATFORM_COMMISSION_PERCENT;
  beforeEach(() => {
    process.env.PLATFORM_COMMISSION_PERCENT = '0';
  });
  afterEach(() => {
    if (savedRate === undefined) delete process.env.PLATFORM_COMMISSION_PERCENT;
    else process.env.PLATFORM_COMMISSION_PERCENT = savedRate;
  });

  it('creates only one payout from simultaneous requests on a ₹1,000 balance', async () => {
    const shipper = await makeUser('shipper');
    const driver = await makeUser('driver');
    await Shipment.create({
      shipper: shipper.user._id,
      assignedDriver: driver.user._id,
      source: 'manual',
      goodsType: 'Electronics',
      weight: 500,
      vehicleRequired: 'mini_truck',
      pickup: { address: 'A', city: 'Mumbai', state: 'MH', pincode: '400001', location: { type: 'Point', coordinates: [72.87, 19.07] } },
      drop: { address: 'B', city: 'Pune', state: 'MH', pincode: '411001', location: { type: 'Point', coordinates: [73.85, 18.52] } },
      scheduledDate: new Date(),
      finalPrice: 1000,
      status: 'delivered',
      deliveryPaymentStatus: 'paid',
    });

    const results = await Promise.all(
      [1, 2, 3].map(() =>
        request(app).post('/api/drivers/wallet/withdraw').set(driver.auth).send({ amount: 1000 })
      )
    );

    expect(results.filter((r) => r.statusCode === 201)).toHaveLength(1);
    expect(await Payout.countDocuments({ driver: driver.user._id })).toBe(1);

    // Lock is released: a further request is refused for balance, not lock.
    const again = await request(app).post('/api/drivers/wallet/withdraw').set(driver.auth).send({ amount: 1000 });
    expect(again.statusCode).toBe(400);
    expect(again.body.message).toMatch(/insufficient/i);
  });
});
