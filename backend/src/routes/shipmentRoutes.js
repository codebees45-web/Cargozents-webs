const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const {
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
  generateInvoice,
  getAvailableLoads,
  claimShipment,
  declineShipment,
  getTripCodes,
  regenerateTripCode,
  getAdminQueue,
} = require('../controllers/shipmentController');

const router = express.Router();

router.use(protect);

router.post('/', authorize('shipper'), createShipment);
router.post('/bulk', authorize('shipper'), bulkCreateShipments);
router.get('/mine', authorize('shipper'), getMyShipments);
router.get('/assigned-to-me', authorize('driver'), getAssignedShipments);
// Open loads near this driver's truck; first to claim gets the load.
router.get('/available-loads', authorize('driver'), getAvailableLoads);
router.get('/agency-fleet', authorize('agency'), getAgencyShipments);
router.get('/admin-queue', authorize('admin'), getAdminQueue);
router.get('/surge', getSurgeMultiplier);
router.get('/prebooking-check', getPrebookingCheck); // Any authenticated user
router.get('/prebooking-suggestions', authorize('admin'), getPrebookingSuggestions);
router.get('/:id/matches', authorize('admin'), getMatchesForShipment);
router.get('/:id/track', getShipmentTracking);
// Optional admin override; normally drivers claim loads themselves.
router.patch('/:id/assign', authorize('admin'), assignShipment);
router.patch('/:id/claim', authorize('driver'), claimShipment);
router.patch('/:id/decline', authorize('driver'), declineShipment);
// Trip codes: never for drivers (also enforced in the controller).
router.get('/:id/codes', authorize('buyer', 'shipper', 'admin'), getTripCodes);
router.post('/:id/codes/:kind/regenerate', authorize('buyer', 'shipper'), regenerateTripCode);
router.patch('/:id/respond', authorize('driver'), respondToAssignment);
router.patch('/:id/status', authorize('driver'), advanceShipmentStatus);
router.get('/:id/invoice', generateInvoice);
router.get('/:id', getShipmentById);

module.exports = router;