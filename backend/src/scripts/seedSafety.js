/**
 * Shared safety rails for the demo/workflow seed scripts.
 *
 * 1. assertSeedAllowed() refuses to run unless the operator explicitly opts
 *    in with ALLOW_SEED=true, and always refuses when NODE_ENV=production.
 *    It also prints the target database so nobody seeds the wrong cluster.
 *
 * 2. removeSeedData() deletes ONLY records that belong to the seed accounts
 *    (matched by their e-mail addresses). It never runs a collection-wide
 *    delete, so real users' products, orders, shipments, complaints and
 *    reviews are left alone.
 */
const mongoose = require('mongoose');

const assertSeedAllowed = (scriptName) => {
  if (process.env.NODE_ENV === 'production') {
    console.error(`${scriptName}: refusing to run with NODE_ENV=production.`);
    process.exit(1);
  }

  if (process.env.ALLOW_SEED !== 'true') {
    console.error(
      `${scriptName}: this script writes demo accounts and data into the database in MONGO_URI.\n` +
        'It only removes records owned by its own demo accounts, but it should still never be\n' +
        'pointed at a live database. Re-run with ALLOW_SEED=true against a local/dev database.\n' +
        '  PowerShell:  $env:ALLOW_SEED="true"; npm run seed:workflow\n' +
        '  bash:        ALLOW_SEED=true npm run seed:workflow'
    );
    process.exit(1);
  }
};

const describeTarget = () => {
  const { host, name } = mongoose.connection;
  return `${host || 'unknown-host'}/${name || 'unknown-db'}`;
};

/**
 * Remove the previous run's seed accounts and everything they own.
 * `models` is an object of the Mongoose models the script uses; any that
 * are omitted are simply skipped.
 */
const removeSeedData = async (emails, models, extra = {}) => {
  const { User, Vehicle, Product, Order, Shipment, Complaint, Review } = models;

  const seedUsers = await User.find({ email: { $in: emails } }).select('_id');
  const ids = seedUsers.map((u) => u._id);

  const deletions = [];

  if (ids.length > 0) {
    if (Product) deletions.push(Product.deleteMany({ shipper: { $in: ids } }));
    if (Order) {
      deletions.push(Order.deleteMany({ $or: [{ buyer: { $in: ids } }, { shipper: { $in: ids } }] }));
    }
    if (Shipment) {
      deletions.push(
        Shipment.deleteMany({ $or: [{ shipper: { $in: ids } }, { assignedDriver: { $in: ids } }] })
      );
    }
    if (Complaint) deletions.push(Complaint.deleteMany({ user: { $in: ids } }));
    if (Review) {
      deletions.push(Review.deleteMany({ $or: [{ reviewer: { $in: ids } }, { reviewee: { $in: ids } }] }));
    }
    if (Vehicle) {
      deletions.push(Vehicle.deleteMany({ $or: [{ driver: { $in: ids } }, { agency: { $in: ids } }] }));
    }
  }

  // Seed vehicles are also matched by their fixed registration numbers, but
  // only when they are not attached to a real (non-seed) account.
  if (Vehicle && extra.vehicleRegistrationNumbers?.length) {
    const realOwners = await User.find({ email: { $nin: emails } }).select('_id');
    const realIds = realOwners.map((u) => u._id);
    deletions.push(
      Vehicle.deleteMany({
        registrationNumber: { $in: extra.vehicleRegistrationNumbers },
        driver: { $nin: realIds },
        agency: { $nin: realIds },
      })
    );
  }

  await Promise.all(deletions);
  await User.deleteMany({ _id: { $in: ids } });

  return ids.length;
};

/**
 * Orders require a unique orderId and an orderType. Product seed orders
 * previously omitted both, which made Order.create() throw.
 */
let seedOrderCounter = 0;
const nextSeedOrderId = (prefix = 'SEED') => {
  seedOrderCounter += 1;
  return `${prefix}-${Date.now()}-${seedOrderCounter}`;
};

module.exports = { assertSeedAllowed, describeTarget, removeSeedData, nextSeedOrderId };
