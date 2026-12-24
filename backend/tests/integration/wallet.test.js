/**
 * Driver wallet: only trips the customer has paid for can be withdrawn,
 * the driver's share leaves out GST and the platform commission, and the
 * commission must be set before anything can be withdrawn. Admins record a
 * shipper's payment; nobody else can.
 */
const request = require('supertest');
const app = require('../../src/server');
const User = require('../../src/models/User');
const Order = require('../../src/models/Order');
const Shipment = require('../../src/models/Shipment');
const Payout = require('../../src/models/Payout');
const generateToken = require('../../src/utils/generateToken');
const { buildFreightShipment, syncOrderFromShipment } = require('../../src/utils/tripSync');
const { issueCodes } = require('../../src/utils/tripCodes');

let n = 0;
const makeUser = async (role, extra = {}) => {
  n += 1;
  const user = await User.create({
    name: `${role} ${n}`,
    email: `wal${n}@test.com`,
    phone: `92${String(n).padStart(8, '0')}`,
    password: 'password123',
    role,
    isVerified: true,
    ...extra,
  });
  return { user, auth: { Authorization: `Bearer ${generateToken(user._id, user.role)}` } };
};

const place = (city, coords) => ({ address: `${city} depot`, city, state: 'MH', pincode: '400001', location: { type: 'Point', coordinates: coords } });
const MUMBAI = [72.87, 19.07];
const PUNE = [73.85, 18.52];

const orderFields = (buyer, extra = {}) => ({
  buyer: buyer.user._id,
  orderType: 'shipment',
  goods: { name: 'Rice bags', category: 'Food Grains', weight: 800 },
  vehicle: { name: 'Mini Truck' },
  pickup: { address: 'Andheri', city: 'Mumbai', state: 'Maharashtra', pincode: '400069', latitude: 19.11, longitude: 72.87 },
  delivery: { address: 'Hinjewadi', city: 'Pune', state: 'Maharashtra', pincode: '411057', latitude: 18.59, longitude: 73.74 },
  pricing: { totalAmount: 5250, gst: 250 },
  tracking: { currentStatus: 'Delivered' },
  ...extra,
});

// A delivered buyer freight trip: ₹5,250 including ₹250 GST.
const freightTrip = async (buyer, driver, { paid }) => {
  n += 1;
  const order = await Order.create(
    orderFields(buyer, { orderId: `WAL-${n}`, payment: { status: paid ? 'paid' : 'pending' } })
  );
  return Shipment.create({ ...buildFreightShipment(order), assignedDriver: driver.user._id, status: 'delivered' });
};

// A delivered shipper trip at ₹2,000 (shipper prices carry no GST).
const shipperTrip = (shipper, driver, extra = {}) =>
  Shipment.create({
    shipper: shipper.user._id,
    assignedDriver: driver.user._id,
    source: 'manual',
    goodsType: 'Tiles',
    weight: 500,
    vehicleRequired: 'mini_truck',
    pickup: place('Mumbai', MUMBAI),
    drop: place('Pune', PUNE),
    scheduledDate: new Date(),
    finalPrice: 2000,
    status: 'delivered',
    ...extra,
  });

const wallet = (driver) => request(app).get('/api/drivers/wallet').set(driver.auth);
const withdraw = (driver, amount) => request(app).post('/api/drivers/wallet/withdraw').set(driver.auth).send({ amount });
const markPaid = (who, id) => request(app).patch(`/api/admin/shipments/${id}/payment`).set(who?.auth || {});

const savedRate = process.env.PLATFORM_COMMISSION_PERCENT;
afterEach(() => {
  if (savedRate === undefined) delete process.env.PLATFORM_COMMISSION_PERCENT;
  else process.env.PLATFORM_COMMISSION_PERCENT = savedRate;
});

describe('driver wallet', () => {
  it('shows no amounts and refuses withdrawals until the commission is set', async () => {
    delete process.env.PLATFORM_COMMISSION_PERCENT;
    const [buyer, driver] = [await makeUser('buyer'), await makeUser('driver')];
    await freightTrip(buyer, driver, { paid: true });

    const res = await wallet(driver);
    expect(res.status).toBe(200);
    expect(res.body.wallet).toMatchObject({ ratesSet: false, commissionPercent: null, availableBalance: null, totalEarnings: null });

    const out = await withdraw(driver, 100);
    expect(out.status).toBe(503);
    expect(await Payout.countDocuments()).toBe(0);
  });

  it('counts only paid trips, at the price minus GST and commission', async () => {
    process.env.PLATFORM_COMMISSION_PERCENT = '10';
    const [buyer, shipper, driver] = [await makeUser('buyer'), await makeUser('shipper'), await makeUser('driver')];
    await freightTrip(buyer, driver, { paid: false });
    await shipperTrip(shipper, driver);

    let res = await wallet(driver);
    expect(res.body.wallet).toMatchObject({
      ratesSet: true,
      commissionPercent: 10,
      availableBalance: 0,
      totalEarnings: 0,
      waitingTrips: 2,
      // (5,250 - 250 GST) - 10% = 4,500, plus 2,000 - 10% = 1,800
      waitingForPayment: 6300,
    });
    expect(res.body.wallet.transactions.every((tx) => tx.paid === false)).toBe(true);
    expect((await withdraw(driver, 100)).status).toBe(400);

    await freightTrip(buyer, driver, { paid: true });
    res = await wallet(driver);
    expect(res.body.wallet).toMatchObject({ availableBalance: 4500, totalEarnings: 4500, waitingForPayment: 6300, waitingTrips: 2 });
    const paidTx = res.body.wallet.transactions.find((tx) => tx.paid);
    expect(paidTx).toMatchObject({ price: 5250, gst: 250, commission: 500, amount: 4500 });

    expect((await withdraw(driver, 4600)).status).toBe(400);
    expect((await withdraw(driver, 4500)).status).toBe(201);
    expect((await withdraw(driver, 100)).status).toBe(400);
  });
});

describe('recording a shipper payment', () => {
  it('lets only admins mark a shipper trip paid, which makes it withdrawable', async () => {
    process.env.PLATFORM_COMMISSION_PERCENT = '10';
    const [admin, shipper, driver] = [await makeUser('admin'), await makeUser('shipper'), await makeUser('driver')];
    const trip = await shipperTrip(shipper, driver);

    expect((await markPaid(null, trip._id)).status).toBe(401);
    for (const who of [shipper, driver, await makeUser('buyer'), await makeUser('agency')]) {
      expect((await markPaid(who, trip._id)).status).toBe(403);
    }
    expect((await Shipment.findById(trip._id)).deliveryPaymentStatus).toBe('pending');

    const ok = await markPaid(admin, trip._id);
    expect(ok.status).toBe(200);
    const saved = await Shipment.findById(trip._id);
    expect(saved.deliveryPaymentStatus).toBe('paid');
    expect(String(saved.deliveryPaymentMarkedBy)).toBe(String(admin.user._id));
    expect((await markPaid(admin, trip._id)).body.alreadyPaid).toBe(true);

    expect((await wallet(driver)).body.wallet.availableBalance).toBe(1800);
    expect((await withdraw(driver, 1800)).status).toBe(201);
  });

  it('refuses freight bookings, cancelled trips and unknown ids', async () => {
    const [admin, buyer, shipper, driver] = [await makeUser('admin'), await makeUser('buyer'), await makeUser('shipper'), await makeUser('driver')];
    const freight = await freightTrip(buyer, driver, { paid: false });
    const cancelled = await shipperTrip(shipper, driver, { status: 'cancelled' });

    expect((await markPaid(admin, freight._id)).status).toBe(400);
    expect((await markPaid(admin, cancelled._id)).status).toBe(400);
    expect((await markPaid(admin, '0123456789abcdef01234567')).status).toBe(404);
    expect((await markPaid(admin, 'nope')).status).toBe(404);
  });
});

describe('freight trips', () => {
  it('name the goods as the customer did, keeping the category as detail', async () => {
    const buyer = await makeUser('buyer');
    const order = await Order.create(orderFields(buyer, { orderId: 'WAL-GOODS' }));
    const trip = buildFreightShipment(order);
    expect(trip.goodsType).toBe('Rice bags');
    expect(trip.goodsCategory).toBe('Food Grains');

    const unnamed = buildFreightShipment({ ...order.toObject(), goods: { category: 'Furniture', weight: 300 } });
    expect(unnamed.goodsType).toBe('Furniture');
    expect(unnamed.goodsCategory).toBeUndefined();
  });

  it("announce a status change to the order's room without any codes", async () => {
    const [buyer, driver] = [await makeUser('buyer'), await makeUser('driver')];
    const order = await Order.create(orderFields(buyer, { orderId: 'WAL-SOCKET', tracking: { currentStatus: 'Submitted' } }));
    const trip = await Shipment.create({
      ...buildFreightShipment(order),
      assignedDriver: driver.user._id,
      status: 'accepted',
      codes: issueCodes(driver.user._id),
    });

    const emit = jest.fn();
    const io = { to: jest.fn(() => ({ emit })) };
    await syncOrderFromShipment(trip, { io });

    expect(io.to).toHaveBeenCalledWith(String(order._id));
    expect(emit).toHaveBeenCalledWith('status-update', { bookingId: order._id, status: 'Driver Accepted' });
    expect(JSON.stringify(emit.mock.calls)).not.toMatch(/codes|cipher|pickup|delivery/);
  });
});
