/**
 * Pre-booking check: which trucks finish a trip near a pickup. It must not
 * offer trucks too small for the load, and must not send made-up arrival
 * times or other people's truck positions.
 */
const request = require('supertest');
const app = require('../../src/server');
const User = require('../../src/models/User');
const Vehicle = require('../../src/models/Vehicle');
const Shipment = require('../../src/models/Shipment');
const generateToken = require('../../src/utils/generateToken');

const MUMBAI = [72.8777, 19.076];
const THANE = [72.9781, 19.2183]; // ~20 km from Mumbai
const PUNE = [73.8567, 18.5204];

let n = 0;
const makeUser = async (role, extra = {}) => {
  n += 1;
  const user = await User.create({
    name: `${role} ${n}`,
    email: `pre${n}@test.com`,
    phone: `93${String(n).padStart(8, '0')}`,
    password: 'password123',
    role,
    isVerified: true,
    ...extra,
  });
  return { user, auth: { Authorization: `Bearer ${generateToken(user._id, user.role)}` } };
};

const place = (coords, city) => ({
  address: `${city} depot`,
  city,
  state: 'MH',
  pincode: '400001',
  location: { type: 'Point', coordinates: coords },
});

// A truck on a trip from Pune that ends in Thane, near the Mumbai pickup.
const tripEndingInThane = async (shipper, { type = 'mini_truck', capacityWeight = 2000 } = {}) => {
  const driver = await makeUser('driver', { isApproved: true, driverProfile: { isAvailable: true } });
  n += 1;
  const truck = await Vehicle.create({
    driver: driver.user._id,
    registrationNumber: `MH04PB${String(n).padStart(4, '0')}`,
    type,
    capacityWeight,
    isVerified: true,
    currentLocation: { type: 'Point', coordinates: PUNE },
  });
  await Shipment.create({
    shipper: shipper.user._id,
    source: 'manual',
    goodsType: 'Steel',
    weight: 500,
    vehicleRequired: type,
    pickup: place(PUNE, 'Pune'),
    drop: place(THANE, 'Thane'),
    scheduledDate: new Date(),
    estimatedPrice: 6000,
    status: 'in_transit',
    assignedDriver: driver.user._id,
    assignedVehicle: truck._id,
  });
  return truck;
};

const check = (auth, query) =>
  request(app).get('/api/shipments/prebooking-check').query(query).set(auth || {});

beforeEach(async () => {
  await Promise.all([Shipment.syncIndexes(), Vehicle.syncIndexes()]);
});

describe('pre-booking check', () => {
  it('needs a signed-in user and a pickup point', async () => {
    expect((await check(null, { lng: MUMBAI[0], lat: MUMBAI[1] })).status).toBe(401);
    const shipper = await makeUser('shipper');
    expect((await check(shipper.auth, {})).status).toBe(400);
  });

  it('lists trucks finishing nearby that can carry the load, without arrival times or positions', async () => {
    const shipper = await makeUser('shipper');
    await tripEndingInThane(shipper, { capacityWeight: 2000 });
    await tripEndingInThane(shipper, { capacityWeight: 500 });
    await tripEndingInThane(shipper, { type: 'tempo', capacityWeight: 5000 });

    const all = await check(shipper.auth, { lng: MUMBAI[0], lat: MUMBAI[1] });
    expect(all.status).toBe(200);
    expect(all.body.nearbyActiveTrips).toHaveLength(3);

    const res = await check(shipper.auth, { lng: MUMBAI[0], lat: MUMBAI[1], vehicleType: 'mini_truck', weight: 1500 });
    expect(res.status).toBe(200);
    expect(res.body.nearbyActiveTrips).toHaveLength(1);
    const [trip] = res.body.nearbyActiveTrips;
    expect(trip).toEqual({ dropCity: 'Thane', vehicleType: 'mini_truck', distanceFromDropToPickupKm: expect.any(Number) });
    expect(trip).not.toHaveProperty('etaMinutes');
    expect(JSON.stringify(res.body)).not.toMatch(/currentLocation|registrationNumber|driver/);
  });
});
