const request = require('supertest');
const app = require('../../src/server');
const User = require('../../src/models/User');

describe('Auth Integration Tests', () => {
  const testUser = {
    name: 'Test User',
    email: 'testauth@example.com',
    password: 'password123',
    phone: '9876543210',
    role: 'shipper',
    shipperMode: 'catalog',
  };

  describe('POST /api/auth/register', () => {
    it('should register a new user successfully', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send(testUser);

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.userId).toBeDefined();
      const saved = await User.findOne({ email: testUser.email });
      expect(saved).not.toBeNull();
    });

    it('should reject registration if email is already in use', async () => {
      await User.create(testUser);
      const res = await request(app)
        .post('/api/auth/register')
        .send(testUser);

      expect(res.statusCode).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Email or phone already registered/i);
    });
  });

  it('should not allow self-registration as admin', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...testUser, role: 'admin' });

    expect(res.statusCode).toBe(400);
  });

  describe('POST /api/auth/login', () => {
    it('should login an existing user successfully and return token', async () => {
      // First ensure the user is registered (if tests run out of order)
      await User.create({ ...testUser, isVerified: true });

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
    });

    it('should reject login with wrong password', async () => {
      await User.create({ ...testUser, isVerified: true });

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: 'wrongpassword',
        });

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Invalid email or password/i);
    });
  });
});
