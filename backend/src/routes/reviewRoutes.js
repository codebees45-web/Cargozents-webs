const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const {
  reviewShipmentDriver,
  reviewOrderShipper,
  getReviewsForUser,
} = require('../controllers/reviewController');

const router = express.Router();

router.use(protect);

// The booking party (shipper, or customer for freight) rates the driver.
router.post('/shipment/:shipmentId', authorize('shipper', 'buyer'), reviewShipmentDriver);
router.post('/order/:orderId', authorize('buyer'), reviewOrderShipper);
router.get('/user/:userId', getReviewsForUser);

module.exports = router;