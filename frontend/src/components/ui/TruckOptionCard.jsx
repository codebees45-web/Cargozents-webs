import { Truck, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * One selectable truck class. Render several inside an element with
 * role="radiogroup". Price is shown only when a real quote is passed in.
 */
export default function TruckOptionCard({ name, label, maxWeightKg, price, note, selected, disabled, disabledReason, onSelect }) {
  const { t } = useTranslation('common');
  const kg = Number(maxWeightKg || 0).toLocaleString('en-IN');

  return (
    <button
      type="button"
      role="radio"
      aria-checked={Boolean(selected)}
      aria-disabled={disabled || undefined}
      onClick={() => !disabled && onSelect?.(name)}
      className={`flex min-h-[72px] w-full items-center gap-3 rounded-2xl border-2 p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        selected ? 'border-accent bg-secondary' : 'border-primary/10 bg-background hover:border-primary/30'
      } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
    >
      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
        <Truck className="h-6 w-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-base font-semibold text-primary">{label || name}</span>
        <span className="block text-sm text-muted">{disabled && disabledReason ? disabledReason : t('ui.upTo', { kg })}</span>
        {note && !disabled && <span className="mt-0.5 block text-xs font-semibold text-primary">{note}</span>}
      </span>
      {typeof price === 'number' && Number.isFinite(price) && (
        <span className="shrink-0 text-base font-bold text-primary">₹{price.toLocaleString('en-IN')}</span>
      )}
      <span
        aria-hidden="true"
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-accent bg-accent text-navy' : 'border-primary/25'}`}
      >
        {selected && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
    </button>
  );
}
