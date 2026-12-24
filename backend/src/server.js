// Load environment variables FIRST
const dns = require("dns");
dns.setDefaultResultOrder("ipv4first");

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const path = require("path");

const connectDB = require("./config/db");
const User = require("./models/User");
const Vehicle = require("./models/Vehicle");
const Shipment = require("./models/Shipment");
const Order = require("./models/Order");
const { canAccessShipmentChat } = require("./controllers/chatController");
const { isParty } = require("./utils/shipmentAccess");
const { startOfferScheduler, stopOfferScheduler } = require("./utils/offerScheduler");
const errorHandler = require("./middleware/errorHandler");
const { initWhatsApp } = require("./utils/whatsappClient");

// Route Imports
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const shipmentRoutes = require("./routes/shipmentRoutes");
const driverRoutes = require("./routes/driverRoutes");
const adminRoutes = require("./routes/adminRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const complaintRoutes = require("./routes/complaintRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const subscriptionRoutes = require("./routes/subscriptionRoutes");
const agencyRoutes = require('./routes/agencyRoutes');
const shipmentAnalyticsRoutes = require('./routes/shipmentAnalyticsRoutes');
const pricingRoutes = require("./routes/pricingRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const mapsRoutes = require("./routes/mapsRoutes");
const chatRoutes = require("./routes/chatRoutes");
const promoCodeRoutes = require("./routes/promoCodeRoutes");

const supportRoutes = require("./routes/supportRoutes");

const logger = require("./utils/logger");

const app = express();
let server = null;

// CLIENT_URL verification logic
const allowedOrigins = new Set(
  (process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);

const isAllowedOrigin = (origin) => {
  if (!origin || allowedOrigins.has(origin)) return true;

  return (
    process.env.NODE_ENV !== "production" &&
    /^http:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}):\d+$/.test(origin)
  );
};

const shutdown = (signal) => {
  logger.info(`${signal} received — shutting down`);
  stopOfferScheduler();
  const finish = () => process.exit(0);

  if (!server) return finish();

  server.close(() => {
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState === 0) return finish();
    mongoose.connection.close().then(finish).catch(finish);
  });

  setTimeout(finish, 2000).unref();
};

const http = require("http");

const listenOnPort = (port) =>
  new Promise((resolve, reject) => {
    const maxAttempts = process.env.NODE_ENV === 'production' ? 1 : 8;
    let attempt = 0;

    const tryListen = () => {
      attempt += 1;
      const srv = http.createServer(app);

      const io = new Server(srv, {
        cors: {
          origin(origin, callback) {
            if (isAllowedOrigin(origin)) return callback(null, true);
            return callback(new Error(`Socket CORS origin not allowed: ${origin}`));
          },
          credentials: true,
        },
      });

      app.set("io", io);

      io.use(async (socket, next) => {
        try {
          const authHeader = socket.handshake.headers?.authorization;
          const headerToken = authHeader?.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
          const token = socket.handshake.auth?.token || headerToken;
          if (!token) return next(new Error("Authentication error: no token"));

          const decoded = jwt.verify(token, process.env.JWT_SECRET);
          const user = await User.findById(decoded.id || decoded._id).select("_id role isSuspended name");
          if (!user || user.isSuspended) {
            return next(new Error("Authentication error: unauthorized"));
          }
          socket.user = user;
          return next();
        } catch {
          return next(new Error("Authentication error: invalid token"));
        }
      });

      io.on("connection", (socket) => {
        logger.info(`Socket Connected: ${socket.id}`);

        socket.on("join-booking", async (bookingId) => {
          try {
            if (!bookingId || !mongoose.isValidObjectId(bookingId)) return;
            const order = await Order.findById(bookingId).select("buyer shipper driver");
            if (!order) return;
            const uid = socket.user._id;
            const allowed =
              socket.user.role === "admin" ||
              (order.buyer && order.buyer.equals(uid)) ||
              (order.shipper && order.shipper.equals(uid)) ||
              (order.driver && order.driver.equals(uid));
            if (allowed) {
              socket.join(bookingId);
              logger.info(`${socket.id} joined booking ${bookingId}`);
            }
          } catch {
            // ignore invalid lookup
          }
        });

        // Live GPS tracking rooms. A tracking screen (buyer/shipper/admin/
        // driver) joins `vehicle:<id>` for one vehicle's map, or the single
        // shared `fleet` room for the network-wide admin/agency map. The actual
        // `location-update` / `location-stopped` events are emitted
        // server-side from driverController once a fix is validated and
        // persisted — nothing here trusts a client to broadcast its own
        // position directly.
        socket.on("leave-booking", (bookingId) => {
          if (bookingId && mongoose.isValidObjectId(bookingId)) socket.leave(String(bookingId));
        });

        socket.on("join-tracking", async ({ vehicleId, fleet } = {}) => {
          try {
            // Whole-network positions are for admins only. An agency's fleet
            // map gets its own room, fed only with its own trucks.
            if (fleet && socket.user?.role === "admin") socket.join("fleet");
            if (fleet && socket.user?.role === "agency") socket.join(`agency:${socket.user._id}`);
            if (!vehicleId || !mongoose.isValidObjectId(vehicleId)) return;
            if (socket.user.role === "admin") {
              socket.join(`vehicle:${vehicleId}`);
              return;
            }
            const uid = socket.user._id;
            const ownsVehicle = await Vehicle.exists({
              _id: vehicleId,
              $or: [{ driver: uid }, { agency: uid }],
            });
            if (ownsVehicle) {
              socket.join(`vehicle:${vehicleId}`);
              return;
            }
            const activeShipment = await Shipment.findOne({
              assignedVehicle: vehicleId,
              status: { $in: ["accepted", "picked_up", "in_transit", "assigned"] },
            }).select("shipper customer order");
            if (!activeShipment) return;
            if (isParty(activeShipment, uid)) {
              socket.join(`vehicle:${vehicleId}`);
              return;
            }
            if (socket.user.role === "buyer" && activeShipment.order) {
              const ownsOrder = await Order.exists({ _id: activeShipment.order, buyer: uid });
              if (ownsOrder) socket.join(`vehicle:${vehicleId}`);
            }
          } catch {
            // ignore invalid lookup
          }
        });

        socket.on("leave-tracking", ({ vehicleId, fleet } = {}) => {
          if (vehicleId) socket.leave(`vehicle:${vehicleId}`);
          if (fleet) {
            socket.leave("fleet");
            if (socket.user?.role === "agency") socket.leave(`agency:${socket.user._id}`);
          }
        });

        socket.on("join-chat", async (shipmentId) => {
          try {
            if (!shipmentId || !mongoose.isValidObjectId(shipmentId)) return;
            const shipment = await Shipment.findById(shipmentId).select(
              "shipper customer assignedDriver assignedAgency order"
            );
            if (await canAccessShipmentChat(shipment, socket.user)) {
              socket.join(`shipment_${shipmentId}`);
            }
          } catch {
            // ignore invalid lookup
          }
        });

        socket.on("leave-chat", (shipmentId) => {
          if (shipmentId) socket.leave(`shipment_${shipmentId}`);
        });

        // WebRTC Signaling Events
        socket.on("call-user", (data) => {
          // data: { roomId (shipmentId), offer, callerId, callerName }
          socket.to(`shipment_${data.roomId}`).emit("incoming-call", data);
        });

        socket.on("make-answer", (data) => {
          // data: { roomId, answer }
          socket.to(`shipment_${data.roomId}`).emit("call-answered", data);
        });

        socket.on("ice-candidate", (data) => {
          // data: { roomId, candidate }
          socket.to(`shipment_${data.roomId}`).emit("ice-candidate", data);
        });

        socket.on("end-call", (data) => {
          socket.to(`shipment_${data.roomId}`).emit("call-ended", data);
        });

        socket.on("disconnect", () => {
          logger.info(`Socket Disconnected: ${socket.id}`);
        });
      });

      srv.once('error', (err) => {
        srv.close();
        if (err.code === 'EADDRINUSE' && attempt < maxAttempts) {
          logger.warn(`Port ${port} busy — retrying in 1s (${attempt}/${maxAttempts})`);
          setTimeout(tryListen, 1000).unref();
          return;
        }
        reject(err);
      });

      srv.listen(port, () => resolve(srv));
    };

    tryListen();
  });

const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;
    server = await listenOnPort(PORT);
    logger.info(`Server running on port ${PORT}`);
    // Releases scheduled jobs, widens driver searches, escalates to admins.
    startOfferScheduler();
    console.log(`Server running on port ${PORT}`);

    // Start WhatsApp in the background after HTTP is listening so first-time
    // login/signup requests are never delayed by Puppeteer startup.
    if (process.env.WHATSAPP_ENABLED === 'true') {
      setTimeout(() => initWhatsApp(), 2000).unref();
    } else {
      logger.info('WhatsApp client is disabled (set WHATSAPP_ENABLED=true to enable)');
    }
  } catch (err) {
    if (err.code === 'EADDRINUSE') {
      logger.error(`Port ${process.env.PORT || 5000} is still in use. Close other backend terminals and run npm run dev again.`);
      console.error(`Port ${process.env.PORT || 5000} is still in use. Close other backend terminals and run npm run dev again.`);
    } else {
      logger.error(`Startup failed: ${err.message}`);
      console.error(`Startup failed: ${err.message}`);
    }
    process.exit(1);
  }
};

// Trust the first hop proxy (Render/Heroku/nginx/etc.) in production so
// req.ip reflects the real client IP instead of the proxy's — this
// matters for express-rate-limit below, otherwise every request appears
// to come from the same address and shares one limit bucket.
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Global Middleware
app.use(helmet());

app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) return callback(null, true);
      return callback(new Error(`CORS origin not allowed: ${origin}`));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '15mb' }));
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  // Live GPS pings have their own per-driver limiter (locationLimiter in
  // middleware/rateLimit.js). A truck at highway speed sends a few hundred
  // of these in 15 minutes, which would exhaust this shared per-IP budget
  // on its own, and drivers on mobile networks often share an IP.
  skip: (req) => req.path === "/health" || (req.method === "PATCH" && req.path === "/drivers/location"),
  message: { success: false, message: "Too many requests, please try again later." },
});
app.use("/api", globalApiLimiter);

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "CargoZent API is running",
  });
});

// App API Route Mounts
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/shipments", shipmentRoutes);
app.use("/api/drivers", driverRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use('/api/agency', agencyRoutes);
app.use('/api/shipment-analytics', shipmentAnalyticsRoutes);
app.use("/api/pricing", pricingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/maps", mapsRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/promo-codes", promoCodeRoutes);
app.use("/api/support", supportRoutes);

// Public uploads: profile photos only. Verification documents are private
// and are streamed by GET /api/users/documents/:id/file after an auth and
// ownership check. Older documents that were saved into this folder
// ("document-*" files) and anything that isn't an image are refused here,
// so a licence/RC link or an uploaded .html can no longer be opened by
// anyone who has the URL.
const PUBLIC_UPLOAD_NAME = /^\/(?!document-)[A-Za-z0-9._-]+\.(jpe?g|png|webp|gif)$/i;
const guardPublicUploads = (req, res, next) => {
  if (!PUBLIC_UPLOAD_NAME.test(req.path)) {
    return res.status(404).json({ success: false, message: "File not found" });
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  return next();
};
const staticUploadOptions = { dotfiles: "deny", index: false, redirect: false };
app.use(
  "/uploads",
  guardPublicUploads,
  express.static(path.join(__dirname, "uploads"), staticUploadOptions),
  express.static(path.join(__dirname, "../uploads"), staticUploadOptions)
);

// 404 Route handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});

// Global Centralized Error handler
app.use(errorHandler);

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

// Nodemon port cleanup hooks
process.once('SIGUSR2', () => {
  if (!server) return process.kill(process.pid, 'SIGUSR2');
  server.close(() => {
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState === 0) return process.kill(process.pid, 'SIGUSR2');
    mongoose.connection.close().finally(() => process.kill(process.pid, 'SIGUSR2'));
  });
});

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled promise rejection: ${reason}`);
  console.error('Unhandled promise rejection:', reason);
  if (server && server.close) server.close(() => process.exit(1));
});

process.on('uncaughtException', (err) => {
  logger.error(`Uncaught exception: ${err.message}`);
  console.error('Uncaught exception:', err);
  if (server && server.close) server.close(() => process.exit(1));
});

module.exports = app;