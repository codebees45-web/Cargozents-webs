import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useTheme } from '../../context/ThemeContext';
import { getTileConfig } from '../../utils/mapTiles';
import MapStyleToggle from './MapStyleToggle';

// Leaflet's default marker icons break when bundled (webpack/vite can't
// resolve the image paths it expects). This rebuilds them from CDN URLs
// so markers actually render instead of showing broken image icons.
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// A custom truck icon, distinct from default pin markers, so moving
// vehicles are visually distinguishable from static pickup/drop points.
const truckIcon = new L.DivIcon({
  html: '🚚',
  className: 'text-2xl',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

// Recenters the map whenever `center` changes — needed because
// MapContainer only sets its center on first mount, not on prop updates.
const RecenterMap = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
};

// When there's more than one marker and the caller didn't pin an explicit
// center, fit the viewport to all of them instead of just zooming in on
// the first — otherwise a pickup->drop pair that's far apart would render
// with one end off-screen.
const FitToMarkers = ({ points }) => {
  const map = useMap();
  const lastKeyRef = useRef('');
  const pointsKey = points.map((p) => `${p[0]},${p[1]}`).join('|');

  useEffect(() => {
    const refreshSize = () => map.invalidateSize();
    const timer = setTimeout(refreshSize, 200);
    window.addEventListener('resize', refreshSize);
    window.addEventListener('orientationchange', refreshSize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', refreshSize);
      window.removeEventListener('orientationchange', refreshSize);
    };
  }, [map]);

  useEffect(() => {
    if (points.length < 2 || lastKeyRef.current === pointsKey) return;
    lastKeyRef.current = pointsKey;
    map.fitBounds(L.latLngBounds(points), { padding: [32, 32], animate: false });
  }, [pointsKey, points, map]);
  return null;
};

const ClickHandler = ({ onMapClick }) => {
  const map = useMap();
  useEffect(() => {
    if (!onMapClick) return;
    const handler = (e) => onMapClick(e.latlng.lat, e.latlng.lng);
    map.on('click', handler);
    return () => map.off('click', handler);
  }, [map, onMapClick]);
  return null;
};

/**
 * Shared map component used across truck tracking, order tracking,
 * nearby-shippers browse, and the address picker.
 *
 * markers: [{ id, lat, lng, label, isVehicle }]
 * route: [[lat, lng], [lat, lng], ...] — optional line connecting points
 * center: [lat, lng] — optional, defaults to first marker or Chennai
 * onMapClick: (lat, lng) => void — optional, for the address picker use case
 */
const MapView = ({
  markers = [],
  route = null,
  center = null,
  zoom = 12,
  height = '400px',
  onMapClick = null,
}) => {
  const { isDark } = useTheme();
  const [mapMode, setMapMode] = useState('street');
  const tile = getTileConfig(isDark, mapMode);
  const validMarkers = useMemo(
    () => markers.filter((m) => Number.isFinite(m?.lat) && Number.isFinite(m?.lng)),
    [markers]
  );
  const points = useMemo(() => validMarkers.map((m) => [m.lat, m.lng]), [validMarkers]);
  const initialBounds = useMemo(
    () => (!center && points.length >= 2 ? L.latLngBounds(points) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const defaultCenter = center || (validMarkers[0] ? [validMarkers[0].lat, validMarkers[0].lng] : [13.0827, 80.2707]); // Chennai fallback

  return (
    <div style={{ height, width: '100%' }} className="relative overflow-hidden rounded-xl border border-primary/10">
      <MapStyleToggle mode={mapMode} onChange={setMapMode} />
      <MapContainer
        {...(initialBounds
          ? { bounds: initialBounds, boundsOptions: { padding: [32, 32] } }
          : { center: defaultCenter, zoom })}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          key={`${isDark ? 'd' : 'l'}-${mapMode}`}
          attribution={tile.attribution}
          url={tile.url}
          {...(tile.subdomains ? { subdomains: tile.subdomains } : {})}
          maxZoom={tile.maxZoom}
        />
        <RecenterMap center={center} />
        {!center && <FitToMarkers points={points} />}
        <ClickHandler onMapClick={onMapClick} />

        {validMarkers.map((m) => (
          <Marker
            key={m.id}
            position={[m.lat, m.lng]}
            {...(m.isVehicle ? { icon: truckIcon } : {})}
          >
            {m.label && <Popup>{m.label}</Popup>}
          </Marker>
        ))}

        {route && route.length > 1 && (
          <Polyline positions={route} pathOptions={{ color: '#1F6F5C', weight: 4 }} />
        )}
      </MapContainer>
    </div>
  );
};

export default MapView;