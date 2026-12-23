const mongoose = require('mongoose');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Document = require('../models/Document');
const Shipment = require('../models/Shipment');
const Payout = require('../models/Payout');
const Complaint = require('../models/Complaint');

// Jobs still waiting for a truck. 'rejected' is the old status for a
// driver saying no; new rejections reopen the job as 'requested'.
const WAITING = ['requested', 'rejected'];
const OPEN_COMPLAINT = ['open', 'in_progress'];
const OPEN_PAYOUT = ['pending', 'processing'];

// Unapproved drivers with something to look at: onboarding photos, a
// licence number or an uploaded document. Rejected ones (with a note)
// wait until they send new details.
const reviewableDriverFilter = async () => {
  const unapproved = { role: 'driver', isApproved: false, isSuspended: { $ne: true }, 'driverProfile.reviewNote': { $in: ['', null] } };
  const ids = await User.find(unapproved).distinct('_id');
  const withDocs = ids.length ? await Document.distinct('owner', { owner: { $in: ids } }) : [];
  return {
    ...unapproved,
    $or: [
      { 'driverProfile.licensePhoto': { $nin: ['', null] } },
      { 'driverProfile.idProofPhoto': { $nin: ['', null] } },
      { 'driverProfile.licenseNumber': { $nin: ['', null] } },
      { _id: { $in: withDocs } },
    ],
  };
};
const reviewableTruckFilter = { isVerified: false, reviewNote: { $in: ['', null] } };

const since = (doc, field = 'createdAt') => (doc ? doc[field] || doc.createdAt : null);

/**
 * GET /api/admin/queue — the four things an admin clears every day, each
 * with a count and its oldest item.
 */
const getQueueSummary = async (req, res, next) => {
  try {
    const driverFilter = await reviewableDriverFilter();
    const [
      waitingCount,
      needsAdminCount,
      oldestWaiting,
      docCount,
      oldestDoc,
      truckCount,
      oldestTruck,
      driverCount,
      oldestDriver,
      payoutCount,
      payoutTotal,
      oldestPayout,
      complaintCount,
      oldestComplaint,
    ] = await Promise.all([
      Shipment.countDocuments({ status: { $in: WAITING } }),
      Shipment.countDocuments({ status: { $in: WAITING }, needsAdmin: true }),
      Shipment.findOne({ status: { $in: WAITING } }).sort({ createdAt: 1 }).select('pickup.city drop.city createdAt needsAdmin source'),
      Document.countDocuments({ status: 'pending' }),
      Document.findOne({ status: 'pending' }).sort({ createdAt: 1 }).select('type owner createdAt').populate('owner', 'name'),
      Vehicle.countDocuments(reviewableTruckFilter),
      Vehicle.findOne(reviewableTruckFilter).sort({ updatedAt: 1 }).select('registrationNumber updatedAt createdAt'),
      User.countDocuments(driverFilter),
      User.findOne(driverFilter).sort({ updatedAt: 1 }).select('name updatedAt createdAt'),
      Payout.countDocuments({ status: { $in: OPEN_PAYOUT } }),
      Payout.aggregate([{ $match: { status: { $in: OPEN_PAYOUT } } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Payout.findOne({ status: { $in: OPEN_PAYOUT } }).sort({ createdAt: 1 }).select('amount driver createdAt').populate('driver', 'name'),
      Complaint.countDocuments({ status: { $in: OPEN_COMPLAINT } }),
      Complaint.findOne({ status: { $in: OPEN_COMPLAINT } }).sort({ createdAt: 1 }).select('subject createdAt'),
    ]);

    // Oldest thing to review across documents, trucks and driver accounts.
    const reviewCandidates = [
      oldestDoc && { kind: 'document', id: oldestDoc._id, type: oldestDoc.type, name: oldestDoc.owner?.name || null, since: since(oldestDoc) },
      oldestTruck && { kind: 'truck', id: oldestTruck._id, name: oldestTruck.registrationNumber, since: since(oldestTruck, 'updatedAt') },
      oldestDriver && { kind: 'driver', id: oldestDriver._id, name: oldestDriver.name, since: since(oldestDriver, 'updatedAt') },
    ].filter(Boolean);
    reviewCandidates.sort((a, b) => new Date(a.since) - new Date(b.since));

    res.set('Cache-Control', 'no-store');
    res.status(200).json({
      success: true,
      queue: {
        trucks: {
          count: waitingCount,
          needsAdmin: needsAdminCount,
          oldest: oldestWaiting && {
            id: oldestWaiting._id,
            from: oldestWaiting.pickup?.city || null,
            to: oldestWaiting.drop?.city || null,
            freight: oldestWaiting.source === 'freight',
            since: oldestWaiting.createdAt,
          },
        },
        review: {
          count: docCount + truckCount + driverCount,
          documents: docCount,
          trucks: truckCount,
          drivers: driverCount,
          oldest: reviewCandidates[0] || null,
        },
        payouts: {
          count: payoutCount,
          amount: payoutTotal[0]?.total || 0,
          oldest: oldestPayout && { id: oldestPayout._id, name: oldestPayout.driver?.name || null, amount: oldestPayout.amount, since: oldestPayout.createdAt },
        },
        complaints: {
          count: complaintCount,
          oldest: oldestComplaint && { id: oldestComplaint._id, subject: oldestComplaint.subject, since: oldestComplaint.createdAt },
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/admin/review-queue — documents, trucks and driver accounts
 * waiting for a decision, oldest first. List fields only; the files come
 * from the detail routes.
 */
const getReviewQueue = async (req, res, next) => {
  try {
    const driverFilter = await reviewableDriverFilter();
    const [docs, trucks, drivers] = await Promise.all([
      Document.find({ status: 'pending' })
        .sort({ createdAt: 1 })
        .limit(200)
        .select('type owner vehicle expiryDate createdAt extractedData.idNumber')
        .populate('owner', 'name phone role')
        .populate('vehicle', 'registrationNumber type'),
      Vehicle.find(reviewableTruckFilter)
        .sort({ updatedAt: 1 })
        .limit(200)
        .select('registrationNumber type capacityWeight agency driver createdAt updatedAt')
        .populate('agency', 'name phone')
        .populate('driver', 'name phone'),
      User.find(driverFilter).sort({ updatedAt: 1 }).limit(200).select('name phone createdAt updatedAt driverProfile.licenseNumber'),
    ]);

    const items = [
      ...docs.map((d) => ({
        kind: 'document',
        id: d._id,
        type: d.type,
        since: d.createdAt,
        owner: d.owner ? { id: d.owner._id, name: d.owner.name, phone: d.owner.phone, role: d.owner.role } : null,
        vehicle: d.vehicle ? { registrationNumber: d.vehicle.registrationNumber, type: d.vehicle.type } : null,
        expiryDate: d.expiryDate || null,
        readNumber: d.extractedData?.idNumber || null,
      })),
      ...trucks.map((v) => ({
        kind: 'truck',
        id: v._id,
        since: v.updatedAt || v.createdAt,
        registrationNumber: v.registrationNumber,
        type: v.type,
        capacityWeight: v.capacityWeight,
        agency: v.agency ? { name: v.agency.name, phone: v.agency.phone } : null,
        driver: v.driver ? { name: v.driver.name, phone: v.driver.phone } : null,
      })),
      ...drivers.map((u) => ({
        kind: 'driver',
        id: u._id,
        since: u.updatedAt || u.createdAt,
        name: u.name,
        phone: u.phone,
        licenseNumber: u.driverProfile?.licenseNumber || '',
      })),
    ].sort((a, b) => new Date(a.since) - new Date(b.since));

    res.set('Cache-Control', 'no-store');
    res.status(200).json({ success: true, items });
  } catch (err) {
    next(err);
  }
};

/** GET /api/admin/drivers/:id/review — a driver's details and photos to approve. */
const getDriverReview = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Driver not found' });
    }
    const driver = await User.findOne({ _id: req.params.id, role: 'driver' }).select(
      'name phone email profileImage isApproved isSuspended createdAt driverProfile.licenseNumber driverProfile.licensePhoto driverProfile.idProofPhoto driverProfile.reviewNote driverProfile.agency'
    );
    if (!driver) return res.status(404).json({ success: false, message: 'Driver not found' });

    const [documents, trucks] = await Promise.all([
      Document.find({ owner: driver._id })
        .sort({ createdAt: -1 })
        .select('type status rejectionReason expiryDate createdAt vehicle')
        .populate('vehicle', 'registrationNumber'),
      Vehicle.find({ driver: driver._id }).select('registrationNumber type isVerified'),
    ]);

    res.set('Cache-Control', 'private, no-store');
    res.status(200).json({ success: true, driver, documents, trucks });
  } catch (err) {
    next(err);
  }
};

/** GET /api/admin/vehicles/:id/review — a truck with its photo and documents. */
const getVehicleReview = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Vehicle not found' });
    }
    const vehicle = await Vehicle.findById(req.params.id)
      .populate('agency', 'name phone')
      .populate('driver', 'name phone isApproved');
    if (!vehicle) return res.status(404).json({ success: false, message: 'Vehicle not found' });

    const documents = await Document.find({ vehicle: vehicle._id })
      .sort({ createdAt: -1 })
      .select('type status rejectionReason expiryDate createdAt');

    res.set('Cache-Control', 'private, no-store');
    res.status(200).json({ success: true, vehicle, documents });
  } catch (err) {
    next(err);
  }
};

module.exports = { getQueueSummary, getReviewQueue, getDriverReview, getVehicleReview, WAITING };
