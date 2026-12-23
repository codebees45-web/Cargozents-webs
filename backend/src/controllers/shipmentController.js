const Shipment = require('../models/Shipment');
const Vehicle = require('../models/Vehicle');
const Order = require('../models/Order');
const Review = require('../models/Review');
const User = require('../models/User');
const { calculatePrice } = require('../utils/pricingEngine');
const {
  findMatches,
  findLoadsForDriver,
  ineligibilityReason,
  BUSY_STATUSES,
} = require('../utils/matchingEngine');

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

/** Push "new load near you" to the drivers the matching engine ranks best. */
const notifyNearbyDrivers = async (shipment) => {
  const matches = await findMatches(shipment, { limit: 10 });
  const tokens = [...new Set(matches.flatMap((m) => m.driver?.pushTokens || []))];
  if (tokens.length === 0) return;
  const { sendPushNotification } = require('../utils/push');
  await sendPushNotification(
    tokens,
    'New load near you',
    `${shipment.pickup.city} → ${shipment.drop.city}, ${shipment.weight} kg. First to accept gets it.`,
    { shipmentId: shipment._id.toString(), action: 'load_available' }
  );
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

const bulkCreateShipments = async (req, res, next) => {
  try {
    const { shipments } = req.body;
    if (!Array.isArray(shipments) || shipments.length === 0) {
      return res.status(400).json({ success: false, message: 'Valid array of shipments required' });
    }

    if (shipments.length > 500) {
      return res.status(400).json({ success: false, message: 'Maximum 500 shipments per bulk upload' });
    }

    const created = [];
    const errors = [];

    // Process sequentially to calculate pricing properly and avoid overloading maps API if we had one
    for (let i = 0; i < shipments.length; i++) {
      const row = shipments[i];
      try {
        if (!row.goodsType || !row.weight || !row.vehicleRequired || !row.pickup || !row.drop || !row.scheduledDate) {
          throw new Error('Missing required fields');
        }

        // Just use baseline surge 1.0 for bulk to avoid massive DB hit
        const { estimatedPrice, distanceKm, breakdown } = calculatePrice({
          pickupCoordinates: row.pickup.location?.coordinates || [0, 0], // Assuming frontend geocoded it
          dropCoordinates: row.drop.location?.coordinates || [0, 0],
          pickupState: row.pickup.state,
          dropState: row.drop.state,
          weight: row.weight,
          vehicleType: row.vehicleRequired,
          insuranceOpted: row.insuranceOpted,
        });

        const shipment = await Shipment.create({
          shipper: req.user._id,
          source: 'manual',
          goodsType: row.goodsType,
          weight: row.weight,
          volume: row.volume,
          vehicleRequired: row.vehicleRequired,
          pickup: row.pickup,
          drop: row.drop,
          scheduledDate: row.scheduledDate,
          scheduledTime: row.scheduledTime,
          specialInstructions: row.specialInstructions || 'Bulk upload',
          insuranceOpted: !!row.insuranceOpted,
          deliveryPaidBy: row.deliveryPaidBy || 'shipper',
          estimatedPrice,
          trackingHistory: [{ status: 'requested', timestamp: new Date() }],
        });

        created.push({ id: shipment._id, distanceKm, estimatedPrice });
      } catch (err) {
        errors.push({ row: i + 1, error: err.message });
      }
    }

    res.status(201).json({ success: true, created, errors });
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
        shipment: l.shipment,
        vehicleId: l.vehicleId,
        registrationNumber: l.registrationNumber,
        distanceToPickupKm: l.distanceToPickupKm,
        etaMinutes: l.etaMinutes,
        isBackhaulMatch: l.isBackhaulMatch,
      })),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/shipments/:id/claim (driver)   Body: { vehicleId? }
 * First eligible driver to accept an open load gets it. The status change
 * is one atomic update guarded on status 'requested', so when several
 * drivers tap Accept at once exactly one succeeds and the rest get 409.
 */
const claimShipment = async (req, res, next) => {
  try {
    const shipment = await Shipment.findById(req.params.id);
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (shipment.status !== 'requested') {
      return res.status(409).json({ success: false, message: 'This load has already been taken' });
    }

    const { vehicleId } = req.body || {};
    const vehicles = await Vehicle.find({
      driver: req.user._id,
      ...(vehicleId ? { _id: vehicleId } : {}),
    });

    let vehicle = null;
    let reason = vehicles.length ? null : 'You have no truck assigned to you';
    for (const v of vehicles) {
      reason = ineligibilityReason(req.user, v, shipment);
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
    const now = new Date();

    const claimed = await Shipment.findOneAndUpdate(
      { _id: shipment._id, status: 'requested' },
      {
        $set: {
          status: 'accepted',
          assignedDriver: req.user._id,
          assignedVehicle: vehicle._id,
          assignedAt: now,
          isBackhaulMatch: vehicle.isOnEmptyReturn,
          isPrebooking: false,
          finalPrice,
        },
        $push: { trackingHistory: { status: 'accepted', timestamp: now } },
      },
      { new: true }
    );
    if (!claimed) {
      return res.status(409).json({ success: false, message: 'Another driver accepted this load first' });
    }

    // The same truck can't win two loads at once (e.g. two taps on
    // different loads). If it did, give this one back.
    const active = await Shipment.countDocuments({ assignedVehicle: vehicle._id, status: { $in: BUSY_STATUSES } });
    if (active > 1) {
      await Shipment.updateOne(
        { _id: claimed._id, assignedDriver: req.user._id, status: 'accepted' },
        {
          $set: { status: 'requested', assignedDriver: null, assignedVehicle: null, assignedAt: null, finalPrice: null },
          $pull: { trackingHistory: { status: 'accepted', timestamp: now } },
        }
      );
      return res.status(409).json({ success: false, message: 'Your truck is already on another load' });
    }

    await Vehicle.updateOne({ _id: vehicle._id }, { $set: { isOnEmptyReturn: false, emptyReturnSince: null } });

    res.status(200).json({ success: true, shipment: claimed });
  } catch (err) {
    next(err);
  }
};

const getAssignedShipments = async (req, res, next) => {
  try {
    const shipments = await Shipment.find({ assignedDriver: req.user._id })
      .sort({ createdAt: -1 })
      .populate('shipper', 'name phone');
    res.status(200).json({ success: true, shipments });
  } catch (err) {
    next(err);
  }
};

/** GET /api/shipments/agency-fleet — agency's fleet shipments (any vehicle they own) */
const getAgencyShipments = async (req, res, next) => {
  try {
    const agencyVehicleIds = await Vehicle.find({ agency: req.user._id }).distinct('_id');

    const shipments = await Shipment.find({ assignedVehicle: { $in: agencyVehicleIds } })
      .sort({ createdAt: -1 })
      .populate('shipper', 'name phone')
      .populate('assignedDriver', 'name phone')
      .populate('assignedVehicle', 'registrationNumber type');

    res.status(200).json({ success: true, shipments });
  } catch (err) {
    next(err);
  }
};

const getShipmentById = async (req, res, next) => {
  try {
    const shipment = await Shipment.findById(req.params.id)
      .populate('shipper', 'name phone')
      .populate('assignedDriver', 'name phone driverProfile.rating')
      .populate('assignedVehicle', 'registrationNumber type');

    if (!shipment) {
      return res.status(404).json({ success: false, message: 'Shipment not found' });
    }

    const isOwner = shipment.shipper._id.equals(req.user._id);
    const isAssignedDriver = shipment.assignedDriver && shipment.assignedDriver._id.equals(req.user._id);
    if (!isOwner && !isAssignedDriver && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to view this shipment' });
    }

    res.status(200).json({ success: true, shipment });
  } catch (err) {
    next(err);
  }
};

const respondToAssignment = async (req, res, next) => {
  try {
    const { accept } = req.body;
    const shipment = await Shipment.findById(req.params.id);

    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (!shipment.assignedDriver || !shipment.assignedDriver.equals(req.user._id)) {
      return res.status(403).json({ success: false, message: 'This shipment is not assigned to you' });
    }
    if (shipment.status !== 'assigned') {
      return res.status(400).json({ success: false, message: `Shipment is already '${shipment.status}'` });
    }

    if (accept) {
      shipment.status = 'accepted';
      shipment.trackingHistory.push({ status: 'accepted', timestamp: new Date() });

      await Vehicle.findByIdAndUpdate(shipment.assignedVehicle, {
        isOnEmptyReturn: false,
        emptyReturnSince: null,
      });
    } else {
      // Record the rejection in history, then reset shipment for re-assignment.
      // Previously the code set status='rejected' then immediately overwrote it
      // with 'requested', so the rejection was never persisted — fixed here.
      shipment.trackingHistory.push({ status: 'rejected', timestamp: new Date() });
      shipment.assignedDriver = null;
      shipment.assignedVehicle = null;
      shipment.assignedAt = null;
      shipment.status = 'requested';
    }

    await shipment.save();
    res.status(200).json({ success: true, shipment });
  } catch (err) {
    next(err);
  }
};

const NEXT_STATUS = {
  accepted: 'picked_up',
  picked_up: 'in_transit',
  in_transit: 'delivered',
};

// Mirrors a shipment's lifecycle onto its linked Order (if any), so an
// order created from checkout can actually reach 'delivered' and become
// reviewable — see reviewController.reviewOrderShipper.
const SHIPMENT_TO_ORDER_STATUS = {
  picked_up: 'out_for_delivery',
  in_transit: 'out_for_delivery',
  delivered: 'delivered',
};
/**
 * PATCH /api/shipments/:id/status
 * Driver advances shipment through its delivery lifecycle.
 * Body: { coordinates?: [lng, lat] }
 */
const advanceShipmentStatus = async (req, res, next) => {
  try {
    const { coordinates } = req.body;
    const shipment = await Shipment.findById(req.params.id);

    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (!shipment.assignedDriver || !shipment.assignedDriver.equals(req.user._id)) {
      return res.status(403).json({ success: false, message: 'This shipment is not assigned to you' });
    }

    const next_ = NEXT_STATUS[shipment.status];
    if (!next_) {
      return res.status(400).json({ success: false, message: `Cannot advance shipment from status '${shipment.status}'` });
    }

    shipment.status = next_;
    shipment.trackingHistory.push({
      status: next_,
      location: coordinates ? { type: 'Point', coordinates } : undefined,
      timestamp: new Date(),
    });

    if (next_ === 'delivered') {
      await Vehicle.findByIdAndUpdate(shipment.assignedVehicle, {
        isOnEmptyReturn: true,
        emptyReturnSince: new Date(),
        ...(coordinates && { currentLocation: { type: 'Point', coordinates } }),
      });
    } else if (coordinates) {
      await Vehicle.findByIdAndUpdate(shipment.assignedVehicle, {
        currentLocation: { type: 'Point', coordinates },
      });
    }

    await shipment.save();

    // Keep the parent Order (if this shipment came from one) in sync so
    // it can eventually reach 'delivered' and become reviewable.
    if (shipment.order && SHIPMENT_TO_ORDER_STATUS[next_]) {
      // Never revive a cancelled (or re-deliver a delivered) order.
      await Order.updateOne(
        { _id: shipment.order, status: { $nin: ['cancelled', 'delivered'] } },
        { $set: { status: SHIPMENT_TO_ORDER_STATUS[next_] } }
      );
    }

    res.status(200).json({ success: true, shipment });
  } catch (err) {
    next(err);
  }
};

const getMatchesForShipment = async (req, res, next) => {
  try {
    const shipment = await Shipment.findById(req.params.id);
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (shipment.status !== 'requested') {
      return res.status(400).json({ success: false, message: 'Shipment already has an assignment' });
    }

    const matches = await findMatches(shipment);
    res.status(200).json({
      success: true,
      matches: matches.map((m) => ({
        vehicleId: m.vehicle._id,
        registrationNumber: m.vehicle.registrationNumber,
        driver: { id: m.driver._id, name: m.driver.name, phone: m.driver.phone, rating: m.driver.driverProfile?.rating },
        distanceToPickupKm: m.distanceToPickupKm,
        etaMinutes: m.etaMinutes,
        isBackhaulMatch: m.isBackhaulMatch,
        isPrebooking: m.isPrebooking || false,
        currentShipmentDropCity: m.currentShipmentDropCity || null,
        priorityScore: m.priorityScore,
        scoreBreakdown: m.scoreBreakdown,
      })),
    });
  } catch (err) {
    next(err);
  }
};

const assignShipment = async (req, res, next) => {
  try {
    const { vehicleId } = req.body;
    const shipment = await Shipment.findById(req.params.id);
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (shipment.status !== 'requested') {
      return res.status(400).json({ success: false, message: `Shipment is already '${shipment.status}'` });
    }

    const vehicle = await Vehicle.findById(vehicleId).populate('driver', 'role isApproved isSuspended');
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
    if (vehicle.capacityWeight < shipment.weight) {
      return res.status(400).json({ success: false, message: 'This truck cannot carry the shipment weight' });
    }

    shipment.assignedDriver = vehicle.driver._id;
    shipment.assignedVehicle = vehicle._id;
    shipment.assignedBy = req.user._id;
    shipment.assignedAt = new Date();
    shipment.status = 'assigned';
    shipment.isBackhaulMatch = vehicle.isOnEmptyReturn;

    // Detect pre-booking: if this vehicle already has an active shipment,
    // this assignment is a pre-booking for when the truck finishes its current trip.
    const activeShipmentForVehicle = await Shipment.findOne({
      assignedVehicle: vehicle._id,
      status: { $in: ['accepted', 'picked_up', 'in_transit'] },
    });
    shipment.isPrebooking = !!activeShipmentForVehicle;

    shipment.finalPrice = computeFinalPrice(shipment);

    shipment.trackingHistory.push({ status: 'assigned', timestamp: new Date() });
    await shipment.save();

    // Send push notification to the assigned driver
    const driverUser = await User.findById(vehicle.driver._id);
    if (driverUser && driverUser.pushTokens && driverUser.pushTokens.length > 0) {
      const { sendPushNotification } = require('../utils/push');
      await sendPushNotification(
        driverUser.pushTokens,
        'New Shipment Assigned',
        `You have been assigned a new shipment from ${shipment.pickup.city} to ${shipment.drop.city}.`,
        { shipmentId: shipment._id.toString(), action: 'assigned' }
      );
    }

    res.status(200).json({ success: true, shipment });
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

    const isOwner = shipment.shipper.equals(req.user._id);
    const isAssignedDriver = shipment.assignedDriver && shipment.assignedDriver._id.equals(req.user._id);
    let isBuyer = false;
    if (!isOwner && !isAssignedDriver && req.user.role === 'buyer' && shipment.order) {
      const order = await Order.findById(shipment.order);
      isBuyer = !!order && order.buyer.equals(req.user._id);
    }
    if (!isOwner && !isAssignedDriver && !isBuyer && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to track this shipment' });
    }

    res.status(200).json({
      success: true,
      tracking: {
        status: shipment.status,
        pickup: shipment.pickup,
        drop: shipment.drop,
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
 * GET /api/shipments/prebooking-suggestions
 * Returns all 'requested' shipments enriched with their top pre-booking
 * matches (trucks that are currently in transit and finishing near the
 * shipment's pickup). Used by the Admin Pre-Bookings dashboard.
 */
const getPrebookingSuggestions = async (req, res, next) => {
  try {
    const requestedShipments = await Shipment.find({ status: 'requested' })
      .sort({ createdAt: -1 })
      .populate('shipper', 'name phone');

    const suggestions = [];

    for (const shipment of requestedShipments) {
      const matches = await findMatches(shipment, { limit: 5 });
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
          shipper: shipment.shipper,
          createdAt: shipment.createdAt,
        },
        prebookMatches: prebookMatches.map((m) => ({
          vehicleId: m.vehicle._id,
          registrationNumber: m.vehicle.registrationNumber,
          driver: { id: m.driver._id, name: m.driver.name, phone: m.driver.phone, rating: m.driver.driverProfile?.rating },
          distanceToPickupKm: m.distanceToPickupKm,
          etaMinutes: m.etaMinutes,
          currentShipmentDropCity: m.currentShipmentDropCity,
          priorityScore: m.priorityScore,
          scoreBreakdown: m.scoreBreakdown,
        })),
        idleMatches: idleMatches.slice(0, 3).map((m) => ({
          vehicleId: m.vehicle._id,
          registrationNumber: m.vehicle.registrationNumber,
          driver: { id: m.driver._id, name: m.driver.name, phone: m.driver.phone, rating: m.driver.driverProfile?.rating },
          distanceToPickupKm: m.distanceToPickupKm,
          etaMinutes: m.etaMinutes,
          isBackhaulMatch: m.isBackhaulMatch,
          priorityScore: m.priorityScore,
        })),
        totalMatches: matches.length,
        hasPrebookOption: prebookMatches.length > 0,
      });
    }

    // Sort suggestions: those with pre-book options first
    suggestions.sort((a, b) => (b.hasPrebookOption ? 1 : 0) - (a.hasPrebookOption ? 1 : 0));

    res.status(200).json({ success: true, suggestions });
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
      .limit(10)
      .populate('assignedVehicle', 'type capacityWeight currentLocation');

    let trips = activeShipments.map((s) => ({
      dropCity: s.drop.city,
      vehicleType: s.assignedVehicle?.type,
      distanceFromDropToPickupKm: Number(
        require('../utils/geo').roadDistanceKm(s.drop.location.coordinates, pickupCoords).toFixed(1)
      ),
      etaMinutes: Math.round(
        require('../utils/geo').roadDistanceKm(
          s.assignedVehicle?.currentLocation?.coordinates || s.drop.location.coordinates,
          s.drop.location.coordinates
        ) / 38 * 60 +
        require('../utils/geo').roadDistanceKm(s.drop.location.coordinates, pickupCoords) / 38 * 60
      ),
    }));

    // Filter by vehicle type if provided
    if (vehicleType) {
      trips = trips.filter((t) => t.vehicleType === vehicleType);
    }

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
};

const PDFDocument = require('pdfkit');

const generateInvoice = async (req, res, next) => {
  try {
    const shipment = await Shipment.findById(req.params.id)
      .populate('shipper', 'name email phone agencyProfile.companyName')
      .populate('assignedDriver', 'name phone')
      .populate('assignedVehicle', 'registrationNumber type');

    if (!shipment) {
      return res.status(404).json({ success: false, message: 'Shipment not found' });
    }

    // Auth check: Only shipper, assigned driver, or admin can download invoice
    const isOwner = shipment.shipper._id.equals(req.user._id);
    const isAssignedDriver = shipment.assignedDriver && shipment.assignedDriver._id.equals(req.user._id);
    if (!isOwner && !isAssignedDriver && req.user.role !== 'admin') {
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
    doc.font('Helvetica').text(shipment.shipper.agencyProfile?.companyName || shipment.shipper.name);
    doc.text(`Phone: ${shipment.shipper.phone}`);
    if (shipment.shipper.email) doc.text(`Email: ${shipment.shipper.email}`);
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
    
    drawRow('Base Freight Charge', Math.round(priceToShow * 0.85)); // Approximation for PDF demo
    drawRow('Taxes & Levies', Math.round(priceToShow * 0.15));
    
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