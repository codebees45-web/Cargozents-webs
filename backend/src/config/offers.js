// Settings for auto-offering jobs to nearby drivers. Change them here.
module.exports = Object.freeze({
  // Scheduled jobs are offered this long before pickup time.
  LEAD_MINUTES: 120,
  // Search radius by minutes since offering began. The first entry is the
  // starting radius; the last one is the widest search.
  RADIUS_STEPS: Object.freeze([
    Object.freeze({ afterMinutes: 0, km: 15 }),
    Object.freeze({ afterMinutes: 5, km: 30 }),
    Object.freeze({ afterMinutes: 10, km: 60 }),
  ]),
  // Still no driver after this long: admin queue + tell the customer.
  ESCALATE_AFTER_MINUTES: 15,
  // How often the server checks for jobs to release, widen or escalate.
  TICK_MS: 60 * 1000,
  // Radius used for shipments created before offers existed.
  LEGACY_RADIUS_KM: 60,
});
