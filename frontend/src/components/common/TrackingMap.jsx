import CargozentsMap from './CargozentsMap';

// [lng, lat] (GeoJSON / backend format) -> [lat, lng]
const toLatLng = (coords) => (coords && coords.length === 2 ? [coords[1], coords[0]] : null);
const isRealPoint = (coords) => coords && coords.length === 2 && !(coords[0] === 0 && coords[1] === 0);

/**
 * Renders pickup/drop markers plus live vehicle position for a shipment/order
 * using MapLibre GL JS + OpenFreeMap vector tiles.
 */
const TrackingMap = ({ tracking, className = '', emptyMessage }) => {
  const pickup = tracking?.pickup?.location?.coordinates;
  const drop = tracking?.drop?.location?.coordinates;
  const vehicleCoords = tracking?.vehicle?.currentLocation?.coordinates;

  const pickupLatLng = isRealPoint(pickup) ? toLatLng(pickup) : null;
  const dropLatLng = isRealPoint(drop) ? toLatLng(drop) : null;
  const vehicleLatLng = isRealPoint(vehicleCoords) ? toLatLng(vehicleCoords) : null;

  const markers = [];
  if (pickupLatLng) {
    markers.push({
      id: 'pickup',
      lat: pickupLatLng[0],
      lng: pickupLatLng[1],
      type: 'pickup',
      label: `Pickup: ${tracking.pickup?.address || ''}, ${tracking.pickup?.city || ''}`,
    });
  }
  if (dropLatLng) {
    markers.push({
      id: 'drop',
      lat: dropLatLng[0],
      lng: dropLatLng[1],
      type: 'drop',
      label: `Drop: ${tracking.drop?.address || ''}, ${tracking.drop?.city || ''}`,
    });
  }
  if (vehicleLatLng) {
    markers.push({
      id: 'vehicle',
      lat: vehicleLatLng[0],
      lng: vehicleLatLng[1],
      type: 'vehicle',
      isVehicle: true,
      label: `${tracking.vehicle?.registrationNumber || 'Vehicle'} (${tracking.vehicle?.type || ''}) — Status: ${tracking.status || ''}`,
    });
  }

  if (markers.length === 0) {
    return (
      <div className={`flex min-h-[260px] h-[50dvh] lg:h-[400px] items-center justify-center rounded-lg border border-gray-300 bg-gray-100 ${className}`}>
        <div className="text-center px-6">
          <p className="font-medium text-gray-500">No location data yet</p>
          <p className="mt-1 text-sm text-gray-400">
            {emptyMessage ||
              "Coordinates will appear once pickup/drop points are set and the driver's device starts sharing location."}
          </p>
        </div>
      </div>
    );
  }

  const route = pickupLatLng && dropLatLng ? [pickupLatLng, dropLatLng] : null;

  return (
    <CargozentsMap
      markers={markers}
      route={route}
      routeDashed
      routeColor="#00C864"
      height="400px"
      className={className}
      zoom={12}
    />
  );
};

export default TrackingMap;
