import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useTheme } from '../../context/ThemeContext';
import { getMapStyle } from '../../utils/mapTiles';
import MapStyleToggle from './MapStyleToggle';
import { themeColor } from '../../utils/themeColor';

// Vite bundles/pre-bundles maplibre-gl away from its sibling worker file,
// so explicitly register the bundled worker URL for both dev and prod.
maplibregl.setWorkerUrl(workerUrl);

const toLngLat = (pt) => {
  if (!pt) return null;
  if (Array.isArray(pt) && pt.length >= 2) {
    const lat = Number(pt[0]);
    const lng = Number(pt[1]);
    return Number.isFinite(lat) && Number.isFinite(lng) ? [lng, lat] : null;
  }
  const lat = Number(pt.lat);
  const lng = Number(pt.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lng, lat] : null;
};

const createMarkerEl = (marker) => {
  const el = document.createElement('div');
  if (marker.iconHtml) {
    el.innerHTML = marker.iconHtml;
    el.style.cursor = 'pointer';
    return el;
  }

  // Theme colours, read now so markers follow light and dark mode.
  const colorMap = {
    pickup: themeColor('primary'),
    drop: themeColor('danger'),
    delivery: themeColor('danger'),
    vehicle: themeColor('accent'),
    driver: themeColor('accent'),
    default: themeColor('primary'),
  };
  const kind = (marker.type || '').toLowerCase();
  const isTruck = marker.isVehicle || kind === 'vehicle' || kind === 'driver';
  const bg = marker.color || colorMap[kind] || colorMap.default;

  if (isTruck) {
    const size = marker.selected ? '40px' : '30px';
    el.style.width = size;
    el.style.height = size;
    el.style.borderRadius = '9999px';
    el.style.background = bg;
    el.style.color = themeColor('navy');
    el.style.border = marker.selected ? `4px solid ${themeColor('navy')}` : `3px solid ${themeColor('primary')}`;
    el.style.boxShadow = '0 2px 8px rgba(0,0,0,0.45)';
    el.style.display = 'flex';
    el.style.alignItems = 'center';
    el.style.justifyContent = 'center';
    el.style.cursor = 'pointer';
    // Lucide "truck" icon; markers are plain DOM, so it's inlined here.
    el.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>';
    if (marker.selected) el.style.zIndex = '2';
    return el;
  }

  el.style.width = '20px';
  el.style.height = '20px';
  el.style.borderRadius = '9999px';
  el.style.background = bg;
  el.style.border = `3px solid ${themeColor('background')}`;
  el.style.boxShadow = '0 2px 6px rgba(0,0,0,0.4)';
  el.style.cursor = 'pointer';
  return el;
};

/**
 * Shared MapLibre GL JS + OpenFreeMap vector map used across the entire app.
 * Replaces Leaflet with crisp, 60fps vector maps (auto Light/Dark + Satellite).
 *
 * All coordinates passed in are [lat, lng] (or { lat, lng }) to stay drop-in
 * compatible with existing pages.
 */
const CargozentsMap = ({
  markers = [],
  route = null,
  routeDashed = false,
  routeColor,
  heatCircles = [],
  center = null,
  zoom = 12,
  height = '400px',
  className = '',
  onMapClick = null,
  onMarkerClick = null,
  fitMarkers = true,
}) => {
  const { isDark } = useTheme();
  const [mapMode, setMapMode] = useState('street');
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;
  const onMarkerClickRef = useRef(onMarkerClick);
  onMarkerClickRef.current = onMarkerClick;
  const lastFitKeyRef = useRef('');

  const validMarkers = useMemo(
    () =>
      (markers || [])
        .map((m) => {
          const lat = Number(m?.lat);
          const lng = Number(m?.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
          return { ...m, lat, lng };
        })
        .filter(Boolean),
    [markers]
  );

  const styleObj = useMemo(() => getMapStyle(isDark, mapMode), [isDark, mapMode]);

  // Create map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const initialCenter =
      toLngLat(center) ||
      (validMarkers[0] ? [validMarkers[0].lng, validMarkers[0].lat] : [80.2707, 13.0827]);

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: styleObj,
      center: initialCenter,
      zoom,
      attributionControl: true,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');

    map.on('error', (e) => {
      // Surface tile/style/worker errors in dev so blank maps are never silent.
      if (import.meta.env.DEV) {
        console.error('[CargozentsMap]', e?.error || e);
      }
    });

    map.on('click', (e) => {
      if (onMapClickRef.current) {
        onMapClickRef.current(e.lngLat.lat, e.lngLat.lng);
      }
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);

    mapRef.current = map;

    return () => {
      ro.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update cursor when click picker is enabled
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = onMapClick ? 'crosshair' : '';
  }, [onMapClick]);

  // Swap vector style cleanly on theme / Street-Satellite change
  const initialStyleAppliedRef = useRef(false);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!initialStyleAppliedRef.current) {
      initialStyleAppliedRef.current = true;
      return;
    }
    map.setStyle(styleObj);
  }, [styleObj]);

  // Sync GeoJSON overlays (route + heatmap circles)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const syncOverlays = () => {
      // Route line
      const routeCoords = (route || []).map(toLngLat).filter(Boolean);
      const routeData = {
        type: 'FeatureCollection',
        features:
          routeCoords.length > 1
            ? [
                {
                  type: 'Feature',
                  geometry: { type: 'LineString', coordinates: routeCoords },
                },
              ]
            : [],
      };

      if (map.getSource('cz-route')) {
        map.getSource('cz-route').setData(routeData);
      } else {
        map.addSource('cz-route', { type: 'geojson', data: routeData });
        map.addLayer({
          id: 'cz-route-layer',
          type: 'line',
          source: 'cz-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': routeColor || themeColor('primary'),
            'line-width': 4,
            ...(routeDashed ? { 'line-dasharray': [2, 2] } : {}),
          },
        });
      }

      // Heatmap / density circles
      const circleData = {
        type: 'FeatureCollection',
        features: (heatCircles || [])
          .map((c) => {
            const pt = toLngLat(c);
            if (!pt) return null;
            return {
              type: 'Feature',
              properties: {
                color: c.color || themeColor('accent'),
                radius: c.radius || 18,
                opacity: c.opacity ?? 0.25,
              },
              geometry: { type: 'Point', coordinates: pt },
            };
          })
          .filter(Boolean),
      };

      if (map.getSource('cz-heat')) {
        map.getSource('cz-heat').setData(circleData);
      } else {
        map.addSource('cz-heat', { type: 'geojson', data: circleData });
        map.addLayer({
          id: 'cz-heat-layer',
          type: 'circle',
          source: 'cz-heat',
          paint: {
            'circle-radius': ['get', 'radius'],
            'circle-color': ['get', 'color'],
            'circle-opacity': ['get', 'opacity'],
            'circle-stroke-width': 1,
            'circle-stroke-color': ['get', 'color'],
            'circle-stroke-opacity': 0.5,
          },
        });
      }
    };

    if (map.isStyleLoaded()) {
      syncOverlays();
    } else {
      map.once('load', syncOverlays);
    }
    const onStyleLoad = () => syncOverlays();
    map.on('style.load', onStyleLoad);
    return () => {
      map.off('style.load', onStyleLoad);
    };
  }, [route, routeDashed, routeColor, heatCircles]);

  // Sync markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = validMarkers.map((m) => {
      const el = createMarkerEl(m);
      if (m.label) el.setAttribute('title', m.label);
      const marker = new maplibregl.Marker({ element: el }).setLngLat([m.lng, m.lat]);
      if (onMarkerClickRef.current && m.id != null) {
        // Selecting replaces the popup; the page shows the details instead.
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          onMarkerClickRef.current?.(m.id);
        });
      } else if (m.popupHtml) {
        marker.setPopup(new maplibregl.Popup({ offset: 18 }).setHTML(m.popupHtml));
      } else if (m.label) {
        marker.setPopup(new maplibregl.Popup({ offset: 18 }).setText(m.label));
      }
      marker.addTo(map);
      return marker;
    });
  }, [validMarkers]);

  // Recenter or fit bounds when coordinates change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const c = toLngLat(center);
    if (c) {
      map.easeTo({ center: c, duration: 300 });
      return;
    }

    if (!fitMarkers || validMarkers.length === 0) return;

    const key = validMarkers.map((m) => `${m.lat.toFixed(4)},${m.lng.toFixed(4)}`).join('|');
    if (key === lastFitKeyRef.current) return;
    lastFitKeyRef.current = key;

    if (validMarkers.length === 1) {
      map.easeTo({ center: [validMarkers[0].lng, validMarkers[0].lat], zoom: Math.max(zoom, 12), duration: 300 });
      return;
    }

    const bounds = new maplibregl.LngLatBounds();
    validMarkers.forEach((m) => bounds.extend([m.lng, m.lat]));
    map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 0 });
  }, [center, validMarkers, fitMarkers, zoom]);

  return (
    <div
      style={height ? { height, width: '100%' } : undefined}
      className={`relative isolate overflow-hidden rounded-xl border border-primary/10 ${className}`}
    >
      <MapStyleToggle mode={mapMode} onChange={setMapMode} />
      <div ref={containerRef} style={{ height: '100%', width: '100%' }} />
    </div>
  );
};

export default CargozentsMap;
