// Turns a Vehicle's location fields (currentLocation, locationUpdatedAt,
// isSharingLocation, locationSource — see backend/src/models/Vehicle.js)
// into one short, translated line: { text, kind }.
import i18n from '../i18n';
import { timeSince } from './adminFormat';

const LIVE_WINDOW_MS = 2 * 60 * 1000; // still counts as "live"
const STALE_WINDOW_MS = 10 * 60 * 1000; // beyond this, it is not current

const isRealPoint = (coords) =>
  Array.isArray(coords) && coords.length === 2 && !(coords[0] === 0 && coords[1] === 0);

/**
 * @param {object} vehicle - a Vehicle (or the `tracking.vehicle` shape
 *   returned by GET /api/shipments/:id/track).
 * @returns {{ text: string, kind: 'none'|'manual'|'off'|'live'|'recent'|'stale' }}
 */
export const formatLocationFreshness = (vehicle) => {
  const t = (key, opts) => i18n.t(`common:location.${key}`, opts);
  const coords = vehicle?.currentLocation?.coordinates;
  const updatedAt = vehicle?.locationUpdatedAt;
  if (!isRealPoint(coords) || !updatedAt) return { text: t('none'), kind: 'none' };

  const time = timeSince(updatedAt, i18n.language);
  // A position typed in by agency staff never claims to be live GPS.
  if (vehicle.locationSource === 'manual') return { text: t('manual', { time }), kind: 'manual' };
  if (!vehicle.isSharingLocation) return { text: t('off', { time }), kind: 'off' };

  const ageMs = Date.now() - new Date(updatedAt).getTime();
  if (ageMs <= LIVE_WINDOW_MS) return { text: t('live'), kind: 'live' };
  if (ageMs <= STALE_WINDOW_MS) return { text: t('recent', { time }), kind: 'recent' };
  return { text: t('stale', { time }), kind: 'stale' };
};
