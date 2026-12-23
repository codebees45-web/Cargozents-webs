import { isPincode } from '../../utils/addressParts';

// The booking in progress survives a refresh and the phone's back button,
// but only for this tab. It is cleared once the booking is made.
const KEY = 'cz.bookingDraft.v1';

export const GOODS_CATEGORIES = [
  'Others',
  'Furniture',
  'Construction Materials',
  'Electronics',
  'Industrial Equipment',
  'Medical Supplies',
  'Agricultural Products',
  'Food & Grocery',
  'Textiles',
  'Automobile Parts',
];

export const EMPTY_DRAFT = {
  pickupAddress: '',
  pickupLatitude: '',
  pickupLongitude: '',
  pickupCity: '',
  pickupState: '',
  pickupPincode: '',
  deliveryAddress: '',
  deliveryLatitude: '',
  deliveryLongitude: '',
  deliveryCity: '',
  deliveryState: '',
  deliveryPincode: '',
  deliveryLandmark: '',

  goodsCategory: 'Others',
  goodsName: '',
  weight: '',
  quantity: '1',
  length: '',
  width: '',
  height: '',
  fragile: false,
  hazardous: false,
  refrigerated: false,
  stackable: false,
  insurance: 'Standard',
  deliveryType: 'Standard',
  notes: '',
  documents: [],

  vehicleName: '',

  receiverName: '',
  receiverPhone: '',
  when: 'now',
  pickupSchedule: '',
};

export const loadDraft = () => {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? { ...EMPTY_DRAFT, ...JSON.parse(raw) } : { ...EMPTY_DRAFT };
  } catch {
    return { ...EMPTY_DRAFT };
  }
};

export const saveDraft = (draft) => {
  try {
    // Documents are base64 and can be large; they stay in memory only.
    sessionStorage.setItem(KEY, JSON.stringify({ ...draft, documents: [] }));
  } catch {
    // Storage full or blocked: the booking still works, it just won't survive a refresh.
  }
};

export const clearDraft = () => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
};

export const hasPoint = (d, p) => d[`${p}Latitude`] !== '' && d[`${p}Longitude`] !== '' && Boolean(d[`${p}Address`]);

/** Step 1: both points, each with city, state and a 6-digit pincode. */
export const validateWhere = (d, t) => {
  const e = {};
  if (!hasPoint(d, 'pickup')) e.pickupAddress = t('form.pickupRequired');
  if (!hasPoint(d, 'delivery')) e.deliveryAddress = t('form.deliveryRequired');
  for (const p of ['pickup', 'delivery']) {
    if (!hasPoint(d, p)) continue;
    if (!d[`${p}City`]?.trim()) e[`${p}City`] = t('form.cityRequired');
    if (!d[`${p}State`]?.trim()) e[`${p}State`] = t('form.stateRequired');
    if (!isPincode(d[`${p}Pincode`])) e[`${p}Pincode`] = t('form.pincodeInvalid');
  }
  return e;
};

/** Step 2: a weight and a truck class that can carry it. */
export const validateWhat = (d, quotes, t) => {
  const e = {};
  if (!(Number(d.weight) > 0)) e.weight = t('book.weightRequired');
  const q = quotes?.find((x) => x.name === d.vehicleName);
  if (!q || !q.fits) e.vehicleName = t('book.truckRequired');
  return e;
};

export const PHONE_RE = /^[6-9]\d{9}$/;

/** Step 3: who receives it and when. */
export const validateConfirm = (d, t, now = Date.now()) => {
  const e = {};
  if ((d.receiverName || '').trim().length < 2) e.receiverName = t('book.receiverNameRequired');
  if (!PHONE_RE.test(d.receiverPhone || '')) e.receiverPhone = t('book.receiverPhoneInvalid');
  if (d.when === 'schedule') {
    const at = new Date(d.pickupSchedule).getTime();
    if (!d.pickupSchedule || Number.isNaN(at)) e.pickupSchedule = t('book.scheduleRequired');
    else if (at <= now) e.pickupSchedule = t('book.schedulePast');
  }
  return e;
};

/** Options that change the price; sent with every quote request. */
export const quoteInput = (d, distanceKm) => ({
  distance: distanceKm,
  weight: Number(d.weight),
  goodsCategory: d.goodsCategory,
  fragile: d.fragile,
  hazardous: d.hazardous,
  refrigerated: d.refrigerated,
  insurance: d.insurance,
  deliveryType: d.deliveryType,
});

/** The order body the backend's validateOrder expects. */
export const buildOrderPayload = (d, distanceKm, categoryLabel) => ({
  pickup: {
    address: d.pickupAddress,
    city: d.pickupCity.trim(),
    state: d.pickupState.trim(),
    pincode: d.pickupPincode.trim(),
    latitude: Number(d.pickupLatitude),
    longitude: Number(d.pickupLongitude),
  },
  delivery: {
    address: d.deliveryLandmark.trim() ? `${d.deliveryAddress} (Landmark: ${d.deliveryLandmark.trim()})` : d.deliveryAddress,
    city: d.deliveryCity.trim(),
    state: d.deliveryState.trim(),
    pincode: d.deliveryPincode.trim(),
    contactName: d.receiverName.trim(),
    contactPhone: d.receiverPhone,
    latitude: Number(d.deliveryLatitude),
    longitude: Number(d.deliveryLongitude),
  },
  goods: {
    // The backend needs a name; when none is typed, the category is the honest description.
    name: d.goodsName.trim().length >= 2 ? d.goodsName.trim() : categoryLabel,
    category: d.goodsCategory,
    quantity: Math.max(1, Number(d.quantity) || 1),
    weight: Number(d.weight),
    dimensions: {
      length: Number(d.length) || 0,
      width: Number(d.width) || 0,
      height: Number(d.height) || 0,
    },
    fragile: d.fragile,
    hazardous: d.hazardous,
    refrigerated: d.refrigerated,
    stackable: d.stackable,
    notes: d.notes,
  },
  shipment: {
    deliveryType: d.deliveryType,
    // datetime-local has no time zone; send the moment the customer meant.
    ...(d.when === 'schedule' && d.pickupSchedule ? { pickupSchedule: new Date(d.pickupSchedule).toISOString() } : {}),
  },
  vehicle: { name: d.vehicleName },
  insurance: d.insurance,
  ...(Number(distanceKm) > 0 ? { distanceKm: Number(distanceKm) } : {}),
  documents: d.documents,
});

/** Short place name for headers: the city, else the first part of the address. */
export const shortPlace = (d, p) => d[`${p}City`]?.trim() || (d[`${p}Address`] || '').split(',')[0].trim();
