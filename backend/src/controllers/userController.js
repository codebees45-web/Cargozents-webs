const User = require('../models/User'); // Adjust path to your actual User model

// GET: Fetch current user profile details
const getMyProfile = async (req, res) => {
    try {
        // req.user._id comes from your auth middleware
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }
        res.status(200).json({ success: true, data: user });
    } catch (error) {
        console.error("Fetch Profile Error:", error);
        res.status(500).json({ success: false, message: "Server Error fetching profile." });
    }
};

// POST/PUT: Update user profile & photo
const updateMyProfile = async (req, res) => {
    try {
        const userId = req.user._id;
        
        // Whitelist only: role, isVerified, isApproved, isSuspended etc.
        // must never be settable by the user.
        const updates = {};
        const { name } = req.body || {};
        if (typeof name === 'string' && name.trim()) updates.name = name.trim();

        // If Multer caught a new uploaded file, save the path
        if (req.file) {
            updates.profileImage = `/uploads/${req.file.filename}`;
        }

        // Update the user in MongoDB
        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $set: updates },
            { returnDocument: 'after', runValidators: true }
        ).select('-password');

        res.status(200).json({
            success: true,
            message: "Profile updated successfully!",
            data: updatedUser
        });

    } catch (error) {
        console.error("Update Profile Error:", error);
        res.status(500).json({ success: false, message: "Server Error saving profile." });
    }
};

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Document = require('../models/Document');
const { detectFileType, PRIVATE_DOCUMENT_DIR, LEGACY_UPLOAD_DIRS } = require('../utils/upload');

const DOCUMENT_TYPES = Document.schema.path('type').enumValues;

const removeFileQuietly = (filePath) => {
    if (!filePath) return;
    fs.promises.unlink(filePath).catch(() => {});
};

const uploadDocument = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        const { type, vehicleId } = req.body;
        if (!type || !DOCUMENT_TYPES.includes(type)) {
            removeFileQuietly(req.file.path);
            return res.status(400).json({ success: false, message: "A valid document type is required" });
        }
        if (vehicleId && !mongoose.Types.ObjectId.isValid(vehicleId)) {
            removeFileQuietly(req.file.path);
            return res.status(400).json({ success: false, message: "Invalid vehicleId" });
        }

        // Find existing pending or rejected document of this type for this owner/vehicle
        const query = { owner: req.user._id, type };
        if (vehicleId) query.vehicle = vehicleId;

        let doc = await Document.findOne(query);
        let previousFile = null;

        if (doc) {
            previousFile = doc.storedFile;
            doc.storedFile = req.file.filename;
            doc.fileUrl = `/api/users/documents/${doc._id}/file`;
            doc.status = 'pending';
            doc.rejectionReason = '';
            // A driver sending a new document after a rejection is reviewed again.
            await User.updateOne(
                { _id: req.user._id, role: 'driver', isApproved: false },
                { $set: { 'driverProfile.reviewNote': '' } }
            );
            await doc.save();
        } else {
            const _id = new mongoose.Types.ObjectId();
            doc = await Document.create({
                _id,
                owner: req.user._id,
                vehicle: vehicleId || null,
                type,
                storedFile: req.file.filename,
                // Authenticated route: the file itself is never public.
                fileUrl: `/api/users/documents/${_id}/file`,
                status: 'pending'
            });
        }

        if (previousFile && previousFile !== req.file.filename) {
            removeFileQuietly(path.join(PRIVATE_DOCUMENT_DIR, path.basename(previousFile)));
        }

        res.status(200).json({
            success: true,
            message: "Document uploaded successfully and pending verification.",
            document: doc
        });

        // Async OCR processing
        if (req.file.mimetype.startsWith('image/')) {
            const { extractTextFromImage, parseExtractedText } = require('../utils/ocrService');
            extractTextFromImage(req.file.path).then(async (rawText) => {
                if (rawText) {
                    const parsedData = parseExtractedText(rawText, doc.type);
                    doc.extractedData = parsedData;
                    await doc.save();
                }
            }).catch(err => {
                console.error("Async OCR Error:", err);
            });
        }

    } catch (error) {
        console.error("Upload Document Error:", error);
        removeFileQuietly(req.file?.path);
        res.status(500).json({ success: false, message: "Server Error uploading document." });
    }
};

/**
 * GET /api/users/documents/:id/file
 * Streams a verification document to its owner or to an admin. Documents
 * are never served from the public /uploads folder.
 */
const getDocumentFile = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ success: false, message: "Document not found" });
        }

        const doc = await Document.findById(req.params.id);
        if (!doc) {
            return res.status(404).json({ success: false, message: "Document not found" });
        }

        const isOwner = doc.owner.equals(req.user._id);
        const isAdmin = String(req.user.role || '').toLowerCase() === 'admin';
        if (!isOwner && !isAdmin) {
            return res.status(403).json({ success: false, message: "Not authorized to view this document" });
        }

        // Resolve the file on disk. basename() stops any path traversal.
        let candidates = [];
        if (doc.storedFile) {
            candidates = [path.join(PRIVATE_DOCUMENT_DIR, path.basename(doc.storedFile))];
        } else if (typeof doc.fileUrl === 'string' && doc.fileUrl.startsWith('/uploads/')) {
            // Document uploaded before files were made private.
            const name = path.basename(doc.fileUrl);
            candidates = LEGACY_UPLOAD_DIRS.map((dir) => path.join(dir, name));
        } else {
            // Externally hosted (e.g. Cloudinary) — nothing stored locally.
            return res.status(404).json({ success: false, message: "This document is hosted externally", url: doc.fileUrl });
        }

        let buffer = null;
        for (const candidate of candidates) {
            try {
                buffer = await fs.promises.readFile(candidate);
                break;
            } catch (e) {
                // try next location
            }
        }
        if (!buffer) {
            return res.status(404).json({ success: false, message: "Document file not found" });
        }

        // Only ever serve verified images/PDFs, with the type taken from the
        // file's bytes. Anything else (e.g. an old HTML upload) is refused.
        const fileType = detectFileType(buffer);
        if (!fileType) {
            return res.status(415).json({ success: false, message: "Stored file is not a valid image or PDF" });
        }

        res.set({
            'Content-Type': fileType.mime,
            'Content-Length': buffer.length,
            'Content-Disposition': `inline; filename="${doc.type}-${doc._id}.${fileType.ext}"`,
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox",
            'Cache-Control': 'private, no-store',
        });
        return res.status(200).send(buffer);
    } catch (error) {
        console.error("Get Document File Error:", error);
        res.status(500).json({ success: false, message: "Server Error fetching document." });
    }
};

const getDocuments = async (req, res) => {
    try {
        const documents = await Document.find({ owner: req.user._id })
            .populate('vehicle', 'registrationNumber type')
            .sort({ createdAt: -1 });
        
        res.status(200).json({ success: true, documents });
    } catch (error) {
        console.error("Get Documents Error:", error);
        res.status(500).json({ success: false, message: "Server Error fetching documents." });
    }
};

const updatePushToken = async (req, res) => {
    try {
        const { pushToken } = req.body;
        if (!pushToken) {
            return res.status(400).json({ success: false, message: "Push token is required" });
        }

        const user = await User.findById(req.user._id);
        if (!user.pushTokens.includes(pushToken)) {
            user.pushTokens.push(pushToken);
            await user.save();
        }

        res.status(200).json({ success: true, message: "Push token registered successfully" });
    } catch (error) {
        console.error("Update Push Token Error:", error);
        res.status(500).json({ success: false, message: "Server Error registering push token." });
    }
};

module.exports = { getMyProfile, updateMyProfile, uploadDocument, getDocuments, getDocumentFile, updatePushToken };