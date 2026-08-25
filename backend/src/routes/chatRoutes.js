const express = require('express');
const { protect } = require('../middleware/auth');
const { getMessages, sendMessage } = require('../controllers/chatController');

const router = express.Router();

router.use(protect);

router.get('/:shipmentId', getMessages);
router.post('/:shipmentId', sendMessage);

module.exports = router;
