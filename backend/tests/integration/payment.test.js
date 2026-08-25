const request = require('supertest');
const app = require('../../src/server');
const Order = require('../../src/models/Order');
const User = require('../../src/models/User');

jest.mock('razorpay', () => {
  return jest.fn().mockImplementation(() => ({
    orders: {
      create: jest.fn().mockResolvedValue({
        id: 'order_mock_12345',
        amount: 100000,
        currency: 'INR',
        receipt: 'receipt_123',
      }),
    },
  }));
});

describe('Payment Integration Tests', () => {
  let user, order;
  let token;

  beforeEach(async () => {
    user = await User.create({
      name: 'Buyer User',
      email: 'buyer@test.com',
      password: 'password123',
      role: 'buyer',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'buyer@test.com',
      password: 'password123',
    });
    token = loginRes.body.token;

    order = await Order.create({
      orderId: 'ORD12345',
      buyer: user._id,
      orderType: 'product',
      productTotal: 1000,
      productPaymentStatus: 'Pending',
      payment: { status: 'Pending' },
    });
  });

  describe('POST /api/payments/create-payment/:orderId', () => {
    it('should create a Razorpay order for an existing order', async () => {
      const res = await request(app)
        .post(`/api/payments/create-payment/${order._id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.razorpayOrder).toBeDefined();
      expect(res.body.razorpayOrder.id).toBe('order_mock_12345');

      const updatedOrder = await Order.findById(order._id);
      expect(updatedOrder.payment.razorpayOrderId).toBe('order_mock_12345');
    });

    it('should reject payment if the order belongs to another user', async () => {
      const otherUser = await User.create({
        name: 'Other User',
        email: 'other@test.com',
        password: 'password123',
        role: 'buyer',
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'other@test.com',
        password: 'password123',
      });
      const otherToken = loginRes.body.token;

      const res = await request(app)
        .post(`/api/payments/create-payment/${order._id}`)
        .set('Authorization', `Bearer ${otherToken}`);

      expect(res.statusCode).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/not authorized/i);
    });

    it('should reject payment if order is already paid', async () => {
      await Order.findByIdAndUpdate(order._id, { productPaymentStatus: 'Paid' });

      const res = await request(app)
        .post(`/api/payments/create-payment/${order._id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/already been paid/i);
    });
  });
});
