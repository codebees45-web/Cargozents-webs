import { useTranslation } from 'react-i18next';
import { Package, Sofa, BrickWall, Ellipsis, Minus, Plus } from 'lucide-react';
import TruckOptionCard from '../ui/TruckOptionCard';
import { SkeletonList } from '../ui/Skeleton';
import { ErrorState } from '../ui/ScreenStates';
import { GOODS_CATEGORIES } from './bookingDraft';

const WEIGHT_STEP = 50;

// The three most common kinds of load get a chip; the rest sit behind "More".
const CHIPS = [
  { value: 'Others', labelKey: 'book.catGeneral', icon: Package },
  { value: 'Furniture', labelKey: 'book.catFurniture', icon: Sofa },
  { value: 'Construction Materials', labelKey: 'book.catBuilding', icon: BrickWall },
];
const CHIP_VALUES = CHIPS.map((c) => c.value);

/** Label for a backend category value, in the customer's language where we have one. */
export const categoryLabel = (t, value) => {
  const chip = CHIPS.find((c) => c.value === value);
  return chip ? t(chip.labelKey) : t(`categories.${value}`, { defaultValue: value });
};

/**
 * Step 2: what is going and in which truck.
 * quotes: { state: 'idle'|'loading'|'error'|'ready', list, retry }
 */
export default function WhatStep({ draft, onChange, errors, quotes, smallestFit }) {
  const { t } = useTranslation('common');
  const isMore = !CHIP_VALUES.includes(draft.goodsCategory);
  const weight = Number(draft.weight) || 0;
  const kg = weight.toLocaleString('en-IN');

  const setWeight = (v) => onChange({ weight: v === '' ? '' : String(Math.max(0, Math.round(Number(v) || 0))) });

  return (
    <div className="space-y-6">
      <section aria-labelledby="goods-kind">
        <h2 id="goods-kind" className="sr-only">
          {t('book.otherCategory')}
        </h2>
        <div role="radiogroup" aria-labelledby="goods-kind" className="grid grid-cols-4 gap-2">
          {[...CHIPS, { value: '__more', labelKey: 'book.catMore', icon: Ellipsis }].map((c) => {
            const active = c.value === '__more' ? isMore : draft.goodsCategory === c.value;
            const Icon = c.icon;
            return (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() =>
                  onChange({ goodsCategory: c.value === '__more' ? (isMore ? draft.goodsCategory : GOODS_CATEGORIES[3]) : c.value })
                }
                className={`flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-1 text-center text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  active ? 'border-accent bg-secondary text-primary' : 'border-primary/10 bg-background text-primary hover:border-primary/30'
                }`}
              >
                <Icon className="h-6 w-6" aria-hidden="true" />
                <span className="leading-tight">{t(c.labelKey)}</span>
              </button>
            );
          })}
        </div>

        {isMore && (
          <div className="mt-3">
            <label htmlFor="goodsCategory" className="block text-sm font-medium text-primary">
              {t('book.otherCategory')}
            </label>
            <select
              id="goodsCategory"
              value={draft.goodsCategory}
              onChange={(e) => onChange({ goodsCategory: e.target.value })}
              className="mt-1 min-h-[48px] w-full rounded-xl border border-primary/15 bg-background px-4 text-base text-primary outline-none focus:border-primary"
            >
              {GOODS_CATEGORIES.filter((v) => !CHIP_VALUES.includes(v)).map((v) => (
                <option key={v} value={v}>
                  {categoryLabel(t, v)}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="mt-3">
          <label htmlFor="goodsName" className="block text-sm font-medium text-primary">
            {t('book.goodsName')}
          </label>
          <input
            id="goodsName"
            value={draft.goodsName}
            onChange={(e) => onChange({ goodsName: e.target.value })}
            aria-describedby="goodsName-hint"
            maxLength={80}
            autoComplete="off"
            className="mt-1 min-h-[48px] w-full rounded-xl border border-primary/15 bg-background px-4 text-base text-primary outline-none focus:border-primary"
          />
          <p id="goodsName-hint" className="mt-1 text-xs text-muted">
            {t('book.goodsNameHint')}
          </p>
        </div>
      </section>

      <section>
        <label htmlFor="weight" className="block text-sm font-medium text-primary">
          {t('book.weight')}
        </label>
        <div className="mt-1 flex items-stretch gap-2">
          <button
            type="button"
            onClick={() => setWeight(Math.max(0, weight - WEIGHT_STEP))}
            disabled={weight <= 0}
            aria-label={t('book.weightDown', { step: WEIGHT_STEP })}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary/15 text-primary transition hover:bg-secondary disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Minus className="h-5 w-5" aria-hidden="true" />
          </button>
          <input
            id="weight"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            enterKeyHint="done"
            value={draft.weight}
            onChange={(e) => setWeight(e.target.value.replace(/\D/g, '').slice(0, 6))}
            aria-invalid={errors.weight ? true : undefined}
            aria-describedby={errors.weight ? 'weight-err' : undefined}
            className={`min-h-[48px] w-full min-w-0 rounded-xl border bg-background px-4 text-center font-display text-lg font-semibold text-primary outline-none focus:border-primary ${
              errors.weight ? 'border-danger' : 'border-primary/15'
            }`}
          />
          <button
            type="button"
            onClick={() => setWeight(weight + WEIGHT_STEP)}
            aria-label={t('book.weightUp', { step: WEIGHT_STEP })}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary/15 text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {errors.weight && (
          <p id="weight-err" className="mt-1 text-sm text-danger">
            {errors.weight}
          </p>
        )}
      </section>

      <section aria-labelledby="truck-heading">
        <h2 id="truck-heading" className="font-display text-lg font-semibold text-primary">
          {t('book.chooseTruck')}
        </h2>
        <div className="mt-3">
          {weight <= 0 ? (
            <p className="rounded-2xl bg-secondary px-4 py-3 text-sm text-primary">{t('book.enterWeightForPrices')}</p>
          ) : quotes.state === 'loading' && quotes.list.length === 0 ? (
            <SkeletonList count={3} label={t('book.pricesLoading')} />
          ) : quotes.state === 'error' ? (
            <ErrorState title={t('book.pricesError')} onRetry={quotes.retry} />
          ) : quotes.list.every((q) => !q.fits) ? (
            <p role="alert" className="rounded-2xl border border-danger/30 px-4 py-3 text-sm text-danger">
              {t('book.noTruckFits', { kg })}
            </p>
          ) : (
            <div role="radiogroup" aria-labelledby="truck-heading" aria-busy={quotes.state === 'loading' || undefined} className="space-y-3">
              {quotes.list.map((q) => (
                <TruckOptionCard
                  key={q.name}
                  name={q.name}
                  label={t(`vehicles.${q.name}`, { defaultValue: q.name })}
                  maxWeightKg={q.maxWeightKg}
                  price={q.fits ? q.pricing?.total : undefined}
                  note={smallestFit === q.name ? t('book.smallestFit') : undefined}
                  selected={draft.vehicleName === q.name}
                  disabled={!q.fits}
                  disabledReason={t('ui.tooSmall', { kg })}
                  onSelect={(name) => onChange({ vehicleName: name })}
                />
              ))}
            </div>
          )}
          {errors.vehicleName && quotes.state === 'ready' && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {errors.vehicleName}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
