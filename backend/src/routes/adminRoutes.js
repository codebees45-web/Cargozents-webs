const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const {
  getDrivers,
  verifyDriver,
  suspendDriver,
  getVehicles,
  verifyVehicle,
  getDocuments,
  reviewDocument,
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
  markShipmentPaid,
} = require('../controllers/adminController');

const { getSettings, updateSettings } = require('../controllers/settingsController');
const { getQueueSummary, getReviewQueue, getDriverReview, getVehicleReview } = require('../controllers/adminQueueController');

const router = express.Router();

router.use(protect, authorize('admin'));

// Daily work: what's waiting, and the things to review.
router.get('/queue', getQueueSummary);
router.get('/review-queue', getReviewQueue);
router.get('/drivers/:id/review', getDriverReview);
router.get('/vehicles/:id/review', getVehicleReview);

router.get('/settings', getSettings);
router.put('/settings', updateSettings);

router.get('/users', getUsers);
router.patch('/users/:id/suspend', suspendUser);

router.post('/notifications', createBroadcast);
router.get('/notifications', getBroadcasts);

router.get('/drivers', getDrivers);
router.patch('/drivers/:id/verify', verifyDriver);
router.patch('/drivers/:id/suspend', suspendDriver);
router.patch('/drivers/bulk-verify', bulkVerifyDrivers);

router.get('/vehicles', getVehicles);
router.patch('/vehicles/:id/verify', verifyVehicle);
router.patch('/vehicles/bulk-verify', bulkVerifyVehicles);

router.get('/documents', getDocuments);
router.patch('/documents/:id/review', reviewDocument);
router.patch('/documents/bulk-review', bulkReviewDocuments);

router.get('/shipments', getShipments);
router.patch('/shipments/:id/payment', markShipmentPaid);
router.get('/fleet-density', getFleetDensity);

router.get('/analytics/overview', getAnalyticsOverview);
router.get('/analytics/trend', getAnalyticsTrend);

router.get('/payouts', getPayouts);
router.patch('/payouts/:id', processPayout);

module.exports = router;