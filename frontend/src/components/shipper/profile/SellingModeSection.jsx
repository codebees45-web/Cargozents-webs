import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ProfileCard from './ProfileCard';
import { updateProfile } from '../../../services/authService';

const MODES = ['both', 'catalog', 'raw_shipment'];

/** Whether this shipper sells products, posts loads, or both. */
export default function SellingModeSection({ user, onSaved }) {
  const { t } = useTranslation('common');
  const [mode, setMode] = useState(user?.shipperMode || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState('');

  useEffect(() => setMode(user?.shipperMode || ''), [user?.shipperMode]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFailed('');
    try {
      const { data } = await updateProfile({ shipperMode: mode });
      onSaved(data.user);
      setSaved(true);
    } catch (err) {
      setFailed(err.response?.data?.message || t('profile.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ProfileCard
      title={t('profile.modeTitle')}
      formId="profile-mode"
      saving={saving}
      saved={saved}
      canSave={Boolean(mode) && mode !== (user?.shipperMode || '')}
    >
      <form id="profile-mode" onSubmit={save}>
        <fieldset>
          <legend className="sr-only">{t('profile.modeTitle')}</legend>
          <div className="space-y-2">
            {MODES.map((m) => (
              <label
                key={m}
                className={`flex min-h-[56px] cursor-pointer items-start gap-3 rounded-xl border p-3 transition focus-within:outline focus-within:outline-2 focus-within:outline-primary ${
                  mode === m ? 'border-2 border-primary bg-secondary' : 'border-primary/15'
                }`}
              >
                <input
                  type="radio"
                  name="shipperMode"
                  value={m}
                  checked={mode === m}
                  onChange={() => {
                    setMode(m);
                    setSaved(false);
                  }}
                  className="mt-1 h-5 w-5 accent-primary"
                />
                <span>
                  <span className="block font-semibold text-primary">{t(`profile.mode_${m}`)}</span>
                  <span className="block text-sm text-muted">{t(`profile.mode_${m}_help`)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {failed && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {failed}
          </p>
        )}
      </form>
    </ProfileCard>
  );
}
