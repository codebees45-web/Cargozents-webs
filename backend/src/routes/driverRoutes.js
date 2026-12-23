const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const { locationLimiter } = require('../middleware/rateLimit');
const {
  registerVehicle,
  getMyVehicles,
  getMyVehicle,
  uploadDocument,
  getMyDocuments,
  setAvailability,
  setEmptyReturn,
  updateLocation,
  stopSharingLocation,
  getWallet,
  requestPayout,
} = require('../controllers/driverController');

const router = express.Router();

router.use(protect, authorize('driver'));

router.post('/vehicles', registerVehicle);
router.get('/vehicles/mine', getMyVehicles);
router.get('/my-vehicle', getMyVehicle);
router.post('/documents', uploadDocument);
router.get('/documents/mine', getMyDocuments);
router.patch('/availability', setAvailability);
router.patch('/empty-return', setEmptyReturn);
router.patch('/location', locationLimiter, updateLocation);
router.patch('/location/stop', stopSharingLocation);
router.get('/wallet', getWallet);
router.post('/wallet/withdraw', requestPayout);

module.exports = router;