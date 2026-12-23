const Message = require('../models/Message');
const Shipment = require('../models/Shipment');
const Order = require('../models/Order');
const { isParty, isAssignedDriver, partyId } = require('../utils/shipmentAccess');

const canAccessShipmentChat = async (shipment, user) => {
  if (!shipment || !user) return false;
  if (user.role === 'admin') return true;
  if (isParty(shipment, user._id)) return true;
  if (isAssignedDriver(shipment, user._id)) return true;
  if (shipment.assignedAgency && shipment.assignedAgency.equals(user._id)) return true;
  if (user.role === 'buyer' && shipment.order) {
    const ownsOrder = await Order.exists({ _id: shipment.order, buyer: user._id });
    if (ownsOrder) return true;
  }
  return false;
};

const getMessages = async (req, res, next) => {
  try {
    const { shipmentId } = req.params;
    const shipment = await Shipment.findById(shipmentId);
    
    if (!shipment) {
      return res.status(404).json({ success: false, message: 'Shipment not found' });
    }
    if (!(await canAccessShipmentChat(shipment, req.user))) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this chat' });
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
    if (!(await canAccessShipmentChat(shipment, req.user))) {
      return res.status(403).json({ success: false, message: 'Not authorized to message on this shipment' });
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
    // Driver writes to the booking party; anyone else writes to the driver.
    const recipientId = isAssignedDriver(shipment, req.user._id) ? partyId(shipment) : shipment.assignedDriver;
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

module.exports = { getMessages, sendMessage, canAccessShipmentChat };
