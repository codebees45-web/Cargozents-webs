const { z } = require("zod");

// City, state and a 6-digit pincode are needed for every point so the
// trip can be offered, invoiced and tracked.
const placeParts = (label) => ({
  city: z.string().trim().min(2, `${label} city is required`),
  state: z.string().trim().min(2, `${label} state is required`),
  pincode: z.string().trim().regex(/^\d{6}$/, `${label} pincode must be 6 digits`),
});

const orderSchema = z.object({
  pickup: z.object({
    address: z.string().min(5, "Pickup address is required"),
    ...placeParts("Pickup"),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),

  delivery: z.object({
    address: z.string().min(5, "Delivery address is required"),
    ...placeParts("Delivery"),
    contactName: z.string().min(2, "Receiver name is required"),
    contactPhone: z
      .string()
      .regex(/^[6-9]\d{9}$/, "Invalid mobile number"),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),

  goods: z.object({
    name: z.string().min(2),
    category: z.string(),
    quantity: z.number().positive(),
    weight: z.number().positive(),

    dimensions: z
      .object({
        length: z.number().min(0).optional().default(0),
        width: z.number().min(0).optional().default(0),
        height: z.number().min(0).optional().default(0),
      })
      .optional()
      .default({ length: 0, width: 0, height: 0 }),

    fragile: z.boolean(),
    hazardous: z.boolean(),
    refrigerated: z.boolean(),
    stackable: z.boolean(),

    notes: z.string().optional(),
  }),

  shipment: z.object({
    deliveryType: z.enum([
      "Standard",
      "Express",
      "Same Day",
    ]),
    // ISO date-time; empty means "as soon as possible".
    pickupSchedule: z
      .string()
      .optional()
      .refine((v) => !v || !Number.isNaN(new Date(v).getTime()), "Pickup time is not a valid date"),
  }),

  // vehicle.name selects the tariff (e.g. "Mini Truck"); the server checks
  // it against its own price table in the controller.
  vehicle: z
    .object({
      name: z.string().min(1, "Vehicle is required"),
    })
    .passthrough(),

  insurance: z.enum(["None", "Standard", "Premium"]).optional(),

  // Optional road distance (km) from the client's routing call. It is only
  // a hint: the server never bills less than the straight-line distance
  // between the pickup and delivery coordinates.
  distanceKm: z.number().positive().optional(),

  // Any client-sent pricing is ignored; the server computes the fare.
  pricing: z.any().optional(),

  documents: z.array(z.any()).optional(),
});

module.exports = (req, res, next) => {
  try {
    orderSchema.parse(req.body);
    next();
  } catch (err) {
    return res.status(400).json({
      success: false,
      message: "Validation Failed",
      errors: err.issues || err.errors,
    });
  }
};