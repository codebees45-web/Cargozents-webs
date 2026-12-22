const express = require('express');
const { protect } = require('../middleware/auth');
const { profilePhotoUpload, documentUpload } = require('../utils/upload');
const { getMyProfile, updateMyProfile, uploadDocument, getDocuments, getDocumentFile, updatePushToken } = require('../controllers/userController');

const router = express.Router();

// All profile routes are protected by auth middleware
router.use(protect);

// GET: Fetch existing signup/onboarding details
router.get('/profile', getMyProfile);

// POST: Save/Update profile details and images
router.post('/profile', ...profilePhotoUpload, updateMyProfile);

// GET: Fetch user verification documents
router.get('/documents', getDocuments);

// POST: Upload verification document
router.post('/documents', ...documentUpload, uploadDocument);

// GET: Stream a verification document file (owner or admin only)
router.get('/documents/:id/file', getDocumentFile);

// POST: Register push token
router.post('/push-token', updatePushToken);

module.exports = router;