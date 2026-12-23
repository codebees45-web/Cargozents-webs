/**
 * Admin work queue: what's waiting, assigning a truck beside the map,
 * reviewing drivers, trucks and documents, and approving payouts. Only
 * admins may do any of it.
 */
const request = require('supertest');
const app = require('../../src/server');
const User = require('../../src/models/User');
const Vehicle = require('../../src/models/Vehicle');
const Shipment = require('../../src/models/Shipment');
const Document = require('../../src/models/Document');
const Payout = require('../../src/models/Payout');
const Complaint = require('../../src/models/Complaint');
const generateToken = require('../../src/utils/generateToken');

const MUMBAI = [72.8777, 19.076];
const BANDRA = [72.8406, 19.0596]; // a few km from the Mumbai pickup
const NASHIK = [73.7898, 19.9975]; // ~150 km away
const PUNE = [73.8567, 18.5204];
const PHOTO = 'data:image/jpeg;base64,AAAA';

let n = 0;
const makeUser = async (role, extra = {}) => {
  n += 1;
  const user = await User.create({
    name: `${role} ${n}`,
    email: `adm${n}@test.com`,
    phone: `94${String(n).padStart(8, '0')}`,
    password: 'password123',
    role,
    isVerified: true,
    ...extra,
  });
  return { user, auth: { Authorization: `Bearer ${generateToken(user._id, user.role)}` } };
};

const makeDriverWithTruck = async (coords, { type = 'mini_truck', capacityWeight = 2000, available = true, approved = true } = {}) => {
  const driver = await makeUser('driver', { isApproved: approved, driverProfile: { isAvailable: available, rating: 4 } });
  n += 1;
  const truck = await Vehicle.create({
    driver: driver.user._id,
    registrationNumber: `MH03AD${String(n).padStart(4, '0')}`,
    type,
    capacityWeight,
    isVerified: true,
    currentLocation: coords ? { type: 'Point', coordinates: coords } : undefined,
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

const makeShipment = (shipper, extra = {}) =>
  Shipment.create({
    shipper: shipper.user._id,
    source: 'manual',
    goodsType: 'Tiles',
    weight: 800,
    vehicleRequired: 'mini_truck',
    pickup: place(MUMBAI, 'Mumbai'),
    drop: place(PUNE, 'Pune'),
    scheduledDate: new Date(),
    estimatedPrice: 5000,
    ...extra,
  });

const assign = (admin, shipmentId, body) => request(app).patch(`/api/shipments/${shipmentId}/assign`).set(admin.auth).send(body);

beforeEach(async () => {
  await Promise.all([Shipment.syncIndexes(), Vehicle.syncIndexes()]);
});

describe('only admins can use the admin queue', () => {
  it('refuses signed-out users and every other role', async () => {
    const shipper = await makeUser('shipper');
    const shipment = await makeShipment(shipper);
    const { truck, user: driverUser } = await makeDriverWithTruck(BANDRA);
    const payout = await Payout.create({ driver: driverUser._id, amount: 500 });
    const doc = await Document.create({ owner: driverUser._id, type: 'driving_license', fileUrl: '/x' });

    const routes = [
      ['get', '/api/admin/queue'],
      ['get', '/api/admin/review-queue'],
      ['get', `/api/admin/drivers/${driverUser._id}/review`],
      ['get', `/api/admin/vehicles/${truck._id}/review`],
      ['get', `/api/shipments/${shipment._id}/matches`],
      ['patch', `/api/shipments/${shipment._id}/assign`],
      ['patch', `/api/admin/payouts/${payout._id}`],
      ['patch', `/api/admin/documents/${doc._id}/review`],
      ['patch', `/api/admin/vehicles/${truck._id}/verify`],
      ['patch', `/api/admin/drivers/${driverUser._id}/verify`],
      ['get', '/api/admin/shipments?view=waiting&page=1'],
    ];
    for (const [method, url] of routes) {
      await request(app)[method](url).expect(401);
    }
    for (const role of ['buyer', 'shipper', 'driver', 'agency']) {
      const other = await makeUser(role);
      for (const [method, url] of routes) {
        await request(app)[method](url).set(other.auth).send({ vehicleId: String(truck._id), status: 'completed' }).expect(403);
      }
    }
    expect((await Shipment.findById(shipment._id)).status).toBe('requested');
    expect((await Payout.findById(payout._id)).status).toBe('pending');
  });
});

describe('work queue summary', () => {
  it('counts each queue and names its oldest item', async () => {
    const admin = await makeUser('admin');
    const shipper = await makeUser('shipper');
    const older = await makeShipment(shipper, { drop: place(PUNE, 'Pune'), needsAdmin: true, escalatedAt: new Date() });
    await Shipment.updateOne({ _id: older._id }, { $set: { createdAt: new Date(Date.now() - 3600e3) } });
    await makeShipment(shipper);
    await makeShipment(shipper, { status: 'delivered' });

    const { user: driverUser } = await makeDriverWithTruck(BANDRA);
    await Document.create({ owner: driverUser._id, type: 'driving_license', fileUrl: '/x' });
    const agency = await makeUser('agency');
    await Vehicle.create({ agency: agency.user._id, registrationNumber: 'MH03NEW001', type: 'tempo', capacityWeight: 2000 });
    await makeUser('driver', { isApproved: false, driverProfile: { licensePhoto: PHOTO } });
    await makeUser('driver', { isApproved: false }); // nothing sent yet: not in the queue
    await Payout.create({ driver: driverUser._id, amount: 700 });
    await Payout.create({ driver: driverUser._id, amount: 300, status: 'completed' });
    await Complaint.create({ user: shipper.user._id, subject: 'Late pickup', description: 'Driver came late' });

    const { body } = await request(app).get('/api/admin/queue').set(admin.auth).expect(200);
    const q = body.queue;
    expect(q.trucks.count).toBe(2);
    expect(q.trucks.needsAdmin).toBe(1);
    expect(String(q.trucks.oldest.id)).toBe(String(older._id));
    expect(q.review).toMatchObject({ count: 3, documents: 1, trucks: 1, drivers: 1 });
    expect(q.payouts).toMatchObject({ count: 1, amount: 700 });
    expect(q.complaints.count).toBe(1);
    expect(q.complaints.oldest.subject).toBe('Late pickup');
  });
});

describe('matching trucks for a job', () => {
  it('lists trucks with distance, capacity, driver and position, and leaves out busy ones', async () => {
    const admin = await makeUser('admin');
    const shipper = await makeUser('shipper');
    const shipment = await makeShipment(shipper);
    const free = await makeDriverWithTruck(BANDRA, { capacityWeight: 1500 });
    const busy = await makeDriverWithTruck(BANDRA);
    await makeShipment(shipper, { status: 'assigned', assignedDriver: busy.user._id, assignedVehicle: busy.truck._id });
    await Shipment.updateOne({ _id: shipment._id }, { $addToSet: { declinedBy: free.user._id } });

    const { body } = await request(app).get(`/api/shipments/${shipment._id}/matches`).set(admin.auth).expect(200);
    expect(body.diagnosis).toBeNull();
    expect(body.matches).toHaveLength(1);
    const [m] = body.matches;
    expect(String(m.vehicleId)).toBe(String(free.truck._id));
    expect(m.capacityWeight).toBe(1500);
    expect(m.distanceToPickupKm).toBeGreaterThan(0);
    expect(m.location).toEqual(BANDRA);
    expect(m.driver.name).toBe(free.user.name);
    expect(m.declined).toBe(true);
    expect(m).not.toHaveProperty('etaMinutes');
  });

  it('suggests only trucks that can really be assigned, without made-up ETAs, to admins only', async () => {
    const admin = await makeUser('admin');
    const shipper = await makeUser('shipper');
    const job = await makeShipment(shipper);
    const free = await makeDriverWithTruck(BANDRA);
    const busy = await makeDriverWithTruck(BANDRA);
    await makeShipment(shipper, { status: 'assigned', assignedDriver: busy.user._id, assignedVehicle: busy.truck._id });

    await request(app).get('/api/shipments/prebooking-suggestions').expect(401);
    await request(app).get('/api/shipments/prebooking-suggestions').set(shipper.auth).expect(403);
    await request(app).get('/api/shipments/prebooking-suggestions').set(free.auth).expect(403);

    const { body } = await request(app).get('/api/shipments/prebooking-suggestions').set(admin.auth).expect(200);
    expect(body.waitingTotal).toBe(1);
    expect(body.suggestions).toHaveLength(1);
    const [row] = body.suggestions;
    expect(String(row.shipment._id)).toBe(String(job._id));
    expect(row.idleMatches.map((m) => String(m.vehicleId))).toEqual([String(free.truck._id)]);
    expect(row.prebookMatches).toEqual([]);
    expect(row.idleMatches[0]).not.toHaveProperty('etaMinutes');
  });

  it('says why nothing matches', async () => {
    const admin = await makeUser('admin');
    const shipper = await makeUser('shipper');
    const why = async (s) => (await request(app).get(`/api/shipments/${s._id}/matches`).set(admin.auth).expect(200)).body.diagnosis;

    expect((await why(await makeShipment(shipper, { vehicleRequired: 'trailer' }))).reason).toBe('noTrucksOfType');
    await makeDriverWithTruck(NASHIK, { capacityWeight: 1000, available: false });
    expect((await why(await makeShipment(shipper, { weight: 1200 }))).reason).toBe('tooHeavy');
    expect((await why(await makeShipment(shipper))).reason).toBe('driversOffline');
    await makeDriverWithTruck(NASHIK, { capacityWeight: 1000 });
    const far = await why(await makeShipment(shipper));
    expect(far.reason).toBe('tooFar');
    expect(far.nearestKm).toBeGreaterThan(60);
  });
});

describe('assigning a truck', () => {
  it('assigns once: a driver who accepted first, or a second admin, gets a clear 409', async () => {
    const admin = await makeUser('admin');
    const admin2 = await makeUser('admin');
    const shipper = await makeUser('shipper');
    const a = await makeDriverWithTruck(BANDRA);
    const b = await makeDriverWithTruck(BANDRA);

    const shipment = await makeShipment(shipper);
    const results = await Promise.all([
      assign(admin, shipment._id, { vehicleId: String(a.truck._id) }),
      assign(admin2, shipment._id, { vehicleId: String(b.truck._id) }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const saved = await Shipment.findById(shipment._id);
    expect(saved.status).toBe('assigned');
    expect(saved.trackingHistory.filter((h) => h.status === 'assigned')).toHaveLength(1);

    // A driver claimed it before the admin clicked.
    const c = await makeDriverWithTruck(BANDRA);
    const d = await makeDriverWithTruck(BANDRA);
    const claimed = await makeShipment(shipper);
    await request(app).patch(`/api/shipments/${claimed._id}/claim`).set(c.auth).send({}).expect(200);
    const late = await assign(admin, claimed._id, { vehicleId: String(d.truck._id) }).expect(409);
    expect(late.body.message).toMatch(/already/i);
    expect(String((await Shipment.findById(claimed._id)).assignedDriver)).toBe(String(c.user._id));
  });

  it('gives one free driver only one of two jobs assigned at the same moment', async () => {
    const admin = await makeUser('admin');
    const admin2 = await makeUser('admin');
    const shipper = await makeUser('shipper');
    const d = await makeDriverWithTruck(BANDRA);
    const [s1, s2] = await Promise.all([makeShipment(shipper), makeShipment(shipper)]);

    const results = await Promise.all([
      assign(admin, s1._id, { vehicleId: String(d.truck._id) }),
      assign(admin2, s2._id, { vehicleId: String(d.truck._id) }),
    ]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await Shipment.countDocuments({ assignedDriver: d.user._id, status: 'assigned' })).toBe(1);
  });

  it('pre-books only a truck whose driver is already on a trip', async () => {
    const admin = await makeUser('admin');
    const shipper = await makeUser('shipper');
    const onTrip = await makeDriverWithTruck(BANDRA);
    const free = await makeDriverWithTruck(BANDRA);
    await makeShipment(shipper, { status: 'in_transit', assignedDriver: onTrip.user._id, assignedVehicle: onTrip.truck._id });

    const job = await makeShipment(shipper);
    const refused = await assign(admin, job._id, { vehicleId: String(onTrip.truck._id) }).expect(400);
    expect(refused.body.message).toMatch(/pre-booking/i);
    await assign(admin, job._id, { vehicleId: String(free.truck._id), prebook: true }).expect(400);

    const ok = await assign(admin, job._id, { vehicleId: String(onTrip.truck._id), prebook: true }).expect(200);
    expect(ok.body.shipment.isPrebooking).toBe(true);
    expect(ok.body.shipment.assignedVehicle.registrationNumber).toBe(onTrip.truck.registrationNumber);
  });
});

describe('reviewing documents, drivers and trucks', () => {
  it('needs a reason to reject a document, one at a time or in bulk', async () => {
    const admin = await makeUser('admin');
    const driver = await makeUser('driver');
    const doc = await Document.create({ owner: driver.user._id, type: 'driving_license', fileUrl: '/x' });
    const url = `/api/admin/documents/${doc._id}/review`;

    await request(app).patch(url).set(admin.auth).send({ status: 'rejected' }).expect(400);
    await request(app).patch(url).set(admin.auth).send({ status: 'rejected', rejectionReason: '  ' }).expect(400);
    await request(app)
      .patch('/api/admin/documents/bulk-review')
      .set(admin.auth)
      .send({ ids: [String(doc._id)], status: 'rejected' })
      .expect(400);
    expect((await Document.findById(doc._id)).status).toBe('pending');

    const res = await request(app).patch(url).set(admin.auth).send({ status: 'rejected', rejectionReason: 'Photo is blurred' }).expect(200);
    expect(res.body.document.rejectionReason).toBe('Photo is blurred');
  });

  it("rejects a driver with a reason, and they come back to the queue when they send new details", async () => {
    const admin = await makeUser('admin');
    const driver = await makeUser('driver', { isApproved: false, driverProfile: { licensePhoto: PHOTO, idProofPhoto: PHOTO } });
    const verify = (body) => request(app).patch(`/api/admin/drivers/${driver.user._id}/verify`).set(admin.auth).send(body);

    const detail = await request(app).get(`/api/admin/drivers/${driver.user._id}/review`).set(admin.auth).expect(200);
    expect(detail.body.driver.driverProfile.licensePhoto).toBe(PHOTO);
    const list = await request(app).get('/api/admin/drivers').set(admin.auth).expect(200);
    expect(JSON.stringify(list.body.drivers)).not.toContain(PHOTO);

    await verify({ isApproved: false }).expect(400);
    const rejected = await verify({ isApproved: false, reason: 'Licence photo is cut off' }).expect(200);
    expect(rejected.body.driver.driverProfile.reviewNote).toBe('Licence photo is cut off');
    const inQueue = async () =>
      (await request(app).get('/api/admin/review-queue').set(admin.auth).expect(200)).body.items.some(
        (i) => i.kind === 'driver' && String(i.id) === String(driver.user._id)
      );
    expect(await inQueue()).toBe(false);

    await request(app)
      .patch('/api/auth/complete-profile')
      .set(driver.auth)
      .send({ driverProfile: { licensePhoto: 'data:image/jpeg;base64,BBBB' } })
      .expect(200);
    expect(await inQueue()).toBe(true);

    await verify({ isApproved: true }).expect(200);
    expect((await User.findById(driver.user._id)).isApproved).toBe(true);
    expect(await inQueue()).toBe(false);
  });

  it('rejects a truck with a reason until its agency changes it', async () => {
    const admin = await makeUser('admin');
    const agency = await makeUser('agency');
    const truck = await Vehicle.create({
      agency: agency.user._id,
      registrationNumber: 'MH03REV001',
      type: 'mini_truck',
      capacityWeight: 1500,
      photos: [PHOTO],
      documents: { rcBook: PHOTO },
    });
    const queued = async () =>
      (await request(app).get('/api/admin/review-queue').set(admin.auth).expect(200)).body.items.some(
        (i) => i.kind === 'truck' && String(i.id) === String(truck._id)
      );

    const list = await request(app).get('/api/admin/vehicles').set(admin.auth).expect(200);
    expect(JSON.stringify(list.body.vehicles)).not.toContain(PHOTO);
    const detail = await request(app).get(`/api/admin/vehicles/${truck._id}/review`).set(admin.auth).expect(200);
    expect(detail.body.vehicle.documents.rcBook).toBe(PHOTO);

    expect(await queued()).toBe(true);
    await request(app).patch(`/api/admin/vehicles/${truck._id}/verify`).set(admin.auth).send({ isVerified: false }).expect(400);
    await request(app)
      .patch(`/api/admin/vehicles/${truck._id}/verify`)
      .set(admin.auth)
      .send({ isVerified: false, reason: 'RC does not match the number' })
      .expect(200);
    expect(await queued()).toBe(false);

    await request(app).patch(`/api/agency/trucks/${truck._id}`).set(agency.auth).send({ documents: { rcBook: 'data:image/jpeg;base64,CCCC' } }).expect(200);
    expect(await queued()).toBe(true);
  });

  it('only suspends drivers through the driver route', async () => {
    const admin = await makeUser('admin');
    const other = await makeUser('admin');
    await request(app).patch(`/api/admin/drivers/${other.user._id}/suspend`).set(admin.auth).send({ isSuspended: true }).expect(404);
    expect((await User.findById(other.user._id)).isSuspended).toBeFalsy();
  });
});

describe('payouts', () => {
  it('needs a reason to reject, and decides each payout once', async () => {
    const admin = await makeUser('admin');
    const admin2 = await makeUser('admin');
    const driver = await makeUser('driver', { isApproved: true });
    const payout = await Payout.create({ driver: driver.user._id, amount: 900 });
    const url = `/api/admin/payouts/${payout._id}`;

    await request(app).patch(url).set(admin.auth).send({ status: 'rejected' }).expect(400);
    const results = await Promise.all([
      request(app).patch(url).set(admin.auth).send({ status: 'completed' }),
      request(app).patch(url).set(admin2.auth).send({ status: 'rejected', notes: 'Bank details wrong' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('lists open requests oldest first and history newest first, or either order on request', async () => {
    const admin = await makeUser('admin');
    const driver = await makeUser('driver', { isApproved: true, name: 'Murugan Pay' });
    const [older, newer] = await Payout.create([
      { driver: driver.user._id, amount: 300 },
      { driver: driver.user._id, amount: 700 },
    ]);
    const done = await Payout.create({ driver: driver.user._id, amount: 500, status: 'completed' });
    const doneLater = await Payout.create({ driver: driver.user._id, amount: 600, status: 'completed' });
    // Set creation times directly so the order is certain.
    await Payout.collection.updateOne({ _id: older._id }, { $set: { createdAt: new Date('2026-01-01') } });
    await Payout.collection.updateOne({ _id: newer._id }, { $set: { createdAt: new Date('2026-01-02') } });
    await Payout.collection.updateOne({ _id: done._id }, { $set: { createdAt: new Date('2026-01-03') } });
    await Payout.collection.updateOne({ _id: doneLater._id }, { $set: { createdAt: new Date('2026-01-04') } });

    const ids = (res) => res.body.payouts.map((p) => String(p._id));
    const open = await request(app).get('/api/admin/payouts?status=open&page=1').set(admin.auth).expect(200);
    expect(ids(open)).toEqual([String(older._id), String(newer._id)]);
    const openNewest = await request(app).get('/api/admin/payouts?status=open&sort=newest&page=1').set(admin.auth).expect(200);
    expect(ids(openNewest)).toEqual([String(newer._id), String(older._id)]);

    const history = await request(app).get('/api/admin/payouts?status=completed&page=1').set(admin.auth).expect(200);
    expect(ids(history)).toEqual([String(doneLater._id), String(done._id)]);
    const historyOldest = await request(app).get('/api/admin/payouts?status=completed&sort=oldest&page=1').set(admin.auth).expect(200);
    expect(ids(historyOldest)).toEqual([String(done._id), String(doneLater._id)]);

    const byName = await request(app).get('/api/admin/payouts?q=murugan&page=1').set(admin.auth).expect(200);
    expect(byName.body.total).toBe(4);
    const nobody = await request(app).get('/api/admin/payouts?q=nobody&page=1').set(admin.auth).expect(200);
    expect(nobody.body.total).toBe(0);
  });
});

describe('live map', () => {
  it('gives admins truck positions and waiting pickups, and nobody else', async () => {
    const admin = await makeUser('admin');
    const shipper = await makeUser('shipper');
    const { user: driverUser } = await makeDriverWithTruck(BANDRA);
    await makeDriverWithTruck(null); // no position: left out
    await makeShipment(shipper);
    await makeShipment(shipper, { status: 'delivered' }); // not waiting: left out

    await request(app).get('/api/admin/fleet-density').expect(401);
    await request(app).get('/api/admin/fleet-density').set(shipper.auth).expect(403);
    await request(app).get('/api/admin/fleet-density').set({ Authorization: `Bearer ${generateToken(driverUser._id, 'driver')}` }).expect(403);

    const res = await request(app).get('/api/admin/fleet-density').set(admin.auth).expect(200);
    expect(res.body.trucks).toEqual([BANDRA]);
    expect(res.body.shipments).toEqual([MUMBAI]);
  });
});

describe('complaints', () => {
  it('lists every complaint for admins only, with just the details the list shows', async () => {
    const admin = await makeUser('admin');
    const shipper = await makeUser('shipper', { name: 'Anbu Exports' });
    const shipment = await makeShipment(shipper);
    const complaint = await Complaint.create({ user: shipper.user._id, shipment: shipment._id, subject: 'Late pickup', description: 'Driver came late' });

    await request(app).get('/api/complaints').expect(401);
    await request(app).get('/api/complaints').set(shipper.auth).expect(403);
    await request(app).put(`/api/complaints/${complaint._id}`).set(shipper.auth).send({ status: 'resolved' }).expect(403);

    const res = await request(app).get('/api/complaints').set(admin.auth).expect(200);
    expect(res.body.data).toHaveLength(1);
    const [row] = res.body.data;
    expect(row.user.name).toBe('Anbu Exports');
    expect(row.user.phone).toBe(shipper.user.phone);
    expect(row.user.password).toBeUndefined();
    expect(row.shipment.pickup.city).toBe('Mumbai');
    expect(row.shipment.drop.city).toBe('Pune');
    expect(row.shipment.goodsType).toBeUndefined();
    expect(row.shipment.estimatedPrice).toBeUndefined();

    await request(app).put(`/api/complaints/${complaint._id}`).set(admin.auth).send({ status: 'resolved', adminResponse: 'Spoke to the driver' }).expect(200);
    const saved = await Complaint.findById(complaint._id);
    expect(saved.status).toBe('resolved');
    expect(saved.adminResponse).toBe('Spoke to the driver');
  });
});

describe('admin lists', () => {
  it('pages and searches shipments, with the waiting queue first', async () => {
    const admin = await makeUser('admin');
    const shipper = await makeUser('shipper', { name: 'Kaveri Traders' });
    const other = await makeUser('shipper');
    await makeShipment(other);
    await makeShipment(shipper, { needsAdmin: true });
    await makeShipment(shipper, { status: 'delivered' });

    const page1 = await request(app).get('/api/admin/shipments?view=waiting&page=1&limit=1').set(admin.auth).expect(200);
    expect(page1.body.total).toBe(2);
    expect(page1.body.pages).toBe(2);
    expect(page1.body.shipments[0].needsAdmin).toBe(true);

    const found = await request(app).get('/api/admin/shipments?view=all&q=kaveri&page=1').set(admin.auth).expect(200);
    expect(found.body.total).toBe(2);
    expect(found.body.shipments.every((s) => s.shipper.name === 'Kaveri Traders')).toBe(true);
  });

  it('pages, searches and sorts drivers and trucks without sending their photos or documents', async () => {
    const admin = await makeUser('admin');
    const first = await makeDriverWithTruck(BANDRA);
    const second = await makeDriverWithTruck(BANDRA);
    // Set creation times directly so the sort order is certain.
    await Vehicle.collection.updateOne(
      { _id: first.truck._id },
      { $set: { photos: [PHOTO], 'documents.rcBook': PHOTO, createdAt: new Date('2026-01-01') } }
    );
    await Vehicle.collection.updateOne({ _id: second.truck._id }, { $set: { createdAt: new Date('2026-02-01') } });
    await User.updateOne(
      { _id: first.user._id },
      { $set: { name: 'Selvam Raj', 'driverProfile.licensePhoto': PHOTO, 'driverProfile.idProofPhoto': PHOTO } }
    );

    const oldest = await request(app).get('/api/admin/vehicles?page=1&limit=1&sort=oldest').set(admin.auth).expect(200);
    expect(oldest.body.total).toBe(2);
    expect(oldest.body.pages).toBe(2);
    expect(String(oldest.body.vehicles[0]._id)).toBe(String(first.truck._id));
    expect(oldest.body.vehicles[0].photos).toBeUndefined();
    expect(oldest.body.vehicles[0].documents).toBeUndefined();

    const newest = await request(app).get('/api/admin/vehicles?page=1&limit=1').set(admin.auth).expect(200);
    expect(String(newest.body.vehicles[0]._id)).toBe(String(second.truck._id));

    const byReg = await request(app).get(`/api/admin/vehicles?page=1&q=${second.truck.registrationNumber}`).set(admin.auth).expect(200);
    expect(byReg.body.total).toBe(1);
    expect(byReg.body.vehicles[0].registrationNumber).toBe(second.truck.registrationNumber);

    const drivers = await request(app).get('/api/admin/drivers?page=1&q=selvam').set(admin.auth).expect(200);
    expect(drivers.body.total).toBe(1);
    expect(drivers.body.drivers[0].password).toBeUndefined();
    expect(drivers.body.drivers[0].driverProfile.licensePhoto).toBeUndefined();
    expect(drivers.body.drivers[0].driverProfile.idProofPhoto).toBeUndefined();

    // One record at a time, the review routes do send the files.
    const review = await request(app).get(`/api/admin/drivers/${first.user._id}/review`).set(admin.auth).expect(200);
    expect(review.body.driver.driverProfile.licensePhoto).toBe(PHOTO);
    const truckReview = await request(app).get(`/api/admin/vehicles/${first.truck._id}/review`).set(admin.auth).expect(200);
    expect(truckReview.body.vehicle.photos).toEqual([PHOTO]);
    expect(truckReview.body.vehicle.documents.rcBook).toBe(PHOTO);
  });
});
