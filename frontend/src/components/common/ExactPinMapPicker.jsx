import { useState } from "react";
import { MapPin, Navigation, Loader2, ExternalLink } from "lucide-react";
import CargozentsMap from "./CargozentsMap";

const reverseGeocode = async (lat, lng) => {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    const data = await res.json();
    const addr = data?.address || {};
    return {
      address: data?.display_name || `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      city: addr.city || addr.town || addr.village || addr.county || addr.state_district || "",
      state: addr.state || "",
      pincode: (addr.postcode || "").replace(/\D/g, "").slice(0, 6),
    };
  } catch {
    return {
      address: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      city: "",
      state: "",
      pincode: "",
    };
  }
};

/**
 * Interactive MapLibre GL pin-drop picker (with Street / Satellite toggle)
 * so buyers can click the exact house, warehouse gate, or unloading spot.
 * Helps interstate drivers navigate straight to the pin via Google Maps.
 */
export default function ExactPinMapPicker({
  lat,
  lng,
  label = "Delivery",
  markerType = "drop",
  height = "260px",
  onPick,
}) {
  const [resolving, setResolving] = useState(false);

  const hasCoords =
    lat !== "" &&
    lng !== "" &&
    lat != null &&
    lng != null &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng));

  const numericLat = hasCoords ? Number(lat) : null;
  const numericLng = hasCoords ? Number(lng) : null;

  const handleMapClick = async (clickedLat, clickedLng) => {
    setResolving(true);
    const geo = await reverseGeocode(clickedLat, clickedLng);
    setResolving(false);
    onPick?.({
      latitude: clickedLat,
      longitude: clickedLng,
      address: geo.address,
      city: geo.city,
      state: geo.state,
      pincode: geo.pincode,
    });
  };

  const markers = hasCoords
    ? [
        {
          id: `pin-${markerType}`,
          lat: numericLat,
          lng: numericLng,
          type: markerType,
          label: `Exact ${label} Pin (${numericLat.toFixed(5)}, ${numericLng.toFixed(5)})`,
        },
      ]
    : [];

  return (
    <div className="mt-3 rounded-xl border border-primary/15 bg-primary/[0.02] p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <MapPin size={14} />
          Tap the map to pin the exact {label.toLowerCase()} gate / house
        </span>
        {resolving && (
          <span className="inline-flex items-center gap-1 text-[11px] text-[#5B7A70]">
            <Loader2 size={12} className="animate-spin" /> Finding address…
          </span>
        )}
      </div>

      <CargozentsMap
        markers={markers}
        center={hasCoords ? [numericLat, numericLng] : [13.0827, 80.2707]}
        zoom={hasCoords ? 16 : 10}
        height={height}
        fitMarkers={false}
        onMapClick={handleMapClick}
      />

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5B7A70]">
        {hasCoords ? (
          <>
            <span className="inline-flex items-center gap-1 font-mono text-emerald-700 dark:text-emerald-400">
              <Navigation size={12} />
              Pin locked: {numericLat.toFixed(6)}, {numericLng.toFixed(6)}
            </span>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${numericLat},${numericLng}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              Preview Driver Navigation <ExternalLink size={11} />
            </a>
          </>
        ) : (
          <span>Switch to Satellite view (top-right of map) to spot exact roofs or gates.</span>
        )}
      </div>
    </div>
  );
}
