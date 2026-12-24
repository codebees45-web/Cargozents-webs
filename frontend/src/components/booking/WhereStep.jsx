import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpDown, LocateFixed, Loader2, MapPin, CircleDot, Pencil, RotateCcw } from 'lucide-react';
import GoogleAddressInput from '../common/GoogleAddressInput';
import ExactPinMapPicker from '../common/ExactPinMapPicker';
import Skeleton from '../ui/Skeleton';
import Field from './Field';
import { addressParts, isPincode } from '../../utils/addressParts';
import { hasPoint } from './bookingDraft';

// City, state and pincode for one point. When the address search fills all
// three in, they collapse to one line with Edit; the fields show when one is
// missing or wrong, or when the customer asks. Once the customer types in
// them they stay open, so they never collapse mid-typing.
function PlaceFields({ prefix, label, draft, onChange, errors, open, onOpen }) {
  const { t } = useTranslation('common');
  const cityRef = useRef(null);
  const [focusCity, setFocusCity] = useState(false);
  useEffect(() => {
    if (focusCity && cityRef.current) {
      cityRef.current.focus();
      setFocusCity(false);
    }
  }, [focusCity]);

  const city = draft[`${prefix}City`]?.trim() || '';
  const state = draft[`${prefix}State`]?.trim() || '';
  const pincode = draft[`${prefix}Pincode`]?.trim() || '';
  const hasError = ['City', 'State', 'Pincode'].some((k) => errors[`${prefix}${k}`]);
  const complete = Boolean(city && state && isPincode(pincode));

  if (complete && !hasError && !open) {
    return (
      <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-secondary px-4 py-2">
        <p className="min-w-0 text-sm text-primary">{t('book.placeLine', { city, state, pincode })}</p>
        <button
          type="button"
          onClick={() => {
            onOpen();
            setFocusCity(true);
          }}
          aria-label={t('book.editPlaceLabel', { point: label })}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-primary transition hover:bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
          {t('book.editPlace')}
        </button>
      </div>
    );
  }

  const fields = [
    { key: 'City', label: t('form.city'), autoComplete: 'address-level2' },
    { key: 'State', label: t('form.state'), autoComplete: 'address-level1' },
    { key: 'Pincode', label: t('form.pincode'), autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 6, pattern: '[0-9]*' },
  ];
  return (
    <fieldset className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
      <legend className="sr-only">{t('book.addressDetails')}</legend>
      {fields.map(({ key, ...f }) => {
        const name = `${prefix}${key}`;
        return (
          <Field
            key={name}
            id={name}
            name={name}
            ref={key === 'City' ? cityRef : undefined}
            value={draft[name] || ''}
            onChange={(e) => {
              onOpen();
              onChange({ [name]: key === 'Pincode' ? e.target.value.replace(/\D/g, '') : e.target.value });
            }}
            error={errors[name]}
            className={key === 'City' ? 'col-span-2 sm:col-span-1' : ''}
            {...f}
          />
        );
      })}
    </fieldset>
  );
}

function PointInput({ prefix, label, placeholder, icon: Icon, draft, onChange, errors, children }) {
  const { t } = useTranslation('common');
  const [showPin, setShowPin] = useState(false);
  // Open city/state/pincode fields; a newly chosen address collapses them.
  const [placeOpen, setPlaceOpen] = useState(false);
  const id = `${prefix}Address`;
  const address = draft[id];
  useEffect(() => setPlaceOpen(false), [address]);
  const err = errors[id];

  const select = (loc) =>
    onChange({
      [`${prefix}Address`]: loc.address,
      [`${prefix}Latitude`]: loc.latitude,
      [`${prefix}Longitude`]: loc.longitude,
      ...(loc.city !== undefined
        ? { [`${prefix}City`]: loc.city || '', [`${prefix}State`]: loc.state || '', [`${prefix}Pincode`]: loc.pincode || '' }
        : {}),
    });

  return (
    <div>
      <label htmlFor={id} className="flex items-center gap-2 text-sm font-semibold text-primary">
        <Icon className="h-4 w-4" aria-hidden="true" />
        {label}
      </label>
      <div className="mt-1">
        <GoogleAddressInput
          id={id}
          value={draft[id]}
          placeholder={placeholder}
          onAddressSelect={select}
          invalid={Boolean(err)}
          describedBy={err ? `${id}-err` : undefined}
        />
      </div>
      {err && (
        <p id={`${id}-err`} className="mt-1 text-sm text-danger">
          {err}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {children}
        <button
          type="button"
          onClick={() => setShowPin((v) => !v)}
          aria-expanded={showPin}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-sm font-medium text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <MapPin className="h-4 w-4" aria-hidden="true" />
          {showPin ? t('book.hidePin') : t('book.pinOnMap')}
        </button>
      </div>
      {showPin && (
        <ExactPinMapPicker
          lat={draft[`${prefix}Latitude`]}
          lng={draft[`${prefix}Longitude`]}
          label={label}
          markerType={prefix === 'pickup' ? 'pickup' : 'drop'}
          onPick={select}
        />
      )}
      {hasPoint(draft, prefix) && (
        <PlaceFields
          prefix={prefix}
          label={label}
          draft={draft}
          onChange={onChange}
          errors={errors}
          open={placeOpen}
          onOpen={() => setPlaceOpen(true)}
        />
      )}
    </div>
  );
}

/** Step 1: pickup and drop. */
export default function WhereStep({ draft, onChange, errors, distance }) {
  const { t } = useTranslation('common');
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState('');

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocateError(t('book.locationFailed'));
      return;
    }
    setLocating(true);
    setLocateError('');
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const { latitude, longitude } = coords;
        let found = { address: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}` };
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${latitude}&lon=${longitude}`,
            { headers: { Accept: 'application/json' } }
          );
          const data = await res.json();
          found = { address: data.display_name || found.address, ...addressParts(data.address) };
        } catch {
          // Keep the coordinates; the customer can type city and pincode.
        }
        onChange({
          pickupAddress: found.address,
          pickupLatitude: latitude,
          pickupLongitude: longitude,
          pickupCity: found.city || '',
          pickupState: found.state || '',
          pickupPincode: found.pincode || '',
        });
        setLocating(false);
      },
      (err) => {
        setLocateError(err.code === err.PERMISSION_DENIED ? t('book.locationDenied') : t('book.locationFailed'));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const swap = () => {
    const next = {};
    for (const k of ['Address', 'Latitude', 'Longitude', 'City', 'State', 'Pincode']) {
      next[`pickup${k}`] = draft[`delivery${k}`];
      next[`delivery${k}`] = draft[`pickup${k}`];
    }
    onChange(next);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-primary/10 bg-background p-4 shadow-sm sm:p-5">
        <PointInput
          prefix="pickup"
          label={t('book.pickup')}
          placeholder={t('book.pickupPlaceholder')}
          icon={CircleDot}
          draft={draft}
          onChange={onChange}
          errors={errors}
        >
          <button
            type="button"
            onClick={useMyLocation}
            disabled={locating}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-sm font-medium text-primary transition hover:bg-secondary disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            {locating ? (
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
            )}
            {locating ? t('book.locating') : t('book.useMyLocation')}
          </button>
        </PointInput>
        {locateError && (
          <p role="alert" className="mt-1 text-sm text-danger">
            {locateError}
          </p>
        )}

        <div className="my-3 flex items-center gap-3">
          <span aria-hidden="true" className="h-px flex-1 bg-primary/10" />
          <button
            type="button"
            onClick={swap}
            aria-label={t('book.swap')}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-primary/15 bg-background text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ArrowUpDown className="h-5 w-5" aria-hidden="true" />
          </button>
          <span aria-hidden="true" className="h-px flex-1 bg-primary/10" />
        </div>

        <PointInput
          prefix="delivery"
          label={t('book.drop')}
          placeholder={t('book.dropPlaceholder')}
          icon={MapPin}
          draft={draft}
          onChange={onChange}
          errors={errors}
        />

        {hasPoint(draft, 'delivery') && (
          <Field
            id="deliveryLandmark"
            className="mt-3"
            label={t('book.landmark')}
            hint={t('book.landmarkHint')}
            value={draft.deliveryLandmark}
            onChange={(e) => onChange({ deliveryLandmark: e.target.value })}
            autoComplete="off"
            maxLength={120}
          />
        )}
      </div>

      <DistanceLine distance={distance} />
    </div>
  );
}

/** Road distance as the server reported it; nothing when not asked yet. */
export function DistanceLine({ distance }) {
  const { t } = useTranslation('common');
  if (!distance || distance.state === 'idle') return null;
  if (distance.state === 'loading') {
    return (
      <div role="status" className="flex items-center gap-3 rounded-2xl bg-secondary px-4 py-3">
        <span className="sr-only">{t('book.distanceLoading')}</span>
        <Skeleton className="h-4 w-40" />
      </div>
    );
  }
  if (distance.state === 'error') {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-danger/30 px-4 py-2">
        <p className="text-sm text-danger">{t('book.distanceError')}</p>
        <button
          type="button"
          onClick={distance.retry}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-sm font-semibold text-primary hover:bg-secondary"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {t('ui.retry')}
        </button>
      </div>
    );
  }
  const km = Math.round(distance.km * 10) / 10;
  return (
    <p className="rounded-2xl bg-secondary px-4 py-3 text-sm font-medium text-primary">
      {distance.estimated ? t('book.distanceApprox', { km }) : t('book.distanceKm', { km })}
    </p>
  );
}
