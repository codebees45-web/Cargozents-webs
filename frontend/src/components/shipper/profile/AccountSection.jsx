import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Field from '../../booking/Field';
import ProfileCard from './ProfileCard';
import { updateProfile } from '../../../services/authService';

/** Name (editable), phone and email (fixed at sign-up). */
export default function AccountSection({ user, onSaved }) {
  const { t } = useTranslation('common');
  const [name, setName] = useState(user?.name || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => setName(user?.name || ''), [user?.name]);

  const save = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError(t('profile.nameRequired'));
      return;
    }
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const { data } = await updateProfile({ name: trimmed });
      onSaved(data.user);
      setSaved(true);
    } catch (err) {
      setError(err.response?.data?.message || t('profile.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const dirty = name.trim() !== (user?.name || '');

  return (
    <ProfileCard title={t('profile.account')} formId="profile-account" saving={saving} saved={saved} canSave={dirty}>
      <form id="profile-account" onSubmit={save} noValidate className="space-y-4">
        <Field
          id="profile-name"
          label={t('profile.name')}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setSaved(false);
            if (error) setError('');
          }}
          error={error}
          autoComplete="name"
          maxLength={80}
          required
        />
        <Field id="profile-phone" label={t('profile.phone')} value={user?.phone || ''} readOnly type="tel" hint={t('profile.fixed')} placeholder={t('profile.notGiven')} />
        <Field id="profile-email" label={t('profile.email')} value={user?.email || ''} readOnly type="email" hint={t('profile.fixed')} placeholder={t('profile.notGiven')} />
      </form>
    </ProfileCard>
  );
}
