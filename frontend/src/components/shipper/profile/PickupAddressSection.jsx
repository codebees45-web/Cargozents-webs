import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import GoogleAddressInput from '../../common/GoogleAddressInput';
import Field from '../../booking/Field';
import ProfileCard from './ProfileCard';
import { updateProfile } from '../../../services/authService';
import { isPincode } from '../../../utils/addressParts';

const fromUser = (user) => {
  const a = user?.shipperProfile?.pickupAddress || {};
  const [lng, lat] = a.location?.coordinates || [];
  return {
    address: a.address || '',
    city: a.city || '',
    state: a.state || '',
    pincode: a.pincode || '',
    // [0, 0] is the schema default, not a real place.
    coords: lng || lat ? [lng, lat] : null,
  };
};

/** The usual pickup address, filled in for every new shipment. */
export default function PickupAddressSection({ user, onSaved }) {
  const { t } = useTranslation('common');
  const [form, setForm] = useState(() => fromUser(user));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState('');

  useEffect(() => setForm(fromUser(user)), [user]);

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setSaved(false);
    setErrors((e) => {
      const next = { ...e };
      Object.keys(patch).forEach((k) => delete next[k]);
      if (patch.coords) delete next.address;
      return next;
    });
  };

  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.address.trim() || !form.coords) errs.address = t('profile.pickAddress');
    if (!form.city.trim()) errs.city = t('form.cityRequired');
    if (!form.state.trim()) errs.state = t('form.stateRequired');
    if (!isPincode(form.pincode)) errs.pincode = t('form.pincodeInvalid');
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(`pickup-${Object.keys(errs)[0]}`)?.focus();
      return;
    }

    setSaving(true);
    setFailed('');
    try {
      const { data } = await updateProfile({
        shipperProfile: {
          pickupAddress: {
            address: form.address.trim(),
            city: form.city.trim(),
            state: form.state.trim(),
            pincode: form.pincode.trim(),
            location: { type: 'Point', coordinates: form.coords },
          },
        },
      });
      onSaved(data.user);
      setSaved(true);
    } catch (err) {
      setFailed(err.response?.data?.message || t('profile.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ProfileCard title={t('profile.pickupTitle')} description={t('profile.pickupHelp')} formId="profile-pickup" saving={saving} saved={saved}>
      <form id="profile-pickup" onSubmit={save} noValidate className="space-y-4">
        <div>
          <label htmlFor="pickup-address" className="block text-sm font-medium text-primary">
            {t('profile.address')}
          </label>
          <div className="mt-1">
            <GoogleAddressInput
              id="pickup-address"
              value={form.address}
              placeholder={t('profile.searchAddress')}
              invalid={Boolean(errors.address)}
              describedBy={errors.address ? 'pickup-address-err' : undefined}
              onChange={(text) => set({ address: text, coords: null })}
              onAddressSelect={(loc) =>
                set({
                  address: loc.address,
                  coords: [loc.longitude, loc.latitude],
                  ...(loc.city !== undefined ? { city: loc.city || form.city, state: loc.state || form.state, pincode: loc.pincode || form.pincode } : {}),
                })
              }
            />
          </div>
          {errors.address && (
            <p id="pickup-address-err" className="mt-1 text-sm text-danger">
              {errors.address}
            </p>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="pickup-city" label={t('form.city')} value={form.city} onChange={(e) => set({ city: e.target.value })} error={errors.city} autoComplete="address-level2" />
          <Field id="pickup-state" label={t('form.state')} value={form.state} onChange={(e) => set({ state: e.target.value })} error={errors.state} autoComplete="address-level1" />
          <Field
            id="pickup-pincode"
            label={t('form.pincode')}
            value={form.pincode}
            onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
            error={errors.pincode}
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
          />
        </div>
        {failed && (
          <p role="alert" className="text-sm text-danger">
            {failed}
          </p>
        )}
      </form>
    </ProfileCard>
  );
}
