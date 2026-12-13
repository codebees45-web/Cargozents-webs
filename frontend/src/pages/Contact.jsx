import { useState } from 'react';
import MarketingLayout from '../components/marketing/MarketingLayout';
import FormInput from '../components/common/FormInput';
import api from '../services/api';
import { useTranslation } from 'react-i18next';

const Contact = () => {
  const { t } = useTranslation('contact');
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      await api.post('/support/contact', form);
      setSent(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send your message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <MarketingLayout
      eyebrow={t('eyebrow')}
      title={t('title')}
      subtitle={t('subtitle')}
    >
      {sent ? (
        <div className="rounded-2xl border border-primary/10 bg-secondary p-8">
          <p className="font-display text-lg font-semibold text-primary">{t('messageSent')}</p>
          <p className="mt-2 text-sm text-[#5B7A70]">
            {t('weWillReply', { email: form.email })}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="max-w-md space-y-5">
          <FormInput label={t('common:form.name')} name="name" value={form.name} onChange={handleChange} placeholder={t('namePlaceholder')} />
          <FormInput
            label={t('common:form.email')}
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder={t('emailPlaceholder')}
          />
          <label className="block">
            <span className="font-mono-ls text-[11px] tracking-wide text-[#5B7A70]">{t('common:form.message')}</span>
            <textarea
              name="message"
              value={form.message}
              onChange={handleChange}
              required
              rows={5}
              placeholder={t('messagePlaceholder')}
              className="mt-1.5 w-full rounded-lg border border-primary/15 bg-secondary/40 px-4 py-2.5 text-base sm:text-sm text-primary placeholder:text-[#5B7A70]/50 outline-none transition focus:border-accent focus:ring-1 focus:ring-accent/40"
            />
          </label>
          {error && <p className="text-sm text-danger">{error}</p>}
          <button
            type="submit"
            disabled={sending}
            className="w-full sm:w-auto min-h-[44px] rounded-lg bg-accent px-6 py-3 font-semibold text-primary transition hover:shadow-glow"
          >
            {t('sendButton')}
          </button>
        </form>
      )}
    </MarketingLayout>
  );
};

export default Contact;
