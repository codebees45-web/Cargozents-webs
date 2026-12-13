const ContactMessage = require("../models/ContactMessage");
const logger = require("../utils/logger");

exports.submitContact = async (req, res) => {
  try {
    const { name, email, message } = req.body;
    const valid = [name, email, message].every((v) => typeof v === "string" && v.trim());

    if (!valid || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please provide your name, a valid email and a message",
      });
    }

    if (name.length > 100 || email.length > 200 || message.length > 2000) {
      return res.status(400).json({ success: false, message: "Message is too long" });
    }

    await ContactMessage.create({ name, email, message });

    return res.status(201).json({ success: true, message: "Message received" });
  } catch (err) {
    logger.error(`Error in contact form submission: ${err.message}`);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
