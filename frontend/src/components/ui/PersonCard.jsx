import { Phone, MessageCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * A person on a trip (driver, customer, shipper). Call and chat appear only
 * when the server gave a phone number or a chat handler.
 */
export default function PersonCard({ name, subtitle, photoUrl, phone, onChat, children }) {
  const { t } = useTranslation('common');
  const initial = (name || '?').trim().charAt(0).toUpperCase();

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-primary/10 bg-background p-4">
      {photoUrl ? (
        <img src={photoUrl} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
      ) : (
        <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary font-display text-lg font-bold text-primary">
          {initial}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-primary">{name}</p>
        {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
        {children}
      </div>
      <div className="flex shrink-0 gap-2">
        {onChat && (
          <button
            type="button"
            onClick={onChat}
            aria-label={t('ui.chat', { name })}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-primary/15 text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
        {phone && (
          <a
            href={`tel:${String(phone).replace(/[^\d+]/g, '')}`}
            aria-label={t('ui.call', { name })}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-navy transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Phone className="h-5 w-5" aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  );
}
