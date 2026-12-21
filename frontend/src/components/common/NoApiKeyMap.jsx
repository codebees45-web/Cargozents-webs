import CargozentsMap from './CargozentsMap';

/**
 * Interactive vector map powered by MapLibre GL JS + OpenFreeMap (no API key).
 * Drop-in compatible with the previous Leaflet-based NoApiKeyMap component.
 */
const NoApiKeyMap = ({
  markers = [],
  center = null,
  height = '400px',
  onMapClick = null,
  route = null,
  zoom = 12,
}) => {
  return (
    <CargozentsMap
      markers={markers}
      center={center}
      height={height}
      onMapClick={onMapClick}
      route={route}
      zoom={zoom}
      fitMarkers={markers.length > 1 || !center}
    />
  );
};

export default NoApiKeyMap;
