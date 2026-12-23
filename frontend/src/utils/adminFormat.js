/** "₹12,300" */
export const rupees = (n) => `₹${Math.round(Number(n || 0)).toLocaleString('en-IN')}`;

const UNITS = [
  ['day', 86400000],
  ['hour', 3600000],
  ['minute', 60000],
];

/**
 * "12 min. ago", in the reader's language (Intl does the wording, so no
 * invented translations).
 */
export const timeSince = (date, lng = 'en') => {
  if (!date) return '';
  const ms = Date.now() - new Date(date).getTime();
  if (!Number.isFinite(ms)) return '';
  let rtf;
  try {
    rtf = new Intl.RelativeTimeFormat(lng, { numeric: 'auto', style: 'short' });
  } catch {
    rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style: 'short' });
  }
  for (const [unit, size] of UNITS) {
    if (Math.abs(ms) >= size) return rtf.format(-Math.floor(ms / size), unit);
  }
  return rtf.format(0, 'minute');
};

/** "24 Dec, 14:05" */
export const dateTime = (date, lng = 'en') =>
  date
    ? new Date(date).toLocaleString(lng === 'en' ? 'en-IN' : lng, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '';

/** Who booked a shipment: the shipper, or the customer for freight bookings. */
export const bookerOf = (s) => s?.shipper || s?.customer || null;
