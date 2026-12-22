import { useState } from 'react';
import FormInput from './FormInput';
import MapView from './MapView';

const roundCoord = (n) => Number(Number(n).toFixed(6));

const reverseGeocode = async (lat, lng) => {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    const data = await res.json();
    const addr = data?.address || {};
    return {
      address: data?.display_name || '',
      city: addr.city || addr.town || addr.village || addr.county || addr.state_district || '',
      state: addr.state || '',
      pincode: (addr.postcode || '').replace(/\D/g, '').slice(0, 6),
    };
  } catch {
    return null;
  }
};

/**
 * Captures one geoPoint (address/city/state/pincode/coordinates) for a
 * shipment's pickup or drop. Coordinates are required by the backend for
 * distance-based pricing and matching. Three ways to fill them in:
 * "Use my location" (browser geolocation), clicking a point on the map
 * picker below, or typing them in directly.
 */
const GeoPointFields = ({ label, value, onChange, onUseMyLocation, locating }) => {
  const [showPicker, setShowPicker] = useState(false);
  const [resolving, setResolving] = useState(false);
  const set = (field) => (e) => onChange({ ...value, [field]: e.target.value });
  const setCoord = (index) => (e) => {
    const coords = [...value.coordinates];
    coords[index] = e.target.value === '' ? '' : Number(e.target.value);
    onChange({ ...value, coordinates: coords });
  };

  const hasCoords = value.coordinates[0] !== '' && value.coordinates[1] !== '' && !(value.coordinates[0] === 0 && value.coordinates[1] === 0);

  const handleMapClick = async (lat, lng) => {
    const rLat = roundCoord(lat);
    const rLng = roundCoord(lng);
    onChange({ ...value, coordinates: [rLng, rLat] });
    setResolving(true);
    const geo = await reverseGeocode(rLat, rLng);
    setResolving(false);
    if (geo) {
      onChange({
        ...value,
        coordinates: [rLng, rLat],
        address: geo.address || value.address,
        city: geo.city || value.city,
        state: geo.state || value.state,
        pincode: geo.pincode || value.pincode,
      });
    }
  };

  const markerCenter = hasCoords ? [value.coordinates[1], value.coordinates[0]] : null;

  return (
    <div className="rounded-xl border border-primary/10 bg-secondary/10 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-mono-ls text-[11px] tracking-wide text-primary">{label}</h3>
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          {onUseMyLocation && (
            <button
              type="button"
              onClick={onUseMyLocation}
              disabled={locating}
              className="min-h-[36px] font-mono-ls text-[10px] text-primary/70 hover:text-primary hover:underline disabled:opacity-60"
            >
              {locating ? 'LOCATING…' : 'USE MY LOCATION'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowPicker((v) => !v)}
            className="min-h-[36px] font-mono-ls text-[10px] text-primary/70 hover:text-primary hover:underline"
          >
            {showPicker ? 'HIDE MAP' : 'PICK ON MAP'}
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormInput label="ADDRESS" name="address" value={value.address} onChange={set('address')} placeholder="Warehouse / street address" />
        </div>
        <FormInput label="CITY" name="city" value={value.city} onChange={set('city')} placeholder="Chennai" />
        <FormInput label="STATE" name="state" value={value.state} onChange={set('state')} placeholder="Tamil Nadu" />
        <FormInput label="PINCODE" name="pincode" value={value.pincode} onChange={set('pincode')} placeholder="600001" />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <FormInput label="LATITUDE" type="number" name="lat" value={value.coordinates[1]} onChange={setCoord(1)} placeholder="13.0827" />
          <FormInput label="LONGITUDE" type="number" name="lng" value={value.coordinates[0]} onChange={setCoord(0)} placeholder="80.2707" />
        </div>
      </div>

      {resolving && (
        <p className="mt-2 text-[11px] text-[#5B7A70]">Fetching street address from map pin…</p>
      )}

      {showPicker && (
        <div className="mt-4">
          <p className="mb-2 text-[11px] text-[#5B7A70]">Click anywhere on the map to set this point's address and coordinates.</p>
          <MapView
            markers={markerCenter ? [{ id: 'picked', lat: markerCenter[0], lng: markerCenter[1], label: value.address || label }] : []}
            center={markerCenter}
            zoom={markerCenter ? 13 : 5}
            height="280px"
            onMapClick={handleMapClick}
          />
        </div>
      )}

      {!hasCoords && (
        <p className="mt-3 text-[11px] text-warning">
          Coordinates are needed for pricing and driver matching — use "Use my location", click "Pick on map" above, or
          paste them from Google Maps (right-click a point → copy coordinates).
        </p>
      )}
    </div>
  );
};

export default GeoPointFields;