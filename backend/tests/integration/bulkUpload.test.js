/**
 * Shipper bulk CSV upload: every row is checked, a preview (dryRun) creates
 * nothing, and only shippers may use it.
 */
const request = require('supertest');
const app = require('../../src/server');
const User = require('../../src/models/User');
const Shipment = require('../../src/models/Shipment');
const generateToken = require('../../src/utils/generateToken');
const { validateBulkRow, parseDate, resolveVehicleClass } = require('../../src/utils/bulkShipmentRow');

let n = 0;
const makeUser = async (role, extra = {}) => {
  n += 1;
  const user = await User.create({
    name: `${role} ${n}`,
    email: `bulk${n}@test.com`,
    phone: `94${String(n).padStart(8, '0')}`,
    password: 'password123',
    role,
    isVerified: true,
    ...extra,
  });
  return { user, auth: { Authorization: `Bearer ${generateToken(user._id, user.role)}` } };
};

const goodRow = (extra = {}) => ({
  goodsType: 'Cement bags',
  weight: '1200',
  vehicleRequired: 'Mini Truck',
  scheduledDate: '2099-01-15',
  scheduledTime: '09:30',
  pickupAddress: 'Plot 4, MIDC, Andheri East',
  pickupCity: 'Mumbai',
  pickupState: 'Maharashtra',
  pickupPincode: '400093',
  pickupLat: '19.1136',
  pickupLng: '72.8697',
  dropAddress: 'Hinjewadi Phase 1',
  dropCity: 'Pune',
  dropState: 'Maharashtra',
  dropPincode: '411057',
  dropLat: '18.5913',
  dropLng: '73.7389',
  dropContactName: 'Ravi',
  dropContactPhone: '+91 98765 43210',
  ...extra,
});

const fieldsOf = (row) => row.errors.map((e) => e.field);

describe('bulk row checks', () => {
  it('accepts a complete row and maps the truck name to its type', () => {
    const { errors, value } = validateBulkRow(goodRow(), { today: '2027-01-01' });
    expect(errors).toEqual([]);
    expect(value.vehicleRequired).toBe('mini_truck');
    expect(value.pickup.location.coordinates).toEqual([72.8697, 19.1136]);
    expect(value.drop.contactPhone).toBe('9876543210');
  });

  it('reports each problem against its column', () => {
    const { errors } = validateBulkRow(
      goodRow({ weight: '2500', pickupPincode: '4000', dropLat: '', scheduledDate: '2026-12-01', scheduledTime: '9.30' }),
      { today: '2027-01-01' }
    );
    const by = Object.fromEntries(errors.map((e) => [e.field, e.code]));
    expect(by).toMatchObject({
      weight: 'overLimit',
      pickupPincode: 'badPincode',
      dropLat: 'missingLocation',
      scheduledDate: 'pastDate',
      scheduledTime: 'badTime',
    });
  });

  it('refuses 0,0 coordinates instead of pricing from the middle of the ocean', () => {
    const { errors } = validateBulkRow(goodRow({ pickupLat: '0', pickupLng: '0' }), { today: '2027-01-01' });
    expect(errors.find((e) => e.field === 'pickupLat').code).toBe('badLocation');
  });

  it('understands Indian date order and rejects impossible dates', () => {
    expect(parseDate('31-01-2027')).toBe('2027-01-31');
    expect(parseDate('31/01/2027')).toBe('2027-01-31');
    expect(parseDate('2027-02-31')).toBeNull();
    expect(parseDate('tomorrow')).toBeNull();
  });

  it('knows only the freight catalog trucks', () => {
    expect(resolveVehicleClass('pickup truck').vehicleType).toBe('tempo');
    expect(resolveVehicleClass('open_body').name).toBe('Light Commercial Truck');
    expect(resolveVehicleClass('Bike')).toBeNull();
  });
});

describe('POST /api/shipments/bulk', () => {
  it('needs a signed-in user', async () => {
    await request(app).post('/api/shipments/bulk').send({ rows: [goodRow()] }).expect(401);
  });

  it.each(['buyer', 'driver', 'agency'])('refuses a %s', async (role) => {
    const other = await makeUser(role);
    await request(app).post('/api/shipments/bulk').set(other.auth).send({ rows: [goodRow()] }).expect(403);
    expect(await Shipment.countDocuments()).toBe(0);
  });

  it('previews prices and problems without creating anything', async () => {
    const shipper = await makeUser('shipper');
    const res = await request(app)
      .post('/api/shipments/bulk')
      .set(shipper.auth)
      .send({ dryRun: true, rows: [goodRow(), goodRow({ vehicleRequired: 'Bike' })] })
      .expect(200);

    expect(res.body.dryRun).toBe(true);
    expect(res.body.summary).toMatchObject({ total: 2, valid: 1, invalid: 1 });
    expect(res.body.rows[0].ok).toBe(true);
    expect(res.body.rows[0].estimatedPrice).toBeGreaterThan(0);
    expect(fieldsOf(res.body.rows[1])).toContain('vehicleRequired');
    expect(await Shipment.countDocuments()).toBe(0);
  });

  it('posts the valid rows for this shipper and reports the rest', async () => {
    const shipper = await makeUser('shipper');
    const res = await request(app)
      .post('/api/shipments/bulk')
      .set(shipper.auth)
      .send({ rows: [goodRow(), goodRow({ goodsType: '' })] })
      .expect(201);

    expect(res.body.summary).toMatchObject({ total: 2, valid: 1, invalid: 1 });
    expect(res.body.rows[1]).toMatchObject({ row: 2, ok: false });
    const saved = await Shipment.find();
    expect(saved).toHaveLength(1);
    expect(String(saved[0].shipper)).toBe(String(shipper.user._id));
    expect(saved[0].drop.contactName).toBe('Ravi');
    expect(String(saved[0]._id)).toBe(String(res.body.rows[0].id));
  });

  it('rejects an empty or oversized upload', async () => {
    const shipper = await makeUser('shipper');
    await request(app).post('/api/shipments/bulk').set(shipper.auth).send({ rows: [] }).expect(400);
    const rows = Array.from({ length: 501 }, () => goodRow());
    await request(app).post('/api/shipments/bulk').set(shipper.auth).send({ rows, dryRun: true }).expect(400);
  });

  it("does not let a shipper track another shipper's bulk shipment", async () => {
    const owner = await makeUser('shipper');
    const stranger = await makeUser('shipper');
    const res = await request(app).post('/api/shipments/bulk').set(owner.auth).send({ rows: [goodRow()] }).expect(201);
    const id = res.body.rows[0].id;

    await request(app).get(`/api/shipments/${id}/track`).set(stranger.auth).expect(403);
    const mine = await request(app).get(`/api/shipments/${id}/track`).set(owner.auth).expect(200);
    expect(mine.body.tracking.needsAdmin).toBe(false);
    const list = await request(app).get('/api/shipments/mine').set(stranger.auth).expect(200);
    expect(list.body.shipments).toHaveLength(0);
  });
});
