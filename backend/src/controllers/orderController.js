const Order = require("../models/Order");
const Product = require("../models/Product");
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
const { resolveCoupon } = require("../config/coupons");
const { calculatePricing, VEHICLE_PRICING } = require("./pricingController");
const { getVehicleClass } = require("../config/vehicleCatalog");
const { createFreightShipment, findOrderShipment, cancelOrderShipment } = require("../utils/tripSync");
const { notifyDrivers } = require("../utils/offerScheduler");
const { haversineKm } = require("../utils/geo");

/**
 * Reserve stock for every line atomically. Each decrement only succeeds
 * while enough stock remains, so simultaneous buyers can't push stock
 * below zero. If any line fails, the lines already reserved are put back.
 * Returns null on success, or the product that ran out.
 */
const reserveStock = async (lines) => {
  const reserved = [];
  for (const line of lines) {
    const updated = await Product.findOneAndUpdate(
      { _id: line.product, isActive: true, stock: { $gte: line.quantity } },
      { $inc: { stock: -line.quantity } },
      { returnDocument: 'after' }
    );
    if (!updated) {
      await Promise.all(
        reserved.map((r) => Product.updateOne({ _id: r.product }, { $inc: { stock: r.quantity } }))
      );
      return line;
    }
    reserved.push(line);
  }
  return null;
};

const restoreStock = (order) =>
  Promise.all(
    (order.items || []).map((i) =>
      Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity } })
    )
  );

// Product-order states that can still be cancelled (nothing is on a truck).
const PRODUCT_CANCELLABLE = ["placed", "confirmed_by_shipper", "awaiting_shipment", "shipment_requested"];
// Shipment states after which the goods are with a driver.
const SHIPMENT_IN_PROGRESS = ["accepted", "picked_up", "in_transit", "delivered"];

/**
 * Cancel a product order exactly once and put its stock back.
 * The status change is a single atomic update guarded on the current
 * status, so two cancels (or a cancel racing a reject) can't restore the
 * stock twice. Any linked shipment that hasn't been picked up is
 * cancelled too. Returns the updated order, or null if it was not in a
 * cancellable state.
 */
const cancelProductOrder = async (orderId, { message, updatedBy, allowedFrom = PRODUCT_CANCELLABLE } = {}) => {
  const Shipment = require("../models/Shipment");

  const active = await Shipment.exists({ order: orderId, status: { $in: SHIPMENT_IN_PROGRESS } });
  if (active) return null;

  const order = await Order.findOneAndUpdate(
    { _id: orderId, orderType: "product", status: { $in: allowedFrom } },
    {
      $set: { status: "cancelled" },
      $push: {
        "tracking.timeline": {
          status: "Cancelled",
          message: message || "Order cancelled",
          createdAt: new Date(),
          ...(updatedBy ? { updatedBy } : {}),
        },
      },
    },
    { returnDocument: 'after' }
  );
  if (!order) return null;

  await restoreStock(order);
  await Shipment.updateMany(
    { order: order._id, status: { $in: ["requested", "assigned", "rejected"] } },
    { $set: { status: "cancelled" }, $push: { trackingHistory: { status: "cancelled", timestamp: new Date() } } }
  );

  // A paid order that gets cancelled is owed a refund.
  if (order.productPaymentStatus === "paid" && !order.payment?.refundStatus) {
    order.payment = order.payment || {};
    order.payment.refundStatus = "pending";
    await order.save();
  }

  return order;
};

/**
 * Create Order (freight / "Book Shipment" flow)
 */
// Never bill for less than the straight-line distance between pickup and
// delivery. A client-reported road distance is accepted only when it is
// plausible (between 1x and 3x straight line); otherwise we fall back to
// the standard 1.3x road factor used elsewhere for pricing.
const billableDistanceKm = (pickup, delivery, clientKm) => {
  const straight = haversineKm(
    [pickup.longitude, pickup.latitude],
    [delivery.longitude, delivery.latitude]
  );
  const km = Number(clientKm);
  if (Number.isFinite(km) && km >= straight && km <= Math.max(straight * 3, 1)) {
    return km;
  }
  return Math.max(straight * 1.3, 1);
};

exports.createOrder = async (req, res) => {
  try {
    const orderId = `CGZ-${Date.now()}`;

    // The fare is always computed here. Anything the client sends in
    // req.body.pricing is ignored, so a buyer can't set their own price.
    const vehicleName = req.body.vehicle?.name;
    if (!Object.prototype.hasOwnProperty.call(VEHICLE_PRICING, vehicleName)) {
      return res.status(400).json({
        success: false,
        message: "Unsupported vehicle type",
      });
    }

    const distanceKm = billableDistanceKm(
      req.body.pickup,
      req.body.delivery,
      req.body.distanceKm
    );

    let quote;
    try {
      quote = calculatePricing({
        distance: distanceKm,
        vehicleType: vehicleName,
        weight: req.body.goods?.weight,
        goodsCategory: req.body.goods?.category,
        fragile: req.body.goods?.fragile,
        hazardous: req.body.goods?.hazardous,
        refrigerated: req.body.goods?.refrigerated,
        insurance: req.body.insurance || "Standard",
        deliveryType: req.body.shipment?.deliveryType,
      });
    } catch (pricingErr) {
      return res.status(400).json({
        success: false,
        message: pricingErr.message,
      });
    }

    if (!(quote.total > 0)) {
      return res.status(400).json({
        success: false,
        message: "Could not calculate a price for this shipment",
      });
    }

    const pricing = {
      baseFare: quote.baseFare,
      distanceCharge: quote.distanceCharge,
      fuelCharge: quote.fuelSurcharge,
      tollCharge: quote.tollCharge,
      insuranceCharge: quote.insuranceCharge,
      gst: quote.gst,
      totalAmount: quote.total,
    };

    const order = await Order.create({
      orderId,
      buyer: req.user._id,
      orderType: "shipment",

      pickup: req.body.pickup,
      delivery: req.body.delivery,

      goods: req.body.goods,

      // Type and class limit come from the shared catalog, never the client.
      vehicle: {
        type: getVehicleClass(vehicleName).vehicleType,
        name: vehicleName,
        capacity: getVehicleClass(vehicleName).maxWeightKg,
      },

      shipment: {
        deliveryType: req.body.shipment?.deliveryType,
        pickupSchedule: req.body.shipment?.pickupSchedule || undefined,
        estimatedDistance: Math.round(distanceKm * 10) / 10,
      },

      pricing,

      documents: req.body.documents || [],

      tracking: {
        currentStatus: "Submitted",
        timeline: [
          {
            status: "Submitted",
            message: "Order created successfully",
            createdAt: new Date(),
          },
        ],
      },
    });

    // Every freight booking becomes a shipment that is offered to nearby
    // drivers. If that fails, don't leave an order nobody can carry.
    let shipment;
    try {
      shipment = await createFreightShipment(order);
    } catch (shipmentErr) {
      await Order.deleteOne({ _id: order._id });
      return res.status(shipmentErr.statusCode || 400).json({
        success: false,
        message: shipmentErr.message,
      });
    }

    res.status(201).json({
      success: true,
      message: "Order created successfully",
      order,
      shipmentId: shipment._id,
    });

    if (shipment.offer?.startedAt) {
      notifyDrivers(shipment, shipment.offer.radiusKm).catch((e) =>
        console.error("Notify nearby drivers failed:", e.message)
      );
    }
    return undefined;
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

/**
 * Create Product Order (Shop / Cart / Checkout flow)
 *
 * Prices and stock are re-read from the database rather than trusted from
 * the client, and all items in the cart must belong to the same shipper
 * (a cart only ever holds one shipper's products at a time on the frontend).
 */
exports.createProductOrder = async (req, res) => {
  try {
    const { items, deliveryAddress, productPaymentMethod, couponCode } = req.body;

    const productIds = items.map((i) => i.product);
    const products = await Product.find({ _id: { $in: productIds } });

    if (products.length !== productIds.length) {
      return res.status(404).json({
        success: false,
        message: "One or more products in your cart could not be found",
      });
    }

    const shipperIds = new Set(products.map((p) => p.shipper.toString()));
    if (shipperIds.size > 1) {
      return res.status(400).json({
        success: false,
        message: "All items in an order must be from the same shipper",
      });
    }

    const productsById = new Map(products.map((p) => [p._id.toString(), p]));

    let productTotal = 0;
    const orderItems = [];

    for (const { product: productId, quantity } of items) {
      const product = productsById.get(productId);

      if (!product.isActive) {
        return res.status(400).json({
          success: false,
          message: `"${product.name}" is no longer available`,
        });
      }
      if (quantity > product.stock) {
        return res.status(400).json({
          success: false,
          message: `Only ${product.stock} of "${product.name}" left in stock`,
        });
      }

      productTotal += product.price * quantity;
      orderItems.push({
        product: product._id,
        quantity,
        priceAtPurchase: product.price,
      });
    }

    const orderId = `CGZ-${Date.now()}`;

    // Reserve stock first, atomically (see reserveStock). The read above is
    // only for prices and friendly messages; it can't stop a race.
    const outOfStock = await reserveStock(orderItems);
    if (outOfStock) {
      const product = productsById.get(outOfStock.product.toString());
      return res.status(409).json({
        success: false,
        message: `Sorry, "${product?.name || "an item"}" just sold out or has fewer left than you asked for`,
      });
    }

    const applied = resolveCoupon(couponCode, productTotal);
    const discountAmount = applied ? applied.discountAmount : 0;
    const finalTotal = Math.max(productTotal - discountAmount, 0);

    let order;
    try {
    order = await Order.create({
      orderId,
      buyer: req.user._id,
      shipper: products[0].shipper,
      orderType: "product",

      items: orderItems,
      productSubtotal: productTotal,
      discountAmount,
      couponCode: applied ? applied.code : null,
      productTotal: finalTotal,
      deliveryAddress,
      productPaymentMethod,
      productPaymentStatus: productPaymentMethod === "cod" ? "pending" : "pending",

      status: "placed",
    });
    } catch (createErr) {
      // Give the reserved stock back if the order couldn't be saved.
      await restoreStock({ items: orderItems });
      throw createErr;
    }

    const populatedOrder = await Order.findById(order._id).populate(
      "items.product"
    );

    return res.status(201).json({
      success: true,
      message: "Order placed successfully",
      order: populatedOrder,
    });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

/**
 * Get Logged-in User Orders
 * Optional ?type=product|shipment query param to filter by order type.
 */
exports.getMyOrders = async (req, res) => {
  try {
    const filter = { buyer: req.user._id };
    if (req.query.type === "product" || req.query.type === "shipment") {
      filter.orderType = req.query.type;
    }

    const orders = await Order.find(filter)
      .populate("driver", "name phone")
      .populate("items.product")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

/**
 * Get Orders Received (shipper's product-catalog orders)
 * Any product order whose items belong to the logged-in shipper.
 */
exports.getReceivedOrders = async (req, res) => {
  try {
    const filter = { shipper: req.user._id, orderType: "product" };

    const orders = await Order.find(filter)
      .populate("buyer", "name email phone")
      .populate("items.product")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

/**
 * Confirm Order (shipper confirms a newly placed product order)
 */
exports.confirmOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (!order.shipper || !order.shipper.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to confirm this order",
      });
    }

    if (order.status !== "placed") {
      return res.status(400).json({
        success: false,
        message: `Order cannot be confirmed from status "${order.status}"`,
      });
    }

    order.status = "confirmed_by_shipper";
    order.tracking.timeline.push({
      status: "Confirmed",
      message: "Order confirmed by shipper",
      createdAt: new Date(),
    });
    await order.save();

    const populatedOrder = await Order.findById(order._id)
      .populate("buyer", "name email phone")
      .populate("items.product");

    res.json({
      success: true,
      message: "Order confirmed",
      order: populatedOrder,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

/**
 * Reject Order (shipper/agency declines a newly placed product order)
 */
exports.rejectOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (!order.shipper || !order.shipper.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to reject this order",
      });
    }

    const rejected = await cancelProductOrder(order._id, {
      allowedFrom: ["placed"],
      updatedBy: req.user._id,
      message: req.body?.reason ? `Rejected by shipper: ${req.body.reason}` : "Rejected by shipper",
    });
    if (!rejected) {
      return res.status(400).json({
        success: false,
        message: `Order cannot be rejected from status "${order.status}"`,
      });
    }

    res.json({
      success: true,
      message: "Order rejected",
      order: rejected,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

/**
 * Assign Truck — retired.
 *
 * Product orders belong to shippers, but trucks belong to agencies and
 * drivers, so this could never succeed. Trucks now find loads themselves:
 * the shipper confirms the order and posts a shipment for it, the load is
 * offered automatically to nearby eligible drivers, and the first driver
 * to accept gets it (PATCH /api/shipments/:id/claim).
 */
exports.assignTruck = async (req, res) => {
  res.status(410).json({
    success: false,
    message:
      "Trucks are no longer assigned to orders by hand. Confirm the order and post a shipment for it; " +
      "nearby drivers are offered the load and the first to accept takes it.",
  });
};

/**
 * Download Order Invoice — streams the PDF generated at payment time.
 * Invoices live outside the publicly-served uploads/ directory (see
 * utils/invoiceService.js) specifically so this auth + ownership check
 * is the only way to reach one; they're not guessable/public files.
 * Reuses the same buyer/shipper/driver/admin check as getOrderById.
 */
exports.getOrderInvoice = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const isBuyer = order.buyer && order.buyer.equals(req.user._id);
    const isShipper = order.shipper && order.shipper.equals(req.user._id);
    const isDriver = order.driver && order.driver.equals(req.user._id);
    const isAdmin = req.user.role === "admin";

    if (!isBuyer && !isShipper && !isDriver && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to view this order's invoice",
      });
    }

    // invoiceNumber is only ever set by utils/invoiceService.js (format
    // "CZ-<timestamp>") and is never user-supplied, but this endpoint
    // builds a filesystem path from it, so validate the shape defensively
    // rather than trusting it blindly.
    if (!order.payment.invoiceNumber || !/^[A-Za-z0-9_-]+$/.test(order.payment.invoiceNumber)) {
      return res.status(404).json({
        success: false,
        message: "No invoice has been generated for this order yet",
      });
    }

    const filePath = path.join(
      __dirname,
      "../../private/invoices",
      `${order.payment.invoiceNumber}.pdf`
    );

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: "Invoice file not found",
      });
    }

    res.download(filePath, `${order.payment.invoiceNumber}.pdf`);
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

/**
 * Get Order By ID (kept below the more specific routes above)
 */
exports.getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate("buyer", "name email")
      .populate("driver", "name phone")
      .populate("shipper", "name")
      .populate("items.product");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const isBuyer = order.buyer && order.buyer._id?.equals(req.user._id);
    const isShipper = order.shipper && order.shipper._id?.equals(req.user._id);
    const isDriver = order.driver && order.driver._id?.equals(req.user._id);
    const isAdmin = req.user.role === "admin";

    if (!isBuyer && !isShipper && !isDriver && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to view this order",
      });
    }

    res.json({
      success: true,
      order,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

/**
 * Order Tracking — status timeline plus, if a truck has been assigned,
 * that vehicle's live position (mirrors shipmentController.getShipmentTracking's
 * shape/auth pattern so the two map components can share logic later).
 */
exports.getOrderTracking = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate("buyer", "name")
      .populate("driver", "name phone");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const isBuyer = order.buyer && order.buyer._id?.equals(req.user._id);
    const isShipper = order.shipper && order.shipper.equals(req.user._id);
    const isDriver = order.driver && order.driver._id?.equals(req.user._id);
    const isAdmin = req.user.role === "admin";

    if (!isBuyer && !isShipper && !isDriver && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to track this order",
      });
    }

    // order.vehicle is a static snapshot copied in at assign-truck time
    // (registrationNumber/type/capacity) — it has no live position. Look
    // the real Vehicle doc up by registration number to get its current
    // currentLocation/locationUpdatedAt/isSharingLocation for the map.
    let vehicle = null;
    let pickup = null;
    let drop = null;
    let driver = order.driver ? { name: order.driver.name, phone: order.driver.phone } : null;
    let linked = null;

    // Order.shipment is the booking-details subdocument, not a reference,
    // so it can't point at the Shipment that's carrying this order. The
    // link is stored on the Shipment side (Shipment.order). Prefer the
    // newest shipment that hasn't been cancelled.
    {
      const Shipment = require("../models/Shipment");
      const linkedShipment = await Shipment.findOne({ order: order._id, status: { $ne: "cancelled" } })
        .sort({ createdAt: -1 })
        .populate("assignedDriver", "name phone")
        .populate("assignedVehicle", "registrationNumber type currentLocation locationUpdatedAt isSharingLocation");
      if (linkedShipment) {
        linked = { id: linkedShipment._id, status: linkedShipment.status, needsAdmin: !!linkedShipment.needsAdmin };
        pickup = linkedShipment.pickup || null;
        drop = linkedShipment.drop || null;
        if (!driver && linkedShipment.assignedDriver) {
          driver = { name: linkedShipment.assignedDriver.name, phone: linkedShipment.assignedDriver.phone };
        }
        if (linkedShipment.assignedVehicle) {
          vehicle = {
            id: linkedShipment.assignedVehicle._id,
            registrationNumber: linkedShipment.assignedVehicle.registrationNumber,
            type: linkedShipment.assignedVehicle.type,
            currentLocation: linkedShipment.assignedVehicle.currentLocation || null,
            locationUpdatedAt: linkedShipment.assignedVehicle.locationUpdatedAt || null,
            isSharingLocation: linkedShipment.assignedVehicle.isSharingLocation || false,
          };
        }
      }
    }

    if (!vehicle && order.vehicle?.registrationNumber) {
      const Vehicle = require("../models/Vehicle");
      const liveVehicle = await Vehicle.findOne({
        registrationNumber: order.vehicle.registrationNumber,
      }).select("registrationNumber type currentLocation locationUpdatedAt isSharingLocation");

      vehicle = {
        registrationNumber: order.vehicle.registrationNumber,
        type: order.vehicle.type,
        currentLocation: liveVehicle?.currentLocation || null,
        locationUpdatedAt: liveVehicle?.locationUpdatedAt || null,
        isSharingLocation: liveVehicle?.isSharingLocation || false,
      };
    }

    const currentStatus = order.orderType === "product" ? order.status : order.tracking?.currentStatus;

    // The driver's phone is shared only while the trip is under way.
    if (driver && linked && !["accepted", "picked_up", "in_transit"].includes(linked.status)) {
      driver = { name: driver.name };
    }

    res.json({
      success: true,
      order,
      tracking: {
        status: currentStatus,
        shipment: linked,
        pickup,
        drop,
        driver,
        vehicle,
        timeline: order.tracking?.timeline || [],
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

/**
 * Cancel Order — works for both shipment and product orders.
 */
exports.cancelOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (!order.buyer.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to cancel this order",
      });
    }

    if (order.orderType === "product") {
      const cancelled = await cancelProductOrder(order._id, {
        updatedBy: req.user._id,
        message: "Order cancelled by buyer",
      });
      if (!cancelled) {
        return res.status(400).json({
          success: false,
          message:
            order.status === "cancelled" || order.status === "delivered"
              ? `Order already ${order.status}`
              : "This order is already on its way and can no longer be cancelled",
        });
      }
      return res.json({
        success: true,
        message: "Order cancelled successfully",
        order: cancelled,
      });
    }

    // Freight booking: only before a driver has picked the load up. The
    // trip is cancelled first so a pickup can't slip in between.
    const FREIGHT_CANCELLABLE = ["Draft", "Submitted", "Admin Review", "Approved", "Driver Assigned", "Driver Accepted"];
    if (!FREIGHT_CANCELLABLE.includes(order.tracking?.currentStatus)) {
      return res.status(400).json({
        success: false,
        message: `This booking can't be cancelled while it is "${order.tracking?.currentStatus}"`,
      });
    }
    const trip = await cancelOrderShipment(order._id);
    if (!trip.ok) {
      return res.status(400).json({
        success: false,
        message: "The driver has already picked up this load, so it can't be cancelled",
      });
    }
    const cancelledFreight = await Order.findOneAndUpdate(
      { _id: order._id, "tracking.currentStatus": { $in: FREIGHT_CANCELLABLE } },
      {
        $set: { "tracking.currentStatus": "Cancelled" },
        $push: {
          "tracking.timeline": {
            status: "Cancelled",
            message: "Order cancelled by buyer",
            createdAt: new Date(),
          },
        },
      },
      { returnDocument: 'after' }
    );
    if (!cancelledFreight) {
      return res.status(400).json({
        success: false,
        message: `This booking can't be cancelled while it is "${order.tracking?.currentStatus}"`,
      });
    }
    if (cancelledFreight.payment?.status === "paid" && !cancelledFreight.payment.refundStatus) {
      cancelledFreight.payment.refundStatus = "pending";
      await cancelledFreight.save();
    }

    return res.json({
      success: true,
      message: "Order cancelled successfully",
      order: cancelledFreight,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

/**
 * Update Order Status (shipment orders — driver/admin/shipper actions)
 */
const PRODUCT_ORDER_STATUSES = [
  "placed",
  "confirmed_by_shipper",
  "awaiting_shipment",
  "shipment_requested",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

// Which product-order transitions each role may make through
// PATCH /orders/:id/status. Delivery itself is driven by the linked
// shipment's driver updates.
const PRODUCT_ORDER_TRANSITIONS_SHIPPER = {
  placed: ["confirmed_by_shipper", "cancelled"],
  confirmed_by_shipper: ["awaiting_shipment", "cancelled"],
  awaiting_shipment: ["cancelled"],
  shipment_requested: ["cancelled"],
};
const PRODUCT_ORDER_TRANSITIONS_ADMIN = {
  placed: ["confirmed_by_shipper", "cancelled"],
  confirmed_by_shipper: ["awaiting_shipment", "shipment_requested", "cancelled"],
  awaiting_shipment: ["shipment_requested", "cancelled"],
  shipment_requested: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered"],
};

const FREIGHT_ORDER_STATUSES = [
  "Draft",
  "Submitted",
  "Admin Review",
  "Approved",
  "Driver Assigned",
  "Driver Accepted",
  "Pickup Started",
  "Picked Up",
  "In Transit",
  "Reached Destination",
  "Delivered",
  "Completed",
  "Cancelled",
];

exports.updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const isShipper = order.shipper && order.shipper.equals(req.user._id);
    const isDriver = order.driver && order.driver.equals(req.user._id);
    const isAdmin = req.user.role === "admin";

    if (!isShipper && !isDriver && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to update this order's status",
      });
    }

    if (order.orderType === "product") {
      if (!PRODUCT_ORDER_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `"${status}" is not a valid status for this order type`,
        });
      }

      // Finished orders are final for everyone, admins included.
      if (["cancelled", "delivered"].includes(order.status)) {
        return res.status(400).json({
          success: false,
          message: `This order is already ${order.status} and can't be changed`,
        });
      }

      // Shippers prepare the order; the driver's shipment updates move it
      // to out_for_delivery/delivered (see shipmentController). A shipper
      // can't declare an order delivered themselves.
      const allowed = isAdmin
        ? PRODUCT_ORDER_TRANSITIONS_ADMIN[order.status] || []
        : PRODUCT_ORDER_TRANSITIONS_SHIPPER[order.status] || [];
      if (!allowed.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `An order can't move from "${order.status}" to "${status}" here`,
        });
      }

      if (status === "cancelled") {
        const cancelled = await cancelProductOrder(order._id, {
          updatedBy: req.user._id,
          message: "Order cancelled",
        });
        if (!cancelled) {
          return res.status(400).json({
            success: false,
            message: "This order is already on its way and can no longer be cancelled",
          });
        }
        return res.json({ success: true, message: "Order status updated", order: cancelled });
      }

      order.status = status;
      order.tracking.timeline.push({
        status,
        message: `Status changed to ${status.replace(/_/g, " ")}`,
        createdAt: new Date(),
        updatedBy: req.user._id,
      });
    } else {
      if (!FREIGHT_ORDER_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `"${status}" is not a valid status for this order type`,
        });
      }
      if (["Cancelled", "Completed"].includes(order.tracking?.currentStatus)) {
        return res.status(400).json({
          success: false,
          message: `This booking is already ${order.tracking.currentStatus} and can't be changed`,
        });
      }
      if (status === "Cancelled" && !isAdmin) {
        return res.status(403).json({
          success: false,
          message: "Only the buyer or an admin can cancel a booking",
        });
      }
      // A booking with a trip is moved by the trip itself; an admin can
      // still cancel it before pickup.
      const trip = await findOrderShipment(order._id, "_id status");
      if (trip) {
        if (status !== "Cancelled") {
          return res.status(409).json({
            success: false,
            message: "This booking's status follows its trip and can't be set by hand",
          });
        }
        const cancelledTrip = await cancelOrderShipment(order._id);
        if (!cancelledTrip.ok) {
          return res.status(400).json({
            success: false,
            message: "The load has already been picked up, so it can't be cancelled",
          });
        }
      }
      order.tracking.currentStatus = status;
      order.tracking.timeline.push({
        status,
        message: `Status changed to ${status}`,
        createdAt: new Date(),
        updatedBy: req.user._id,
      });
    }

    await order.save();

    const io = req.app.get("io");

    if (io) {
      io.to(order._id.toString()).emit("status-update", {
        bookingId: order._id,
        status,
      });
    }

    res.json({
      success: true,
      message: "Order status updated",
      order,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

/**
 * Assign Driver
 */
exports.assignDriver = async (req, res) => {
  // Drivers are now offered jobs automatically; admins override by
  // assigning the trip itself.
  return res.status(410).json({
    success: false,
    message: "Assign a driver to the trip instead: PATCH /api/shipments/:id/assign",
  });
};

/**
 * Generate Delivery OTP
 */
exports.generateOTP = async (req, res) => {
  // Replaced by the trip's pickup PIN and delivery code, created when a
  // driver accepts: GET /api/shipments/:id/codes
  return res.status(410).json({
    success: false,
    message: "Delivery codes now come with the trip: GET /api/shipments/:id/codes",
  });
};
