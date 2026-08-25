const express = require('express');
const { protect } = require('../middleware/auth');
const upload = require('../utils/upload');
const { getMyProfile, updateMyProfile, uploadDocument, getDocuments, updatePushToken } = require('../controllers/userController');

const router = express.Router();

// All profile routes are protected by auth middleware
router.use(protect);

// GET: Fetch existing signup/onboarding details
router.get('/profile', getMyProfile);

// POST: Save/Update profile details and images
router.post('/profile', upload.single('profilePhoto'), updateMyProfile);

// GET: Fetch user verification documents
router.get('/documents', getDocuments);

// POST: Upload verification document
router.post('/documents', upload.single('document'), uploadDocument);

// POST: Register push token
router.post('/push-token', updatePushToken);

module.exports = router;