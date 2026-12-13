const request = require('supertest');
const app = require('../../src/server');
const User = require('../../src/models/User');
const Order = require('../../src/models/Order');
const generateToken = require('../../src/utils/generateToken');

let n = 0;
const makeUser = async (role) => {
  n += 1;
  const user = await User.create({
    name: `${role} ${n}`,
    email: `u${n}@test.com`,
    phone: `98765${String(n).padStart(5, '0')}`,
    password: 'password123',
    role,
    isVerified: true,
  });
  return { user, auth: { Authorization: `Bearer ${generateToken(user._id, user.role)}` } };
};

describe('Access control and input safety', () => {
  it('ignores role and flags on profile update', async () => {
    const { user, auth } = await makeUser('buyer');
    await request(app)
      .post('/api/users/profile')
      .set(auth)
      .send({ name: 'New Name', role: 'admin', isApproved: true })
      .expect(200);

    const saved = await User.findById(user._id);
    expect(saved.name).toBe('New Name');
    expect(saved.role).toBe('buyer');
    expect(saved.isApproved).toBe(false);
  });

  it('blocks strangers from assigning drivers or reading OTPs', async () => {
    const buyer = await makeUser('buyer');
    const stranger = await makeUser('buyer');
    const otherShipper = await makeUser('shipper');
    const order = await Order.create({ orderId: 'ORD1', buyer: buyer.user._id });

    await request(app).post(`/api/orders/${order._id}/generate-otp`).set(stranger.auth).expect(403);
    await request(app).post(`/api/orders/${order._id}/generate-otp`).set(buyer.auth).expect(200);
    await request(app)
      .patch(`/api/orders/${order._id}/assign-driver`)
      .set(otherShipper.auth)
      .send({ driverId: stranger.user._id })
      .expect(403);
  });

  it('accepts regex characters in admin search', async () => {
    const { auth } = await makeUser('admin');
    await request(app).get('/api/admin/users?search=%5B(').set(auth).expect(200);
    await request(app).get('/api/shipment-analytics?search=%5B(').set(auth);
  });

  it('registers the invoice route', async () => {
    const buyer = await makeUser('buyer');
    const order = await Order.create({ orderId: 'ORD2', buyer: buyer.user._id });
    const res = await request(app).get(`/api/orders/${order._id}/invoice`).set(buyer.auth);
    expect(res.body.message).toMatch(/No invoice/);
  });

  it('saves contact messages', async () => {
    await request(app)
      .post('/api/support/contact')
      .send({ name: 'A', email: 'a@b.com', message: 'Hello' })
      .expect(201);
  });

  it('saves admin settings and closes registration', async () => {
    const { auth } = await makeUser('admin');
    await request(app).put('/api/admin/settings').set(auth).send({ platform: { newRegistrations: false } }).expect(200);
    const res = await request(app).get('/api/admin/settings').set(auth).expect(200);
    expect(res.body.settings.platform.newRegistrations).toBe(false);
    await request(app).post('/api/auth/register').send({}).expect(403);
  });

  it('returns the saved user from PATCH /auth/me', async () => {
    const { auth } = await makeUser('driver');
    const res = await request(app).patch('/api/auth/me').set(auth).send({ name: 'Renamed' }).expect(200);
    expect(res.body.user.name).toBe('Renamed');
  });
});
