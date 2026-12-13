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
            { new: true, runValidators: true }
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

const Document = require('../models/Document');

const uploadDocument = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        const { type, vehicleId } = req.body;
        if (!type) {
            return res.status(400).json({ success: false, message: "type is required" });
        }

        const url = `/uploads/${req.file.filename}`;
        
        // Find existing pending or rejected document of this type for this owner/vehicle
        const query = { owner: req.user._id, type };
        if (vehicleId) query.vehicle = vehicleId;
        
        let doc = await Document.findOne(query);

        if (doc) {
            doc.fileUrl = url;
            doc.status = 'pending';
            doc.rejectionReason = '';
            await doc.save();
        } else {
            doc = await Document.create({
                owner: req.user._id,
                vehicle: vehicleId || null,
                type,
                fileUrl: url,
                status: 'pending'
            });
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
        res.status(500).json({ success: false, message: "Server Error uploading document." });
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

module.exports = { getMyProfile, updateMyProfile, uploadDocument, getDocuments, updatePushToken };