/**
 * Loads are offered automatically to nearby eligible drivers and the first
 * driver to accept gets the load. Admins don't have to assign anything.
 */
const request = require('supertest');
const app = require('../../src/server');
const User = require('../../src/models/User');
const Order = require('../../src/models/Order');
const Shipment = require('../../src/models/Shipment');
const Vehicle = require('../../src/models/Vehicle');
const generateToken = require('../../src/utils/generateToken');

const MUMBAI = [72.8777, 19.076];
const THANE = [72.8406, 19.0596]; // Bandra, ~5 km from the pickup (inside the first 15 km offer radius)
const NASHIK = [73.7898, 19.9975]; // ~150 km away
const PUNE = [73.8567, 18.5204];

let n = 0;
const makeUser = async (role, extra = {}) => {
  n += 1;
  const user = await User.create({
    name: `${role} ${n}`,
    email: `lc${n}@test.com`,
    phone: `95${String(n).padStart(8, '0')}`,
    password: 'password123',
    role,
    isVerified: true,
    ...extra,
  });
  return { user, auth: { Authorization: `Bearer ${generateToken(user._id, user.role)}` } };
};

const makeDriverWithTruck = async (coords, { type = 'mini_truck', capacityWeight = 2000, available = true } = {}) => {
  const driver = await makeUser('driver', {
    isApproved: true,
    driverProfile: { isAvailable: available, rating: 4 },
  });
  n += 1;
  const truck = await Vehicle.create({
    driver: driver.user._id,
    registrationNumber: `MH02LC${String(n).padStart(4, '0')}`,
    type,
    capacityWeight,
    isVerified: true,
    currentLocation: { type: 'Point', coordinates: coords },
  });
  return { ...driver, truck };
};

const place = (coords, city) => ({
  address: `${city} depot`,
  city,
  state: 'MH',
  pincode: '400001',
  location: { type: 'Point', coordinates: coords },
});

const postLoad = async (shipper, extra = {}) => {
  const res = await request(app)
    .post('/api/shipments')
    .set(shipper.auth)
    .send({
      goodsType: 'Electronics',
      weight: 500,
      vehicleRequired: 'mini_truck',
      pickup: place(MUMBAI, 'Mumbai'),
      drop: place(PUNE, 'Pune'),
      scheduledDate: new Date(), // pickup now: offered straight away
      ...extra,
    })
    .expect(201);
  return res.body.shipment;
};

beforeEach(async () => {
  await Promise.all([Shipment.syncIndexes(), Vehicle.syncIndexes()]);
});

describe('Loads near you', () => {
  it('shows a load only to nearby drivers whose truck can carry it', async () => {
    const shipper = await makeUser('shipper');
    const near = await makeDriverWithTruck(THANE);
    const far = await makeDriverWithTruck(NASHIK);
    const wrongType = await makeDriverWithTruck(THANE, { type: 'container' });
    const tooSmall = await makeDriverWithTruck(THANE, { capacityWeight: 300 });
    const offline = await makeDriverWithTruck(THANE, { available: false });
    const load = await postLoad(shipper);

    const seen = async (d) => {
      const res = await request(app).get('/api/shipments/available-loads').set(d.auth).expect(200);
      return res.body.loads.map((l) => l.shipment._id);
    };

    expect(await seen(near)).toEqual([load._id]);
    expect(await seen(far)).toEqual([]);
    expect(await seen(wrongType)).toEqual([]);
    expect(await seen(tooSmall)).toEqual([]);
    expect(await seen(offline)).toEqual([]);
  });

  it('gives the load to exactly one of several drivers accepting at once', async () => {
    const shipper = await makeUser('shipper');
    const drivers = await Promise.all([1, 2, 3].map(() => makeDriverWithTruck(THANE)));
    const load = await postLoad(shipper);

    const results = await Promise.all(
      drivers.map((d) => request(app).patch(`/api/shipments/${load._id}/claim`).set(d.auth).send({}))
    );
    const winners = results.filter((r) => r.statusCode === 200);
    expect(winners).toHaveLength(1);
    expect(results.filter((r) => r.statusCode === 409)).toHaveLength(2);

    const saved = await Shipment.findById(load._id);
    expect(saved.status).toBe('accepted');
    expect(saved.assignedDriver.toString()).toBe(winners[0].body.shipment.assignedDriver);
    expect(saved.finalPrice).toBe(load.estimatedPrice);

    // It disappears from everyone's list once taken.
    const after = await request(app).get('/api/shipments/available-loads').set(drivers[0].auth).expect(200);
    expect(after.body.loads).toHaveLength(0);
  });

  it('refuses drivers who are far away or whose truck is already on a load', async () => {
    const shipper = await makeUser('shipper');
    const far = await makeDriverWithTruck(NASHIK);
    const busy = await makeDriverWithTruck(THANE);
    const first = await postLoad(shipper);
    const second = await postLoad(shipper);

    const tooFar = await request(app).patch(`/api/shipments/${first._id}/claim`).set(far.auth).send({}).expect(400);
    expect(tooFar.body.message).toMatch(/too far/i);

    await request(app).patch(`/api/shipments/${first._id}/claim`).set(busy.auth).send({}).expect(200);
    const again = await request(app).patch(`/api/shipments/${second._id}/claim`).set(busy.auth).send({}).expect(409);
    expect(again.body.message).toMatch(/current trip/i);
  });

  it('lets an agency driver claim with the agency truck they were assigned', async () => {
    const agency = await makeUser('agency');
    const shipper = await makeUser('shipper');
    const driver = await makeUser('driver', { isApproved: true, driverProfile: { isAvailable: true } });
    await User.updateOne({ _id: driver.user._id }, { $set: { 'driverProfile.agency': agency.user._id } });
    const truck = await Vehicle.create({
      agency: agency.user._id,
      registrationNumber: 'MH02AG0001',
      type: 'mini_truck',
      capacityWeight: 5000,
      isVerified: true,
      currentLocation: { type: 'Point', coordinates: THANE },
    });
    await request(app)
      .patch(`/api/agency/trucks/${truck._id}/driver`)
      .set(agency.auth)
      .send({ driverId: driver.user._id.toString() })
      .expect(200);

    const load = await postLoad(shipper);
    const res = await request(app).patch(`/api/shipments/${load._id}/claim`).set(driver.auth).send({}).expect(200);
    expect(res.body.shipment.assignedVehicle).toBe(truck._id.toString());
  });
});

describe('Retired assign-truck endpoint', () => {
  it('explains the new flow instead of failing silently', async () => {
    const shipper = await makeUser('shipper');
    const buyer = await makeUser('buyer');
    const order = await Order.create({
      orderId: 'LC-1',
      buyer: buyer.user._id,
      shipper: shipper.user._id,
      orderType: 'product',
      status: 'confirmed_by_shipper',
    });
    const res = await request(app)
      .patch(`/api/orders/${order._id}/assign-truck`)
      .set(shipper.auth)
      .send({ vehicleId: '000000000000000000000000' })
      .expect(410);
    expect(res.body.message).toMatch(/post a shipment/i);
  });
});
