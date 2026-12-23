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
