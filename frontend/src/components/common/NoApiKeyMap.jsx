import { useEffect, useRef, useCallback, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useTheme } from '../../context/ThemeContext';
import { getTileConfig } from '../../utils/mapTiles';
import MapStyleToggle from './MapStyleToggle';

// Fix Leaflet's default marker icon paths (broken by bundlers like Vite)
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// Custom colored marker icons using emoji-based divIcons
const createColorIcon = (color = '#1B4D3E') =>
  L.divIcon({
    className: 'leaflet-custom-marker',
    html: `<div style="
      width: 28px; height: 28px;
      background: ${color};
      border: 3px solid white;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
    "></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });

const ICONS = {
  pickup: createColorIcon('#22c55e'),   // green
  drop: createColorIcon('#ef4444'),     // red
  vehicle: createColorIcon('#eab308'),  // yellow
  default: createColorIcon('#1B4D3E'),  // dark green (brand)
};

/**
 * Interactive Leaflet map — drop-in replacement for the old static OSM iframe.
 * Works without any API key.
 *
 * markers:    [{ lat, lng, label, type }]  — type can be 'pickup'|'drop'|'vehicle'
 * center:     { lat, lng } | [lat, lng]
 * height:     CSS string, default '400px'
 * onMapClick: (lat, lng) => void — for the address picker use case
 * route:      [[lat, lng], ...] — optional polyline
 * zoom:       number, default 12
 */
const NoApiKeyMap = ({
  markers = [],
  center = null,
  height = '400px',
  onMapClick = null,
  route = null,
  zoom = 12,
}) => {
  const { isDark } = useTheme();
  const [mapMode, setMapMode] = useState('street');
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const routeLayerRef = useRef(null);

  // Resolve center → { lat, lng }
  const resolveCenter = useCallback(() => {
    if (center) {
      if (Array.isArray(center)) return { lat: center[0], lng: center[1] };
      return center;
    }
    if (markers[0]) return { lat: markers[0].lat, lng: markers[0].lng };
    return { lat: 20.5937, lng: 78.9629 }; // India center fallback
  }, [center, markers]);

  // Initialize map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const c = resolveCenter();
    const map = L.map(containerRef.current, {
      center: [c.lat, c.lng],
      zoom: zoom,
      scrollWheelZoom: true,
      zoomControl: true,
    });

    const tileCfg = getTileConfig(isDark, mapMode);
    tileLayerRef.current = L.tileLayer(tileCfg.url, {
      attribution: tileCfg.attribution,
      ...(tileCfg.subdomains ? { subdomains: tileCfg.subdomains } : {}),
      maxZoom: tileCfg.maxZoom,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Handle resize & mobile orientation changes
    const refreshSize = () => map.invalidateSize();
    const resizeObserver = new ResizeObserver(refreshSize);
    resizeObserver.observe(containerRef.current);
    window.addEventListener('resize', refreshSize);
    window.addEventListener('orientationchange', refreshSize);

    return () => {
      window.removeEventListener('resize', refreshSize);
      window.removeEventListener('orientationchange', refreshSize);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []); // Only run once on mount

  // Update click handler
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handler = (e) => {
      if (onMapClick) {
        onMapClick(e.latlng.lat, e.latlng.lng);
      }
    };

    if (onMapClick) {
      map.getContainer().style.cursor = 'crosshair';
      map.on('click', handler);
    } else {
      map.getContainer().style.cursor = '';
    }

    return () => {
      map.off('click', handler);
      map.getContainer().style.cursor = '';
    };
  }, [onMapClick]);

  // Update markers and auto-fit bounds
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (markers.length === 0) {
      const c = resolveCenter();
      map.setView([c.lat, c.lng], zoom);
      return;
    }

    const bounds = L.latLngBounds([]);

    markers.forEach((m) => {
      if (m.lat == null || m.lng == null) return;

      // Pick icon based on marker type or label
      let icon = ICONS.default;
      const t = (m.type || m.label || '').toLowerCase();
      if (t.includes('pickup') || t.includes('green')) icon = ICONS.pickup;
      else if (t.includes('drop') || t.includes('delivery') || t.includes('red')) icon = ICONS.drop;
      else if (t.includes('vehicle') || t.includes('driver') || t.includes('yellow')) icon = ICONS.vehicle;

      const marker = L.marker([m.lat, m.lng], { icon }).addTo(layer);
      if (m.label) {
        marker.bindPopup(`<strong>${m.label}</strong>`);
      }

      bounds.extend([m.lat, m.lng]);
    });

    if (bounds.isValid()) {
      if (markers.length === 1) {
        map.setView([markers[0].lat, markers[0].lng], Math.max(zoom, 14));
      } else {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
      }
    }
  }, [markers, zoom, resolveCenter]);

  // Update center when it changes externally (e.g., address autocomplete)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center) return;

    const c = Array.isArray(center) ? { lat: center[0], lng: center[1] } : center;
    if (c.lat && c.lng) {
      // Only pan if markers aren't handling bounds
      if (markers.length <= 1) {
        map.setView([c.lat, c.lng], Math.max(map.getZoom(), 14));
      }
    }
  }, [center, markers.length]);

  // Swap tile layer cleanly when theme or Street/Satellite mode changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const tileCfg = getTileConfig(isDark, mapMode);
    tileLayerRef.current = L.tileLayer(tileCfg.url, {
      attribution: tileCfg.attribution,
      ...(tileCfg.subdomains ? { subdomains: tileCfg.subdomains } : {}),
      maxZoom: tileCfg.maxZoom,
    }).addTo(map);
  }, [isDark, mapMode]);

  // Draw route polyline
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (!route || route.length < 2) return;

    const latLngs = route.map((p) =>
      Array.isArray(p) ? [p[0], p[1]] : [p.lat, p.lng]
    );

    L.polyline(latLngs, {
      color: '#1B4D3E',
      weight: 4,
      opacity: 0.8,
    }).addTo(layer);
  }, [route]);

  return (
    <div className="relative w-full" style={{ height }}>
      <MapStyleToggle mode={mapMode} onChange={setMapMode} />
      <div
        ref={containerRef}
        style={{ height: '100%', width: '100%' }}
        className="overflow-hidden rounded-xl border border-primary/10"
      />
    </div>
  );
};

export default NoApiKeyMap;
