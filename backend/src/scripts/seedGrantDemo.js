/**
 * Grant-demo seed script: creates clean, realistic Indian corridor demo data
 * (Chennai -> Bengaluru) for Buyer, Shipper, Driver, and Agency roles.
 *
 * Usage (from backend/):
 *   node src/scripts/seedGrantDemo.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { assertSeedAllowed } = require('./seedSafety');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Shipment = require('../models/Shipment');

const DEMO_PASSWORD = process.env.GRANT_DEMO_PASSWORD || 'GrantDemo@2026';
const DEMO_EMAILS = [
  'buyer.grant@demo.cargozents.test',
  'shipper.grant@demo.cargozents.test',
  'driver.grant@demo.cargozents.test',
  'agency.grant@demo.cargozents.test',
];
const DEMO_REG = 'TN09CZ4512';

// GeoJSON [lng, lat]
const CHENNAI = [80.2707, 13.0827];
const BENGALURU = [77.5946, 12.9716];
const VELLORE_NH48 = [79.1325, 12.9165];

async function seed() {
  assertSeedAllowed('seedGrantDemo.js');
  await connectDB();

  const oldUsers = await User.find({ email: { $in: DEMO_EMAILS } }, '_id');
  const oldIds = oldUsers.map((u) => u._id);
  if (oldIds.length) {
    await Order.deleteMany({ $or: [{ buyer: { $in: oldIds } }, { shipper: { $in: oldIds } }] });
    await Shipment.deleteMany({ $or: [{ shipper: { $in: oldIds } }, { assignedDriver: { $in: oldIds } }] });
    await Product.deleteMany({ shipper: { $in: oldIds } });
  }
  await Vehicle.deleteMany({ registrationNumber: DEMO_REG });
  await User.deleteMany({ email: { $in: DEMO_EMAILS } });

  const agency = await User.create({
    name: 'Southern Freight Carriers',
    email: 'agency.grant@demo.cargozents.test',
    phone: '9000000101',
    password: DEMO_PASSWORD,
    role: 'agency',
    isVerified: true,
    isApproved: true,
    agencyProfile: {
      companyName: 'Southern Freight Carriers Pvt Ltd',
      fleetSize: 4,
    },
  });

  const shipper = await User.create({
    name: 'Kaveri Builders',
    email: 'shipper.grant@demo.cargozents.test',
    phone: '9000000102',
    password: DEMO_PASSWORD,
    role: 'shipper',
    shipperMode: 'both',
    isVerified: true,
    isApproved: true,
  });

  const driver = await User.create({
    name: 'Suresh Babu',
    email: 'driver.grant@demo.cargozents.test',
    phone: '9000000103',
    password: DEMO_PASSWORD,
    role: 'driver',
    isVerified: true,
    isApproved: true,
    driverProfile: {
      agency: agency._id,
      isAvailable: false,
      rating: 4.8,
      reviewsCount: 14,
      currentLocation: { type: 'Point', coordinates: VELLORE_NH48 },
      locationUpdatedAt: new Date(),
    },
  });

  const buyer = await User.create({
    name: 'Arjun Menon',
    email: 'buyer.grant@demo.cargozents.test',
    phone: '9000000104',
    password: DEMO_PASSWORD,
    role: 'buyer',
    isVerified: true,
    isApproved: true,
  });

  const vehicle = await Vehicle.create({
    driver: driver._id,
    agency: agency._id,
    registrationNumber: DEMO_REG,
    type: 'mini_truck',
    capacityWeight: 2500,
    capacityVolume: 18,
    isVerified: true,
    isActive: true,
    isSharingLocation: true,
    currentLocation: { type: 'Point', coordinates: VELLORE_NH48 },
    locationUpdatedAt: new Date(),
    homeBaseLocation: { type: 'Point', coordinates: CHENNAI },
  });

  const product = await Product.create({
    shipper: shipper._id,
    name: 'M-Sand (Manufactured Sand)',
    description: 'Double-washed crushed stone M-Sand for concrete and masonry work.',
    category: 'Construction',
    price: 1450,
    unit: 'ton',
    stock: 200,
    weightPerUnit: 1000,
    images: ['/products/m-sand.jpg'],
    isActive: true,
  });

  const activeOrder = await Order.create({
    orderId: 'CZ-GRANT-ORD-001',
    orderType: 'product',
    buyer: buyer._id,
    shipper: shipper._id,
    items: [
      {
        product: product._id,
        name: product.name,
        quantity: 2,
        priceAtPurchase: product.price,
        weightPerUnit: product.weightPerUnit,
      },
    ],
    productTotal: 2900,
    totalWeight: 2000,
    deliveryAddress: {
      line1: '18 Peenya Industrial Area',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560058',
      coordinates: BENGALURU,
    },
    receiverName: 'Deccan Infrastructure',
    receiverPhone: '9000000199',
    status: 'out_for_delivery',
    driver: driver._id,
    vehicle: {
      registrationNumber: DEMO_REG,
      type: vehicle.type,
      capacityWeight: vehicle.capacityWeight,
    },
    paymentMethod: 'razorpay',
    paymentStatus: 'paid',
  });

  const shipment = await Shipment.create({
    order: activeOrder._id,
    shipper: shipper._id,
    source: 'order',
    goodsType: 'M-Sand (Construction Aggregate)',
    weight: 2000,
    vehicleRequired: 'mini_truck',
    pickup: {
      address: '42 Sriperumbudur Industrial Corridor',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '602105',
      location: { type: 'Point', coordinates: CHENNAI },
    },
    drop: {
      address: '18 Peenya Industrial Area',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560058',
      location: { type: 'Point', coordinates: BENGALURU },
    },
    scheduledDate: new Date(Date.now() + 3 * 60 * 60 * 1000),
    estimatedDistanceKm: 346,
    estimatedPrice: 8450,
    finalPrice: 8450,
    status: 'in_transit',
    assignedDriver: driver._id,
    assignedVehicle: vehicle._id,
    assignedAgency: agency._id,
    trackingNumber: 'CZ-GRANT-1001',
    trackingLink: '/buyer/orders/' + activeOrder._id + '/track',
  });

  activeOrder.shipment = shipment._id;
  await activeOrder.save();

  // Secondary completed order for rich order management history
  await Order.create({
    orderId: 'CZ-GRANT-ORD-002',
    orderType: 'product',
    buyer: buyer._id,
    shipper: shipper._id,
    items: [
      {
        product: product._id,
        name: 'Portland Cement (50kg)',
        quantity: 20,
        priceAtPurchase: 395,
        weightPerUnit: 50,
      },
    ],
    productTotal: 7900,
    totalWeight: 1000,
    deliveryAddress: {
      line1: '45 Hosur Road, Electronic City',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560100',
      coordinates: BENGALURU,
    },
    receiverName: 'Deccan Infrastructure',
    receiverPhone: '9000000199',
    status: 'delivered',
    paymentMethod: 'razorpay',
    paymentStatus: 'paid',
  });

  console.log('Grant demo seed complete:');
  console.log('  Agency :', agency.email);
  console.log('  Shipper:', shipper.email);
  console.log('  Driver :', driver.email);
  console.log('  Buyer  :', buyer.email);
  console.log('  Order  :', activeOrder._id.toString());
  console.log('  Shipmt :', shipment._id.toString());

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
