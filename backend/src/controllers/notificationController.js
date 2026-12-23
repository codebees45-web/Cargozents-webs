const Notification = require('../models/Notification');

/** GET /api/notifications/my — broadcasts for the user's role (or 'all') plus messages sent to this user */
const getMyNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({
      $or: [
        { recipient: null, audience: { $in: ['all', req.user.role] } },
        { recipient: req.user._id },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(50);

    res.status(200).json({ success: true, notifications });
  } catch (err) {
    next(err);
  }
};

module.exports = { getMyNotifications };