const { VEHICLE_CLASSES, getVehicleClass, publicCatalog } = require('../../src/config/vehicleCatalog');
const { VEHICLE_PRICING, calculatePricing } = require('../../src/controllers/pricingController');
const Vehicle = require('../../src/models/Vehicle');
const Shipment = require('../../src/models/Shipment');

describe('vehicle catalog', () => {
  it('has the agreed classes and kg limits, without Bike', () => {
    expect(VEHICLE_CLASSES.map((c) => [c.name, c.maxWeightKg])).toEqual([
      ['Mini Truck', 1500],
      ['Pickup Truck', 2000],
      ['Light Commercial Truck', 3500],
      ['Container Truck', 15000],
      ['Trailer', 30000],
    ]);
    expect(getVehicleClass('Bike')).toBeNull();
  });

  it('maps each class to exactly one valid Vehicle and Shipment type', () => {
    const vehicleTypes = Vehicle.schema.path('type').enumValues;
    const shipmentTypes = Shipment.schema.path('vehicleRequired').enumValues;
    const mapped = VEHICLE_CLASSES.map((c) => c.vehicleType);
    expect(new Set(mapped).size).toBe(mapped.length);
    mapped.forEach((t) => {
      expect(vehicleTypes).toContain(t);
      expect(shipmentTypes).toContain(t);
    });
  });

  it('pricing uses the catalog limits', () => {
    expect(Object.keys(VEHICLE_PRICING)).toEqual(VEHICLE_CLASSES.map((c) => c.name));
    expect(() => calculatePricing({ distance: 10, vehicleType: 'Pickup Truck', weight: 2001 })).toThrow(/2000 kg/);
    expect(() => calculatePricing({ distance: 10, vehicleType: 'Bike', weight: 5 })).toThrow(/Unsupported/);
    expect(calculatePricing({ distance: 10, vehicleType: 'Pickup Truck', weight: 2000 }).total).toBeGreaterThan(0);
  });

  it('public catalog exposes only booking fields', () => {
    publicCatalog().forEach((c) => {
      expect(Object.keys(c).sort()).toEqual(['baseFare', 'maxWeightKg', 'name', 'perKm', 'vehicleType']);
    });
  });
});
