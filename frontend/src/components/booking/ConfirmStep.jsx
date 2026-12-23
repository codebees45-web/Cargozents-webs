import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleDot, MapPin, Truck, Zap, CalendarClock, SlidersHorizontal, ChevronRight } from 'lucide-react';
import Field from './Field';
import DetailsSheet from './DetailsSheet';
import { shortPlace } from './bookingDraft';
import { categoryLabel } from './WhatStep';

// datetime-local wants local time without a zone: "2026-12-23T18:30".
const localNow = () => {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
};

/** Step 3: check the trip, add the receiver and the time, then book. */
export default function ConfirmStep({ draft, onChange, errors, onChangeTruck }) {
  const { t } = useTranslation('common');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const kg = (Number(draft.weight) || 0).toLocaleString('en-IN');
  const goods = draft.goodsName.trim().length >= 2 ? draft.goodsName.trim() : categoryLabel(t, draft.goodsCategory);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-primary/10 bg-background p-4 shadow-sm">
        <ol className="space-y-3">
          <li className="flex gap-3">
            <CircleDot className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <p className="sr-only">{t('book.pickup')}</p>
              <p className="truncate font-semibold text-primary">{shortPlace(draft, 'pickup')}</p>
              <p className="truncate text-sm text-muted">{draft.pickupAddress}</p>
            </div>
          </li>
          <li className="flex gap-3">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <p className="sr-only">{t('book.drop')}</p>
              <p className="truncate font-semibold text-primary">{shortPlace(draft, 'delivery')}</p>
              <p className="truncate text-sm text-muted">{draft.deliveryAddress}</p>
            </div>
          </li>
        </ol>
        <div className="mt-4 flex items-center gap-3 border-t border-primary/10 pt-4">
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <Truck className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-primary">{t(`vehicles.${draft.vehicleName}`, { defaultValue: draft.vehicleName })}</p>
            <p className="truncate text-sm text-muted">{t('book.goodsLine', { goods, kg })}</p>
          </div>
          <button
            type="button"
            onClick={onChangeTruck}
            className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            {t('ui.change')}
          </button>
        </div>
      </section>

      <section aria-labelledby="receiver-heading">
        <h2 id="receiver-heading" className="font-display text-lg font-semibold text-primary">
          {t('book.receiverTitle')}
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field
            id="receiverName"
            label={t('book.receiverName')}
            value={draft.receiverName}
            onChange={(e) => onChange({ receiverName: e.target.value })}
            error={errors.receiverName}
            autoComplete="name"
            enterKeyHint="next"
            maxLength={60}
          />
          <Field
            id="receiverPhone"
            label={t('book.receiverPhone')}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            pattern="[0-9]*"
            maxLength={10}
            value={draft.receiverPhone}
            onChange={(e) => onChange({ receiverPhone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
            error={errors.receiverPhone}
          />
        </div>
      </section>

      <section aria-labelledby="when-heading">
        <h2 id="when-heading" className="font-display text-lg font-semibold text-primary">
          {t('book.whenTitle')}
        </h2>
        <div role="radiogroup" aria-labelledby="when-heading" className="mt-3 grid grid-cols-2 gap-2">
          {[
            { value: 'now', label: t('book.pickupNow'), icon: Zap },
            { value: 'schedule', label: t('book.schedule'), icon: CalendarClock },
          ].map((o) => {
            const Icon = o.icon;
            const active = draft.when === o.value;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange({ when: o.value })}
                className={`flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-2 px-3 text-sm font-semibold text-primary transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  active ? 'border-accent bg-secondary' : 'border-primary/10 hover:border-primary/30'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                {o.label}
              </button>
            );
          })}
        </div>
        {draft.when === 'schedule' && (
          <Field
            id="pickupSchedule"
            className="mt-3"
            type="datetime-local"
            label={t('book.scheduleAt')}
            min={localNow()}
            value={draft.pickupSchedule}
            onChange={(e) => onChange({ pickupSchedule: e.target.value })}
            error={errors.pickupSchedule}
          />
        )}
      </section>

      <button
        type="button"
        onClick={() => setDetailsOpen(true)}
        aria-haspopup="dialog"
        className="flex min-h-[64px] w-full items-center gap-3 rounded-2xl border border-primary/10 bg-background px-4 text-left transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        <SlidersHorizontal className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-primary">{t('book.addDetails')}</span>
          <span className="block truncate text-sm text-muted">{t('book.addDetailsHint')}</span>
        </span>
        <span className="text-xs text-muted">{t('ui.optional')}</span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
      </button>

      <DetailsSheet open={detailsOpen} onClose={() => setDetailsOpen(false)} draft={draft} onChange={onChange} />
    </div>
  );
}
