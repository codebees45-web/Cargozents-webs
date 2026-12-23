import { useCallback, useMemo, useRef, useState } from 'react';
import { getAgencyTrucks, getAgencyDrivers } from '../services/agencyService';
import { getAgencyShipments } from '../services/shipmentService';
import useVisiblePolling from './useVisiblePolling';

export const ACTIVE_TRIP = ['assigned', 'accepted', 'picked_up', 'in_transit'];
const idOf = (v) => (v && typeof v === 'object' ? v._id : v) || null;

/** [lat, lng] for a stored [lng, lat] point, or null for the [0, 0] default. */
export const latLngOf = (point) => {
  const c = point?.coordinates;
  if (!Array.isArray(c) || c.length !== 2) return null;
  const [lng, lat] = c.map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  return [lat, lng];
};

/**
 * Why a truck can't get loads right now, in priority order, or null when it can.
 * Mirrors the server's matching rules: active, verified, with a driver.
 */
export const truckBlocker = (truck) => {
  if (!truck.isActive) return 'paused';
  if (!truck.driver) return 'noDriver';
  if (!truck.isVerified) return 'unverified';
  return null;
};

/**
 * Everything the agency screens need, loaded together and refreshed while
 * the page is visible: trucks, drivers, trips, and the links between them.
 */
export default function useAgencyFleet({ pollMs = 60000 } = {}) {
  const [data, setData] = useState(null); // { trucks, drivers, trips }
  const [failed, setFailed] = useState(null); // null | 'error' | 'forbidden'
  const loaded = useRef(false);

  const load = useCallback(async () => {
    try {
      const [t, d, s] = await Promise.all([getAgencyTrucks(), getAgencyDrivers(), getAgencyShipments()]);
      setData({ trucks: t.data.trucks || [], drivers: d.data.drivers || [], trips: s.data.shipments || [] });
      loaded.current = true;
      setFailed(null);
    } catch (err) {
      // A failed background refresh keeps the last good data on screen.
      if (!loaded.current) setFailed(err?.response?.status === 403 ? 'forbidden' : 'error');
    }
  }, []);

  useVisiblePolling(load, pollMs);

  const derived = useMemo(() => {
    const trucks = data?.trucks || [];
    const drivers = data?.drivers || [];
    const trips = data?.trips || [];
    const activeTripByTruck = new Map();
    trips
      .filter((s) => ACTIVE_TRIP.includes(s.status))
      .forEach((s) => {
        const key = String(idOf(s.assignedVehicle));
        if (!activeTripByTruck.has(key)) activeTripByTruck.set(key, s);
      });
    const truckByDriver = new Map();
    trucks.forEach((t) => {
      const d = idOf(t.driver);
      if (d) truckByDriver.set(String(d), t);
    });
    return { trucks, drivers, trips, activeTripByTruck, truckByDriver };
  }, [data]);

  /** Patch one truck locally after a change the server confirmed. */
  const replaceTruck = useCallback((truck, { clearDriverElsewhere } = {}) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            trucks: prev.trucks.map((t) => {
              if (t._id === truck._id) return truck;
              if (clearDriverElsewhere && idOf(t.driver) === clearDriverElsewhere) return { ...t, driver: null };
              return t;
            }),
          }
        : prev
    );
  }, []);

  const setList = useCallback((key, update) => setData((prev) => (prev ? { ...prev, [key]: update(prev[key]) } : prev)), []);

  return { loading: data === null && !failed, failed, reload: load, replaceTruck, setList, ...derived };
}
