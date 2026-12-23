/**
 * Phase 2: freight bookings become trips offered to nearby drivers, first
 * to accept wins; pickup PIN / delivery OTP; widening search and admin
 * queue; the customer as a shipment party.
 */
const request = require('supertest');
const app = require('../../src/server');
const User = require('../../src/models/User');
const Order = require('../../src/models/Order');
const Shipment = require('../../src/models/Shipment');
const Vehicle = require('../../src/models/Vehicle');
const Notification = require('../../src/models/Notification');
const generateToken = require('../../src/utils/generateToken');
const { runOfferTick } = require('../../src/utils/offerScheduler');

const PICKUP = [72.8697, 19.1136]; // Andheri
const NEAR = [72.875, 19.12]; // ~1 km by road
const MID = [72.8697, 19.3136]; // ~29 km by road: outside 15 km, inside 30 km
const FAR = [73.7898, 19.9975]; // Nashik, well beyond 60 km
const MIN = 60 * 1000;

// Creating many users (password hashing) is slow on some machines.
jest.setTimeout(30000);

let n = 0;
const makeUser = async (role, extra = {}) => {
  n += 1;
  const user = await User.create({
    name: `${role} ${n}`,
    email: `trip${n}@test.com`,
    phone: `93${String(n).padStart(8, '0')}`,
    password: 'password123',
    role,
    isVerified: true,
    ...extra,
  });
  return { user, auth: { Authorization: `Bearer ${generateToken(user._id, user.role)}` } };
};

const makeDriver = async (coords = NEAR, { type = 'mini_truck', capacityWeight = 1500, available = true, verified = true } = {}) => {
  const d = await makeUser('driver', { isApproved: true, driverProfile: { isAvailable: available, rating: 4 } });
  n += 1;
  const truck = await Vehicle.create({
    driver: d.user._id,
    registrationNumber: `MH01TR${String(n).padStart(4, '0')}`,
    type,
    capacityWeight,
    isVerified: verified,
    currentLocation: { type: 'Point', coordinates: coords },
  });
  return { ...d, truck };
};

const freightBody = (overrides = {}) => ({
  pickup: { address: 'Andheri East, Mumbai', city: 'Mumbai', state: 'Maharashtra', pincode: '400069', latitude: PICKUP[1], longitude: PICKUP[0] },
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
  goods: { name: 'Steel rods', category: 'Construction Materials', quantity: 10, weight: 1000, fragile: false, hazardous: false, refrigerated: false, stackable: true },
  shipment: { deliveryType: 'Standard' },
  vehicle: { name: 'Mini Truck' },
  insurance: 'Standard',
  ...overrides,
});

const book = async (customer, overrides) => {
  const res = await request(app).post('/api/orders').set(customer.auth).send(freightBody(overrides)).expect(201);
  return { order: res.body.order, shipmentId: res.body.shipmentId };
};

const loadsFor = async (d) => {
  const res = await request(app).get('/api/shipments/available-loads').set(d.auth).expect(200);
  return res.body.loads.map((l) => String(l.shipment._id));
};

const claim = (d, id) => request(app).patch(`/api/shipments/${id}/claim`).set(d.auth).send({});
const codesFor = (u, id) => request(app).get(`/api/shipments/${id}/codes`).set(u.auth);
const advance = (d, id, code) => request(app).patch(`/api/shipments/${id}/status`).set(d.auth).send(code === undefined ? {} : { code });

beforeEach(async () => {
  await Promise.all([Shipment.syncIndexes(), Vehicle.syncIndexes()]);
});

describe('Freight booking creates a trip', () => {
  it('links one shipment to the order with the customer as its party', async () => {
    const customer = await makeUser('buyer');
    const { order, shipmentId } = await book(customer);

    const s = await Shipment.findById(shipmentId);
    expect(s.source).toBe('freight');
    expect(String(s.customer)).toBe(String(customer.user._id));
    expect(s.shipper).toBeNull();
    expect(String(s.order)).toBe(String(order._id));
    expect(s.vehicleRequired).toBe('mini_truck');
    expect(s.estimatedPrice).toBe(order.pricing.totalAmount);
    expect(s.pickup).toMatchObject({ city: 'Mumbai', state: 'Maharashtra', pincode: '400069' });
    expect(s.drop).toMatchObject({ city: 'Pune', pincode: '411057' });
    expect(s.offer.radiusKm).toBe(15);
    expect(s.offer.startedAt).toBeTruthy();
  });

  it('refuses a booking without a 6-digit pincode', async () => {
    const customer = await makeUser('buyer');
    const body = freightBody();
    body.delivery.pincode = '4110';
    const res = await request(app).post('/api/orders').set(customer.auth).send(body).expect(400);
    expect(JSON.stringify(res.body.errors)).toMatch(/pincode/i);
    expect(await Order.countDocuments()).toBe(0);
  });

  it('a shipment needs exactly one of shipper or customer', async () => {
    const a = await makeUser('buyer');
    const b = await makeUser('shipper');
    const base = {
      source: 'manual',
      goodsType: 'x',
      weight: 10,
      vehicleRequired: 'mini_truck',
      pickup: { address: 'a', city: 'c', state: 's', pincode: '400001', location: { type: 'Point', coordinates: PICKUP } },
      drop: { address: 'b', city: 'c', state: 's', pincode: '400001', location: { type: 'Point', coordinates: NEAR } },
      scheduledDate: new Date(),
    };
    await expect(Shipment.create(base)).rejects.toThrow(/exactly one/);
    await expect(Shipment.create({ ...base, shipper: b.user._id, customer: a.user._id })).rejects.toThrow(/exactly one/);
  });
});

describe('First to accept wins', () => {
  it('gives the trip to exactly one of ten drivers claiming at the same moment', async () => {
    const customer = await makeUser('buyer');
    const drivers = await Promise.all(Array.from({ length: 10 }, () => makeDriver()));
    const { order, shipmentId } = await book(customer);

    const results = await Promise.all(drivers.map((d) => claim(d, shipmentId)));
    const winners = results.filter((r) => r.statusCode === 200);
    expect(winners).toHaveLength(1);
    expect(results.filter((r) => r.statusCode === 409)).toHaveLength(9);

    const saved = await Shipment.findById(shipmentId);
    expect(saved.status).toBe('accepted');
    expect(String(saved.assignedDriver)).toBe(winners[0].body.shipment.assignedDriver);
    expect(saved.finalPrice).toBe(order.pricing.totalAmount);

    const synced = await Order.findById(order._id);
    expect(synced.tracking.currentStatus).toBe('Driver Accepted');
    expect(String(synced.driver)).toBe(String(saved.assignedDriver));
  });

  it('offers only to approved, online drivers with no active trip and a verified truck that fits', async () => {
    const customer = await makeUser('buyer');
    const ok = await makeDriver();
    const offline = await makeDriver(NEAR, { available: false });
    const unverified = await makeDriver(NEAR, { verified: false });
    const small = await makeDriver(NEAR, { capacityWeight: 500 });
    const wrongType = await makeDriver(NEAR, { type: 'container', capacityWeight: 15000 });
    const far = await makeDriver(FAR);
    const unapproved = await makeDriver();
    await User.updateOne({ _id: unapproved.user._id }, { isApproved: false });

    const { shipmentId } = await book(customer);
    expect(await loadsFor(ok)).toEqual([String(shipmentId)]);
    for (const d of [offline, unverified, small, wrongType, far, unapproved]) {
      expect(await loadsFor(d)).toEqual([]);
      const res = await claim(d, shipmentId);
      expect(res.statusCode).toBe(400);
    }

    // A driver already on a trip is not offered a second one.
    await claim(ok, shipmentId).expect(200);
    const second = await book(customer);
    expect(await loadsFor(ok)).toEqual([]);
    await claim(ok, second.shipmentId).expect(409);
  });

  it('hides a declined offer from that driver only', async () => {
    const customer = await makeUser('buyer');
    const a = await makeDriver();
    const b = await makeDriver();
    const { shipmentId } = await book(customer);

    await request(app).patch(`/api/shipments/${shipmentId}/decline`).set(a.auth).expect(200);
    expect(await loadsFor(a)).toEqual([]);
    expect(await loadsFor(b)).toEqual([String(shipmentId)]);
    expect((await Shipment.findById(shipmentId)).status).toBe('requested');
    const refused = await claim(a, shipmentId).expect(400);
    expect(refused.body.message).toMatch(/declined/i);
    await claim(b, shipmentId).expect(200);
  });
});

describe('Scheduled bookings and widening search', () => {
  it('holds a scheduled booking until 2 hours before pickup', async () => {
    const customer = await makeUser('buyer');
    const d = await makeDriver();
    const pickupAt = new Date(Date.now() + 5 * 60 * MIN);
    const { shipmentId } = await book(customer, { shipment: { deliveryType: 'Standard', pickupSchedule: pickupAt.toISOString() } });

    const s = await Shipment.findById(shipmentId);
    expect(s.offer.startedAt).toBeNull();
    expect(s.offer.releaseAt.getTime()).toBe(pickupAt.getTime() - 120 * MIN);
    expect(await loadsFor(d)).toEqual([]);
    const early = await claim(d, shipmentId).expect(400);
    expect(early.body.message).toMatch(/not open yet/i);

    // Too early for the tick, then just after release time.
    expect((await runOfferTick(new Date(s.offer.releaseAt.getTime() - MIN))).started).toBe(0);
    await Shipment.updateOne({ _id: shipmentId }, { 'offer.releaseAt': new Date(Date.now() - 1000) });
    expect((await runOfferTick(new Date())).started).toBe(1);
    expect(await loadsFor(d)).toEqual([String(shipmentId)]);
  });

  it('widens 15 → 30 → 60 km, then puts the job in the admin queue and tells the customer', async () => {
    const customer = await makeUser('buyer');
    const other = await makeUser('buyer');
    const admin = await makeUser('admin');
    const mid = await makeDriver(MID);
    const { shipmentId } = await book(customer);
    const start = (await Shipment.findById(shipmentId)).offer.startedAt.getTime();

    expect(await loadsFor(mid)).toEqual([]);
    expect((await runOfferTick(new Date(start + 4 * MIN))).widened).toBe(0);

    await runOfferTick(new Date(start + 5 * MIN));
    expect((await Shipment.findById(shipmentId)).offer.radiusKm).toBe(30);
    expect(await loadsFor(mid)).toEqual([String(shipmentId)]);

    await runOfferTick(new Date(start + 10 * MIN));
    expect((await Shipment.findById(shipmentId)).offer.radiusKm).toBe(60);

    // Decline so the job stays open past the escalation time.
    await request(app).patch(`/api/shipments/${shipmentId}/decline`).set(mid.auth).expect(200);
    const tick = await runOfferTick(new Date(start + 15 * MIN));
    expect(tick.escalated).toBe(1);
    expect((await runOfferTick(new Date(start + 16 * MIN))).escalated).toBe(0); // only once

    const s = await Shipment.findById(shipmentId);
    expect(s.needsAdmin).toBe(true);
    expect(await Notification.countDocuments({ recipient: customer.user._id })).toBe(1);

    const mine = await request(app).get('/api/notifications/my').set(customer.auth).expect(200);
    expect(mine.body.notifications.map((x) => x.title)).toContain('Still looking for a driver');
    const theirs = await request(app).get('/api/notifications/my').set(other.auth).expect(200);
    expect(theirs.body.notifications).toHaveLength(0);

    const queue = await request(app).get('/api/shipments/admin-queue').set(admin.auth).expect(200);
    expect(queue.body.shipments.map((x) => String(x._id))).toEqual([String(shipmentId)]);
    await request(app).get('/api/shipments/admin-queue').set(customer.auth).expect(403);
  });
});

describe('Pickup PIN and delivery OTP', () => {
  const setup = async () => {
    const customer = await makeUser('buyer');
    const driver = await makeDriver();
    const booking = await book(customer);
    const claimed = await claim(driver, booking.shipmentId).expect(200);
    return { customer, driver, ...booking, claimed };
  };

  it('never shows either code to the driver', async () => {
    const { customer, driver, shipmentId, claimed } = await setup();
    const codes = await codesFor(customer, shipmentId).expect(200);
    const pin = codes.body.pickup.code;
    expect(pin).toMatch(/^\d{4}$/);

    await codesFor(driver, shipmentId).expect(403);
    const leaks = [
      claimed.body,
      (await request(app).get(`/api/shipments/${shipmentId}`).set(driver.auth).expect(200)).body,
      (await request(app).get('/api/shipments/assigned-to-me').set(driver.auth).expect(200)).body,
      (await request(app).get(`/api/shipments/${shipmentId}/track`).set(driver.auth).expect(200)).body,
    ];
    for (const body of leaks) {
      const text = JSON.stringify(body);
      expect(text).not.toMatch(/"codes"/);
      expect(text).not.toMatch(/cipher/);
    }
    // A wrong-code reply doesn't reveal the code either.
    const wrong = await advance(driver, shipmentId, pin === '0000' ? '1111' : '0000').expect(400);
    expect(JSON.stringify(wrong.body)).not.toContain(pin);
  });

  it('shows the delivery OTP only after pickup, and needs each code to move on', async () => {
    const { customer, driver, order, shipmentId } = await setup();
    const before = await codesFor(customer, shipmentId).expect(200);
    expect(before.body.delivery).toBeNull();

    await advance(driver, shipmentId).expect(400); // no PIN
    await advance(driver, shipmentId, before.body.pickup.code).expect(200);
    expect((await Order.findById(order._id)).tracking.currentStatus).toBe('Picked Up');

    const after = await codesFor(customer, shipmentId).expect(200);
    expect(after.body.pickup).toEqual({ used: true });
    expect(after.body.delivery.code).toMatch(/^\d{6}$/);

    await advance(driver, shipmentId).expect(200); // picked_up -> in_transit, no code
    expect((await Order.findById(order._id)).tracking.currentStatus).toBe('In Transit');
    await advance(driver, shipmentId, '000000').expect(after.body.delivery.code === '000000' ? 200 : 400);
    await advance(driver, shipmentId, after.body.delivery.code).expect(200);
    expect((await Order.findById(order._id)).tracking.currentStatus).toBe('Delivered');
    expect((await Shipment.findById(shipmentId)).status).toBe('delivered');
  });

  it('locks after 5 wrong tries and lets the customer create a new code', async () => {
    const { customer, driver, shipmentId } = await setup();
    const pin = (await codesFor(customer, shipmentId)).body.pickup.code;
    const wrong = pin === '9999' ? '8888' : '9999';

    for (let i = 1; i <= 4; i += 1) {
      const r = await advance(driver, shipmentId, wrong).expect(400);
      expect(r.body.attemptsLeft).toBe(5 - i);
    }
    await advance(driver, shipmentId, wrong).expect(423);
    await advance(driver, shipmentId, pin).expect(423); // locked even for the right code

    const view = await codesFor(customer, shipmentId).expect(200);
    expect(view.body.pickup).toMatchObject({ locked: true, attemptsLeft: 0 });
    expect(view.body.pickup.code).toBeUndefined();

    await request(app).post(`/api/shipments/${shipmentId}/codes/pickup/regenerate`).set(driver.auth).expect(403);
    const fresh = await request(app).post(`/api/shipments/${shipmentId}/codes/pickup/regenerate`).set(customer.auth).expect(200);
    expect(fresh.body.pickup.code).toMatch(/^\d{4}$/);
    await advance(driver, shipmentId, fresh.body.pickup.code).expect(200);
  });

  it('counts parallel wrong tries so the limit cannot be beaten', async () => {
    const { customer, driver, shipmentId } = await setup();
    const pin = (await codesFor(customer, shipmentId)).body.pickup.code;
    const wrong = pin === '9999' ? '8888' : '9999';
    await Promise.all(Array.from({ length: 12 }, () => advance(driver, shipmentId, wrong)));
    const s = await Shipment.findById(shipmentId).select('+codes');
    expect(s.codes.pickup.attempts).toBeLessThanOrEqual(5);
    await advance(driver, shipmentId, pin).expect(423);
  });

  it('creates new codes when a different driver takes the trip, and drops them on cancel', async () => {
    const customer = await makeUser('buyer');
    const admin = await makeUser('admin');
    const a = await makeDriver();
    const b = await makeDriver();
    const { order, shipmentId } = await book(customer);

    await request(app).patch(`/api/shipments/${shipmentId}/assign`).set(admin.auth).send({ vehicleId: a.truck._id.toString() }).expect(200);
    expect((await Order.findById(order._id)).tracking.currentStatus).toBe('Driver Assigned');
    await request(app).patch(`/api/shipments/${shipmentId}/respond`).set(a.auth).send({ accept: true }).expect(200);
    const first = await Shipment.findById(shipmentId).select('+codes');
    expect(String(first.codes.driver)).toBe(String(a.user._id));

    // Reassignment path: a rejects an admin assignment, b claims.
    await Shipment.updateOne({ _id: shipmentId }, { status: 'assigned' });
    await request(app).patch(`/api/shipments/${shipmentId}/respond`).set(a.auth).send({ accept: false }).expect(200);
    const reopened = await Shipment.findById(shipmentId).select('+codes');
    expect(reopened.codes).toBeNull();
    expect(reopened.declinedBy.map(String)).toContain(String(a.user._id));

    await claim(b, shipmentId).expect(200);
    const second = await Shipment.findById(shipmentId).select('+codes');
    expect(String(second.codes.driver)).toBe(String(b.user._id));
    expect(second.codes.pickup.cipher).not.toBe(first.codes.pickup.cipher);

    await request(app).patch(`/api/orders/${order._id}/cancel`).set(customer.auth).expect(200);
    const cancelled = await Shipment.findById(shipmentId).select('+codes');
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.codes).toBeNull();
    await advance(b, shipmentId, '0000').expect(400); // cancelled trips can't move
  });

  it("refuses to cancel once the goods are picked up", async () => {
    const { customer, driver, order, shipmentId } = await setup();
    const pin = (await codesFor(customer, shipmentId)).body.pickup.code;
    await advance(driver, shipmentId, pin).expect(200);
    await request(app).patch(`/api/orders/${order._id}/cancel`).set(customer.auth).expect(400);
    expect((await Shipment.findById(shipmentId)).status).toBe('picked_up');
  });
});

describe('Customer permissions on their trip', () => {
  it('lets the customer view, track, chat, get the invoice and review; blocks other users', async () => {
    const customer = await makeUser('buyer');
    const otherBuyer = await makeUser('buyer');
    const shipper = await makeUser('shipper');
    const driver = await makeDriver();
    const { shipmentId } = await book(customer);
    await claim(driver, shipmentId).expect(200);

    await request(app).get(`/api/shipments/${shipmentId}`).set(customer.auth).expect(200);
    await request(app).get(`/api/shipments/${shipmentId}/track`).set(customer.auth).expect(200);
    await request(app).post(`/api/chat/${shipmentId}`).set(customer.auth).send({ content: 'Gate 2 please' }).expect(201);
    await request(app).get(`/api/chat/${shipmentId}`).set(customer.auth).expect(200);

    for (const u of [otherBuyer, shipper]) {
      await request(app).get(`/api/shipments/${shipmentId}`).set(u.auth).expect(403);
      await request(app).get(`/api/shipments/${shipmentId}/track`).set(u.auth).expect(403);
      await request(app).get(`/api/chat/${shipmentId}`).set(u.auth).expect(403);
      await request(app).post(`/api/chat/${shipmentId}`).set(u.auth).send({ content: 'hi' }).expect(403);
      await codesFor(u, shipmentId).expect(403);
      await request(app).get(`/api/shipments/${shipmentId}/invoice`).set(u.auth).expect(403);
    }

    // Finish the trip, then invoice and review.
    const pin = (await codesFor(customer, shipmentId)).body.pickup.code;
    await advance(driver, shipmentId, pin).expect(200);
    await advance(driver, shipmentId).expect(200);
    const otp = (await codesFor(customer, shipmentId)).body.delivery.code;
    await advance(driver, shipmentId, otp).expect(200);

    const pdf = await request(app).get(`/api/shipments/${shipmentId}/invoice`).set(customer.auth).expect(200);
    expect(pdf.headers['content-type']).toMatch(/pdf/);
    await request(app).get(`/api/shipments/${shipmentId}/invoice`).set(otherBuyer.auth).expect(403);

    await request(app).post(`/api/reviews/shipment/${shipmentId}`).set(otherBuyer.auth).send({ rating: 1 }).expect(403);
    await request(app).post(`/api/reviews/shipment/${shipmentId}`).set(customer.auth).send({ rating: 5 }).expect(201);
  });

  it("keeps a freight order's status tied to its trip", async () => {
    const customer = await makeUser('buyer');
    const admin = await makeUser('admin');
    const { order, shipmentId } = await book(customer);

    await request(app).patch(`/api/orders/${order._id}/status`).set(admin.auth).send({ status: 'In Transit' }).expect(409);
    await request(app).patch(`/api/orders/${order._id}/status`).set(admin.auth).send({ status: 'Cancelled' }).expect(200);
    expect((await Shipment.findById(shipmentId)).status).toBe('cancelled');
  });

  it('shares the driver phone with the customer only during the trip', async () => {
    const customer = await makeUser('buyer');
    const driver = await makeDriver();
    const { order, shipmentId } = await book(customer);
    await claim(driver, shipmentId).expect(200);

    const during = await request(app).get(`/api/orders/${order._id}/tracking`).set(customer.auth).expect(200);
    expect(during.body.tracking.driver.phone).toBe(driver.user.phone);
    expect(during.body.tracking.shipment.id).toBe(String(shipmentId));

    const pin = (await codesFor(customer, shipmentId)).body.pickup.code;
    await advance(driver, shipmentId, pin).expect(200);
    await advance(driver, shipmentId).expect(200);
    const otp = (await codesFor(customer, shipmentId)).body.delivery.code;
    await advance(driver, shipmentId, otp).expect(200);

    const after = await request(app).get(`/api/orders/${order._id}/tracking`).set(customer.auth).expect(200);
    expect(after.body.tracking.driver.phone).toBeUndefined();
  });
});

describe('Phone numbers reach the driver only during the trip', () => {
  const phonesIn = (obj) => JSON.stringify(obj).match(/9876543210|93\d{8}/g) || [];

  it('hides customer and receiver phones on offers, shows them after accepting, hides them after delivery', async () => {
    const customer = await makeUser('buyer');
    const d = await makeDriver();
    const { shipmentId } = await book(customer);

    // Open offer: no phone numbers, and never any trip codes.
    const offers = await request(app).get('/api/shipments/available-loads').set(d.auth).expect(200);
    const offer = offers.body.loads.find((l) => String(l.shipment._id) === String(shipmentId));
    expect(offer.shipment.drop.contactName).toBe('Receiver');
    expect(phonesIn(offer)).toEqual([]);
    expect(JSON.stringify(offer)).not.toMatch(/codes|cipher/);

    // Accepted: the driver can reach the customer and the receiver.
    const claimed = await claim(d, shipmentId).expect(200);
    expect(claimed.body.shipment.drop.contactPhone).toBe('9876543210');
    const mine = await request(app).get('/api/shipments/assigned-to-me').set(d.auth).expect(200);
    expect(mine.body.shipments[0].customer.phone).toBe(customer.user.phone);
    expect(JSON.stringify(mine.body)).not.toMatch(/codes|cipher/);

    // Delivered: phones are gone again.
    const pin = (await codesFor(customer, shipmentId)).body.pickup.code;
    await advance(d, shipmentId, pin).expect(200);
    await advance(d, shipmentId).expect(200);
    const otp = (await codesFor(customer, shipmentId)).body.delivery.code;
    const done = await advance(d, shipmentId, otp).expect(200);
    expect(done.body.shipment.status).toBe('delivered');
    expect(phonesIn(done.body)).toEqual([]);
    const byId = await request(app).get(`/api/shipments/${shipmentId}`).set(d.auth).expect(200);
    expect(phonesIn(byId.body.shipment.drop)).toEqual([]);
    expect(byId.body.shipment.customer.phone).toBeUndefined();
  });

  it('another driver cannot open the trip', async () => {
    const customer = await makeUser('buyer');
    const d = await makeDriver();
    const other = await makeDriver();
    const { shipmentId } = await book(customer);
    await claim(d, shipmentId).expect(200);
    await request(app).get(`/api/shipments/${shipmentId}`).set(other.auth).expect(403);
    await request(app).get(`/api/shipments/${shipmentId}/track`).set(other.auth).expect(403);
  });
});
