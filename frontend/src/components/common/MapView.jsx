import CargozentsMap from './CargozentsMap';

/**
 * Shared map component powered by MapLibre GL JS + OpenFreeMap vector tiles.
 * Drop-in compatible API for truck tracking, order tracking, fleet picker,
 * and admin density overview.
 */
const MapView = ({
  markers = [],
  route = null,
  center = null,
  zoom = 12,
  height = '400px',
  onMapClick = null,
  onMarkerClick = null,
  fitMarkers,
}) => {
  return (
    <CargozentsMap
      markers={markers}
      route={route}
      center={center}
      zoom={zoom}
      height={height}
      onMapClick={onMapClick}
      onMarkerClick={onMarkerClick}
      fitMarkers={fitMarkers ?? !center}
    />
  );
};

export default MapView;
