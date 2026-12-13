const VEHICLE_PRICING = {
  Bike: {
    baseFare: 50,
    perKm: 8,
    maxWeight: 20,
  },

  "Mini Truck": {
    baseFare: 200,
    perKm: 18,
    maxWeight: 1500,
  },

  "Pickup Truck": {
    baseFare: 350,
    perKm: 22,
    maxWeight: 3000,
  },

  "Container Truck": {
    baseFare: 800,
    perKm: 35,
    maxWeight: 15000,
  },

  Trailer: {
    baseFare: 1200,
    perKm: 50,
    maxWeight: 30000,
  },

  "Light Commercial Truck": {
    baseFare: 500,
    perKm: 26,
    maxWeight: 3500,
  },
};

const calculatePricing = ({
  distance,
  vehicleType,
  weight,
  insurance = "Standard",
  deliveryType = "Standard",
  couponDiscount = 0,
}) => {
  const vehicle = VEHICLE_PRICING[vehicleType];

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

  const distanceCharge = dist * vehicle.perKm;

  const weightCharge =
    wt > 1000
      ? Math.ceil(wt / 1000) * 50
      : 0;

  const fuelSurcharge = Math.round(distanceCharge * 0.08);

  const tollCharge =
    dist > 100
      ? Math.round(dist * 1.5)
      : 0;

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
    fuelSurcharge +
    tollCharge +
    insuranceCharge +
    expressCharge;

  const gst = Math.round(subtotal * 0.18);

  const total = Math.max(0, subtotal + gst - Number(couponDiscount || 0));

  return {
    baseFare,
    distanceCharge,
    weightCharge,
    fuelSurcharge,
    tollCharge,
    insuranceCharge,
    expressCharge,
    gst,
    subtotal,
    total,
  };
};

exports.calculatePrice = async (req, res) => {
  try {
    const pricing = calculatePricing(req.body);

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