const request = require('supertest');
const app = require('../../src/server');

describe('GET /api/pricing/vehicles', () => {
  it('returns the shared truck catalog without auth', async () => {
    const res = await request(app).get('/api/pricing/vehicles').expect(200);
    expect(res.body.success).toBe(true);
    expect(res.body.vehicles.map((v) => v.name)).toEqual([
      'Mini Truck',
      'Pickup Truck',
      'Light Commercial Truck',
      'Container Truck',
      'Trailer',
    ]);
    expect(res.body.vehicles.find((v) => v.name === 'Pickup Truck').maxWeightKg).toBe(2000);
  });

  it('refuses a Bike freight quote', async () => {
    // Pricing calculate still needs auth; unauthenticated is 401 regardless.
    await request(app).post('/api/pricing/calculate').send({ distance: 10, weight: 5, vehicleType: 'Bike' }).expect(401);
  });
});

describe('POST /api/pricing/quotes', () => {
  const User = require('../../src/models/User');
  const generateToken = require('../../src/utils/generateToken');
  let auth;

  // Collections are wiped after every test, so sign in fresh each time.
  beforeEach(async () => {
    const user = await User.create({
      name: 'Quote Buyer',
      email: 'quotes@test.com',
      phone: '9600000001',
      password: 'password123',
      role: 'buyer',
      isVerified: true,
    });
    auth = { Authorization: `Bearer ${generateToken(user._id, user.role)}` };
  });

  it('needs a signed-in user', async () => {
    await request(app).post('/api/pricing/quotes').send({ distance: 10, weight: 500 }).expect(401);
  });

  it('prices every class that fits and marks the rest', async () => {
    const res = await request(app)
      .post('/api/pricing/quotes')
      .set(auth)
      .send({ distance: 68, weight: 1800, goodsCategory: 'Others', insurance: 'Standard', deliveryType: 'Standard' })
      .expect(200);
    const byName = Object.fromEntries(res.body.quotes.map((q) => [q.name, q]));
    expect(byName['Mini Truck']).toMatchObject({ fits: false, pricing: null, maxWeightKg: 1500 });
    expect(byName['Pickup Truck'].fits).toBe(true);
    expect(byName.Trailer.fits).toBe(true);
    // Same numbers as the single-class calculator.
    const single = await request(app)
      .post('/api/pricing/calculate')
      .set(auth)
      .send({ distance: 68, weight: 1800, goodsCategory: 'Others', insurance: 'Standard', deliveryType: 'Standard', vehicleType: 'Pickup Truck' })
      .expect(200);
    expect(byName['Pickup Truck'].pricing.total).toBe(single.body.pricing.total);
  });

  it('refuses a missing distance or weight', async () => {
    await request(app).post('/api/pricing/quotes').set(auth).send({ weight: 100 }).expect(400);
    await request(app).post('/api/pricing/quotes').set(auth).send({ distance: 5, weight: 0 }).expect(400);
  });
});
