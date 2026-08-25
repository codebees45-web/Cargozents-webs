const express = require('express');
const { protect } = require('../middleware/auth');
const { applyPromoCode } = require('../controllers/promoCodeController');

const router = express.Router();

router.post('/apply', protect, applyPromoCode);

module.exports = router;
