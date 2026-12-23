// Shared realistic Indian freight pricing estimator (mirrors backend/src/controllers/pricingController.js)
// Ensures VehicleRecommendation, PriceBreakdown, and ReviewBooking always show the same fair fare.

// Display-only fallback. The backend catalog (GET /pricing/vehicles) replaces
// these values at runtime via setVehicleCatalog(), and the server always
// recomputes the real price at booking.
export const VEHICLE_PRICING = {
  "Mini Truck": { baseFare: 400, perKm: 24, maxWeight: 1500 },
  "Pickup Truck": { baseFare: 500, perKm: 28, maxWeight: 2000 },
  "Light Commercial Truck": { baseFare: 700, perKm: 34, maxWeight: 3500 },
  "Container Truck": { baseFare: 1200, perKm: 48, maxWeight: 15000 },
  Trailer: { baseFare: 1800, perKm: 65, maxWeight: 30000 },
};

/** Replace the display table with the server catalog. */
export function setVehicleCatalog(vehicles) {
  if (!Array.isArray(vehicles) || vehicles.length === 0) return;
  Object.keys(VEHICLE_PRICING).forEach((k) => delete VEHICLE_PRICING[k]);
  vehicles.forEach((v) => {
    VEHICLE_PRICING[v.name] = { baseFare: v.baseFare, perKm: v.perKm, maxWeight: v.maxWeightKg };
  });
}

export const CATEGORY_SURCHARGE = {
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

export function estimateFreightFare({
  distance = 0,
  vehicleType = "Mini Truck",
  weight = 0,
  goodsCategory = "",
  fragile = false,
  hazardous = false,
  refrigerated = false,
  insurance = "Standard",
  deliveryType = "Standard",
}) {
  const vehicle = VEHICLE_PRICING[vehicleType] || VEHICLE_PRICING["Mini Truck"];
  const dist = Math.max(0, Number(distance || 0));
  const wt = Math.max(0, Number(weight || 0));

  const baseFare = vehicle.baseFare;
  const distanceCharge = Math.round(dist * vehicle.perKm);
  const weightCharge = wt > 0 ? Math.ceil(wt / 500) * 150 : 0;
  const categoryCharge = CATEGORY_SURCHARGE[goodsCategory] || 0;
  const handlingCharge =
    (fragile ? 150 : 0) +
    (hazardous ? 400 : 0) +
    (refrigerated ? 350 : 0);
  const fuelSurcharge = Math.round(distanceCharge * 0.1);
  const tollCharge = dist > 25 ? Math.max(120, Math.round(dist * 2.5)) : 0;
  const insuranceCharge =
    insurance === "Premium" ? 250 : insurance === "Standard" ? 100 : 0;
  const expressCharge =
    deliveryType === "Express" ? 300 : deliveryType === "Same Day" ? 600 : 0;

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

  const gst = Math.round(subtotal * 0.05);
  const total = subtotal + gst;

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
    meta: {
      distance: dist,
      perKm: vehicle.perKm,
      weight: wt,
      goodsCategory,
      deliveryType,
    },
  };
}

/**
 * Formats a duration value (seconds as number or numeric string, or an already
 * formatted string like "1 hr 12 min") into a readable "X hr Y mins" string.
 */
export function formatDuration(value) {
  if (value === null || value === undefined || value === "") return "--";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed || trimmed === "--") return "--";
    if (/[a-zA-Z]/.test(trimmed)) return trimmed;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) return "--";
    return formatDuration(parsed);
  }
  const totalSeconds = Number(value);
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return "--";

  const totalMinutes = Math.max(1, Math.round(totalSeconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;

  if (hours === 0) return `${mins} min${mins === 1 ? "" : "s"}`;
  if (mins === 0) return `${hours} hr${hours === 1 ? "" : "s"}`;
  return `${hours} hr${hours === 1 ? "" : "s"} ${mins} min${mins === 1 ? "" : "s"}`;
}

/**
 * Formats a distance in km cleanly to 1 decimal place (e.g. "61.7 KM").
 */
export function formatDistance(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return "-- KM";
  return `${num.toFixed(1)} KM`;
}
