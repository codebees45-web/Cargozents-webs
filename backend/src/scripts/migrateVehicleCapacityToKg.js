/**
 * One-off migration: Vehicle.capacityWeight is now always KILOGRAMS.
 *
 * Agency trucks used to be saved in tons (e.g. 10 for a 10-ton truck), so
 * they never matched shipments, whose weight is in kg. Any vehicle with a
 * capacity below 100 can only have been entered in tons, and is converted
 * (x1000). Driver-registered vehicles were already in kg and are untouched
 * unless they, too, hold a ton-sized value.
 *
 * USAGE (from the backend/ folder):
 *   node src/scripts/migrateVehicleCapacityToKg.js           # dry run, lists changes
 *   node src/scripts/migrateVehicleCapacityToKg.js --apply   # writes the changes
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Vehicle = require('../models/Vehicle');

const TON_THRESHOLD = 100;

const run = async () => {
  const apply = process.argv.includes('--apply');
  await connectDB();
  console.log(`Connected to ${mongoose.connection.host}/${mongoose.connection.name}`);

  const vehicles = await Vehicle.find({ capacityWeight: { $lt: TON_THRESHOLD } }).select(
    'registrationNumber capacityWeight agency driver'
  );

  if (vehicles.length === 0) {
    console.log('No vehicles need converting.');
  }

  for (const v of vehicles) {
    const kg = Math.round(v.capacityWeight * 1000);
    console.log(
      `${v.registrationNumber}: ${v.capacityWeight} -> ${kg} kg (${v.agency ? 'agency' : 'driver'} vehicle)`
    );
    if (apply) {
      // updateOne skips the schema's min validator on the old value.
      await Vehicle.updateOne({ _id: v._id }, { $set: { capacityWeight: kg } });
    }
  }

  console.log(apply ? `Converted ${vehicles.length} vehicle(s).` : 'Dry run only. Re-run with --apply to save.');
  await mongoose.disconnect();
};

run().catch(async (err) => {
  console.error('Migration failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
