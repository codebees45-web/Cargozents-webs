import { useTranslation } from 'react-i18next';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DashboardLayout from '../components/common/DashboardLayout';
import CargozentsMap from '../components/common/CargozentsMap';
import api from '../services/api';
import { formatLocationFreshness } from '../utils/locationFreshness';
import { useFleetTracking } from '../hooks/useLiveTracking';

const INDIA_CENTER = [20.5937, 78.9629];
const POLL_INTERVAL_MS = 60000;

const isRealPoint = (coords) =>
  Array.isArray(coords) && coords.length === 2 && !(coords[0] === 0 && coords[1] === 0);
const toLatLng = (coords) => (isRealPoint(coords) ? [coords[1], coords[0]] : null);

const colorFor = (freshnessText) => {
  if (freshnessText === 'Live') return '#00E676';
  if (freshnessText.startsWith('Updated')) return '#FBBF24';
  return '#94A3B8';
};

/**
 * Network-wide "where is everyone" map for ops staff — every verified
 * vehicle with a known position, color-coded by how fresh that position
 * is. Read-only; sits alongside the agency's per-fleet map
 * (AgencyFleetTracking) and the per-shipment tracking views, but this one
 * spans the whole platform.
 */
const AdminLiveMap = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const [vehicles, setVehicles] = useState(null);
  const [density, setDensity] = useState(null);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [error, setError] = useState('');
  const pollRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const [{ data: vData }, { data: dData }] = await Promise.all([
        api.get('/admin/vehicles?verified=true'),
        api.get('/admin/fleet-density')
      ]);
      setVehicles(vData.vehicles || []);
      setDensity(dData);
      setError('');
    } catch {
      setError('Could not load fleet locations right now.');
    }
  }, []);

  useEffect(() => {
    load();
    clearInterval(pollRef.current);
    pollRef.current = setInterval(load, POLL_INTERVAL_MS);
    return () => clearInterval(pollRef.current);
  }, [load]);

  // One shared 'fleet' room, rather than joining a room per vehicle —
  // this screen can have dozens of vehicles on it at once. Only patches
  // vehicles already in the loaded list; a newly-online vehicle shows up
  // on the next poll.
  useFleetTracking(true, (payload) => {
    setVehicles((prev) => {
      if (!prev) return prev;
      const idx = prev.findIndex((v) => v._id === payload.vehicleId);
      if (idx === -1) return prev;
      const next = [...prev];
      next[idx] = {
        ...next[idx],
        ...(payload.stopped
          ? { isSharingLocation: false }
          : {
              currentLocation: { type: 'Point', coordinates: payload.coordinates },
              locationUpdatedAt: payload.locationUpdatedAt,
              isSharingLocation: true,
            }),
      };
      return next;
    });
  });

  const located = (vehicles || []).filter((v) => isRealPoint(v.currentLocation?.coordinates));
  const points = located.map((v) => toLatLng(v.currentLocation.coordinates));

  const liveCount = located.filter((v) => formatLocationFreshness(v).text === 'Live').length;

  return (
    <DashboardLayout title={t('dashboard:auto.livefleetmap', "Live fleet map")} subtitle={t('dashboard:auto.everyverifiedve', "Every verified vehicle's last known position, network-wide.")}>
      <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-[#5B7A70]">
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#00E676]" /> Live ({liveCount})
        </span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#FBBF24]" />{t('dashboard:auto.updatedawhileag', "Updated a while ago")}</span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#94A3B8]" /> Offline / stale
        </span>
        
        <div className="sm:ml-auto flex flex-wrap items-center gap-2 sm:gap-3">
          <label className="flex items-center gap-2 cursor-pointer border border-primary/20 bg-white px-3 py-1.5 rounded-full hover:bg-primary/5 transition">
            <input 
              type="checkbox" 
              checked={showHeatmap} 
              onChange={(e) => setShowHeatmap(e.target.checked)} 
              className="accent-primary"
            />
            <span className="font-semibold text-primary">🔥 Supply/Demand Heatmap</span>
          </label>
          <span>
            {vehicles === null ? 'Loading…' : `${located.length} of ${vehicles.length} vehicles have a location`} · resyncs every {POLL_INTERVAL_MS / 1000}s
          </span>
        </div>
      </div>

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      <div className="min-h-[300px] lg:min-h-[520px] w-full">
        <CargozentsMap
          center={located.length === 0 ? INDIA_CENTER : null}
          zoom={5}
          height="520px"
          markers={useMemo(() => {
            if (showHeatmap) return [];
            return located.map((v, idx) => {
              const freshness = formatLocationFreshness(v);
              return {
                id: v._id,
                lat: points[idx][0],
                lng: points[idx][1],
                isVehicle: true,
                color: colorFor(freshness.text),
                label: `${v.registrationNumber} (${v.type}) · Driver: ${v.driver?.name || 'Unassigned'} · ${freshness.text}`,
              };
            });
          }, [showHeatmap, located, points])}
          heatCircles={useMemo(() => {
            if (!showHeatmap || !density) return [];
            return [
              ...(density.trucks || []).map((c) => ({ lat: c[1], lng: c[0], radius: 20, color: '#00E676', opacity: 0.25 })),
              ...(density.shipments || []).map((c) => ({ lat: c[1], lng: c[0], radius: 25, color: '#EF4444', opacity: 0.3 })),
            ];
          }, [showHeatmap, density])}
        />
      </div>

      {vehicles !== null && located.length === 0 && (
        <p className="mt-4 text-sm text-[#5B7A70]">{t('dashboard:auto.noverifiedvehic', "No verified vehicle has reported a location yet.")}</p>
      )}
    </DashboardLayout>
  );
};

export default AdminLiveMap;