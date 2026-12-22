const VEHICLE_PRICING = {
  Bike: {
    baseFare: 60,
    perKm: 9,
    maxWeight: 20,
  },

  "Mini Truck": {
    baseFare: 400,
    perKm: 24,
    maxWeight: 1500,
  },

  "Pickup Truck": {
    baseFare: 500,
    perKm: 28,
    maxWeight: 3000,
  },

  "Light Commercial Truck": {
    baseFare: 700,
    perKm: 34,
    maxWeight: 3500,
  },

  "Container Truck": {
    baseFare: 1200,
    perKm: 48,
    maxWeight: 15000,
  },

  Trailer: {
    baseFare: 1800,
    perKm: 65,
    maxWeight: 30000,
  },
};

const CATEGORY_SURCHARGE = {
  "Construction Materials": 200,
  "Industrial Equipment": 250,
  "Medical Supplies": 300,
  Furniture: 180,
  Electronics: 150,
  "Food & Grocery": 150,
  "Agricultural Products": 150,
  "Automobile Parts": 150,
  Textiles: 100,
  Others: 0,
};

const calculatePricing = ({
  distance,
  vehicleType,
  weight,
  goodsCategory = "",
  fragile = false,
  hazardous = false,
  refrigerated = false,
  insurance = "Standard",
  deliveryType = "Standard",
  couponDiscount = 0,
}) => {
  const vehicle = Object.prototype.hasOwnProperty.call(VEHICLE_PRICING, vehicleType)
    ? VEHICLE_PRICING[vehicleType]
    : null;

  if (!vehicle) {
    throw new Error("Unsupported vehicle type");
  }

  const dist = Number(distance);
  if (!Number.isFinite(dist) || dist <= 0) {
    throw new Error("Distance must be a positive number");
  }

  const wt = Number(weight);
  if (!Number.isFinite(wt) || wt <= 0) {
    throw new Error("Weight must be a positive number");
  }

  if (wt > vehicle.maxWeight) {
    throw new Error(`Weight exceeds maximum capacity (${vehicle.maxWeight} kg) for ${vehicleType}`);
  }

  const baseFare = vehicle.baseFare;
  const distanceCharge = Math.round(dist * vehicle.perKm);

  // Weight-based charge: ₹150 per 500 kg block (covers extra fuel & axle wear)
  const weightCharge = Math.ceil(wt / 500) * 150;

  // Product / category handling surcharge
  const categoryCharge = Object.prototype.hasOwnProperty.call(CATEGORY_SURCHARGE, goodsCategory)
    ? CATEGORY_SURCHARGE[goodsCategory]
    : 0;

  // Special handling add-ons
  const handlingCharge =
    (fragile ? 150 : 0) +
    (hazardous ? 400 : 0) +
    (refrigerated ? 350 : 0);

  const fuelSurcharge = Math.round(distanceCharge * 0.1);

  // Highway toll estimate kicks in above 25 km (e.g., city outer-ring / NH plazas)
  const tollCharge = dist > 25 ? Math.max(120, Math.round(dist * 2.5)) : 0;

  const insuranceCharge =
    insurance === "Premium"
      ? 250
      : insurance === "Standard"
      ? 100
      : 0;

  const expressCharge =
    deliveryType === "Express"
      ? 300
      : deliveryType === "Same Day"
      ? 600
      : 0;

  const subtotal =
    baseFare +
    distanceCharge +
    weightCharge +
    categoryCharge +
    handlingCharge +
    fuelSurcharge +
    tollCharge +
    insuranceCharge +
    expressCharge;

  // Indian Goods Transport Agency (GTA) road freight GST: 5%
  const gst = Math.round(subtotal * 0.05);

  const total = Math.max(0, subtotal + gst - Number(couponDiscount || 0));

  return {
    baseFare,
    distanceCharge,
    weightCharge,
    categoryCharge,
    handlingCharge,
    fuelSurcharge,
    tollCharge,
    insuranceCharge,
    expressCharge,
    gst,
    subtotal,
    total,
  };
};

exports.calculatePricing = calculatePricing;
exports.VEHICLE_PRICING = VEHICLE_PRICING;

exports.calculatePrice = async (req, res) => {
  try {
    // A quote never takes a client-supplied discount amount: coupons are
    // resolved server-side by code, never by amount.
    const { couponDiscount, ...input } = req.body || {};
    const pricing = calculatePricing(input);

    return res.status(200).json({
      success: true,
      pricing,
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }
};
