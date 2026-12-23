import { useState } from "react";
import { ArrowLeftRight, Navigation, Loader2, MapPin } from "lucide-react";
import GoogleAddressInput from "../common/GoogleAddressInput";
import ExactPinMapPicker from "../common/ExactPinMapPicker";
import { formatDistance, formatDuration } from "../../utils/fareEstimate";
import { addressParts } from "../../utils/addressParts";
import { useTranslation } from "react-i18next";

// City / state / pincode for one point. Filled from the address search and
// editable, because OpenStreetMap doesn't always know the pincode.
function PlaceParts({ prefix, formData, handleChange, errors = {} }) {
  const { t } = useTranslation("common");
  const fields = [
    { key: "City", label: t("form.city"), autoComplete: "address-level2" },
    { key: "State", label: t("form.state"), autoComplete: "address-level1" },
    { key: "Pincode", label: t("form.pincode"), autoComplete: "postal-code", inputMode: "numeric", maxLength: 6 },
  ];
  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-3">
      {fields.map((f) => {
        const name = `${prefix}${f.key}`;
        const err = errors[name];
        return (
          <div key={name}>
            <label htmlFor={name} className="block text-sm font-medium text-primary">
              {f.label}
            </label>
            <input
              id={name}
              name={name}
              value={formData[name] || ""}
              onChange={handleChange}
              autoComplete={f.autoComplete}
              inputMode={f.inputMode}
              maxLength={f.maxLength}
              aria-invalid={err ? true : undefined}
              aria-describedby={err ? `${name}-err` : undefined}
              className={`mt-1 min-h-[44px] w-full rounded-lg border bg-background px-3 text-base text-primary outline-none focus:border-primary ${
                err ? "border-danger" : "border-primary/15"
              }`}
            />
            {err && (
              <p id={`${name}-err`} className="mt-1 text-sm text-danger">
                {err}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function PickupDeliveryCard({
  formData,
  handleChange,
  swapLocations,
  onPickupSelect,
  onDeliverySelect,
  distance,
  duration,
  loadingDistance,
  errors = {},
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
          const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${latitude}&lon=${longitude}`;
          const res = await fetch(url, {
            headers: { Accept: "application/json" },
          });
          const data = await res.json();

          onPickupSelect({
            address: data.display_name || `${latitude}, ${longitude}`,
            latitude,
            longitude,
            ...addressParts(data.address),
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
            <p className="mt-1 text-sm text-danger">{locateError}</p>
          )}
          {errors.pickupAddress && (
            <p role="alert" className="mt-1 text-sm text-danger">{errors.pickupAddress}</p>
          )}

          <PlaceParts prefix="pickup" formData={formData} handleChange={handleChange} errors={errors} />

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

          {errors.deliveryAddress && (
            <p role="alert" className="mt-1 text-sm text-danger">{errors.deliveryAddress}</p>
          )}

          <PlaceParts prefix="delivery" formData={formData} handleChange={handleChange} errors={errors} />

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