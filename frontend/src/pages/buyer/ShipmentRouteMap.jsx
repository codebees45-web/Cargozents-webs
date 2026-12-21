import CargozentsMap from "../../components/common/CargozentsMap";
import useTracking from "../../hooks/useTracking";

const ShipmentRouteMap = ({ orderId, pickup, delivery }) => {
  const driverLocation = useTracking(orderId);
  if (!pickup || !delivery) return null;

  const markers = [
    { id: "pickup", lat: pickup.lat, lng: pickup.lng, type: "pickup", label: "Pickup" },
    { id: "delivery", lat: delivery.lat, lng: delivery.lng, type: "drop", label: "Delivery" },
  ];

  if (driverLocation?.lat != null && driverLocation?.lng != null) {
    markers.push({
      id: "driver",
      lat: driverLocation.lat,
      lng: driverLocation.lng,
      type: "vehicle",
      isVehicle: true,
      label: "Driver Location",
    });
  }

  return (
    <CargozentsMap
      markers={markers}
      route={[
        [pickup.lat, pickup.lng],
        [delivery.lat, delivery.lng],
      ]}
      routeDashed
      routeColor="#00C864"
      height="400px"
      zoom={7}
    />
  );
};

export default ShipmentRouteMap;
