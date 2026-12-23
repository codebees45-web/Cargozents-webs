// Checks one row of a shipper's bulk CSV upload and turns it into Shipment
// fields. Rows arrive flat, keyed by the CSV headers, with string values.
//
// Each problem is reported as { field, code, message, params } so the app
// can show it next to the right column and translate it by `code`.

const { VEHICLE_CLASSES } = require('../config/vehicleCatalog');

const BY_TYPE = new Map(VEHICLE_CLASSES.map((c) => [c.vehicleType, c]));
const BY_NAME = new Map(VEHICLE_CLASSES.map((c) => [c.name.toLowerCase(), c]));

const PINCODE_RE = /^\d{6}$/;
const PHONE_RE = /^[6-9]\d{9}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_TEXT = 300;

const str = (v) => (v === undefined || v === null ? '' : String(v).trim());

/** "mini_truck", "Mini Truck" or "mini truck" all resolve to the Mini Truck class. */
const resolveVehicleClass = (value) => {
  const s = str(value).toLowerCase();
  if (!s) return null;
  return BY_TYPE.get(s.replace(/[\s-]+/g, '_')) || BY_NAME.get(s) || null;
};

/** Today's date in India as YYYY-MM-DD, so "today" matches the shipper's clock. */
const todayInIndia = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);

/** Accepts YYYY-MM-DD, DD-MM-YYYY or DD/MM/YYYY. Returns YYYY-MM-DD or null. */
const parseDate = (value) => {
  const s = str(value);
  let y;
  let m;
  let d;
  let match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) [, y, m, d] = match;
  else {
    match = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (!match) return null;
    [, d, m, y] = match;
  }
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const check = new Date(`${iso}T00:00:00Z`);
  // Rejects dates such as 31-02-2027 that Date would roll over.
  return !Number.isNaN(check.getTime()) && check.toISOString().slice(0, 10) === iso ? iso : null;
};

const parseYes = (value) => ['yes', 'y', 'true', '1'].includes(str(value).toLowerCase());

/**
 * Validates one row. Returns { errors, value } where value holds Shipment
 * fields (only meaningful when errors is empty).
 */
function validateBulkRow(row, { today = todayInIndia() } = {}) {
  const errors = [];
  const add = (field, code, message, params) => errors.push({ field, code, message, ...(params ? { params } : {}) });
  const r = row && typeof row === 'object' ? row : {};

  const goodsType = str(r.goodsType);
  if (!goodsType) add('goodsType', 'required', 'Goods type is required');
  else if (goodsType.length > 100) add('goodsType', 'tooLong', 'Goods type is too long', { max: 100 });

  const vehicleClass = resolveVehicleClass(r.vehicleRequired);
  if (!str(r.vehicleRequired)) add('vehicleRequired', 'required', 'Truck type is required');
  else if (!vehicleClass) {
    add('vehicleRequired', 'unknownTruck', `Unknown truck type "${str(r.vehicleRequired)}"`, {
      value: str(r.vehicleRequired),
      allowed: VEHICLE_CLASSES.map((c) => c.vehicleType).join(', '),
    });
  }

  const weightText = str(r.weight);
  const weight = Number(weightText);
  if (!weightText) add('weight', 'required', 'Weight is required');
  else if (!Number.isFinite(weight) || weight <= 0) add('weight', 'badNumber', 'Weight must be a number of kg above 0');
  else if (vehicleClass && weight > vehicleClass.maxWeightKg) {
    add('weight', 'overLimit', `${weight} kg is over the ${vehicleClass.name} limit of ${vehicleClass.maxWeightKg} kg`, {
      weight,
      truck: vehicleClass.name,
      max: vehicleClass.maxWeightKg,
    });
  }

  const scheduledDate = parseDate(r.scheduledDate);
  if (!str(r.scheduledDate)) add('scheduledDate', 'required', 'Pickup date is required');
  else if (!scheduledDate) add('scheduledDate', 'badDate', 'Pickup date must look like 2027-01-31 or 31-01-2027');
  else if (scheduledDate < today) add('scheduledDate', 'pastDate', 'Pickup date is in the past');

  const scheduledTime = str(r.scheduledTime);
  if (scheduledTime && !TIME_RE.test(scheduledTime)) add('scheduledTime', 'badTime', 'Pickup time must look like 09:30 (24-hour)');

  const place = (prefix) => {
    const field = (name) => `${prefix}${name}`;
    const out = {
      address: str(r[field('Address')]),
      city: str(r[field('City')]),
      state: str(r[field('State')]),
      pincode: str(r[field('Pincode')]),
    };
    if (!out.address) add(field('Address'), 'required', 'Address is required');
    else if (out.address.length > MAX_TEXT) add(field('Address'), 'tooLong', 'Address is too long', { max: MAX_TEXT });
    if (!out.city) add(field('City'), 'required', 'City is required');
    if (!out.state) add(field('State'), 'required', 'State is required');
    if (!out.pincode) add(field('Pincode'), 'required', 'Pincode is required');
    else if (!PINCODE_RE.test(out.pincode)) add(field('Pincode'), 'badPincode', 'Pincode must be 6 digits');

    const latText = str(r[field('Lat')]);
    const lngText = str(r[field('Lng')]);
    const lat = Number(latText);
    const lng = Number(lngText);
    if (!latText || !lngText) {
      add(field('Lat'), 'missingLocation', 'Latitude and longitude are both required');
    } else if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) {
      add(field('Lat'), 'badLocation', 'Latitude or longitude is not a real location');
    }
    out.location = { type: 'Point', coordinates: [lng, lat] };
    return out;
  };

  const pickup = place('pickup');
  const drop = place('drop');

  const receiverName = str(r.dropContactName);
  const receiverPhone = str(r.dropContactPhone).replace(/[\s-]/g, '').replace(/^\+?91(?=\d{10}$)/, '');
  if (receiverPhone && !PHONE_RE.test(receiverPhone)) add('dropContactPhone', 'badPhone', 'Receiver phone must be a 10-digit Indian mobile number');
  if (receiverName) drop.contactName = receiverName.slice(0, 100);
  if (receiverPhone) drop.contactPhone = receiverPhone;

  const specialInstructions = str(r.specialInstructions);
  if (specialInstructions.length > MAX_TEXT) add('specialInstructions', 'tooLong', 'Notes are too long', { max: MAX_TEXT });

  return {
    errors,
    value: {
      goodsType,
      weight,
      vehicleRequired: vehicleClass?.vehicleType,
      scheduledDate,
      scheduledTime: scheduledTime || undefined,
      pickup,
      drop,
      specialInstructions,
      insuranceOpted: parseYes(r.insuranceOpted),
    },
  };
}

module.exports = { validateBulkRow, resolveVehicleClass, parseDate, todayInIndia };
