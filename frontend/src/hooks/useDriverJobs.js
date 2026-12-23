import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { useAuth } from './useAuth';

const POLL_MS = 30000;
export const ACTIVE = ['accepted', 'picked_up', 'in_transit'];
export const CLOSED = ['delivered', 'rejected', 'cancelled'];

/**
 * Everything the driver home needs: online status, the current trip, and
 * trip requests (open offers near the truck plus admin assignments).
 * Refreshes every 30s while the page is visible.
 */
export default function useDriverJobs() {
  const { user, updateUser } = useAuth();
  const [isAvailable, setIsAvailable] = useState(user?.driverProfile?.isAvailable ?? false);
  const [assigned, setAssigned] = useState(null); // shipments assigned to me
  const [offers, setOffers] = useState(null); // open loads near my truck
  const [failed, setFailed] = useState(false);
  const [toggling, setToggling] = useState(false);
  const timer = useRef(null);

  const refresh = useCallback(async () => {
    const [mine, open] = await Promise.allSettled([api.get('/shipments/assigned-to-me'), api.get('/shipments/available-loads')]);
    if (mine.status === 'fulfilled') setAssigned(mine.value.data.shipments || []);
    if (open.status === 'fulfilled') {
      setOffers(open.value.data.loads || []);
      if (typeof open.value.data.isAvailable === 'boolean') setIsAvailable(open.value.data.isAvailable);
    }
    setFailed(mine.status === 'rejected' && open.status === 'rejected');
  }, []);

  useEffect(() => {
    refresh();
    const start = () => {
      clearInterval(timer.current);
      timer.current = setInterval(refresh, POLL_MS);
    };
    const onVisibility = () => {
      if (document.hidden) clearInterval(timer.current);
      else {
        refresh();
        start();
      }
    };
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer.current);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refresh]);

  const toggleAvailability = useCallback(async () => {
    if (toggling) return { ok: false };
    const next = !isAvailable;
    setToggling(true);
    try {
      const { data } = await api.patch('/drivers/availability', { isAvailable: next });
      const saved = typeof data?.isAvailable === 'boolean' ? data.isAvailable : next;
      setIsAvailable(saved);
      updateUser({ ...user, driverProfile: { ...(user?.driverProfile || {}), isAvailable: saved } });
      refresh();
      return { ok: true };
    } catch (err) {
      return { ok: false, message: err.response?.data?.message };
    } finally {
      setToggling(false);
    }
  }, [isAvailable, toggling, refresh, updateUser, user]);

  const active = assigned?.find((s) => ACTIVE.includes(s.status)) || null;

  // One list of requests: admin assignments first (they wait on this driver), then offers.
  const requests =
    assigned === null && offers === null
      ? null
      : [
          ...(assigned || []).filter((s) => s.status === 'assigned').map((s) => ({ kind: 'assignment', id: s._id, shipment: s })),
          ...(offers || []).map((l) => ({
            kind: 'offer',
            id: l.shipment._id,
            shipment: l.shipment,
            vehicleId: l.vehicleId,
            registrationNumber: l.registrationNumber,
            distanceToPickupKm: l.distanceToPickupKm,
            isBackhaulMatch: l.isBackhaulMatch,
          })),
        ];

  /** Accept a request. Resolves to the accepted shipment, or throws with a message. */
  const accept = useCallback(async (req) => {
    const { data } =
      req.kind === 'offer'
        ? await api.patch(`/shipments/${req.id}/claim`, { vehicleId: req.vehicleId })
        : await api.patch(`/shipments/${req.id}/respond`, { accept: true });
    setOffers((prev) => (prev || []).filter((l) => l.shipment._id !== req.id));
    setAssigned((prev) => [data.shipment, ...(prev || []).filter((s) => s._id !== req.id)]);
    return data.shipment;
  }, []);

  /** Reject a request. Offers are hidden from this driver only. */
  const reject = useCallback(async (req) => {
    if (req.kind === 'offer') await api.patch(`/shipments/${req.id}/decline`);
    else await api.patch(`/shipments/${req.id}/respond`, { accept: false });
    setOffers((prev) => (prev || []).filter((l) => l.shipment._id !== req.id));
    setAssigned((prev) => (prev || []).filter((s) => s._id !== req.id));
  }, []);

  /** Drop a request that is no longer open (someone else took it). */
  const forget = useCallback((id) => {
    setOffers((prev) => (prev || []).filter((l) => l.shipment._id !== id));
  }, []);

  return { isAvailable, toggling, toggleAvailability, assigned, active, requests, failed, refresh, accept, reject, forget };
}
