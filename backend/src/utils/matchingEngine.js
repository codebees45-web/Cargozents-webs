const Vehicle = require('../models/Vehicle');
const User = require('../models/User');
const Shipment = require('../models/Shipment');
const { roadDistanceKm } = require('./geo');
const { RADIUS_STEPS, LEGACY_RADIUS_KM } = require('../config/offers');

const MAX_OFFER_RADIUS_KM = Math.max(LEGACY_RADIUS_KM, ...RADIUS_STEPS.map((s) => s.km));
const idOf = (v) => (v && v._id ? v._id : v);

// How far (km) from the shipment's pickup point we're willing to look for
// a candidate vehicle. Wide enough to catch a truck finishing a nearby
// delivery, narrow enough that "nearby" stays meaningful.
const PICKUP_RADIUS_KM = 60;
const AVG_ROAD_SPEED_KMPH = 38; // used only for a rough ETA estimate

// Driver fields matching reads. Not the whole driverProfile: it also holds
// the licence and ID photos, which are large and private.
const MATCH_DRIVER_FIELDS =
  'name phone profileImage role isSuspended isApproved pushTokens driverProfile.rating driverProfile.reviewsCount driverProfile.isAvailable';

// Weights sum to 1.0 — tune here as real outcome data comes in.
const WEIGHTS = {
  proximity: 0.30,
  backhaul: 0.25,
  routeOverlap: 0.20,
  rating: 0.15,
  capacityFit: 0.10,
};

const clamp01 = (n) => Math.max(0, Math.min(1, n));

/**
 * Scores how well a candidate vehicle's "homeward" leg overlaps with the
 * shipment's pickup->drop direction. A vehicle heading roughly the same
 * way as the shipment is a much better backhaul fit than one that would
 * have to backtrack.
 */
const routeOverlapScore = (vehicle, pickupCoords, dropCoords) => {
  if (!vehicle.isOnEmptyReturn || !vehicle.homeBaseLocation?.coordinates) return 0.4; // neutral if not on a return leg

  const vehicleToHome = roadDistanceKm(vehicle.currentLocation.coordinates, vehicle.homeBaseLocation.coordinates);
  const vehicleToPickupToDropToHome =
    roadDistanceKm(vehicle.currentLocation.coordinates, pickupCoords) +
    roadDistanceKm(pickupCoords, dropCoords) +
    roadDistanceKm(dropCoords, vehicle.homeBaseLocation.coordinates);

  if (vehicleToHome === 0) return 0.4;

  // Detour ratio: how much extra distance taking this shipment adds versus
  // driving straight home empty. Lower detour = higher overlap score.
  const detourRatio = vehicleToPickupToDropToHome / vehicleToHome;
  // detourRatio of 1.0-1.2 (barely any detour) scores near 1; 2x+ scores near 0.
  return clamp01(1 - (detourRatio - 1));
};

/**
 * Finds and ranks candidate driver+vehicle pairs for a shipment.
 * Returns an array sorted best-first, each entry carrying its own
 * priorityScore breakdown so the admin UI can show *why* a match ranked
 * where it did, rather than a black-box number.
 */
const findMatches = async (shipment, { limit = 10 } = {}) => {
  const pickupCoords = shipment.pickup.location.coordinates;
  const dropCoords = shipment.drop.location.coordinates;

  const candidates = await Vehicle.find({
    type: shipment.vehicleRequired,
    isVerified: true,
    isActive: true,
    capacityWeight: { $gte: shipment.weight },
    currentLocation: {
      $near: {
        $geometry: { type: 'Point', coordinates: pickupCoords },
        $maxDistance: PICKUP_RADIUS_KM * 1000,
      },
    },
  })
    .limit(50)
    // Photos and documents are large data URLs; matching never needs them.
    .select('-documents -photos')
    .populate('driver', MATCH_DRIVER_FIELDS);

  // Pre-booking logic: find vehicles currently carrying a load to a destination near the new pickup.
  const activeShipments = await Shipment.find({
    status: { $in: ['accepted', 'picked_up', 'in_transit'] },
    assignedVehicle: { $ne: null },
    'drop.location': {
      $near: {
        $geometry: { type: 'Point', coordinates: pickupCoords },
        $maxDistance: PICKUP_RADIUS_KM * 1000,
      },
    },
  }).populate({
    path: 'assignedVehicle',
    select: '-documents -photos',
    populate: { path: 'driver', select: MATCH_DRIVER_FIELDS },
  });

  const preBookWrappers = activeShipments
    .map((s) => ({
      vehicle: s.assignedVehicle,
      isPrebooking: true,
      currentShipmentDropCoords: s.drop.location.coordinates,
      currentShipmentDropCity: s.drop.city,
    }))
    .filter(
      (c) =>
        c.vehicle &&
        c.vehicle.type === shipment.vehicleRequired &&
        c.vehicle.capacityWeight >= shipment.weight &&
        c.vehicle.isVerified &&
        c.vehicle.isActive
    );

  // Combine and deduplicate
  const allWrappers = [];
  const seenVehicleIds = new Set();

  for (const v of candidates) {
    if (!seenVehicleIds.has(v._id.toString())) {
      allWrappers.push({ vehicle: v, isPrebooking: false });
      seenVehicleIds.add(v._id.toString());
    }
  }

  for (const c of preBookWrappers) {
    if (!seenVehicleIds.has(c.vehicle._id.toString())) {
      allWrappers.push(c);
      seenVehicleIds.add(c.vehicle._id.toString());
    } else {
      // If vehicle was caught in the proximity query but is actually busy, mark it as prebooking.
      const existing = allWrappers.find((w) => w.vehicle._id.toString() === c.vehicle._id.toString());
      if (existing) {
        Object.assign(existing, c);
      }
    }
  }

  const scored = allWrappers
    .filter((w) => w.vehicle.driver && !w.vehicle.driver.isSuspended && w.vehicle.driver.isApproved && w.vehicle.driver.driverProfile?.isAvailable)
    .map((w) => {
      const vehicle = w.vehicle;
      let distanceToPickup;
      let prebookEtaMinutes = 0;

      if (w.isPrebooking) {
        // Truck is driving to its current drop, then to the new pickup
        const distanceToCurrentDrop = roadDistanceKm(vehicle.currentLocation.coordinates, w.currentShipmentDropCoords);
        const distanceDropToNewPickup = roadDistanceKm(w.currentShipmentDropCoords, pickupCoords);
        distanceToPickup = distanceToCurrentDrop + distanceDropToNewPickup;
        // ETA is time to finish current trip + time to drive to new pickup
        prebookEtaMinutes = Math.round((distanceToPickup / AVG_ROAD_SPEED_KMPH) * 60);
      } else {
        distanceToPickup = roadDistanceKm(vehicle.currentLocation.coordinates, pickupCoords);
      }

      const proximityScore = clamp01(1 - distanceToPickup / PICKUP_RADIUS_KM);
      const backhaulScore = vehicle.isOnEmptyReturn || w.isPrebooking ? 1 : 0.3; // Prebooking is highly valued like backhaul
      const overlapScore = routeOverlapScore(vehicle, pickupCoords, dropCoords);
      const rating = vehicle.driver.driverProfile?.rating ?? 0;
      const ratingScore = clamp01(rating / 5);
      const capacityFitScore = clamp01(shipment.weight / vehicle.capacityWeight);

      const priorityScore =
        WEIGHTS.proximity * proximityScore +
        WEIGHTS.backhaul * backhaulScore +
        WEIGHTS.routeOverlap * overlapScore +
        WEIGHTS.rating * ratingScore +
        WEIGHTS.capacityFit * capacityFitScore;

      const etaMinutes = w.isPrebooking
        ? prebookEtaMinutes
        : Math.round((distanceToPickup / AVG_ROAD_SPEED_KMPH) * 60);

      return {
        vehicle,
        driver: vehicle.driver,
        distanceToPickupKm: Number(distanceToPickup.toFixed(1)),
        etaMinutes,
        isBackhaulMatch: vehicle.isOnEmptyReturn,
        isPrebooking: w.isPrebooking || false,
        currentShipmentDropCity: w.currentShipmentDropCity || null,
        priorityScore: Number((priorityScore * 100).toFixed(1)), // 0-100 for readability
        scoreBreakdown: {
          proximity: Number((proximityScore * 100).toFixed(0)),
          backhaul: Number((backhaulScore * 100).toFixed(0)),
          routeOverlap: Number((overlapScore * 100).toFixed(0)),
          rating: Number((ratingScore * 100).toFixed(0)),
          capacityFit: Number((capacityFitScore * 100).toFixed(0)),
        },
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, limit);

  return scored;
};

// Shipment states that mean a truck or driver is already committed to a load.
const BUSY_STATUSES = ['assigned', 'accepted', 'picked_up', 'in_transit'];

const hasRealLocation = (vehicle) => {
  const c = vehicle?.currentLocation?.coordinates;
  return Array.isArray(c) && c.length === 2 && !(c[0] === 0 && c[1] === 0);
};

/** Current offer radius; shipments from before offers existed use the max. */
const effectiveRadiusKm = (shipment) => {
  const r = Number(shipment?.offer?.radiusKm);
  return Number.isFinite(r) && r > 0 ? r : LEGACY_RADIUS_KM;
};

/** Scheduled jobs stay hidden from drivers until their release time. */
const isReleased = (shipment, now = new Date()) => {
  const at = shipment?.offer?.releaseAt;
  return !at || new Date(at) <= now;
};

const hasDeclined = (shipment, driverId) =>
  (shipment?.declinedBy || []).some((id) => String(id) === String(driverId));

/** Query filter: open jobs a given driver may currently be offered. */
const openOfferFilter = (driverId, now = new Date()) => ({
  status: 'requested',
  assignedDriver: null,
  declinedBy: { $ne: driverId },
  $or: [{ 'offer.releaseAt': { $exists: false } }, { 'offer.releaseAt': null }, { 'offer.releaseAt': { $lte: now } }],
});

const driverHasActiveTrip = (driverId) =>
  Shipment.exists({ assignedDriver: driverId, status: { $in: BUSY_STATUSES } });

/**
 * Why (if at all) this driver + vehicle can't take this shipment.
 * Returns null when eligible. Shared by the driver's "loads near you"
 * list, the first-to-accept claim and admin assignment. The "no active
 * trip" rule needs a query, so it is checked separately with
 * driverHasActiveTrip().
 */
const ineligibilityReason = (driver, vehicle, shipment, { now = new Date(), ignoreOffer = false } = {}) => {
  if (!driver || driver.role !== 'driver') return 'Only drivers can take loads';
  if (driver.isSuspended) return 'Your account is suspended';
  if (!driver.isApproved) return 'Your driver account is not approved yet';
  if (!driver.driverProfile?.isAvailable) return 'Go online to take loads';
  if (!vehicle || !vehicle.driver || String(idOf(vehicle.driver)) !== String(driver._id)) return 'This truck is not assigned to you';
  if (!vehicle.isVerified || !vehicle.isActive) return 'Your truck is not verified or is marked unavailable';
  if (vehicle.type !== shipment.vehicleRequired) return `This load needs a ${shipment.vehicleRequired} vehicle`;
  if (!(vehicle.capacityWeight >= shipment.weight)) return 'This load is heavier than your truck can carry';
  if (ignoreOffer) return null;
  if (!isReleased(shipment, now)) return 'This load is not open yet';
  if (hasDeclined(shipment, driver._id)) return 'You declined this load';
  if (!hasRealLocation(vehicle)) return 'Share your location so nearby loads can be offered to you';
  const km = roadDistanceKm(vehicle.currentLocation.coordinates, shipment.pickup.location.coordinates);
  if (km > effectiveRadiusKm(shipment)) return 'This load is too far from your truck';
  return null;
};

/**
 * Open loads a driver can take right now, nearest pickup first. Drivers
 * see these automatically; the first eligible driver to accept gets the
 * load (see shipmentController.claimShipment).
 */
const findLoadsForDriver = async (driver, { limit = 20, now = new Date() } = {}) => {
  if (!driver || driver.isSuspended || !driver.isApproved || !driver.driverProfile?.isAvailable) return [];
  if (await driverHasActiveTrip(driver._id)) return [];

  const vehicles = await Vehicle.find({ driver: driver._id, isVerified: true, isActive: true });
  const loads = new Map();

  for (const vehicle of vehicles) {
    if (!hasRealLocation(vehicle)) continue;
    const busy = await Shipment.exists({ assignedVehicle: vehicle._id, status: { $in: BUSY_STATUSES } });
    if (busy) continue;

    const nearby = await Shipment.find({
      ...openOfferFilter(driver._id, now),
      vehicleRequired: vehicle.type,
      weight: { $lte: vehicle.capacityWeight },
      'pickup.location': {
        $near: {
          $geometry: { type: 'Point', coordinates: vehicle.currentLocation.coordinates },
          $maxDistance: MAX_OFFER_RADIUS_KM * 1000,
        },
      },
    }).limit(limit);

    for (const shipment of nearby) {
      const km = roadDistanceKm(vehicle.currentLocation.coordinates, shipment.pickup.location.coordinates);
      if (km > effectiveRadiusKm(shipment)) continue;
      const distanceToPickupKm = Number(km.toFixed(1));
      const key = shipment._id.toString();
      const existing = loads.get(key);
      if (!existing || distanceToPickupKm < existing.distanceToPickupKm) {
        loads.set(key, {
          shipment,
          vehicleId: vehicle._id,
          registrationNumber: vehicle.registrationNumber,
          distanceToPickupKm,
          isBackhaulMatch: vehicle.isOnEmptyReturn,
        });
      }
    }
  }

  return [...loads.values()].sort((a, b) => a.distanceToPickupKm - b.distanceToPickupKm).slice(0, limit);
};

/**
 * Drivers to notify about a job at a given radius: approved, online, no
 * active trip, not declined, with a verified truck of the right type that
 * can carry the weight.
 */
const findOfferDrivers = async (shipment, radiusKm, { limit = 20 } = {}) => {
  const vehicles = await Vehicle.find({
    type: shipment.vehicleRequired,
    isVerified: true,
    isActive: true,
    capacityWeight: { $gte: shipment.weight },
    driver: { $ne: null, $nin: shipment.declinedBy || [] },
    currentLocation: {
      $near: {
        $geometry: { type: 'Point', coordinates: shipment.pickup.location.coordinates },
        $maxDistance: radiusKm * 1000,
      },
    },
  })
    .limit(100)
    .populate('driver', 'role isSuspended isApproved driverProfile.isAvailable pushTokens');

  // Same road-distance rule drivers' load lists use.
  const pickup = shipment.pickup.location.coordinates;
  const candidates = vehicles.filter(
    (v) =>
      v.driver &&
      v.driver.role === 'driver' &&
      !v.driver.isSuspended &&
      v.driver.isApproved &&
      v.driver.driverProfile?.isAvailable &&
      roadDistanceKm(v.currentLocation.coordinates, pickup) <= radiusKm
  );
  const ids = [...new Set(candidates.map((v) => String(v.driver._id)))];
  const busy = new Set(
    (await Shipment.distinct('assignedDriver', { assignedDriver: { $in: ids }, status: { $in: BUSY_STATUSES } })).map(String)
  );
  const seen = new Set();
  const drivers = [];
  for (const v of candidates) {
    const id = String(v.driver._id);
    if (busy.has(id) || seen.has(id)) continue;
    seen.add(id);
    drivers.push(v.driver);
    if (drivers.length >= limit) break;
  }
  return drivers;
};

/**
 * Why findMatches found nothing, as the first rule that left no truck:
 * counts after each rule so the admin can see what to fix. Reasons, in
 * order: noTrucksOfType, tooHeavy, noDriver, driversOffline, noLocation,
 * tooFar, allBusy.
 */
const diagnoseNoMatch = async (shipment) => {
  const pickup = shipment.pickup.location.coordinates;
  const ofType = await Vehicle.find({ type: shipment.vehicleRequired, isVerified: true, isActive: true })
    .select('capacityWeight currentLocation driver')
    .populate('driver', 'role isApproved isSuspended driverProfile.isAvailable');

  const counts = { ofType: ofType.length };
  const fits = ofType.filter((v) => v.capacityWeight >= shipment.weight);
  counts.canCarry = fits.length;
  const driven = fits.filter((v) => v.driver && v.driver.role === 'driver' && v.driver.isApproved && !v.driver.isSuspended);
  counts.withDriver = driven.length;
  const online = driven.filter((v) => v.driver.driverProfile?.isAvailable);
  counts.online = online.length;
  const located = online.filter(hasRealLocation);
  counts.located = located.length;
  const km = located.map((v) => roadDistanceKm(v.currentLocation.coordinates, pickup));
  const near = located.filter((v, i) => km[i] <= PICKUP_RADIUS_KM);
  counts.inRange = near.length;
  const busy = near.length
    ? await Shipment.distinct('assignedVehicle', { assignedVehicle: { $in: near.map((v) => v._id) }, status: { $in: BUSY_STATUSES } })
    : [];
  counts.free = near.length - busy.length;

  const reason = !counts.ofType
    ? 'noTrucksOfType'
    : !counts.canCarry
    ? 'tooHeavy'
    : !counts.withDriver
    ? 'noDriver'
    : !counts.online
    ? 'driversOffline'
    : !counts.located
    ? 'noLocation'
    : !counts.inRange
    ? 'tooFar'
    : 'allBusy';

  return {
    reason,
    counts,
    radiusKm: PICKUP_RADIUS_KM,
    nearestKm: km.length ? Math.round(Math.min(...km)) : null,
  };
};

module.exports = {
  diagnoseNoMatch,
  findMatches,
  findLoadsForDriver,
  findOfferDrivers,
  ineligibilityReason,
  driverHasActiveTrip,
  hasRealLocation,
  effectiveRadiusKm,
  isReleased,
  openOfferFilter,
  BUSY_STATUSES,
  PICKUP_RADIUS_KM,
};
