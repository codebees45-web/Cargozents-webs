const mongoose = require('mongoose');
const Shipment = require('../models/Shipment');
const Vehicle = require('../models/Vehicle');
const Order = require('../models/Order');
const Review = require('../models/Review');
const User = require('../models/User');
const { calculatePrice } = require('../utils/pricingEngine');
const {
  findMatches,
  diagnoseNoMatch,
  findLoadsForDriver,
  ineligibilityReason,
  driverHasActiveTrip,
  openOfferFilter,
  BUSY_STATUSES,
} = require('../utils/matchingEngine');
const { issueCodes, newCodeFor, decrypt, matches, MAX_ATTEMPTS } = require('../utils/tripCodes');
const { isParty, isAssignedDriver, isOrderBuyer, canViewShipment, redactForDriver } = require('../utils/shipmentAccess');
const { syncOrderFromShipment } = require('../utils/tripSync');
const { initialOffer, notifyDrivers } = require('../utils/offerScheduler');
const { RADIUS_STEPS } = require('../config/offers');
const { validateBulkRow, todayInIndia } = require('../utils/bulkShipmentRow');

const PARTY_FIELDS = 'name phone';
const populateParties = (q) => q.populate('shipper', PARTY_FIELDS).populate('customer', PARTY_FIELDS);

/**
 * Pickup time from a shipment's date and optional "HH:MM" (India time).
 * Used to hold scheduled jobs until shortly before pickup.
 */
const pickupTimeOf = (scheduledDate, scheduledTime) => {
  const d = new Date(scheduledDate);
  if (Number.isNaN(d.getTime())) return null;
  if (typeof scheduledTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(scheduledTime)) {
    const day = d.toISOString().slice(0, 10);
    const at = new Date(`${day}T${scheduledTime}:00+05:30`);
    if (!Number.isNaN(at.getTime())) return at;
  }
  return d;
};

const SURGE_RADIUS_KM = 100;
const EARTH_RADIUS_KM = 6378.1;

/**
 * Local supply/demand surge multiplier around a pickup point.
 *
 * countDocuments() cannot run $near/$nearSphere (they're only valid in
 * find()), which made every surge lookup throw. $geoWithin + $centerSphere
 * is the count-friendly equivalent. Supply = verified, active trucks that
 * have a driver; demand = shipments still waiting for a truck.
 */
const computeSurge = async ([lng, lat]) => {
  const area = { $geoWithin: { $centerSphere: [[lng, lat], SURGE_RADIUS_KM / EARTH_RADIUS_KM] } };

  const [idleTrucks, pendingShipments] = await Promise.all([
    Vehicle.countDocuments({
      currentLocation: area,
      isVerified: true,
      isActive: true,
      driver: { $ne: null },
    }),
    Shipment.countDocuments({
      'pickup.location': area,
      status: { $in: ['requested', 'assigned'] },
    }),
  ]);

  let multiplier = 1.0;
  if (pendingShipments > idleTrucks && idleTrucks > 0) {
    multiplier = Math.min(2.0, 1.0 + ((pendingShipments - idleTrucks) / idleTrucks) * 0.2);
  } else if (idleTrucks === 0 && pendingShipments > 0) {
    multiplier = 1.5; // High baseline surge if no trucks are near
  }
  return { multiplier: Number(multiplier.toFixed(2)), idleTrucks, pendingShipments };
};

/**
 * Final price at assignment: the same inputs the quote used (stops, surge,
 * promo) plus the backhaul discount if this truck is on an empty return.
 * Previously stops and surge were dropped here, so the charge fell well
 * below the quoted price.
 */
const computeFinalPrice = (shipment) => {
  // A customer's freight booking keeps the fare they were quoted and booked.
  if (shipment.source === 'freight') return shipment.estimatedPrice;

  const inputs = {
    pickupCoordinates: shipment.pickup.location.coordinates,
    dropCoordinates: shipment.drop.location.coordinates,
    pickupState: shipment.pickup.state,
    dropState: shipment.drop.state,
    weight: shipment.weight,
    vehicleType: shipment.vehicleRequired,
    insuranceOpted: shipment.insuranceOpted,
    intermediateStops: (shipment.intermediateStops || []).map((stop) => ({
      location: { coordinates: stop.location.coordinates },
    })),
  };

  if (shipment.surgeMultiplier != null) {
    return calculatePrice({
      ...inputs,
      surgeMultiplier: shipment.surgeMultiplier,
      isBackhaulMatch: shipment.isBackhaulMatch,
      promoDiscount: shipment.promoDiscount,
    }).estimatedPrice;
  }

  // Shipments created before the surge was stored: keep the quoted price,
  // only applying the backhaul discount when it applies.
  const quoted = shipment.estimatedPrice;
  if (!shipment.isBackhaulMatch || !Number.isFinite(quoted)) return quoted;
  const withBackhaul = calculatePrice({ ...inputs, isBackhaulMatch: true }).estimatedPrice;
  const without = calculatePrice({ ...inputs, isBackhaulMatch: false }).estimatedPrice;
  return without > 0 ? Math.round(quoted * (withBackhaul / without)) : quoted;
};

/** Notify drivers about a job that is already open for offers. */
const notifyNearbyDrivers = async (shipment) => {
  if (!shipment.offer?.startedAt) return; // scheduled: the offer tick releases it later
  await notifyDrivers(shipment, shipment.offer.radiusKm || RADIUS_STEPS[0].km);
};

const isLngLat = (c) =>
  Array.isArray(c) &&
  c.length === 2 &&
  Number.isFinite(Number(c[0])) &&
  Number.isFinite(Number(c[1])) &&
  Math.abs(c[0]) <= 180 &&
  Math.abs(c[1]) <= 90;

const createShipment = async (req, res, next) => {
  try {
    const {
      order,
      goodsType,
      weight,
      volume,
      vehicleRequired,
      pickup,
      drop,
      intermediateStops,
      scheduledDate,
      scheduledTime,
      specialInstructions,
      insuranceOpted,
      deliveryPaidBy,
      promoCode,
    } = req.body;

    if (!goodsType || !weight || !vehicleRequired || !pickup || !drop || !scheduledDate) {
      return res.status(400).json({ success: false, message: 'Missing required shipment fields' });
    }

    let linkedOrder = null;
    if (order) {
      linkedOrder = await Order.findOne({ _id: order, shipper: req.user._id });
      if (!linkedOrder) {
        return res.status(404).json({ success: false, message: 'Order not found for this shipper' });
      }
      if (['cancelled', 'delivered', 'placed'].includes(linkedOrder.status)) {
        return res.status(400).json({
          success: false,
          message:
            linkedOrder.status === 'placed'
              ? 'Confirm the order before posting a shipment for it'
              : `This order is already ${linkedOrder.status}`,
        });
      }
      // Allow posting multiple shipments per order or replacing the existing one
      // if (linkedOrder.shipment) {
      //   return res.status(400).json({ success: false, message: 'This order already has a shipment' });
      // }
    }

    // AI Surge Pricing Engine: Check local supply/demand density
    let surgeMultiplier = 1.0;
    try {
      ({ multiplier: surgeMultiplier } = await computeSurge(pickup.location.coordinates));
    } catch (err) {
      console.error('Surge calculation failed, defaulting to 1.0', err);
    }

    // Calculate base price before promo
    const basePriceCalc = calculatePrice({
      pickupCoordinates: pickup.location.coordinates,
      dropCoordinates: drop.location.coordinates,
      pickupState: pickup.state,
      dropState: drop.state,
      weight,
      vehicleType: vehicleRequired,
      insuranceOpted,
      surgeMultiplier,
      intermediateStops,
    });

    let promoDiscount = 0;
    let validPromo = null;

    if (promoCode) {
      const PromoCode = require('../models/PromoCode');
      validPromo = await PromoCode.findOne({ code: promoCode.toUpperCase(), isActive: true });
      if (validPromo) {
        if (!validPromo.expiryDate || new Date() <= validPromo.expiryDate) {
          if (!validPromo.usageLimit || validPromo.usedCount < validPromo.usageLimit) {
            if (basePriceCalc.estimatedPrice >= validPromo.minOrderValue) {
              if (validPromo.discountType === 'fixed') {
                promoDiscount = validPromo.discountValue;
              } else if (validPromo.discountType === 'percentage') {
                promoDiscount = basePriceCalc.estimatedPrice * (validPromo.discountValue / 100);
                if (validPromo.maxDiscountAmount && promoDiscount > validPromo.maxDiscountAmount) {
                  promoDiscount = validPromo.maxDiscountAmount;
                }
              }
            }
          }
        }
      }
    }

    // Recalculate with promo discount
    const { estimatedPrice, distanceKm, breakdown } = calculatePrice({
      pickupCoordinates: pickup.location.coordinates,
      dropCoordinates: drop.location.coordinates,
      pickupState: pickup.state,
      dropState: drop.state,
      weight,
      vehicleType: vehicleRequired,
      insuranceOpted,
      surgeMultiplier,
      intermediateStops,
      promoDiscount,
    });

    const shipment = await Shipment.create({
      shipper: req.user._id,
      order: order || null,
      source: order ? 'order' : 'manual',
      goodsType,
      weight,
      volume,
      vehicleRequired,
      pickup,
      drop,
      intermediateStops,
      scheduledDate,
      scheduledTime,
      specialInstructions,
      insuranceOpted: !!insuranceOpted,
      deliveryPaidBy: deliveryPaidBy || 'shipper',
      promoCode: validPromo ? validPromo.code : null,
      promoDiscount,
      estimatedPrice,
      surgeMultiplier,
      offer: initialOffer(pickupTimeOf(scheduledDate, scheduledTime)),
      trackingHistory: [{ status: 'requested', timestamp: new Date() }],
    });

    if (validPromo && promoDiscount > 0) {
      validPromo.usedCount += 1;
      await validPromo.save();
    }

    if (linkedOrder) {
      // Avoid CastError: shipment is a subdocument in Order schema
      // linkedOrder.shipment = shipment._id; 
      linkedOrder.status = 'shipment_requested';
      await linkedOrder.save();
    }

    res.status(201).json({ success: true, shipment, priceBreakdown: breakdown, distanceKm });

    // Offer the load to nearby eligible drivers. Best effort, after the
    // response: the load is also listed on their "Loads near you" screen.
    notifyNearbyDrivers(shipment).catch((err) => console.error('Notify nearby drivers failed:', err.message));
  } catch (err) {
    next(err);
  }
};

const MAX_BULK_ROWS = 500;

/**
 * POST /shipments/bulk  { rows: [ {csv header: value} ], dryRun?: boolean }
 *
 * Every row is checked first. With dryRun the server only reports each
 * row's problems and price, creating nothing, so the shipper can fix the
 * file before posting. Without it, the valid rows are posted and the
 * invalid ones are reported back.
 */
const bulkCreateShipments = async (req, res, next) => {
  try {
    const { rows, dryRun } = req.body || {};
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Add at least one row' });
    }
    if (rows.length > MAX_BULK_ROWS) {
      return res.status(400).json({ success: false, message: `Maximum ${MAX_BULK_ROWS} rows per upload` });
    }

    const today = todayInIndia();
    const results = rows.map((row, index) => {
      const { errors, value } = validateBulkRow(row, { today });
      if (errors.length) return { index, ok: false, errors, value };
      const { estimatedPrice, distanceKm } = calculatePrice({
        pickupCoordinates: value.pickup.location.coordinates,
        dropCoordinates: value.drop.location.coordinates,
        pickupState: value.pickup.state,
        dropState: value.drop.state,
        weight: value.weight,
        vehicleType: value.vehicleRequired,
        insuranceOpted: value.insuranceOpted,
      });
      return { index, ok: true, errors: [], value, estimatedPrice, distanceKm };
    });

    if (!dryRun) {
      for (const r of results) {
        if (!r.ok) continue;
        try {
          const v = r.value;
          const shipment = await Shipment.create({
            shipper: req.user._id,
            source: 'manual',
            goodsType: v.goodsType,
            weight: v.weight,
            vehicleRequired: v.vehicleRequired,
            pickup: v.pickup,
            drop: v.drop,
            scheduledDate: v.scheduledDate,
            scheduledTime: v.scheduledTime,
            specialInstructions: v.specialInstructions,
            insuranceOpted: v.insuranceOpted,
            deliveryPaidBy: 'shipper',
            estimatedPrice: r.estimatedPrice,
            // Released by the offer tick (within a minute) instead of
            // notifying drivers for hundreds of rows at once.
            offer: { ...initialOffer(pickupTimeOf(v.scheduledDate, v.scheduledTime)), startedAt: null },
            trackingHistory: [{ status: 'requested', timestamp: new Date() }],
          });
          r.id = shipment._id;
        } catch (err) {
          r.ok = false;
          r.errors = [{ field: null, code: 'saveFailed', message: err.message }];
        }
      }
    }

    const out = results.map(({ index, ok, errors, estimatedPrice, distanceKm, id }) => ({
      index,
      row: index + 1,
      ok,
      errors,
      ...(ok ? { estimatedPrice, distanceKm } : {}),
      ...(id ? { id } : {}),
    }));
    const valid = out.filter((r) => r.ok);

    res.status(dryRun ? 200 : 201).json({
      success: true,
      dryRun: Boolean(dryRun),
      rows: out,
      summary: {
        total: out.length,
        valid: valid.length,
        invalid: out.length - valid.length,
        estimatedTotal: valid.reduce((sum, r) => sum + (Number(r.estimatedPrice) || 0), 0),
      },
    });
  } catch (err) {
    next(err);
  }
};

const getMyShipments = async (req, res, next) => {
  try {
    const shipments = await Shipment.find({ shipper: req.user._id })
      .sort({ createdAt: -1 })
      .populate('assignedDriver', 'name phone driverProfile.rating')
      .populate('assignedVehicle', 'registrationNumber type');

    const reviewedIds = new Set(
      (await Review.find({ reviewer: req.user._id, shipment: { $ne: null } }, 'shipment')).map((r) =>
        r.shipment.toString()
      )
    );
    const shipmentsWithReviewFlag = shipments.map((s) => ({
      ...s.toObject(),
      hasReview: reviewedIds.has(s._id.toString()),
    }));

    res.status(200).json({ success: true, shipments: shipmentsWithReviewFlag });
  } catch (err) {
    next(err);
  }
};

const getSurgeMultiplier = async (req, res, next) => {
  try {
    const lng = Number(req.query.lng);
    const lat = Number(req.query.lat);
    if (!isLngLat([lng, lat])) {
      return res.status(400).json({ success: false, message: 'Valid lng and lat are required' });
    }

    const { multiplier, idleTrucks, pendingShipments } = await computeSurge([lng, lat]);
    res.status(200).json({ success: true, multiplier, idleTrucks, pendingShipments });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/shipments/available-loads (driver)
 * Open loads this driver's truck qualifies for, nearest pickup first.
 */
const getAvailableLoads = async (req, res, next) => {
  try {
    const loads = await findLoadsForDriver(req.user);
    res.status(200).json({
      success: true,
      isAvailable: !!req.user.driverProfile?.isAvailable,
      loads: loads.map((l) => ({
        shipment: redactForDriver(l.shipment),
        vehicleId: l.vehicleId,
        registrationNumber: l.registrationNumber,
        distanceToPickupKm: l.distanceToPickupKm,
        isBackhaulMatch: l.isBackhaulMatch,
      })),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/shipments/:id/claim (driver)   Body: { vehicleId? }
 * First eligible driver to accept an open load gets it. The take-over is
 * one atomic update guarded on the load still being open, released, not
 * declined by this driver and without a driver, so when several drivers
 * tap Accept at once exactly one succeeds and the rest get 409.
 */
const claimShipment = async (req, res, next) => {
  try {
    const shipment = await Shipment.findById(req.params.id);
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (shipment.status !== 'requested' || shipment.assignedDriver) {
      return res.status(409).json({ success: false, message: 'This load has already been taken' });
    }
    if (await driverHasActiveTrip(req.user._id)) {
      return res.status(409).json({ success: false, message: 'Finish your current trip before taking another load' });
    }

    const { vehicleId } = req.body || {};
    const vehicles = await Vehicle.find({
      driver: req.user._id,
      ...(vehicleId ? { _id: vehicleId } : {}),
    });

    const now = new Date();
    let vehicle = null;
    let reason = vehicles.length ? null : 'You have no truck assigned to you';
    for (const v of vehicles) {
      reason = ineligibilityReason(req.user, v, shipment, { now });
      if (reason) continue;
      const busy = await Shipment.exists({ assignedVehicle: v._id, status: { $in: BUSY_STATUSES } });
      if (busy) {
        reason = 'Your truck is already on another load';
        continue;
      }
      vehicle = v;
      break;
    }
    if (!vehicle) return res.status(400).json({ success: false, message: reason });

    shipment.isBackhaulMatch = vehicle.isOnEmptyReturn;
    const finalPrice = computeFinalPrice(shipment);

    const claimed = await Shipment.findOneAndUpdate(
      { _id: shipment._id, ...openOfferFilter(req.user._id, now) },
      {
        $set: {
          status: 'accepted',
          assignedDriver: req.user._id,
          assignedVehicle: vehicle._id,
          assignedAt: now,
          isBackhaulMatch: vehicle.isOnEmptyReturn,
          isPrebooking: false,
          needsAdmin: false,
          finalPrice,
          codes: issueCodes(req.user._id),
        },
        $push: { trackingHistory: { status: 'accepted', timestamp: now } },
      },
      { returnDocument: 'after' }
    );
    if (!claimed) {
      return res.status(409).json({ success: false, message: 'Another driver accepted this load first' });
    }

    // One driver, one active trip; one truck, one load. If two taps on
    // different loads both won, give this one back.
    const [driverActive, truckActive] = await Promise.all([
      Shipment.countDocuments({ assignedDriver: req.user._id, status: { $in: BUSY_STATUSES } }),
      Shipment.countDocuments({ assignedVehicle: vehicle._id, status: { $in: BUSY_STATUSES } }),
    ]);
    if (driverActive > 1 || truckActive > 1) {
      await Shipment.updateOne(
        { _id: claimed._id, assignedDriver: req.user._id, status: 'accepted' },
        {
          $set: { status: 'requested', assignedDriver: null, assignedVehicle: null, assignedAt: null, finalPrice: null, codes: null },
          $pull: { trackingHistory: { status: 'accepted', timestamp: now } },
        }
      );
      return res.status(409).json({ success: false, message: 'Finish your current trip before taking another load' });
    }

    await Vehicle.updateOne({ _id: vehicle._id }, { $set: { isOnEmptyReturn: false, emptyReturnSince: null } });
    await syncOrderFromShipment(claimed, { io: req.app.get('io'), actor: req.user._id });

    res.status(200).json({ success: true, shipment: redactForDriver(claimed) });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/shipments/:id/decline (driver)
 * Hides an open offer from this driver only; the job stays open for others.
 */
const declineShipment = async (req, res, next) => {
  try {
    const updated = await Shipment.findOneAndUpdate(
      { _id: req.params.id, status: 'requested' },
      { $addToSet: { declinedBy: req.user._id } },
      { returnDocument: 'after', projection: '_id status' }
    );
    if (!updated) {
      const exists = await Shipment.exists({ _id: req.params.id });
      return res
        .status(exists ? 409 : 404)
        .json({ success: false, message: exists ? 'This load is no longer open' : 'Shipment not found' });
    }
    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
};

const getAssignedShipments = async (req, res, next) => {
  try {
    const shipments = await populateParties(Shipment.find({ assignedDriver: req.user._id }).sort({ createdAt: -1 }));
    res.status(200).json({ success: true, shipments: shipments.map(redactForDriver) });
  } catch (err) {
    next(err);
  }
};

/** GET /api/shipments/agency-fleet — agency's fleet shipments (any vehicle they own) */
const getAgencyShipments = async (req, res, next) => {
  try {
    const agencyVehicleIds = await Vehicle.find({ agency: req.user._id }).distinct('_id');

    const shipments = await populateParties(Shipment.find({ assignedVehicle: { $in: agencyVehicleIds } }).sort({ createdAt: -1 }))
      .populate('assignedDriver', 'name phone')
      .populate('assignedVehicle', 'registrationNumber type');

    // The agency runs the truck, not the trip: customer phone numbers only
    // while the trip is under way (same rule as its drivers), never codes.
    res.status(200).json({ success: true, shipments: shipments.map(redactForDriver) });
  } catch (err) {
    next(err);
  }
};

const getShipmentById = async (req, res, next) => {
  try {
    const shipment = await populateParties(Shipment.findById(req.params.id))
      .populate('assignedDriver', 'name phone driverProfile.rating')
      .populate('assignedVehicle', 'registrationNumber type');

    if (!shipment) {
      return res.status(404).json({ success: false, message: 'Shipment not found' });
    }
    if (!(await canViewShipment(shipment, req.user))) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this shipment' });
    }

    const asDriver = req.user.role === 'driver';
    if (asDriver) return res.status(200).json({ success: true, shipment: redactForDriver(shipment) });

    // Lets the customer's screen offer "Rate driver" only once.
    const hasReview = Boolean(await Review.exists({ reviewer: req.user._id, shipment: shipment._id }));
    res.status(200).json({ success: true, shipment: { ...shipment.toJSON(), hasReview } });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/shipments/:id/respond (driver)   Body: { accept: boolean }
 * Answer to an admin's override assignment. Accepting issues new trip
 * codes; rejecting reopens the job for other drivers and hides it from this one.
 */
const respondToAssignment = async (req, res, next) => {
  try {
    const { accept } = req.body;
    const shipment = await Shipment.findById(req.params.id);

    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (!isAssignedDriver(shipment, req.user._id)) {
      return res.status(403).json({ success: false, message: 'This shipment is not assigned to you' });
    }
    if (shipment.status !== 'assigned') {
      return res.status(400).json({ success: false, message: `Shipment is already '${shipment.status}'` });
    }

    const now = new Date();
    const update = accept
      ? {
          $set: { status: 'accepted', codes: issueCodes(req.user._id), needsAdmin: false },
          $push: { trackingHistory: { status: 'accepted', timestamp: now } },
        }
      : {
          $set: { status: 'requested', assignedDriver: null, assignedVehicle: null, assignedAt: null, codes: null },
          $addToSet: { declinedBy: req.user._id },
          $push: { trackingHistory: { status: 'rejected', timestamp: now } },
        };

    const updated = await Shipment.findOneAndUpdate(
      { _id: shipment._id, status: 'assigned', assignedDriver: req.user._id },
      update,
      { returnDocument: 'after' }
    );
    if (!updated) return res.status(409).json({ success: false, message: 'This assignment has changed' });

    if (accept) {
      await Vehicle.findByIdAndUpdate(shipment.assignedVehicle, { isOnEmptyReturn: false, emptyReturnSince: null });
    }
    await syncOrderFromShipment(updated, { io: req.app.get('io'), actor: req.user._id });

    res.status(200).json({ success: true, shipment: redactForDriver(updated) });
  } catch (err) {
    next(err);
  }
};

const NEXT_STATUS = {
  accepted: 'picked_up',
  picked_up: 'in_transit',
  in_transit: 'delivered',
};
// Moving to these statuses needs the matching trip code from the customer.
const CODE_FOR_STATUS = { picked_up: 'pickup', delivered: 'delivery' };

/**
 * Check a submitted pickup PIN / delivery OTP. Every try is counted with an
 * atomic update; the 5th wrong try locks the code until its holder creates
 * a new one. Returns null when the code is correct, else { status, body }.
 */
const checkTripCode = async (shipment, kind, submitted) => {
  const code = shipment.codes?.[kind];
  if (!code) return null; // trip accepted before codes existed
  if (code.usedAt) return { status: 409, body: { message: 'This code was already used' } };
  if (code.lockedAt || code.attempts >= MAX_ATTEMPTS) {
    return { status: 423, body: { message: 'Too many wrong tries. Ask the customer to create a new code.', locked: true } };
  }
  if (!/^\d{4,6}$/.test(String(submitted ?? '').trim())) {
    return { status: 400, body: { message: kind === 'pickup' ? 'Enter the pickup PIN' : 'Enter the delivery code' } };
  }

  const counted = await Shipment.findOneAndUpdate(
    {
      _id: shipment._id,
      status: shipment.status,
      [`codes.${kind}.cipher`]: code.cipher,
      [`codes.${kind}.lockedAt`]: null,
      [`codes.${kind}.usedAt`]: null,
      [`codes.${kind}.attempts`]: { $lt: MAX_ATTEMPTS },
    },
    { $inc: { [`codes.${kind}.attempts`]: 1 } },
    { returnDocument: 'after' }
  ).select('+codes');
  if (!counted) {
    return { status: 423, body: { message: 'This code is locked or has changed. Ask the customer for the current code.', locked: true } };
  }

  if (matches(code.cipher, submitted)) return null;

  const attempts = counted.codes[kind].attempts;
  if (attempts >= MAX_ATTEMPTS) {
    await Shipment.updateOne(
      { _id: shipment._id, [`codes.${kind}.cipher`]: code.cipher },
      { $set: { [`codes.${kind}.lockedAt`]: new Date() } }
    );
    return { status: 423, body: { message: 'Too many wrong tries. Ask the customer to create a new code.', locked: true } };
  }
  return { status: 400, body: { message: 'That code is not right', attemptsLeft: MAX_ATTEMPTS - attempts } };
};

/**
 * PATCH /api/shipments/:id/status
 * Driver advances shipment through its delivery lifecycle.
 * Body: { coordinates?: [lng, lat], code?: string }
 * Pickup needs the customer's pickup PIN; delivery needs the delivery OTP.
 */
const advanceShipmentStatus = async (req, res, next) => {
  try {
    const { coordinates, code } = req.body || {};
    const shipment = await Shipment.findById(req.params.id).select('+codes');

    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (!isAssignedDriver(shipment, req.user._id)) {
      return res.status(403).json({ success: false, message: 'This shipment is not assigned to you' });
    }

    const next_ = NEXT_STATUS[shipment.status];
    if (!next_) {
      return res.status(400).json({ success: false, message: `Cannot advance shipment from status '${shipment.status}'` });
    }

    const kind = CODE_FOR_STATUS[next_];
    if (kind) {
      const problem = await checkTripCode(shipment, kind, code);
      if (problem) return res.status(problem.status).json({ success: false, ...problem.body });
    }

    const now = new Date();
    const set = { status: next_ };
    if (kind && shipment.codes?.[kind]) set[`codes.${kind}.usedAt`] = now;
    const advanced = await Shipment.findOneAndUpdate(
      { _id: shipment._id, status: shipment.status, assignedDriver: req.user._id },
      {
        $set: set,
        $push: {
          trackingHistory: {
            status: next_,
            location: Array.isArray(coordinates) ? { type: 'Point', coordinates } : undefined,
            timestamp: now,
          },
        },
      },
      { returnDocument: 'after' }
    );
    if (!advanced) return res.status(409).json({ success: false, message: 'This trip was updated elsewhere. Refresh and try again.' });

    if (next_ === 'delivered') {
      await Vehicle.findByIdAndUpdate(shipment.assignedVehicle, {
        isOnEmptyReturn: true,
        emptyReturnSince: now,
        ...(Array.isArray(coordinates) && { currentLocation: { type: 'Point', coordinates } }),
      });
    } else if (Array.isArray(coordinates)) {
      await Vehicle.findByIdAndUpdate(shipment.assignedVehicle, { currentLocation: { type: 'Point', coordinates } });
    }

    await syncOrderFromShipment(advanced, { io: req.app.get('io'), actor: req.user._id });

    res.status(200).json({ success: true, shipment: redactForDriver(advanced) });
  } catch (err) {
    next(err);
  }
};

/** Who holds which code: the party gets both; the order's buyer gets the delivery code. */
const codeHolder = async (shipment, user, kind) => {
  if (!user || user.role === 'driver' || isAssignedDriver(shipment, user._id)) return false;
  if (isParty(shipment, user._id)) return true;
  if (kind === 'delivery' && (await isOrderBuyer(shipment, user._id))) return true;
  return user.role === 'admin';
};

const codeView = (code, visible) => {
  if (!code) return null;
  if (code.usedAt) return { used: true };
  const locked = !!code.lockedAt || code.attempts >= MAX_ATTEMPTS;
  return {
    used: false,
    locked,
    attemptsLeft: Math.max(0, MAX_ATTEMPTS - code.attempts),
    ...(visible && !locked ? { code: decrypt(code.cipher) } : {}),
  };
};

/**
 * GET /api/shipments/:id/codes — for the customer/shipper (and the order's
 * buyer for the delivery code). The pickup PIN shows from acceptance; the
 * delivery OTP only after pickup, so the two aren't mixed up. Never for drivers.
 */
const getTripCodes = async (req, res, next) => {
  try {
    const shipment = await Shipment.findById(req.params.id).select('+codes');
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });

    const [pickupHolder, deliveryHolder] = await Promise.all([
      codeHolder(shipment, req.user, 'pickup'),
      codeHolder(shipment, req.user, 'delivery'),
    ]);
    if (!pickupHolder && !deliveryHolder) {
      return res.status(403).json({ success: false, message: 'Not authorized to see these codes' });
    }

    res.set('Cache-Control', 'no-store');
    const codes = shipment.codes;
    const afterPickup = ['picked_up', 'in_transit'].includes(shipment.status);
    res.status(200).json({
      success: true,
      status: shipment.status,
      pickup: pickupHolder && codes ? codeView(codes.pickup, shipment.status === 'accepted') : null,
      delivery: deliveryHolder && codes && (afterPickup || codes.delivery?.usedAt) ? codeView(codes.delivery, afterPickup) : null,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/shipments/:id/codes/:kind/regenerate — the code's holder makes
 * a new one (e.g. after it locked). Not possible once the code was used.
 */
const regenerateTripCode = async (req, res, next) => {
  try {
    const { kind } = req.params;
    if (!['pickup', 'delivery'].includes(kind)) {
      return res.status(400).json({ success: false, message: 'Unknown code' });
    }
    const shipment = await Shipment.findById(req.params.id).select('+codes');
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (!(await codeHolder(shipment, req.user, kind)) || req.user.role === 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to change this code' });
    }

    const allowed = kind === 'pickup' ? ['accepted'] : ['picked_up', 'in_transit'];
    if (!allowed.includes(shipment.status) || !shipment.codes?.[kind]) {
      return res.status(409).json({ success: false, message: 'This code can’t be changed right now' });
    }

    const fresh = newCodeFor(kind);
    const updated = await Shipment.findOneAndUpdate(
      { _id: shipment._id, status: { $in: allowed }, [`codes.${kind}.usedAt`]: null },
      { $set: { [`codes.${kind}`]: fresh } },
      { returnDocument: 'after' }
    ).select('+codes');
    if (!updated) return res.status(409).json({ success: false, message: 'This code was already used' });

    res.set('Cache-Control', 'no-store');
    res.status(200).json({ success: true, [kind]: codeView(updated.codes[kind], true) });
  } catch (err) {
    next(err);
  }
};

/** GET /api/shipments/admin-queue (admin) — jobs no driver accepted in time. */
const getAdminQueue = async (req, res, next) => {
  try {
    const shipments = await populateParties(
      Shipment.find({ status: 'requested', needsAdmin: true }).sort({ escalatedAt: 1 })
    );
    res.status(200).json({ success: true, shipments });
  } catch (err) {
    next(err);
  }
};

// Jobs an admin can still assign: waiting for a truck. 'rejected' is the
// old status for a driver saying no; new rejections reopen as 'requested'.
const ASSIGNABLE = ['requested', 'rejected'];
// A truck that is on a trip can only be pre-booked once its driver has the load.
const ON_THE_ROAD = ['accepted', 'picked_up', 'in_transit'];
const SUGGESTION_LIMIT = 50;

/**
 * GET /api/shipments/:id/matches (admin) — trucks that can take this job,
 * best first, with what the admin needs to choose: distance, capacity,
 * driver and where the truck is. When none match, `diagnosis` says which
 * rule left no truck.
 */
/**
 * The matches an admin can actually assign: trucks and drivers with no
 * load right now, plus trucks finishing a trip near this pickup (a
 * pre-booking, allowed only once that trip is under way).
 */
const assignableMatches = async (shipment, found) => {
  if (!found.length) return [];
  const busyLoads = await Shipment.find({
    $or: [{ assignedVehicle: { $in: found.map((m) => m.vehicle._id) } }, { assignedDriver: { $in: found.map((m) => m.driver._id) } }],
    status: { $in: BUSY_STATUSES },
    _id: { $ne: shipment._id },
  }).select('assignedVehicle assignedDriver status');
  const busyVehicle = new Map(busyLoads.map((l) => [String(l.assignedVehicle), l.status]));
  const busyDriver = new Map(busyLoads.map((l) => [String(l.assignedDriver), l.status]));
  return found.filter((m) => {
    const status = busyVehicle.get(String(m.vehicle._id)) || busyDriver.get(String(m.driver._id));
    if (!status) return !m.isPrebooking;
    return m.isPrebooking && ON_THE_ROAD.includes(status);
  });
};

const getMatchesForShipment = async (req, res, next) => {
  try {
    const shipment = await Shipment.findById(req.params.id);
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (!ASSIGNABLE.includes(shipment.status)) {
      return res.status(400).json({ success: false, message: 'Shipment already has an assignment' });
    }

    const usable = await assignableMatches(shipment, await findMatches(shipment, { limit: 20 }));
    const declined = new Set((shipment.declinedBy || []).map(String));

    const Agency = await User.find({ _id: { $in: usable.map((m) => m.vehicle.agency).filter(Boolean) } }).select('name');
    const agencyName = new Map(Agency.map((a) => [String(a._id), a.name]));

    const matches = usable.map((m) => {
      const c = m.vehicle.currentLocation?.coordinates;
      const located = Array.isArray(c) && c.length === 2 && !(c[0] === 0 && c[1] === 0);
      return {
        vehicleId: m.vehicle._id,
        registrationNumber: m.vehicle.registrationNumber,
        type: m.vehicle.type,
        capacityWeight: m.vehicle.capacityWeight,
        location: located ? c : null,
        locationUpdatedAt: m.vehicle.locationUpdatedAt || null,
        isSharingLocation: Boolean(m.vehicle.isSharingLocation),
        agency: m.vehicle.agency ? { name: agencyName.get(String(m.vehicle.agency)) || null } : null,
        driver: {
          id: m.driver._id,
          name: m.driver.name,
          phone: m.driver.phone,
          photo: m.driver.profileImage || null,
          rating: m.driver.driverProfile?.rating || 0,
          reviewsCount: m.driver.driverProfile?.reviewsCount || 0,
        },
        distanceToPickupKm: m.distanceToPickupKm,
        isBackhaulMatch: Boolean(m.isBackhaulMatch),
        isPrebooking: Boolean(m.isPrebooking),
        currentShipmentDropCity: m.currentShipmentDropCity || null,
        declined: declined.has(String(m.driver._id)),
        priorityScore: m.priorityScore,
      };
    });

    res.status(200).json({
      success: true,
      matches,
      diagnosis: matches.length ? null : await diagnoseNoMatch(shipment),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/shipments/:id/assign (admin)   Body: { vehicleId, prebook? }
 * Override when no driver accepted the offer. The truck's driver still has
 * to accept. The write only succeeds while the job is unassigned, so it
 * can't overwrite a driver who accepted at the same moment.
 */
const assignShipment = async (req, res, next) => {
  try {
    const { vehicleId } = req.body || {};
    const prebook = req.body?.prebook === true;
    const shipment = await Shipment.findById(req.params.id);
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (!ASSIGNABLE.includes(shipment.status) || shipment.assignedDriver) {
      return res.status(409).json({ success: false, message: `Shipment is already '${shipment.status}'` });
    }
    if (!mongoose.Types.ObjectId.isValid(vehicleId)) {
      return res.status(400).json({ success: false, message: 'Choose a truck to assign' });
    }

    const vehicle = await Vehicle.findById(vehicleId)
      .select('-documents -photos')
      .populate('driver', 'name role isApproved isSuspended driverProfile.isAvailable pushTokens');
    if (!vehicle || !vehicle.isVerified || !vehicle.isActive) {
      return res.status(400).json({ success: false, message: 'Vehicle is not available for assignment' });
    }
    // Without a driver nobody can accept the load, and the shipment would
    // sit in 'assigned' forever.
    if (!vehicle.driver || vehicle.driver.role !== 'driver' || vehicle.driver.isSuspended || !vehicle.driver.isApproved) {
      return res.status(400).json({
        success: false,
        message: 'This truck has no approved driver assigned. Ask its agency to assign a driver first.',
      });
    }
    if (vehicle.type !== shipment.vehicleRequired) {
      return res.status(400).json({ success: false, message: `This shipment needs a ${shipment.vehicleRequired} vehicle` });
    }
    if (!(vehicle.capacityWeight >= shipment.weight)) {
      return res.status(400).json({ success: false, message: 'This truck cannot carry the shipment weight' });
    }
    if (!vehicle.driver.driverProfile?.isAvailable) {
      return res.status(400).json({ success: false, message: 'This driver is offline' });
    }

    // An active trip blocks assignment unless the admin is deliberately
    // pre-booking the truck for when it finishes. Pre-booking needs the
    // driver to have accepted that trip already.
    const current = await Shipment.findOne({
      $or: [{ assignedDriver: vehicle.driver._id }, { assignedVehicle: vehicle._id }],
      status: { $in: BUSY_STATUSES },
    }).select('status');
    if (current && !prebook) {
      return res.status(400).json({ success: false, message: 'This driver is on another trip. Use pre-booking to queue the job.' });
    }
    if (prebook && (!current || !ON_THE_ROAD.includes(current.status))) {
      return res.status(400).json({ success: false, message: 'Pre-booking is only for a truck that is already on a trip' });
    }

    shipment.isBackhaulMatch = vehicle.isOnEmptyReturn;
    const now = new Date();
    const assigned = await Shipment.findOneAndUpdate(
      { _id: shipment._id, status: { $in: ASSIGNABLE }, assignedDriver: null },
      {
        $set: {
          status: 'assigned',
          assignedDriver: vehicle.driver._id,
          assignedVehicle: vehicle._id,
          assignedBy: req.user._id,
          assignedAt: now,
          needsAdmin: false,
          isBackhaulMatch: vehicle.isOnEmptyReturn,
          isPrebooking: Boolean(current),
          finalPrice: computeFinalPrice(shipment),
        },
        $push: { trackingHistory: { status: 'assigned', timestamp: now } },
      },
      { returnDocument: 'after' }
    );
    if (!assigned) {
      return res.status(409).json({ success: false, message: 'Someone else took this job first. Refresh to see who.' });
    }

    // Two admins assigning the same free driver at once: keep the first.
    if (!current) {
      const loads = await Shipment.find({ assignedDriver: vehicle.driver._id, status: { $in: BUSY_STATUSES } })
        .select('_id assignedAt')
        .sort({ assignedAt: 1, _id: 1 });
      if (loads.length > 1 && String(loads[0]._id) !== String(assigned._id)) {
        await Shipment.updateOne(
          { _id: assigned._id, status: 'assigned', assignedDriver: vehicle.driver._id },
          {
            $set: { status: shipment.status, assignedDriver: null, assignedVehicle: null, assignedBy: null, assignedAt: null, finalPrice: null },
            $pull: { trackingHistory: { status: 'assigned', timestamp: now } },
          }
        );
        return res.status(409).json({ success: false, message: 'This driver was just given another job. Choose another truck.' });
      }
    }

    await syncOrderFromShipment(assigned, { io: req.app.get('io'), actor: req.user._id });

    if (vehicle.driver.pushTokens?.length) {
      const { sendPushNotification } = require('../utils/push');
      await sendPushNotification(
        vehicle.driver.pushTokens,
        'New Shipment Assigned',
        `You have been assigned a new shipment from ${assigned.pickup.city} to ${assigned.drop.city}.`,
        { shipmentId: assigned._id.toString(), action: 'assigned' }
      ).catch(() => {});
    }

    const populated = await populateParties(Shipment.findById(assigned._id))
      .populate('assignedDriver', 'name phone driverProfile.rating')
      .populate('assignedVehicle', 'registrationNumber type');
    res.status(200).json({ success: true, shipment: populated });
  } catch (err) {
    next(err);
  }
};

const getShipmentTracking = async (req, res, next) => {
  try {
    const shipment = await Shipment.findById(req.params.id)
      .populate('assignedDriver', 'name phone')
      .populate('assignedVehicle', 'registrationNumber type currentLocation locationUpdatedAt isSharingLocation');

    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });

    if (!(await canViewShipment(shipment, req.user))) {
      return res.status(403).json({ success: false, message: 'Not authorized to track this shipment' });
    }
    const places = req.user.role === 'driver' ? redactForDriver(shipment) : shipment;

    res.status(200).json({
      success: true,
      tracking: {
        status: shipment.status,
        // Nobody accepted in time; the team is assigning a driver.
        needsAdmin: req.user.role === 'driver' ? undefined : Boolean(shipment.needsAdmin),
        pickup: places.pickup,
        drop: places.drop,
        scheduledDate: shipment.scheduledDate,
        driver: shipment.assignedDriver
          ? { name: shipment.assignedDriver.name, phone: shipment.assignedDriver.phone }
          : null,
        vehicle: shipment.assignedVehicle
          ? {
              id: shipment.assignedVehicle._id,
              registrationNumber: shipment.assignedVehicle.registrationNumber,
              type: shipment.assignedVehicle.type,
              currentLocation: shipment.assignedVehicle.currentLocation,
              locationUpdatedAt: shipment.assignedVehicle.locationUpdatedAt,
              isSharingLocation: shipment.assignedVehicle.isSharingLocation,
            }
          : null,
        trackingHistory: shipment.trackingHistory,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/shipments/prebooking-suggestions (admin)
 * The oldest waiting jobs, each with trucks free now and trucks finishing a
 * trip near the pickup (pre-bookable). Only trucks that can really be
 * assigned are listed. `waitingTotal` counts every waiting job.
 */
const getPrebookingSuggestions = async (req, res, next) => {
  try {
    // The oldest waiting jobs first, capped so one request stays quick.
    const filter = { status: { $in: ASSIGNABLE } };
    const [waiting, waitingTotal] = await Promise.all([
      populateParties(Shipment.find(filter).sort({ createdAt: 1 }).limit(SUGGESTION_LIMIT)),
      Shipment.countDocuments(filter),
    ]);

    const suggestions = [];

    for (const shipment of waiting) {
      const matches = await assignableMatches(shipment, await findMatches(shipment, { limit: 10 }));
      const prebookMatches = matches.filter((m) => m.isPrebooking);
      const idleMatches = matches.filter((m) => !m.isPrebooking);

      suggestions.push({
        shipment: {
          _id: shipment._id,
          pickupCity: shipment.pickup.city,
          pickupState: shipment.pickup.state,
          dropCity: shipment.drop.city,
          dropState: shipment.drop.state,
          goodsType: shipment.goodsType,
          weight: shipment.weight,
          vehicleRequired: shipment.vehicleRequired,
          scheduledDate: shipment.scheduledDate,
          estimatedPrice: shipment.estimatedPrice,
          shipper: shipment.shipper || shipment.customer,
          createdAt: shipment.createdAt,
        },
        prebookMatches: prebookMatches.map((m) => ({
          vehicleId: m.vehicle._id,
          registrationNumber: m.vehicle.registrationNumber,
          driver: { id: m.driver._id, name: m.driver.name, phone: m.driver.phone, rating: m.driver.driverProfile?.rating },
          distanceToPickupKm: m.distanceToPickupKm,
          currentShipmentDropCity: m.currentShipmentDropCity,
          priorityScore: m.priorityScore,
        })),
        idleMatches: idleMatches.slice(0, 3).map((m) => ({
          vehicleId: m.vehicle._id,
          registrationNumber: m.vehicle.registrationNumber,
          driver: { id: m.driver._id, name: m.driver.name, phone: m.driver.phone, rating: m.driver.driverProfile?.rating },
          distanceToPickupKm: m.distanceToPickupKm,
          isBackhaulMatch: m.isBackhaulMatch,
          priorityScore: m.priorityScore,
        })),
        totalMatches: matches.length,
        hasPrebookOption: prebookMatches.length > 0,
      });
    }

    // Sort suggestions: those with pre-book options first
    suggestions.sort((a, b) => (b.hasPrebookOption ? 1 : 0) - (a.hasPrebookOption ? 1 : 0));

    res.status(200).json({ success: true, suggestions, waitingTotal });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/shipments/prebooking-check?lng=&lat=&vehicleType=&weight=
 * Lightweight check for shipper/buyer: returns how many active trucks are
 * finishing their current trip near the given coordinates. Read-only —
 * does NOT assign anything.
 */
const getPrebookingCheck = async (req, res, next) => {
  try {
    const { lng, lat, vehicleType, weight } = req.query;
    if (!lng || !lat) {
      return res.status(400).json({ success: false, message: 'lng and lat are required' });
    }

    const pickupCoords = [Number(lng), Number(lat)];
    const PICKUP_RADIUS_KM = 60;

    const query = {
      status: { $in: ['accepted', 'picked_up', 'in_transit'] },
      assignedVehicle: { $ne: null },
      'drop.location': {
        $near: {
          $geometry: { type: 'Point', coordinates: pickupCoords },
          $maxDistance: PICKUP_RADIUS_KM * 1000,
        },
      },
    };

    const activeShipments = await Shipment.find(query)
      .limit(30)
      .populate('assignedVehicle', 'type capacityWeight');

    const { roadDistanceKm } = require('../utils/geo');
    const minKg = Number(weight) > 0 ? Number(weight) : 0;
    // Only trucks that could carry this load. No arrival time is sent: when
    // the current trip will finish is not known.
    const trips = activeShipments
      .filter((s) => s.assignedVehicle && (!vehicleType || s.assignedVehicle.type === vehicleType))
      .filter((s) => !minKg || s.assignedVehicle.capacityWeight >= minKg)
      .slice(0, 10)
      .map((s) => ({
        dropCity: s.drop.city,
        vehicleType: s.assignedVehicle.type,
        distanceFromDropToPickupKm: Number(roadDistanceKm(s.drop.location.coordinates, pickupCoords).toFixed(1)),
      }));

    res.status(200).json({ success: true, nearbyActiveTrips: trips });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createShipment,
  getMyShipments,
  getAssignedShipments,
  getAgencyShipments,
  getShipmentById,
  respondToAssignment,
  advanceShipmentStatus,
  getMatchesForShipment,
  assignShipment,
  getShipmentTracking,
  getPrebookingSuggestions,
  getPrebookingCheck,
  getSurgeMultiplier,
  bulkCreateShipments,
  getAvailableLoads,
  claimShipment,
  declineShipment,
  getTripCodes,
  regenerateTripCode,
  getAdminQueue,
  computeFinalPrice,
};

const PDFDocument = require('pdfkit');

const generateInvoice = async (req, res, next) => {
  try {
    const shipment = await Shipment.findById(req.params.id)
      .populate('shipper', 'name email phone agencyProfile.companyName')
      .populate('customer', 'name email phone')
      .populate('order', 'pricing')
      .populate('assignedDriver', 'name phone')
      .populate('assignedVehicle', 'registrationNumber type');

    if (!shipment) {
      return res.status(404).json({ success: false, message: 'Shipment not found' });
    }

    // Auth check: Only shipper, assigned driver, or admin can download invoice
    const isOwner = isParty(shipment, req.user._id);
    const isDriver = isAssignedDriver(shipment, req.user._id);
    if (!isOwner && !isDriver && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to download invoice' });
    }

    if (shipment.status !== 'delivered' && req.user.role !== 'admin') {
       return res.status(400).json({ success: false, message: 'Invoice is only available after delivery' });
    }

    // Set response headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=invoice-${shipment._id.toString().slice(-8)}.pdf`);

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    // Invoice Header
    doc.fontSize(20).font('Helvetica-Bold').text('CARGOZENTS', { align: 'right' });
    doc.fontSize(10).font('Helvetica').text('Tax Invoice / Bill of Supply', { align: 'right' });
    doc.moveDown();

    // Invoice Details
    doc.fontSize(10).text(`Invoice No: INV-${shipment._id.toString().slice(-8).toUpperCase()}`);
    doc.text(`Date: ${new Date().toLocaleDateString()}`);
    doc.text(`Shipment ID: ${shipment._id.toString().toUpperCase()}`);
    doc.moveDown();

    // Parties
    doc.font('Helvetica-Bold').text('Billed To:');
    const billed = shipment.shipper || shipment.customer;
    doc.font('Helvetica').text(billed?.agencyProfile?.companyName || billed?.name || '');
    if (billed?.phone) doc.text(`Phone: ${billed.phone}`);
    if (billed?.email) doc.text(`Email: ${billed.email}`);
    doc.moveDown();

    // Route Details
    doc.font('Helvetica-Bold').text('Route Details:');
    doc.font('Helvetica').text(`Pickup: ${shipment.pickup.address}, ${shipment.pickup.city}, ${shipment.pickup.state} - ${shipment.pickup.pincode}`);
    doc.text(`Drop: ${shipment.drop.address}, ${shipment.drop.city}, ${shipment.drop.state} - ${shipment.drop.pincode}`);
    doc.moveDown();

    // Shipment Details
    doc.font('Helvetica-Bold').text('Shipment Info:');
    doc.font('Helvetica').text(`Goods: ${shipment.goodsType} | Weight: ${shipment.weight} kg`);
    doc.text(`Vehicle: ${shipment.vehicleRequired.replace('_', ' ')} ${shipment.assignedVehicle ? `(${shipment.assignedVehicle.registrationNumber})` : ''}`);
    doc.moveDown();

    // Pricing Breakdown
    doc.font('Helvetica-Bold').text('Charges Breakdown', { underline: true });
    doc.moveDown(0.5);
    
    // Create a simple table layout
    const startY = doc.y;
    const rightCol = 400;

    // Helper to draw a row
    let currentY = startY;
    const drawRow = (label, amount, isBold = false) => {
      doc.font(isBold ? 'Helvetica-Bold' : 'Helvetica');
      doc.text(label, 50, currentY);
      doc.text(`Rs. ${amount}`, rightCol, currentY, { width: 100, align: 'right' });
      currentY += 20;
    };

    // Calculate approx breakdown again since it might not be fully stored, or use finalPrice
    // Usually we store finalPrice and a snapshot of breakdown, but here we'll just reconstruct if breakdown isn't saved,
    // Actually the estimated price is saved as shipment.estimatedPrice, and finalPrice is saved when delivered.
    const priceToShow = shipment.finalPrice || shipment.estimatedPrice;
    
    // Only show a breakdown the server actually stored; otherwise the total.
    const p = shipment.source === 'freight' ? shipment.order?.pricing : null;
    if (p && Number.isFinite(p.gst)) {
      drawRow('Freight charges', Math.round(priceToShow - p.gst));
      drawRow('GST', Math.round(p.gst));
    }
    
    doc.moveTo(50, currentY).lineTo(500, currentY).stroke();
    currentY += 10;
    
    drawRow('Total Amount', priceToShow, true);

    doc.moveDown(2);
    doc.font('Helvetica-Oblique').fontSize(8).text('This is a computer generated invoice and does not require a physical signature.', 50, doc.y, { align: 'center' });

    doc.end();
  } catch (err) {
    next(err);
  }
};

module.exports.generateInvoice = generateInvoice;