const Razorpay = require("razorpay");

// The client is created on first use rather than at import time, so the
// server (and the test suite) can start even when Razorpay keys are not
// configured; only the payment endpoints themselves will then fail.
let client = null;
const isConfigured = () =>
  Boolean((process.env.RAZORPAY_KEY_ID || "").trim() && (process.env.RAZORPAY_KEY_SECRET || "").trim());

const getClient = () => {
  if (!isConfigured()) {
    // Blank keys (as shipped in .env.example) must not crash the server.
    // Only payment calls fail, with a clear 503 instead of a stack trace.
    const err = new Error("Online payments are not configured on this server");
    err.statusCode = 503;
    throw err;
  }
  if (!client) {
    client = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID.trim(),
      key_secret: process.env.RAZORPAY_KEY_SECRET.trim(),
    });
  }
  return client;
};

module.exports = {
  isConfigured,
  get orders() {
    return getClient().orders;
  },
  get payments() {
    return getClient().payments;
  },
};
