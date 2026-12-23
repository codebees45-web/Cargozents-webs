import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleAlert, ImagePlus } from 'lucide-react';
import BottomSheet from '../ui/BottomSheet';
import Field from '../booking/Field';
import useVehicleCatalog from '../../hooks/useVehicleCatalog';
import { useTruckTypeLabel } from './TruckCard';

const MAX_DIMENSION = 900;
const MAX_FILE_MB = 8;
const REFRIGERATED = 'refrigerated';

/** Shrinks a picked photo to a JPEG data URL, the format the API stores. */
const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('image'));
      img.onload = () => {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

function PhotoSlot({ id, label, value, onChange }) {
  const { t } = useTranslation('common');
  const inputRef = useRef(null);
  const [error, setError] = useState('');

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    if (!file.type.startsWith('image/')) return setError(t('agency.photoNotImage'));
    if (file.size > MAX_FILE_MB * 1024 * 1024) return setError(t('agency.photoTooBig', { mb: MAX_FILE_MB }));
    try {
      onChange(await fileToDataUrl(file));
    } catch {
      setError(t('agency.photoUnreadable'));
    }
  };

  return (
    <div>
      <p id={`${id}-label`} className="text-sm font-medium text-primary">
        {label} <span className="font-normal text-muted">({t('ui.optional')})</span>
      </p>
      <input ref={inputRef} id={id} type="file" accept="image/*" onChange={pick} className="sr-only" aria-labelledby={`${id}-label`} tabIndex={-1} />
      {value ? (
        <div className="mt-1 flex items-center gap-3">
          <img src={value} alt="" className="h-16 w-16 rounded-xl border border-primary/10 object-cover" />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="min-h-[44px] rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary"
          >
            {t('agency.replacePhoto')}
          </button>
          <button
            type="button"
            onClick={() => onChange('')}
            className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-danger transition hover:bg-secondary"
          >
            {t('agency.remove')}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          aria-describedby={error ? `${id}-err` : undefined}
          className="mt-1 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-primary/30 px-4 text-base font-medium text-primary transition hover:bg-secondary"
        >
          <ImagePlus className="h-5 w-5" aria-hidden="true" />
          {t('agency.choosePhoto')}
        </button>
      )}
      {error && (
        <p id={`${id}-err`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Add a truck. The type list is the booking catalog, so every truck added
 * here can be matched to bookings of its class. Capacity is in kg, like
 * shipment weights, and starts at the class limit.
 */
export default function AddTruckSheet({ open, onClose, onSubmit }) {
  const { t } = useTranslation('common');
  const { vehicles } = useVehicleCatalog();
  const typeLabel = useTruckTypeLabel();
  const [form, setForm] = useState({ registrationNumber: '', type: '', capacityWeight: '', locationLabel: '' });
  const [files, setFiles] = useState({ photo: '', rcBook: '', insurance: '', permit: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const limitOf = (type) => vehicles.find((v) => v.vehicleType === type)?.maxWeightKg || null;

  // Start on the first catalog class once the catalog arrives.
  useEffect(() => {
    if (open && !form.type && vehicles.length) {
      setForm((f) => ({ ...f, type: vehicles[0].vehicleType, capacityWeight: String(vehicles[0].maxWeightKg || '') }));
    }
  }, [open, vehicles, form.type]);

  const reset = () => {
    setForm({ registrationNumber: '', type: '', capacityWeight: '', locationLabel: '' });
    setFiles({ photo: '', rcBook: '', insurance: '', permit: '' });
    setErrors({});
  };
  const close = () => {
    reset();
    onClose();
  };

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const setType = (e) => {
    const type = e.target.value;
    const limit = limitOf(type);
    setForm((f) => ({ ...f, type, capacityWeight: limit ? String(limit) : f.capacityWeight }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    const reg = form.registrationNumber.trim();
    const kg = Number(form.capacityWeight);
    const limit = limitOf(form.type);
    if (reg.length < 4) next.registrationNumber = t('agency.regRequired');
    if (!form.type) next.type = t('agency.typeRequired');
    if (!Number.isFinite(kg) || kg <= 0) next.capacityWeight = t('agency.capacityRequired');
    else if (limit && kg > limit) next.capacityWeight = t('agency.capacityOverClass', { kg: limit.toLocaleString('en-IN') });
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(`truck-${Object.keys(next)[0]}`)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        registrationNumber: reg,
        type: form.type,
        capacityWeight: Math.round(kg),
        locationLabel: form.locationLabel.trim(),
        photos: files.photo ? [files.photo] : [],
        documents: { rcBook: files.rcBook, insurance: files.insurance, permit: files.permit },
      });
      reset();
      onClose();
    } catch (err) {
      setErrors({ form: err?.response?.data?.message || t('agency.addTruckFailed') });
    } finally {
      setSubmitting(false);
    }
  };

  const limit = limitOf(form.type);
  const typeOptions = [...vehicles.map((v) => v.vehicleType), REFRIGERATED];

  return (
    <BottomSheet
      open={open}
      onClose={close}
      title={t('agency.addTruckTitle')}
      footer={
        <button
          type="submit"
          form="add-truck-form"
          disabled={submitting}
          className="min-h-[48px] w-full rounded-xl bg-accent px-5 text-base font-semibold text-navy transition hover:brightness-95 disabled:opacity-60"
        >
          {submitting ? t('agency.saving') : t('agency.addTruck')}
        </button>
      }
    >
      <form id="add-truck-form" onSubmit={submit} noValidate className="space-y-4">
        <p className="text-base text-muted">{t('agency.addTruckHelp')}</p>

        <Field
          id="truck-registrationNumber"
          label={t('agency.regNumber')}
          hint={t('agency.regHint')}
          value={form.registrationNumber}
          onChange={set('registrationNumber')}
          error={errors.registrationNumber}
          autoCapitalize="characters"
          autoComplete="off"
        />

        <div>
          <label htmlFor="truck-type" className="block text-sm font-medium text-primary">
            {t('agency.truckType')}
          </label>
          <select
            id="truck-type"
            value={form.type}
            onChange={setType}
            aria-invalid={errors.type ? true : undefined}
            aria-describedby={errors.type ? 'truck-type-err' : form.type === REFRIGERATED ? 'truck-type-note' : undefined}
            className={`mt-1 min-h-[48px] w-full rounded-xl border bg-background px-4 text-base text-primary outline-none focus:border-primary ${
              errors.type ? 'border-danger' : 'border-primary/15'
            }`}
          >
            {!form.type && <option value="">{t('agency.chooseType')}</option>}
            {typeOptions.map((type) => (
              <option key={type} value={type}>
                {typeLabel(type)}
              </option>
            ))}
          </select>
          {errors.type && (
            <p id="truck-type-err" className="mt-1 text-sm text-danger">
              {errors.type}
            </p>
          )}
          {form.type === REFRIGERATED && (
            <p id="truck-type-note" className="mt-1 text-sm text-muted">
              {t('agency.refrigeratedNote')}
            </p>
          )}
        </div>

        <Field
          id="truck-capacityWeight"
          label={t('agency.capacityKg')}
          hint={limit ? t('agency.capacityHint', { kg: limit.toLocaleString('en-IN') }) : undefined}
          type="number"
          inputMode="numeric"
          min="1"
          value={form.capacityWeight}
          onChange={set('capacityWeight')}
          error={errors.capacityWeight}
        />

        <Field
          id="truck-locationLabel"
          label={`${t('agency.baseLocation')} (${t('ui.optional')})`}
          hint={t('agency.baseLocationHint')}
          value={form.locationLabel}
          onChange={set('locationLabel')}
        />

        <PhotoSlot id="truck-photo" label={t('agency.truckPhoto')} value={files.photo} onChange={(v) => setFiles((f) => ({ ...f, photo: v }))} />

        <fieldset className="space-y-4 border-t border-primary/10 pt-4">
          <legend className="pt-4 font-display text-base font-semibold text-primary">{t('agency.documents')}</legend>
          <p className="text-sm text-muted">{t('agency.documentsHelp')}</p>
          <PhotoSlot id="truck-rc" label={t('agency.rcBook')} value={files.rcBook} onChange={(v) => setFiles((f) => ({ ...f, rcBook: v }))} />
          <PhotoSlot id="truck-insurance" label={t('agency.insurance')} value={files.insurance} onChange={(v) => setFiles((f) => ({ ...f, insurance: v }))} />
          <PhotoSlot id="truck-permit" label={t('agency.permit')} value={files.permit} onChange={(v) => setFiles((f) => ({ ...f, permit: v }))} />
        </fieldset>

        {errors.form && (
          <p role="alert" className="text-sm text-danger">
            {errors.form}
          </p>
        )}
      </form>
    </BottomSheet>
  );
}

/**
 * Replace a truck's photo and papers. Saving sends the truck for checks
 * again (the server un-verifies it and clears any note from the admin), so
 * the sheet says so before anything is saved.
 */
export function TruckPapersSheet({ truck, onClose, onSubmit }) {
  const { t } = useTranslation('common');
  const [files, setFiles] = useState(() => ({
    photo: truck?.photos?.[0] || '',
    rcBook: truck?.documents?.rcBook || '',
    insurance: truck?.documents?.insurance || '',
    permit: truck?.documents?.permit || '',
  }));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!truck) return <BottomSheet open={false} onClose={onClose} title="" />;

  const setFile = (name) => (value) => setFiles((f) => ({ ...f, [name]: value }));
  const changed =
    files.photo !== (truck.photos?.[0] || '') ||
    files.rcBook !== (truck.documents?.rcBook || '') ||
    files.insurance !== (truck.documents?.insurance || '') ||
    files.permit !== (truck.documents?.permit || '');

  const save = async () => {
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        photos: files.photo ? [files.photo, ...(truck.photos || []).slice(1)] : (truck.photos || []).slice(1),
        documents: { rcBook: files.rcBook, insurance: files.insurance, permit: files.permit },
      });
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || t('agency.truckUpdateFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      open
      onClose={onClose}
      title={t('agency.papersTitle', { reg: truck.registrationNumber })}
      footer={
        <button
          type="button"
          onClick={save}
          disabled={submitting || !changed}
          className="min-h-[48px] w-full rounded-xl bg-accent px-5 text-base font-semibold text-navy transition hover:brightness-95 disabled:opacity-60"
        >
          {submitting ? t('agency.saving') : t('agency.sendForChecks')}
        </button>
      }
    >
      <div className="space-y-4">
        {truck.reviewNote && !truck.isVerified && (
          <p className="flex gap-2 rounded-xl border border-warning/60 bg-secondary p-3 text-sm text-primary">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('agency.checksFailed', { note: truck.reviewNote })}</span>
          </p>
        )}
        <p className="text-sm text-primary">{t(truck.isVerified ? 'agency.papersRecheck' : 'agency.papersHelp')}</p>
        <PhotoSlot id="papers-photo" label={t('agency.truckPhoto')} value={files.photo} onChange={setFile('photo')} />
        <PhotoSlot id="papers-rc" label={t('agency.rcBook')} value={files.rcBook} onChange={setFile('rcBook')} />
        <PhotoSlot id="papers-insurance" label={t('agency.insurance')} value={files.insurance} onChange={setFile('insurance')} />
        <PhotoSlot id="papers-permit" label={t('agency.permit')} value={files.permit} onChange={setFile('permit')} />
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </BottomSheet>
  );
}
