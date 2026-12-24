import { useCallback, useEffect, useRef, useState } from 'react';
import { shareLiveLocation, stopLiveLocation } from '../services/driverService';

// Don't hit the API on every single GPS fix (the browser can fire these
// every second or two) — send at most this often...
const MIN_SEND_INTERVAL_MS = 12000;
// ...unless the driver has moved further than this since the last send,
// in which case send sooner so the map doesn't lag behind a fast-moving
// truck.
const MIN_SEND_DISTANCE_M = 80;
// Hard floor between sends, even for a fast truck: at highway speed the
// distance rule alone fired every ~3 seconds. The server allows 30/min.
const HARD_MIN_INTERVAL_MS = 5000;

// Haversine distance in metres between two [lng, lat] points.
function distanceMeters([lng1, lat1], [lng2, lat2]) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

const ERROR_CODES = { 1: 'denied', 2: 'unavailable', 3: 'timeout' };

/**
 * Turns the driver's own phone or laptop into the GPS source for a trip,
 * using the browser's Geolocation API. Nothing is sent until the driver
 * grants permission and switches sharing on.
 *
 * While the tab or app is hidden the GPS watch is paused (status 'paused')
 * and nothing is sent, so the map shows the position getting older rather
 * than a made-up live one. Coming back restarts the watch and sends the
 * first fix straight away.
 *
 * `error` is a code: 'unsupported' | 'denied' | 'unavailable' | 'timeout'.
 *
 * @param {{ vehicleId?: string, shipmentId?: string }} target
 */
export default function useLiveLocationSharing({ vehicleId, shipmentId } = {}) {
  const [isSharing, setIsSharing] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | requesting | active | paused | error
  const [error, setError] = useState('');
  const [lastSentAt, setLastSentAt] = useState(null);
  const [accuracy, setAccuracy] = useState(null);

  const watchIdRef = useRef(null);
  const wantRef = useRef(false); // the driver switched sharing on
  const lastSentRef = useRef({ at: 0, coords: null });
  const targetRef = useRef({ vehicleId, shipmentId });
  targetRef.current = { vehicleId, shipmentId };

  const sendFix = useCallback((lng, lat, acc) => {
    const now = Date.now();
    const { at, coords } = lastSentRef.current;
    const elapsed = now - at;
    const moved = coords ? distanceMeters(coords, [lng, lat]) : Infinity;

    if (elapsed < HARD_MIN_INTERVAL_MS) return;
    if (elapsed < MIN_SEND_INTERVAL_MS && moved < MIN_SEND_DISTANCE_M) return;

    lastSentRef.current = { at: now, coords: [lng, lat] };
    const { vehicleId: vId, shipmentId: sId } = targetRef.current;

    shareLiveLocation({ coordinates: [lng, lat], vehicleId: vId, shipmentId: sId, accuracy: acc })
      .then(() => setLastSentAt(new Date()))
      .catch(() => {
        // A single dropped ping isn't fatal: the next fix tries again.
      });
  }, []);

  const clearWatch = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    watchIdRef.current = null;
  }, []);

  const watch = useCallback(() => {
    clearWatch();
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { longitude, latitude, accuracy: acc } = pos.coords;
        setAccuracy(acc);
        setStatus('active');
        setIsSharing(true);
        setError('');
        sendFix(longitude, latitude, acc);
      },
      (err) => {
        setError(ERROR_CODES[err.code] || 'unavailable');
        // A timeout keeps the watch going; the browser retries.
        if (err.code !== 3) {
          wantRef.current = false;
          clearWatch();
          setStatus('error');
          setIsSharing(false);
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
  }, [clearWatch, sendFix]);

  const stop = useCallback(() => {
    wantRef.current = false;
    clearWatch();
    setIsSharing(false);
    setStatus('idle');
    if (targetRef.current.vehicleId) {
      stopLiveLocation(targetRef.current.vehicleId).catch(() => {});
    }
  }, [clearWatch]);

  const start = useCallback(() => {
    if (!navigator.geolocation) {
      setError('unsupported');
      setStatus('error');
      return;
    }
    wantRef.current = true;
    setStatus('requesting');
    setError('');
    if (document.hidden) setStatus('paused');
    else watch();
  }, [watch]);

  const toggle = useCallback(() => {
    if (isSharing || status === 'requesting' || status === 'paused') stop();
    else start();
  }, [isSharing, status, start, stop]);

  // Pause the GPS while the page is hidden; resume and send at once on return.
  useEffect(() => {
    const onVisibility = () => {
      if (!wantRef.current) return;
      if (document.hidden) {
        clearWatch();
        setStatus('paused');
      } else {
        lastSentRef.current = { ...lastSentRef.current, at: 0 };
        setStatus('requesting');
        watch();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [clearWatch, watch]);

  // Always clean up the watch (and tell the backend sharing stopped) if
  // the component unmounts mid-trip — e.g. driver navigates away.
  useEffect(() => () => stop(), [stop]);

  return { isSharing, status, error, lastSentAt, accuracy, toggle, start, stop };
}
