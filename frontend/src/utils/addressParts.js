/** City, state and 6-digit pincode from an OpenStreetMap (Nominatim) address. */
export const addressParts = (addr = {}) => ({
  city: addr.city || addr.town || addr.village || addr.county || addr.state_district || '',
  state: addr.state || '',
  pincode: String(addr.postcode || '').replace(/\D/g, '').slice(0, 6),
});

export const isPincode = (v) => /^\d{6}$/.test(String(v || '').trim());
