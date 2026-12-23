// Reads city, state and pincode out of a free-text Indian address such as
// OpenStreetMap's "Street, Area, Mumbai, Mumbai Suburban, Maharashtra,
// 400069, India". Used only to migrate old bookings: anything it can't find
// is returned as missing, never guessed.
const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];
const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const STATE_BY_NAME = new Map(STATES.map((s) => [norm(s), s]));

const NOT_A_CITY = /(district|division|taluka|tehsil|suburban|^india$|^\d{6}$)/i;

const parseIndianAddress = (address) => {
  const parts = String(address || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const pinMatches = String(address || '').match(/\b\d{6}\b/g);
  const pincode = pinMatches ? pinMatches[pinMatches.length - 1] : null;

  let stateIdx = -1;
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    if (STATE_BY_NAME.has(norm(parts[i]))) {
      stateIdx = i;
      break;
    }
  }
  const state = stateIdx >= 0 ? STATE_BY_NAME.get(norm(parts[stateIdx])) : null;

  let city = null;
  for (let i = stateIdx - 1; i >= 0; i -= 1) {
    if (!NOT_A_CITY.test(parts[i])) {
      city = parts[i];
      break;
    }
  }
  if (stateIdx <= 0) city = null; // no state found, so no reliable city either

  const missing = [!city && 'city', !state && 'state', !pincode && 'pincode'].filter(Boolean);
  return { city, state, pincode, missing };
};

module.exports = { parseIndianAddress, STATES };
