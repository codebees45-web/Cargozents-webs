/**
 * Agency fleet: an agency can only see and change its own trucks, drivers
 * and trips, and live positions reach only the agency that owns the truck.
 */
const request = require('supertest');
const app = require('../../src/server');
const User = require('../../src/models/User');
const Vehicle = require('../../src/models/Vehicle');
const Shipment = require('../../src/models/Shipment');
const generateToken = require('../../src/utils/generateToken');

const MUMBAI = [72.8777, 19.076];
const PUNE = [73.8567, 18.5204];

let n = 0;
const makeUser = async (role, extra = {}) => {
  n += 1;
  const user = await User.create({
    name: `${role} ${n}`,
    email: `ag${n}@test.com`,
    phone: `93${String(n).padStart(8, '0')}`,
    password: 'password123',
    role,
    isVerified: true,
    ...extra,
  });
  return { user, auth: { Authorization: `Bearer ${generateToken(user._id, user.role)}` } };
};

const makeTruck = async (agency, extra = {}) => {
  n += 1;
  return Vehicle.create({
    agency: agency.user._id,
    registrationNumber: `MH12AG${String(n).padStart(4, '0')}`,
    type: 'mini_truck',
    capacityWeight: 1500,
    isVerified: true,
    ...extra,
  });
};

const place = (coords, city) => ({
  address: `${city} depot`,
  city,
  state: 'MH',
  pincode: '400001',
  contactName: 'Receiver',
  contactPhone: '9876500000',
  location: { type: 'Point', coordinates: coords },
});

const makeTrip = async ({ shipper, truck, driver, status }) =>
  Shipment.create({
    shipper: shipper.user._id,
    source: 'manual',
    goodsType: 'Tiles',
    weight: 800,
    vehicleRequired: 'mini_truck',
    pickup: place(MUMBAI, 'Mumbai'),
    drop: place(PUNE, 'Pune'),
    scheduledDate: new Date(),
    status,
    assignedVehicle: truck._id,
    assignedDriver: driver?.user._id,
  });

describe('agency routes need an agency account', () => {
  it('refuses signed-out users and other roles', async () => {
    await request(app).get('/api/agency/trucks').expect(401);
    for (const role of ['driver', 'shipper', 'buyer']) {
      const other = await makeUser(role);
      await request(app).get('/api/agency/trucks').set(other.auth).expect(403);
      await request(app).get('/api/shipments/agency-fleet').set(other.auth).expect(403);
    }
  });
});

describe("one agency cannot touch another agency's fleet", () => {
  it('returns 404 for every change to a truck it does not own', async () => {
    const a = await makeUser('agency');
    const b = await makeUser('agency');
    const truck = await makeTruck(a);

    await request(app).patch(`/api/agency/trucks/${truck._id}`).set(b.auth).send({ isActive: false }).expect(404);
    await request(app).delete(`/api/agency/trucks/${truck._id}`).set(b.auth).expect(404);
    await request(app).patch(`/api/agency/trucks/${truck._id}/driver`).set(b.auth).send({ driverId: null }).expect(404);
    await request(app)
      .patch(`/api/agency/fleet-vehicles/${truck._id}/location`)
      .set(b.auth)
      .send({ coordinates: MUMBAI })
      .expect(404);

    const list = await request(app).get('/api/agency/trucks').set(b.auth).expect(200);
    expect(list.body.trucks).toHaveLength(0);
    expect(await Vehicle.exists({ _id: truck._id, isActive: true })).toBeTruthy();
  });

  it("cannot put another agency's driver on its truck", async () => {
    const a = await makeUser('agency');
    const b = await makeUser('agency');
    const theirDriver = await makeUser('driver', { driverProfile: { agency: b.user._id } });
    const truck = await makeTruck(a);
    await request(app)
      .patch(`/api/agency/trucks/${truck._id}/driver`)
      .set(a.auth)
      .send({ driverId: String(theirDriver.user._id) })
      .expect(404);
  });

  it("does not list another agency's trips", async () => {
    const a = await makeUser('agency');
    const b = await makeUser('agency');
    const shipper = await makeUser('shipper');
    await makeTrip({ shipper, truck: await makeTruck(a), status: 'assigned' });
    const res = await request(app).get('/api/shipments/agency-fleet').set(b.auth).expect(200);
    expect(res.body.shipments).toHaveLength(0);
  });
});

describe('fleet rules', () => {
  it('will not delete a truck that is on a trip', async () => {
    const a = await makeUser('agency');
    const shipper = await makeUser('shipper');
    const truck = await makeTruck(a);
    await makeTrip({ shipper, truck, status: 'in_transit' });
    await request(app).delete(`/api/agency/trucks/${truck._id}`).set(a.auth).expect(409);
    expect(await Vehicle.exists({ _id: truck._id })).toBeTruthy();
  });

  it('sends a truck back for checks when what it can carry changes', async () => {
    const a = await makeUser('agency');
    const truck = await makeTruck(a);
    await request(app).patch(`/api/agency/trucks/${truck._id}`).set(a.auth).send({ isActive: false }).expect(200);
    expect((await Vehicle.findById(truck._id)).isVerified).toBe(true);

    const res = await request(app).patch(`/api/agency/trucks/${truck._id}`).set(a.auth).send({ capacityWeight: 9000 }).expect(200);
    expect(res.body.truck.isVerified).toBe(false);
    await request(app).patch(`/api/agency/trucks/${truck._id}`).set(a.auth).send({ capacityWeight: -5 }).expect(400);
  });

  it("sends a truck back for checks when its photo or papers change, and clears the admin's note", async () => {
    const a = await makeUser('agency');
    const other = await makeUser('agency');
    const papers = { rcBook: 'data:image/jpeg;base64,AAAA', insurance: 'data:image/jpeg;base64,BBBB', permit: '' };
    const truck = await makeTruck(a, { photos: ['data:image/jpeg;base64,CCCC'], documents: papers });
    const url = `/api/agency/trucks/${truck._id}`;

    // Sending the same papers again changes nothing.
    await request(app).patch(url).set(a.auth).send({ documents: papers }).expect(200);
    expect((await Vehicle.findById(truck._id)).isVerified).toBe(true);

    await request(app).patch(url).set(other.auth).send({ documents: { ...papers, insurance: 'data:image/jpeg;base64,DDDD' } }).expect(404);
    expect((await Vehicle.findById(truck._id)).isVerified).toBe(true);

    await request(app).patch(url).set(a.auth).send({ documents: { ...papers, insurance: 'data:image/jpeg;base64,DDDD' } }).expect(200);
    expect((await Vehicle.findById(truck._id)).isVerified).toBe(false);

    // A rejected truck goes back to the review queue once its papers change.
    await Vehicle.updateOne({ _id: truck._id }, { $set: { reviewNote: 'RC photo is blurred' } });
    const res = await request(app).patch(url).set(a.auth).send({ photos: ['data:image/jpeg;base64,EEEE'] }).expect(200);
    expect(res.body.truck.reviewNote).toBe('');
    expect(res.body.truck.isVerified).toBe(false);
  });

  it('needs a positive capacity to add a truck, and starts it unverified', async () => {
    const a = await makeUser('agency');
    const base = { registrationNumber: 'MH12ZZ0001', type: 'mini_truck' };
    await request(app).post('/api/agency/trucks').set(a.auth).send({ ...base, capacityWeight: -5 }).expect(400);
    await request(app).post('/api/agency/trucks').set(a.auth).send({ ...base, capacityWeight: 'lots' }).expect(400);
    const res = await request(app).post('/api/agency/trucks').set(a.auth).send({ ...base, capacityWeight: '1500', isVerified: true }).expect(201);
    expect(res.body.truck.capacityWeight).toBe(1500);
    expect(res.body.truck.isVerified).toBe(false);
  });

  it('only accepts a real hand-placed location, and not over live GPS', async () => {
    const a = await makeUser('agency');
    const truck = await makeTruck(a);
    const url = `/api/agency/fleet-vehicles/${truck._id}/location`;
    await request(app).patch(url).set(a.auth).send({ coordinates: [0, 0] }).expect(400);
    await request(app).patch(url).set(a.auth).send({ coordinates: [200, 19] }).expect(400);
    const ok = await request(app).patch(url).set(a.auth).send({ coordinates: MUMBAI }).expect(200);
    expect(ok.body.vehicle.locationSource).toBe('manual');

    await Vehicle.updateOne({ _id: truck._id }, { isSharingLocation: true });
    await request(app).patch(url).set(a.auth).send({ coordinates: PUNE }).expect(409);
  });
});

describe('drivers', () => {
  const docs = { licenseNumber: 'MH1220200001', licensePhoto: 'https://x/l.jpg', idProofPhoto: 'https://x/id.jpg' };

  it('a phone lookup shows who the driver is, but not their documents or agency', async () => {
    const a = await makeUser('agency');
    const other = await makeUser('agency');
    const driver = await makeUser('driver', { driverProfile: { ...docs, agency: other.user._id } });
    const res = await request(app).get(`/api/agency/drivers/lookup/${driver.user.phone}`).set(a.auth).expect(200);
    expect(res.body.driver.name).toBe(driver.user.name);
    expect(res.body.alreadyLinkedElsewhere).toBe(true);
    const json = JSON.stringify(res.body.driver);
    for (const secret of ['licensePhoto', 'idProofPhoto', 'licenseNumber', 'currentLocation', 'password', String(other.user._id)]) {
      expect(json).not.toContain(secret);
    }
  });

  it('lists its own drivers without ID photos, location or password', async () => {
    const a = await makeUser('agency');
    await makeUser('driver', { driverProfile: { ...docs, agency: a.user._id } });
    const res = await request(app).get('/api/agency/drivers').set(a.auth).expect(200);
    expect(res.body.drivers).toHaveLength(1);
    expect(res.body.drivers[0].driverProfile.licenseNumber).toBe(docs.licenseNumber);
    const json = JSON.stringify(res.body.drivers);
    for (const secret of ['licensePhoto', 'idProofPhoto', 'currentLocation', 'password']) expect(json).not.toContain(secret);

    const added = await makeUser('driver', { driverProfile: docs });
    const linked = await request(app).post('/api/agency/drivers').set(a.auth).send({ phone: added.user.phone }).expect(200);
    expect(JSON.stringify(linked.body.driver)).not.toContain('idProofPhoto');
  });

  it("will not remove a driver who is on a trip, or another agency's driver", async () => {
    const a = await makeUser('agency');
    const b = await makeUser('agency');
    const shipper = await makeUser('shipper');
    const driver = await makeUser('driver', { isApproved: true, driverProfile: { agency: a.user._id } });
    const truck = await makeTruck(a, { driver: driver.user._id });
    const trip = await makeTrip({ shipper, truck, driver, status: 'in_transit' });

    await request(app).delete(`/api/agency/drivers/${driver.user._id}`).set(b.auth).expect(404);
    await request(app).delete(`/api/agency/drivers/${driver.user._id}`).set(a.auth).expect(409);
    expect(String((await Vehicle.findById(truck._id)).driver)).toBe(String(driver.user._id));

    trip.status = 'delivered';
    await trip.save();
    await request(app).delete(`/api/agency/drivers/${driver.user._id}`).set(a.auth).expect(200);
    expect((await Vehicle.findById(truck._id)).driver).toBeNull();
  });
});

describe('customer details in the agency trip list', () => {
  it('shows phone numbers only while the trip is under way, and never codes', async () => {
    const a = await makeUser('agency');
    const shipper = await makeUser('shipper');
    const truck = await makeTruck(a);
    const trip = await makeTrip({ shipper, truck, status: 'assigned' });

    let res = await request(app).get('/api/shipments/agency-fleet').set(a.auth).expect(200);
    let row = res.body.shipments[0];
    expect(row.drop.contactPhone).toBeUndefined();
    expect(row.shipper.phone).toBeUndefined();
    expect(row.codes).toBeUndefined();

    await Shipment.updateOne({ _id: trip._id }, { status: 'accepted' });
    res = await request(app).get('/api/shipments/agency-fleet').set(a.auth).expect(200);
    row = res.body.shipments[0];
    expect(row.drop.contactPhone).toBe('9876500000');

    await Shipment.updateOne({ _id: trip._id }, { status: 'delivered' });
    res = await request(app).get('/api/shipments/agency-fleet').set(a.auth).expect(200);
    expect(res.body.shipments[0].drop.contactPhone).toBeUndefined();
  });
});

describe('live positions reach only the owning agency', () => {
  const emitted = [];
  const fakeIo = { to: (room) => ({ emit: (event, payload) => emitted.push({ room, event, payload }) }) };
  let previousIo;

  beforeEach(() => {
    emitted.length = 0;
    previousIo = app.get('io');
    app.set('io', fakeIo);
  });
  afterEach(() => app.set('io', previousIo));

  it("broadcasts a driver's fix to their agency's room and not to others", async () => {
    const a = await makeUser('agency');
    const b = await makeUser('agency');
    const driver = await makeUser('driver', { isApproved: true, driverProfile: { agency: a.user._id } });
    const truck = await makeTruck(a, { driver: driver.user._id });

    await request(app).patch('/api/drivers/location').set(driver.auth).send({ coordinates: MUMBAI, vehicleId: String(truck._id) }).expect(200);

    const rooms = emitted.map((e) => e.room);
    expect(rooms).toContain(`agency:${a.user._id}`);
    expect(rooms).toContain(`vehicle:${truck._id}`);
    expect(rooms).not.toContain(`agency:${b.user._id}`);
  });

  it("broadcasts nothing for a truck the driver doesn't drive", async () => {
    const a = await makeUser('agency');
    const driver = await makeUser('driver', { isApproved: true });
    const someoneElsesTruck = await makeTruck(a);

    await request(app)
      .patch('/api/drivers/location')
      .set(driver.auth)
      .send({ coordinates: PUNE, vehicleId: String(someoneElsesTruck._id) })
      .expect(200);

    expect(emitted).toHaveLength(0);
    const truck = await Vehicle.findById(someoneElsesTruck._id);
    expect(truck.locationUpdatedAt).toBeNull();
  });
});
