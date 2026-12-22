import { useState } from "react";
import { ArrowLeftRight, Navigation, Loader2, MapPin } from "lucide-react";
import GoogleAddressInput from "../common/GoogleAddressInput";
import ExactPinMapPicker from "../common/ExactPinMapPicker";
import { formatDistance, formatDuration } from "../../utils/fareEstimate";

export default function PickupDeliveryCard({
  formData,
  handleChange,
  swapLocations,
  onPickupSelect,
  onDeliverySelect,
  distance,
  duration,
  loadingDistance,
}) {
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState("");
  const [showPickupPin, setShowPickupPin] = useState(false);
  const [showDeliveryPin, setShowDeliveryPin] = useState(true);

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocateError("Geolocation is not supported by this browser.");
      return;
    }

    setLocating(true);
    setLocateError("");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;

        try {
          const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`;
          const res = await fetch(url, {
            headers: { Accept: "application/json" },
          });
          const data = await res.json();

          onPickupSelect({
            address: data.display_name || `${latitude}, ${longitude}`,
            latitude,
            longitude,
          });
        } catch (err) {
          console.error("Reverse geocoding failed:", err);
          // Still set the coordinates even if we can't resolve an address.
          onPickupSelect({
            address: `${latitude}, ${longitude}`,
            latitude,
            longitude,
          });
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        console.error("Geolocation failed:", err);
        setLocateError(
          err.code === err.PERMISSION_DENIED
            ? "Location access denied. Please enable it in your browser settings."
            : "Could not detect your location."
        );
        setLocating(false);
      }
    );
  };

  return (
    <div className="bg-white rounded-xl border border-primary/10 shadow-sm p-6">

      <h2 className="text-xl font-semibold text-primary mb-6">
        Pickup & Delivery
      </h2>

      <div className="space-y-6">

        {/* Pickup */}

        <div>

          <label className="block text-sm font-medium mb-2">
            Pickup Address
          </label>

          <GoogleAddressInput
            label=""
            value={formData.pickupAddress}
            placeholder="Search pickup location"
            onAddressSelect={onPickupSelect}
          />

          <div className="mt-3 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={useCurrentLocation}
              disabled={locating}
              className="flex items-center gap-2 text-primary text-sm disabled:opacity-60"
            >
              {locating ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Navigation size={16} />
              )}
              {locating ? "Detecting location..." : "Use Current Location"}
            </button>

            <button
              type="button"
              onClick={() => setShowPickupPin((v) => !v)}
              className="flex items-center gap-1.5 text-sm text-primary/80 hover:text-primary hover:underline"
            >
              <MapPin size={15} />
              {showPickupPin ? "Hide Pin Map" : "Pin Exact Pickup Gate on Map"}
            </button>
          </div>

          {locateError && (
            <p className="mt-1 text-xs text-danger">{locateError}</p>
          )}

          {showPickupPin && (
            <ExactPinMapPicker
              lat={formData.pickupLatitude}
              lng={formData.pickupLongitude}
              label="Pickup"
              markerType="pickup"
              onPick={onPickupSelect}
            />
          )}

        </div>

        {/* Swap */}

        <div className="flex justify-center">

          <button
            type="button"
            onClick={swapLocations}
            className="rounded-full border border-primary/10 p-3 hover:bg-primary/5 transition"
          >
            <ArrowLeftRight size={20} />
          </button>

        </div>

        {/* Delivery */}

        <div>

          <label className="block text-sm font-medium mb-2">
            Delivery Address
          </label>

          <GoogleAddressInput
            label=""
            value={formData.deliveryAddress}
            placeholder="Search delivery location"
            onAddressSelect={onDeliverySelect}
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowDeliveryPin((v) => !v)}
              className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              <MapPin size={15} />
              {showDeliveryPin ? "Hide Exact Pin Map" : "Pin Exact House / Gate on Map"}
            </button>
          </div>

          {showDeliveryPin && (
            <ExactPinMapPicker
              lat={formData.deliveryLatitude}
              lng={formData.deliveryLongitude}
              label="Delivery"
              markerType="drop"
              onPick={onDeliverySelect}
            />
          )}

          <div className="mt-3">
            <label className="block text-xs font-medium text-[#5B7A70] mb-1">
              Landmark / Gate / Unloading Hint (for interstate drivers)
            </label>
            <input
              type="text"
              name="deliveryLandmark"
              value={formData.deliveryLandmark || ""}
              onChange={handleChange}
              placeholder="e.g., Opposite HP Petrol Bunk, Blue Gate #2, call before entry"
              className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-primary/10 bg-white px-4 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>

        </div>

        {/* Distance */}

        <div className="rounded-lg bg-background border border-primary/10 p-4">

          <div className="flex justify-between">

            <span className="text-[#5B7A70]">
              Estimated Distance
            </span>

            <strong>
              {loadingDistance
                ? "Calculating..."
                : formatDistance(distance)}
            </strong>

          </div>

          <div className="mt-3 flex justify-between">

            <span className="text-[#5B7A70]">
              Estimated Travel Time
            </span>

            <strong>
              {loadingDistance
                ? "Calculating..."
                : formatDuration(duration)}
            </strong>

          </div>

        </div>

      </div>

    </div>
  );
}