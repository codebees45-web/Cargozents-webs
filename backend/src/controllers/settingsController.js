const PlatformSettings = require('../models/PlatformSettings');

const SECTIONS = {
  platform: ['newRegistrations', 'autoVerifyReturningDrivers', 'maintenanceMode'],
  moderation: ['autoEscalateComplaints', 'requireDocReviewBeforeDispatch'],
  security: ['twoFactor'],
  preferences: ['timezone', 'currency'],
};

const loadSettings = async () =>
  (await PlatformSettings.findOne({ key: 'platform' })) || new PlatformSettings();

/** GET /api/admin/settings */
const getSettings = async (req, res, next) => {
  try {
    res.json({ success: true, settings: await loadSettings() });
  } catch (err) {
    next(err);
  }
};

/** PUT /api/admin/settings */
const updateSettings = async (req, res, next) => {
  try {
    const settings = await loadSettings();
    for (const [section, fields] of Object.entries(SECTIONS)) {
      for (const field of fields) {
        const value = req.body?.[section]?.[field];
        if (value !== undefined) settings.set(`${section}.${field}`, value);
      }
    }
    await settings.save();
    res.json({ success: true, settings });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: err.message });
    }
    next(err);
  }
};

module.exports = { getSettings, updateSettings };
