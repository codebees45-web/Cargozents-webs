const Message = require('../models/Message');
const Shipment = require('../models/Shipment');

const getMessages = async (req, res, next) => {
  try {
    const { shipmentId } = req.params;
    const shipment = await Shipment.findById(shipmentId);
    
    if (!shipment) {
      return res.status(404).json({ success: false, message: 'Shipment not found' });
    }

    const messages = await Message.find({ shipment: shipmentId })
      .sort({ createdAt: 1 })
      .populate('sender', 'name role');

    res.status(200).json({ success: true, messages });
  } catch (err) {
    next(err);
  }
};

const sendMessage = async (req, res, next) => {
  try {
    const { shipmentId } = req.params;
    const { content } = req.body;

    const shipment = await Shipment.findById(shipmentId);
    if (!shipment) {
      return res.status(404).json({ success: false, message: 'Shipment not found' });
    }

    const message = await Message.create({
      shipment: shipmentId,
      sender: req.user._id,
      content,
    });

    const populatedMessage = await message.populate('sender', 'name role');

    // Emit via Socket.io to the shipment room
    const io = req.app.get('io');
    if (io) {
      io.to(`shipment_${shipmentId}`).emit('new-message', populatedMessage);
    }

    // Determine recipient for push notification
    const recipientId = req.user.role === 'shipper' ? shipment.assignedDriver : shipment.shipper;
    if (recipientId) {
      const User = require('../models/User');
      const recipient = await User.findById(recipientId);
      if (recipient && recipient.pushTokens && recipient.pushTokens.length > 0) {
        const { sendPushNotification } = require('../utils/push');
        await sendPushNotification(
          recipient.pushTokens,
          `New message from ${req.user.name}`,
          content.length > 100 ? content.substring(0, 97) + '...' : content,
          { shipmentId: shipment._id.toString(), type: 'chat' }
        );
      }
    }

    res.status(201).json({ success: true, message: populatedMessage });
  } catch (err) {
    next(err);
  }
};

module.exports = { getMessages, sendMessage };
