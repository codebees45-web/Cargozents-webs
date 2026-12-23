/**
 * One-off migration: give open freight bookings a trip (Shipment).
 *
 * Freight bookings used to stay as bare Orders that no driver could see.
 * New bookings get a shipment automatically. This script does the same
 * for existing bookings that are still waiting for a driver
 * (Draft / Submitted / Admin Review / Approved) and have no shipment yet.
 *
 * Old bookings only stored a free-text address. City, state and pincode
 * are read from it when clearly present; bookings where any of them, the
 * coordinates, the weight or the truck class are missing are SKIPPED and
 * listed, so an admin can fix or cancel them. Nothing is guessed.
 *
 * Bookings that already got a driver through the old assign-driver flow are
 * listed and left alone.
 *
 * Created shipments are released to drivers by the server's offer tick
 * within a minute of starting the server.
 *
 * USAGE (from the backend/ folder):
 *   node src/scripts/migrateFreightOrdersToShipments.js           # dry run, lists what would happen
 *   node src/scripts/migrateFreightOrdersToShipments.js --apply   # creates the shipments
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Order = require('../models/Order');
const Shipment = require('../models/Shipment');
const { planFreightMigration } = require('./freightMigrationPlan');

const run = async () => {
  const apply = process.argv.includes('--apply');
  await connectDB();
  console.log(`Connected to ${mongoose.connection.host}/${mongoose.connection.name}`);

  const plan = await planFreightMigration({ Order, Shipment });

  for (const row of plan.rows) {
    console.log(`${row.orderId}: ${row.outcome}${row.reason ? ` — ${row.reason}` : ''}`);
  }
  console.log(
    `\n${plan.toCreate.length} to create, ${plan.skipped} skipped, ${plan.oldDriverFlow} on the old driver flow, ${plan.alreadyLinked} already have a trip.`
  );

  if (apply) {
    let created = 0;
    for (const doc of plan.toCreate) {
      // Re-check right before writing, in case the server created one meanwhile.
      if (await Shipment.exists({ order: doc.order, status: { $ne: 'cancelled' } })) continue;
      await Shipment.create(doc);
      created += 1;
    }
    console.log(`Created ${created} shipment(s).`);
  } else {
    console.log('Dry run only. Re-run with --apply to save.');
  }
  await mongoose.disconnect();
};

run().catch(async (err) => {
  console.error('Migration failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
