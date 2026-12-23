// Single source of truth for the freight truck classes offered at booking.
//
// maxWeightKg is a CLASS limit used only by the booking screen and pricing.
// Matching a load to a real truck must always use that truck's own
// Vehicle.capacityWeight (kg) plus the mapped vehicleType below.
//
// Each class maps to exactly one Vehicle.type / Shipment.vehicleRequired value.
const VEHICLE_CLASSES = Object.freeze([
  Object.freeze({ name: "Mini Truck", vehicleType: "mini_truck", maxWeightKg: 1500, baseFare: 400, perKm: 24 }),
  Object.freeze({ name: "Pickup Truck", vehicleType: "tempo", maxWeightKg: 2000, baseFare: 500, perKm: 28 }),
  Object.freeze({ name: "Light Commercial Truck", vehicleType: "open_body", maxWeightKg: 3500, baseFare: 700, perKm: 34 }),
  Object.freeze({ name: "Container Truck", vehicleType: "container", maxWeightKg: 15000, baseFare: 1200, perKm: 48 }),
  Object.freeze({ name: "Trailer", vehicleType: "trailer", maxWeightKg: 30000, baseFare: 1800, perKm: 65 }),
]);

const BY_NAME = new Map(VEHICLE_CLASSES.map((c) => [c.name, c]));

/** Returns the class for a booking name, or null. Exact, case-sensitive match. */
function getVehicleClass(name) {
  if (typeof name !== "string") return null;
  return BY_NAME.get(name) || null;
}

/** Public, client-safe view of the catalog. */
function publicCatalog() {
  return VEHICLE_CLASSES.map(({ name, vehicleType, maxWeightKg, baseFare, perKm }) => ({
    name,
    vehicleType,
    maxWeightKg,
    baseFare,
    perKm,
  }));
}

module.exports = { VEHICLE_CLASSES, getVehicleClass, publicCatalog };
