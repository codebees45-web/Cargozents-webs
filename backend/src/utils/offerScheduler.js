const Shipment = require('../models/Shipment');
const User = require('../models/User');
const Notification = require('../models/Notification');
const logger = require('./logger');
const { findOfferDrivers } = require('./matchingEngine');
const { partyId } = require('./shipmentAccess');
const { LEAD_MINUTES, RADIUS_STEPS, ESCALATE_AFTER_MINUTES, TICK_MS } = require('../config/offers');

const MIN = 60 * 1000;
const FIRST_RADIUS_KM = RADIUS_STEPS[0].km;

const push = async (tokens, title, body, data) => {
  if (!tokens || tokens.length === 0) return;
  const { sendPushNotification } = require('./push');
  await sendPushNotification(tokens, title, body, data);
};

/**
 * Offer fields for a new job. A job with a pickup time more than
 * LEAD_MINUTES away is held until then; anything sooner starts now.
 */
const initialOffer = (pickupAt, now = new Date()) => {
  const at = pickupAt ? new Date(pickupAt) : null;
  const releaseAt = at && !Number.isNaN(at.getTime()) ? new Date(at.getTime() - LEAD_MINUTES * MIN) : now;
  const startsNow = releaseAt <= now;
  return {
    releaseAt: startsNow ? now : releaseAt,
    startedAt: startsNow ? now : null,
    radiusKm: FIRST_RADIUS_KM,
  };
};

/** Push "new load near you" to eligible drivers within the radius. */
const notifyDrivers = async (shipment, radiusKm) => {
  const drivers = await findOfferDrivers(shipment, radiusKm);
  const tokens = [...new Set(drivers.flatMap((d) => d.pushTokens || []))];
  await push(
    tokens,
    'New load near you',
    `${shipment.pickup.city} → ${shipment.drop.city}, ${shipment.weight} kg. First to accept gets it.`,
    { shipmentId: shipment._id.toString(), action: 'load_available' }
  );
  return drivers.length;
};

const notifyPartyNoDriver = async (shipment) => {
  const userId = partyId(shipment);
  if (!userId) return;
  const title = 'Still looking for a driver';
  const message = 'No driver has accepted your booking yet. Our team will assign one and let you know.';
  await Notification.create({ title, message, recipient: userId, audience: 'all' });
  const user = await User.findById(userId).select('pushTokens');
  await push(user?.pushTokens, title, message, { shipmentId: shipment._id.toString(), action: 'needs_admin' });
};

/** Start offering a job that has reached its release time. */
const startOffer = async (shipmentId, now = new Date()) => {
  const started = await Shipment.findOneAndUpdate(
    { _id: shipmentId, status: 'requested', 'offer.startedAt': null, 'offer.releaseAt': { $lte: now } },
    { $set: { 'offer.startedAt': now, 'offer.radiusKm': FIRST_RADIUS_KM } },
    { returnDocument: 'after' }
  );
  if (started) await notifyDrivers(started, FIRST_RADIUS_KM);
  return started;
};

/**
 * One pass: release due jobs, widen searches that have waited long
 * enough, and escalate jobs nobody accepted. Every change is a guarded
 * update, so two servers running the same tick can't double-notify.
 */
const runOfferTick = async (now = new Date()) => {
  const result = { started: 0, widened: 0, escalated: 0 };

  const due = await Shipment.find(
    { status: 'requested', 'offer.startedAt': null, 'offer.releaseAt': { $lte: now } },
    '_id'
  ).limit(200);
  for (const { _id } of due) {
    if (await startOffer(_id, now)) result.started += 1;
  }

  // Widest step first, so a job that waited through several steps jumps
  // straight to the right radius with one notification.
  const steps = [...RADIUS_STEPS].slice(1).sort((a, b) => b.afterMinutes - a.afterMinutes);
  for (const step of steps) {
    const cutoff = new Date(now.getTime() - step.afterMinutes * MIN);
    const candidates = await Shipment.find(
      { status: 'requested', 'offer.startedAt': { $ne: null, $lte: cutoff }, 'offer.radiusKm': { $lt: step.km } },
      '_id'
    ).limit(200);
    for (const { _id } of candidates) {
      const widened = await Shipment.findOneAndUpdate(
        { _id, status: 'requested', 'offer.radiusKm': { $lt: step.km } },
        { $set: { 'offer.radiusKm': step.km } },
        { returnDocument: 'after' }
      );
      if (widened) {
        result.widened += 1;
        await notifyDrivers(widened, step.km).catch((err) => logger.error(`Offer notify failed: ${err.message}`));
      }
    }
  }

  const escalateCutoff = new Date(now.getTime() - ESCALATE_AFTER_MINUTES * MIN);
  const stale = await Shipment.find(
    { status: 'requested', needsAdmin: false, 'offer.startedAt': { $ne: null, $lte: escalateCutoff } },
    '_id'
  ).limit(200);
  for (const { _id } of stale) {
    const escalated = await Shipment.findOneAndUpdate(
      { _id, status: 'requested', needsAdmin: false },
      { $set: { needsAdmin: true, escalatedAt: now } },
      { returnDocument: 'after' }
    );
    if (escalated) {
      result.escalated += 1;
      await notifyPartyNoDriver(escalated).catch((err) => logger.error(`No-driver notice failed: ${err.message}`));
    }
  }

  return result;
};

let timer = null;
const startOfferScheduler = () => {
  if (timer) return timer;
  timer = setInterval(() => {
    runOfferTick().catch((err) => logger.error(`Offer tick failed: ${err.message}`));
  }, TICK_MS);
  timer.unref?.();
  return timer;
};
const stopOfferScheduler = () => {
  if (timer) clearInterval(timer);
  timer = null;
};

module.exports = { initialOffer, startOffer, runOfferTick, notifyDrivers, startOfferScheduler, stopOfferScheduler };
