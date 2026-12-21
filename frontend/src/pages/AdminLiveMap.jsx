import { useTranslation } from 'react-i18next';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, useMap } from 'react-leaflet';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import DashboardLayout from '../components/common/DashboardLayout';
import api from '../services/api';
import { formatLocationFreshness } from '../utils/locationFreshness';
import { useFleetTracking } from '../hooks/useLiveTracking';
import { useTheme } from '../context/ThemeContext';
import { getTileConfig } from '../utils/mapTiles';
import MapStyleToggle from '../components/common/MapStyleToggle';

const MapResizeHandler = () => {
  const map = useMap();
  useEffect(() => {
    const onResize = () => map.invalidateSize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [map]);
  return null;
};

const defaultIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
L.Marker.prototype.options.icon = defaultIcon;

const truckIcon = (color) =>
  L.divIcon({
    className: '',
    html: `<div style="background:${color};width:22px;height:22px;border-radius:50%;border:3px solid #1B4D3E;display:flex;align-items:center;justify-content:center;font-size:12px;">🚚</div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });

const LIVE_ICON = truckIcon('#00E676');
const STALE_ICON = truckIcon('#FBBF24');
const OFFLINE_ICON = truckIcon('#94A3B8');

const INDIA_CENTER = [20.5937, 78.9629];
const POLL_INTERVAL_MS = 60000;

const isRealPoint = (coords) =>
  Array.isArray(coords) && coords.length === 2 && !(coords[0] === 0 && coords[1] === 0);
const toLatLng = (coords) => (isRealPoint(coords) ? [coords[1], coords[0]] : null);

const iconFor = (freshnessText) => {
  if (freshnessText === 'Live') return LIVE_ICON;
  if (freshnessText.startsWith('Updated')) return STALE_ICON;
  return OFFLINE_ICON;
};

/**
 * Network-wide "where is everyone" map for ops staff — every verified
 * vehicle with a known position, color-coded by how fresh that position
 * is. Read-only; sits alongside the agency's per-fleet map
 * (AgencyFleetTracking) and the per-shipment tracking views, but this one
 * spans the whole platform.
 */
const AdminLiveMap = () => {
  const { isDark } = useTheme();
  const [mapMode, setMapMode] = useState('street');
  const tile = getTileConfig(isDark, mapMode);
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

      <div className="relative min-h-[300px] lg:min-h-[520px] w-full overflow-hidden rounded-xl border border-primary/10">
        <MapStyleToggle mode={mapMode} onChange={setMapMode} />
        <MapContainer center={INDIA_CENTER} zoom={5} scrollWheelZoom className="h-[55dvh] min-h-[300px] sm:h-[420px] lg:h-[520px] w-full">
          <MapResizeHandler />
          <TileLayer
            key={`${isDark ? 'd' : 'l'}-${mapMode}`}
            attribution={tile.attribution}
            url={tile.url}
            {...(tile.subdomains ? { subdomains: tile.subdomains } : {})}
            maxZoom={tile.maxZoom}
          />
          {showHeatmap && density && (
            <>
              {density.trucks?.map((coord, idx) => (
                <CircleMarker
                  key={`truck-${idx}`}
                  center={[coord[1], coord[0]]}
                  radius={20}
                  fillColor="#00E676"
                  color="#00E676"
                  weight={1}
                  opacity={0.3}
                  fillOpacity={0.2}
                />
              ))}
              {density.shipments?.map((coord, idx) => (
                <CircleMarker
                  key={`shipment-${idx}`}
                  center={[coord[1], coord[0]]}
                  radius={25}
                  fillColor="#EF4444"
                  color="#EF4444"
                  weight={1}
                  opacity={0.4}
                  fillOpacity={0.3}
                />
              ))}
            </>
          )}

          {!showHeatmap && located.map((v, idx) => {
            const freshness = formatLocationFreshness(v);
            return (
              <Marker key={v._id} position={points[idx]} icon={iconFor(freshness.text)}>
                <Popup>
                  <strong>{v.registrationNumber}</strong> ({v.type})
                  <br />
                  Driver: {v.driver?.name || 'Unassigned'}
                  {v.driver?.phone && ` · ${v.driver.phone}`}
                  <br />
                  Agency: {v.agency?.name || '—'}
                  <br />
                  {freshness.text}
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {vehicles !== null && located.length === 0 && (
        <p className="mt-4 text-sm text-[#5B7A70]">{t('dashboard:auto.noverifiedvehic', "No verified vehicle has reported a location yet.")}</p>
      )}
    </DashboardLayout>
  );
};

export default AdminLiveMap;