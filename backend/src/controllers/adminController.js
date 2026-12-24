const User = require('../models/User');
const escapeRegex = require('../utils/escapeRegex');
const Vehicle = require('../models/Vehicle');
const Document = require('../models/Document');
const Shipment = require('../models/Shipment');
const Notification = require('../models/Notification');
const Payout = require('../models/Payout');
const mongoose = require('mongoose');
const { pageParams, pageBody, searchRegex } = require('../utils/listQuery');
const { WAITING } = require('./adminQueueController');

// parivahanService is an optional integration — if the module doesn't exist
// (e.g. during development before the Sarathi/VAHAN API credentials are set)
// we load a no-op stub so the import never crashes the server.
let parivahanService;
try {
  parivahanService = require('../services/parivahanService');
} catch {
  parivahanService = null;
}

/**
 * Wraps a populate() chain so that a single bad/dangling reference in one
 * document (e.g. a Vehicle.driver pointing at a deleted User) can't 500 the
 * entire list. On populate failure we log which document/field failed and
 * retry the same query WITHOUT populate, so the admin still sees the list —
 * just with that one relation left as a raw ObjectId instead of a name.
 */
const safeFind = async (label, queryBuilder, fallbackBuilder) => {
  try {
    return await queryBuilder();
  } catch (err) {
    console.error(`[admin:${label}] populate failed, falling back to unpopulated list:`, err.message);
    if (fallbackBuilder) return fallbackBuilder();
    throw err;
  }
};

// Large or private fields left out of admin lists (onboarding photos are
// data URLs). The review routes return them for one record at a time.
const DRIVER_LIST_HIDDEN = '-password -driverProfile.licensePhoto -driverProfile.idProofPhoto';
const VEHICLE_LIST_HIDDEN = '-documents -photos';

/** A rejection must say why, so the person can fix it. */
const reasonFrom = (body, key = 'reason') => {
  const text = typeof body?.[key] === 'string' ? body[key].trim() : '';
  return text.length >= 3 ? text.slice(0, 500) : null;
};

/** GET /api/admin/drivers?status=pending|approved|suspended&q=&page= */
const getDrivers = async (req, res, next) => {
  try {
    const { approved, status, q } = req.query;
    const filter = { role: 'driver' };
    if (approved !== undefined) filter.isApproved = approved === 'true';
    if (status === 'pending') Object.assign(filter, { isApproved: false, isSuspended: { $ne: true } });
    if (status === 'approved') Object.assign(filter, { isApproved: true, isSuspended: { $ne: true } });
    if (status === 'suspended') filter.isSuspended = true;
    const re = searchRegex(q);
    if (re) filter.$or = [{ name: re }, { phone: re }, { email: re }];

    const sort = req.query.sort === 'oldest' ? { createdAt: 1 } : { createdAt: -1 };
    const p = pageParams(req.query);
    if (!p) {
      const drivers = await User.find(filter).select(DRIVER_LIST_HIDDEN).sort(sort);
      return res.status(200).json({ success: true, drivers });
    }
    const [drivers, total] = await Promise.all([
      User.find(filter).select(DRIVER_LIST_HIDDEN).sort(sort).skip(p.skip).limit(p.limit),
      User.countDocuments(filter),
    ]);
    res.status(200).json(pageBody('drivers', drivers, total, p));
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/drivers/:id/verify — Body: { isApproved: boolean } */
const verifyDriver = async (req, res, next) => {
  try {
    const isApproved = req.body?.isApproved === true;
    const reason = reasonFrom(req.body);
    if (!isApproved && !reason) {
      return res.status(400).json({ success: false, message: 'Give a reason so the driver knows what to fix' });
    }
    const driver = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'driver' },
      {
        $set: {
          isApproved,
          'driverProfile.reviewNote': isApproved ? '' : reason,
          'driverProfile.reviewedAt': new Date(),
        },
      },
      { returnDocument: 'after' }
    ).select(DRIVER_LIST_HIDDEN);

    if (!driver) {
      return res.status(404).json({ success: false, message: 'Driver not found' });
    }
    res.status(200).json({ success: true, driver });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/drivers/:id/suspend — Body: { isSuspended: boolean } */
const suspendDriver = async (req, res, next) => {
  try {
    const { isSuspended } = req.body;
    // Drivers only: admins are protected, other roles go through /users/:id/suspend.
    const driver = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'driver' },
      { isSuspended: !!isSuspended },
      { returnDocument: 'after' }
    ).select(DRIVER_LIST_HIDDEN);

    if (!driver) {
      return res.status(404).json({ success: false, message: 'Driver not found' });
    }
    res.status(200).json({ success: true, driver });
  } catch (err) {
    next(err);
  }
};

/** GET /api/admin/vehicles?verified=false&q=&sort=oldest&page= */
const getVehicles = async (req, res, next) => {
  try {
    const { verified, q } = req.query;
    const filter = {};
    if (verified !== undefined) {
      filter.isVerified = verified === 'true';
    }
    const re = searchRegex(q);
    if (re) filter.registrationNumber = re;

    const sort = req.query.sort === 'oldest' ? { createdAt: 1 } : { createdAt: -1 };
    const p = pageParams(req.query);
    const list = (query) =>
      safeFind(
        'getVehicles',
        () => query().populate('driver', 'name phone').populate('agency', 'name phone'),
        () => query()
      );
    const base = () => Vehicle.find(filter).select(VEHICLE_LIST_HIDDEN).sort(sort);

    if (!p) {
      const vehicles = await list(base);
      return res.status(200).json({ success: true, vehicles });
    }
    const [vehicles, total] = await Promise.all([list(() => base().skip(p.skip).limit(p.limit)), Vehicle.countDocuments(filter)]);
    res.status(200).json(pageBody('vehicles', vehicles, total, p));
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/vehicles/:id/verify — Body: { isVerified: boolean } */
const verifyVehicle = async (req, res, next) => {
  try {
    const isVerified = req.body?.isVerified === true;
    const reason = reasonFrom(req.body);
    if (!isVerified && !reason) {
      return res.status(400).json({ success: false, message: 'Give a reason so the agency knows what to fix' });
    }
    const vehicle = await Vehicle.findByIdAndUpdate(
      req.params.id,
      { $set: { isVerified, reviewNote: isVerified ? '' : reason, reviewedAt: new Date() } },
      { returnDocument: 'after', projection: VEHICLE_LIST_HIDDEN }
    )
      .populate('driver', 'name phone')
      .populate('agency', 'name phone');

    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle not found' });
    }
    res.status(200).json({ success: true, vehicle });
  } catch (err) {
    next(err);
  }
};

/** GET /api/admin/documents?status=pending */
const getDocuments = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status) filter.status = status;

    const documents = await safeFind(
      'getDocuments',
      () =>
        Document.find(filter)
          .populate('owner', 'name phone role')
          .populate('vehicle', 'registrationNumber type')
          .sort({ createdAt: -1 }),
      () => Document.find(filter).sort({ createdAt: -1 })
    );

    res.status(200).json({ success: true, documents });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/documents/:id/review */
const reviewDocument = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: "status must be 'approved' or 'rejected'" });
    }
    const reason = reasonFrom(req.body, 'rejectionReason');
    if (status === 'rejected' && !reason) {
      return res.status(400).json({ success: false, message: 'Give a reason so the owner knows what to fix' });
    }

    const document = await Document.findByIdAndUpdate(
      req.params.id,
      {
        status,
        rejectionReason: status === 'rejected' ? reason : '',
        reviewedBy: req.user?._id || null,
        reviewedAt: new Date(),
      },
      { returnDocument: 'after' }
    )
      .populate('owner', 'name phone role')
      .populate('vehicle', 'registrationNumber type');

    if (!document) {
      return res.status(404).json({ success: false, message: 'Document not found' });
    }
    res.status(200).json({ success: true, document });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/admin/documents/:id/verify-parivahan
 * Lets an admin trigger/re-run the same Parivahan (Sarathi/VAHAN) lookup
 * the driver can run themselves — useful when a document is sitting in
 * the queue because the driver never ran it, or an admin wants to
 * double-check a match before approving manually. Same auto-approve-only
 * behaviour as the driver-facing endpoint: a match approves it, anything
 * else just gets recorded for the admin to judge.
 * Body (driving_license): { dob, dlNumber? }
 * Body (rc): { rcNumber? }
 */
const reVerifyDocumentParivahan = async (req, res, next) => {
  try {
    // Guard: if the Parivahan service module is not yet available, return 501
    if (!parivahanService) {
      return res.status(501).json({
        success: false,
        message: 'Parivahan verification service is not configured on this server',
      });
    }

    const document = await Document.findById(req.params.id)
      .populate('owner', 'name driverProfile.licenseNumber')
      .populate('vehicle', 'registrationNumber');

    if (!document) {
      return res.status(404).json({ success: false, message: 'Document not found' });
    }
    if (!['driving_license', 'rc'].includes(document.type)) {
      return res
        .status(400)
        .json({ success: false, message: "Parivahan verification only applies to 'driving_license' and 'rc' documents" });
    }

    let result;
    let idNumberUsed;
    const ownerName = document.owner?.name;

    if (document.type === 'driving_license') {
      const dlNumber = req.body.dlNumber || document.owner?.driverProfile?.licenseNumber;
      const { dob } = req.body;
      if (!dlNumber) {
        return res.status(400).json({ success: false, message: "dlNumber is required (driver's profile has none on file)" });
      }
      if (!dob) {
        return res.status(400).json({ success: false, message: "dob ('YYYY-MM-DD') is required for driving licence verification" });
      }
      idNumberUsed = dlNumber;
      result = await parivahanService.verifyDrivingLicense({ dlNumber, dob, expectedName: ownerName });
    } else {
      const rcNumber = req.body.rcNumber || document.vehicle?.registrationNumber;
      if (!rcNumber) {
        return res.status(400).json({ success: false, message: 'This document is not linked to a vehicle with a registration number' });
      }
      idNumberUsed = rcNumber;
      result = await parivahanService.verifyRC({ rcNumber, expectedOwnerName: ownerName });
    }

    document.parivahan = {
      checked: true,
      status: result.status || 'failed',
      checkedAt: new Date(),
      idNumberUsed,
      fields: result.fields || null,
      message: result.message || '',
    };

    if (result.matched && document.status === 'pending') {
      document.status = 'approved';
      document.reviewedAt = new Date();
      document.reviewedBy = req.user?._id || null;
    }

    await document.save();

    res.status(200).json({ success: true, document, verification: result });
  } catch (err) {
    next(err);
  }
};

/** GET /api/admin/shipments?status=requested */
const SHIPMENT_VIEWS = {
  waiting: { filter: { status: { $in: WAITING } }, sort: { needsAdmin: -1, createdAt: 1 } },
  needsAdmin: { filter: { status: { $in: WAITING }, needsAdmin: true }, sort: { escalatedAt: 1, createdAt: 1 } },
  active: { filter: { status: { $in: ['assigned', 'accepted', 'picked_up', 'in_transit'] } }, sort: { assignedAt: -1, createdAt: -1 } },
  delivered: { filter: { status: 'delivered' }, sort: { updatedAt: -1 } },
  cancelled: { filter: { status: 'cancelled' }, sort: { updatedAt: -1 } },
  all: { filter: {}, sort: { createdAt: -1 } },
};

const getShipments = async (req, res, next) => {
  try {
    const { status, view, q } = req.query;
    const chosen = SHIPMENT_VIEWS[view] || SHIPMENT_VIEWS.all;
    const filter = { ...chosen.filter };
    if (status) filter.status = status;

    const re = searchRegex(q);
    if (re) {
      const people = await User.find({ $or: [{ name: re }, { phone: re }] }).distinct('_id');
      filter.$or = [
        { 'pickup.city': re },
        { 'drop.city': re },
        { goodsType: re },
        { shipper: { $in: people } },
        { customer: { $in: people } },
        { assignedDriver: { $in: people } },
      ];
      if (mongoose.Types.ObjectId.isValid(String(q).trim())) filter.$or.push({ _id: String(q).trim() });
    }

    let sort = chosen.sort;
    if (req.query.sort === 'oldest') sort = { createdAt: 1 };
    if (req.query.sort === 'newest') sort = { createdAt: -1 };

    const query = () =>
      Shipment.find(filter)
        .populate('shipper', 'name phone')
        .populate('customer', 'name phone')
        .populate('assignedDriver', 'name phone')
        .populate('assignedVehicle', 'registrationNumber')
        .sort(sort);

    const p = pageParams(req.query);
    if (!p) {
      const shipments = await query();
      return res.status(200).json({ success: true, shipments });
    }
    const [shipments, total] = await Promise.all([query().skip(p.skip).limit(p.limit), Shipment.countDocuments(filter)]);
    res.status(200).json(pageBody('shipments', shipments, total, p));
  } catch (err) {
    next(err);
  }
};

/** GET /api/admin/analytics/overview */
const getAnalyticsOverview = async (req, res, next) => {
  try {
    const metrics = {
      todaysRevenue: 0,
      totalRevenue: 0,
      activeShipments: 0,
      pendingVerifications: 0,
      backhaulMatchesDelivered: 0,
      totalDelivered: 0,
      backhaulMatchRate: 0,
      statusBreakdown: { requested: 0, assigned: 0, in_transit: 0, delivered: 0 },
    };

    try {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);

      const [
        totalRevenueAgg,
        todaysRevenueAgg,
        activeShipments,
        pendingVerifications,
        totalDelivered,
        backhaulDelivered,
        statusCounts,
      ] = await Promise.all([
        Shipment.aggregate([
          { $match: { status: 'delivered' } },
          { $group: { _id: null, total: { $sum: { $ifNull: ['$finalPrice', 0] } } } },
        ]),
        Shipment.aggregate([
          { $match: { status: 'delivered', updatedAt: { $gte: startOfToday } } },
          { $group: { _id: null, total: { $sum: { $ifNull: ['$finalPrice', 0] } } } },
        ]),
        Shipment.countDocuments({ status: { $in: ['assigned', 'accepted', 'picked_up', 'in_transit'] } }),
        Document.countDocuments({ status: 'pending' }),
        Shipment.countDocuments({ status: 'delivered' }),
        Shipment.countDocuments({ status: 'delivered', isBackhaulMatch: true }),
        Shipment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      ]);

      metrics.totalRevenue = totalRevenueAgg[0]?.total || 0;
      metrics.todaysRevenue = todaysRevenueAgg[0]?.total || 0;
      metrics.activeShipments = activeShipments;
      metrics.pendingVerifications = pendingVerifications;
      metrics.totalDelivered = totalDelivered;
      metrics.backhaulMatchesDelivered = backhaulDelivered;
      metrics.backhaulMatchRate = totalDelivered > 0 ? Number(((backhaulDelivered / totalDelivered) * 100).toFixed(1)) : 0;

      statusCounts.forEach(({ _id, count }) => {
        if (_id in metrics.statusBreakdown) {
          metrics.statusBreakdown[_id] = count;
        }
      });
    } catch (dbErr) {
      console.log('Analytics aggregation query notice — using interface defaults:', dbErr.message);
    }

    res.status(200).json({ success: true, analytics: metrics });
  } catch (err) {
    next(err);
  }
};

/** GET /api/admin/analytics/trend?days=14 — daily revenue & delivery counts for charting */
const getAnalyticsTrend = async (req, res, next) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 14, 1), 90);

    let trend = [];
    try {
      const since = new Date();
      since.setDate(since.getDate() - days);
      since.setHours(0, 0, 0, 0);

      const result = await Shipment.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            delivered: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] } },
            revenue: {
              $sum: {
                $cond: [{ $eq: ['$status', 'delivered'] }, { $ifNull: ['$finalPrice', 0] }, 0],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]);

      trend = result.map((r) => ({
        day: r._id,
        delivered: r.delivered || 0,
        revenue: r.revenue || 0,
      }));
    } catch (dbErr) {
      console.log('Analytics trend query notice — returning empty trend:', dbErr.message);
    }

    res.status(200).json({ success: true, trend });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/drivers/bulk-verify — Body: { ids: string[], isApproved: boolean } */
const bulkVerifyDrivers = async (req, res, next) => {
  try {
    const { ids } = req.body;
    const isApproved = req.body?.isApproved === true;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'ids must be a non-empty array' });
    }
    const reason = reasonFrom(req.body);
    if (!isApproved && !reason) {
      return res.status(400).json({ success: false, message: 'Give a reason so the drivers know what to fix' });
    }

    await User.updateMany(
      { _id: { $in: ids }, role: 'driver' },
      { $set: { isApproved, 'driverProfile.reviewNote': isApproved ? '' : reason, 'driverProfile.reviewedAt': new Date() } }
    );
    const drivers = await User.find({ _id: { $in: ids }, role: 'driver' }).select(DRIVER_LIST_HIDDEN);

    res.status(200).json({ success: true, drivers });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/vehicles/bulk-verify — Body: { ids: string[], isVerified: boolean } */
const bulkVerifyVehicles = async (req, res, next) => {
  try {
    const { ids } = req.body;
    const isVerified = req.body?.isVerified === true;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'ids must be a non-empty array' });
    }
    const reason = reasonFrom(req.body);
    if (!isVerified && !reason) {
      return res.status(400).json({ success: false, message: 'Give a reason so the agencies know what to fix' });
    }

    await Vehicle.updateMany(
      { _id: { $in: ids } },
      { $set: { isVerified, reviewNote: isVerified ? '' : reason, reviewedAt: new Date() } }
    );
    const vehicles = await Vehicle.find({ _id: { $in: ids } })
      .select(VEHICLE_LIST_HIDDEN)
      .populate('driver', 'name phone')
      .populate('agency', 'name phone');

    res.status(200).json({ success: true, vehicles });
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/documents/bulk-review — Body: { ids: string[], status: 'approved'|'rejected' } */
const bulkReviewDocuments = async (req, res, next) => {
  try {
    const { ids, status } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'ids must be a non-empty array' });
    }
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: "status must be 'approved' or 'rejected'" });
    }
    const reason = reasonFrom(req.body, 'rejectionReason');
    if (status === 'rejected' && !reason) {
      return res.status(400).json({ success: false, message: 'Give a reason so the owners know what to fix' });
    }

    await Document.updateMany(
      { _id: { $in: ids } },
      {
        status,
        rejectionReason: status === 'rejected' ? reason : '',
        reviewedBy: req.user?._id || null,
        reviewedAt: new Date(),
      }
    );
    const documents = await Document.find({ _id: { $in: ids } }).select('_id status');

    res.status(200).json({ success: true, documents });
  } catch (err) {
    next(err);
  }
};

/** GET /api/admin/users?role=buyer&suspended=false — general user directory (any role) */
const getUsers = async (req, res, next) => {
  try {
    const { role, suspended, search, q } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (suspended !== undefined) filter.isSuspended = suspended === 'true';
    const re = searchRegex(q ?? search);
    if (re) filter.$or = [{ name: re }, { email: re }, { phone: re }];

    const sort = req.query.sort === 'oldest' ? { createdAt: 1 } : req.query.sort === 'name' ? { name: 1 } : { createdAt: -1 };
    const p = pageParams(req.query);
    if (!p) {
      const users = await User.find(filter).select(DRIVER_LIST_HIDDEN).sort(sort);
      return res.status(200).json({ success: true, users });
    }
    const [users, total] = await Promise.all([
      User.find(filter).select(DRIVER_LIST_HIDDEN).sort(sort).skip(p.skip).limit(p.limit),
      User.countDocuments(filter),
    ]);
    res.status(200).json(pageBody('users', users, total, p));
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/users/:id/suspend — Body: { isSuspended: boolean } — any non-admin role */
const suspendUser = async (req, res, next) => {
  try {
    const { isSuspended } = req.body;

    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (target.role === 'admin') {
      return res.status(403).json({ success: false, message: 'Admin accounts cannot be suspended from here' });
    }

    target.isSuspended = !!isSuspended;
    await target.save();

    const safeUser = target.toObject();
    delete safeUser.password;
    delete safeUser.otp;

    res.status(200).json({ success: true, user: safeUser });
  } catch (err) {
    next(err);
  }
};

/** POST /api/admin/notifications — Body: { title, message, audience } */
const createBroadcast = async (req, res, next) => {
  try {
    const { title, message, audience } = req.body;

    if (!title?.trim() || !message?.trim()) {
      return res.status(400).json({ success: false, message: 'Title and message are required' });
    }

    const allowedAudiences = ['all', 'buyer', 'shipper', 'driver', 'agency'];
    if (audience && !allowedAudiences.includes(audience)) {
      return res.status(400).json({ success: false, message: `audience must be one of ${allowedAudiences.join(', ')}` });
    }

    const notification = await Notification.create({
      title: title.trim(),
      message: message.trim(),
      audience: audience || 'all',
      sentBy: req.user._id,
    });

    let recipientCount;
    if (notification.audience === 'all') {
      recipientCount = await User.countDocuments({ role: { $ne: 'admin' } });
    } else {
      recipientCount = await User.countDocuments({ role: notification.audience });
    }

    res.status(201).json({ success: true, notification, recipientCount });
  } catch (err) {
    next(err);
  }
};

/** GET /api/admin/notifications — broadcasts sent so far, most recent first */
const getBroadcasts = async (req, res, next) => {
  try {
    const notifications = await Notification.find()
      .populate('sentBy', 'name')
      .sort({ createdAt: -1 })
      .limit(100);

    res.status(200).json({ success: true, notifications });
  } catch (err) {
    next(err);
  }
};

/** GET /api/admin/fleet-density — returns clusters of trucks and pending shipments by city for the heatmap */
const getFleetDensity = async (req, res, next) => {
  try {
    // We group idle/active trucks and pending shipments by city to build a heatmap.
    // For a real heatmap, we'd group by [lng,lat], but city grouping works well for the UI overlay.

    // 1. Get idle trucks (vehicles that are verified, driver is approved, and not currently on an active shipment)
    // For simplicity right now, we'll just pull all vehicles with a current location and group them.
    // Coordinates only: whole vehicle records carry base64 photos and documents.
    const vehicles = await Vehicle.find({ 'currentLocation.coordinates': { $exists: true, $ne: [] } }).select('currentLocation').lean();

    // 2. Get pending shipments (requested or assigned but not accepted)
    const pendingShipments = await Shipment.find({ status: { $in: ['requested', 'assigned'] } }).select('pickup.location').lean();

    // Grouping by city. We'll use the driver's current city if available, otherwise just use coordinates.
    // To make it easy for the frontend, we'll return raw arrays of coordinates for trucks and shipments,
    // and the frontend can use leaflet-heat or circle markers.
    
    const truckCoords = vehicles
      .filter(v => Array.isArray(v.currentLocation?.coordinates) && v.currentLocation.coordinates.length === 2 && v.currentLocation.coordinates[0] !== 0)
      .map(v => v.currentLocation.coordinates);

    const shipmentCoords = pendingShipments
      .filter(s => Array.isArray(s.pickup?.location?.coordinates) && s.pickup.location.coordinates.length === 2 && s.pickup.location.coordinates[0] !== 0)
      .map(s => s.pickup.location.coordinates);

    res.status(200).json({
      success: true,
      trucks: truckCoords,
      shipments: shipmentCoords
    });
  } catch (err) {
    next(err);
  }
};

/** GET /api/admin/payouts?status=open|completed|rejected&q=&sort=oldest|newest&page= */
const getPayouts = async (req, res, next) => {
  try {
    const { status, q } = req.query;
    const filter = {};
    if (status === 'open') filter.status = { $in: ['pending', 'processing'] };
    else if (status) filter.status = status;
    const re = searchRegex(q);
    if (re) {
      const drivers = await User.find({ role: 'driver', $or: [{ name: re }, { phone: re }] }).distinct('_id');
      filter.driver = { $in: drivers };
    }

    // Open requests are a queue (oldest first); history reads newest first.
    const byAge = req.query.sort === 'oldest' ? 1 : req.query.sort === 'newest' ? -1 : status === 'open' ? 1 : -1;
    const sort = { createdAt: byAge };
    const query = () => Payout.find(filter).sort(sort);
    const p = pageParams(req.query);
    const run = (q2) =>
      safeFind(
        'getPayouts',
        () => q2().populate('driver', 'name phone'),
        () => q2()
      );
    if (!p) {
      const payouts = await run(query);
      return res.status(200).json({ success: true, payouts });
    }
    const [payouts, total] = await Promise.all([run(() => query().skip(p.skip).limit(p.limit)), Payout.countDocuments(filter)]);
    res.status(200).json(pageBody('payouts', payouts, total, p));
  } catch (err) {
    next(err);
  }
};

/** PATCH /api/admin/payouts/:id — Body: { status: 'completed' | 'rejected', notes?: string } */
const processPayout = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['completed', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be completed or rejected' });
    }
    const reason = reasonFrom(req.body, 'notes');
    if (status === 'rejected' && !reason) {
      return res.status(400).json({ success: false, message: 'Give a reason so the driver knows why' });
    }
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Payout not found' });
    }

    // Only one decision per payout, even if two admins click at once.
    const set = { status, processedAt: new Date(), processedBy: req.user._id };
    if (reason) set.notes = reason;
    const payout = await Payout.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ['pending', 'processing'] } },
      { $set: set },
      { returnDocument: 'after' }
    ).populate('driver', 'name phone');

    if (!payout) {
      const existing = await Payout.findById(req.params.id).select('status');
      if (!existing) return res.status(404).json({ success: false, message: 'Payout not found' });
      return res.status(409).json({ success: false, message: `This payout is already ${existing.status}` });
    }

    res.status(200).json({ success: true, payout });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/admin/shipments/:id/payment
 * Records that the shipper has paid for this trip, so its driver can
 * withdraw their share. Freight bookings can't be marked here: they are
 * paid online through their order. Cannot be undone from the app.
 */
const markShipmentPaid = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Shipment not found' });
    }
    const shipment = await Shipment.findById(req.params.id).select('order status deliveryPaymentStatus');
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (shipment.order) {
      return res.status(400).json({ success: false, message: 'This booking is paid online through its order.' });
    }
    if (shipment.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'A cancelled shipment cannot be marked paid.' });
    }
    if (shipment.deliveryPaymentStatus === 'paid') {
      return res.status(200).json({ success: true, alreadyPaid: true, shipment });
    }
    const updated = await Shipment.findOneAndUpdate(
      { _id: shipment._id, order: null, deliveryPaymentStatus: { $ne: 'paid' } },
      { $set: { deliveryPaymentStatus: 'paid', deliveryPaidAt: new Date(), deliveryPaymentMarkedBy: req.user._id } },
      { returnDocument: 'after', projection: '_id status deliveryPaymentStatus deliveryPaidAt' }
    );
    res.status(200).json({ success: true, shipment: updated || shipment });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  markShipmentPaid,
  getDrivers,
  verifyDriver,
  suspendDriver,
  getVehicles,
  verifyVehicle,
  getDocuments,
  reviewDocument,
  reVerifyDocumentParivahan,
  getShipments,
  getAnalyticsOverview,
  getAnalyticsTrend,
  bulkVerifyDrivers,
  bulkVerifyVehicles,
  bulkReviewDocuments,
  getUsers,
  suspendUser,
  createBroadcast,
  getBroadcasts,
  getFleetDensity,
  getPayouts,
  processPayout,
};