import { useTranslation } from 'react-i18next';
import BottomSheet from '../ui/BottomSheet';
import UploadDocuments from '../buyer/UploadDocuments';
import Field from './Field';

function Choice({ name, legend, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-primary">{legend}</legend>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border-2 px-2 text-center text-sm font-semibold transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${
              value === o.value ? 'border-accent bg-secondary text-primary' : 'border-primary/10 text-primary hover:border-primary/30'
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Optional extras behind "Add details". Every change can change the price. */
export default function DetailsSheet({ open, onClose, draft, onChange }) {
  const { t } = useTranslation('common');
  const num = (key) => ({
    value: draft[key],
    onChange: (e) => onChange({ [key]: e.target.value.replace(/\D/g, '').slice(0, 5) }),
    inputMode: 'numeric',
    pattern: '[0-9]*',
  });

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t('book.detailsTitle')}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="mb-3 min-h-[52px] w-full rounded-xl bg-accent px-6 text-base font-bold text-navy transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {t('ui.done')}
        </button>
      }
    >
      <div className="space-y-5">
        <Field id="quantity" label={t('book.quantity')} {...num('quantity')} />

        <fieldset>
          <legend className="text-sm font-medium text-primary">{t('book.size')}</legend>
          <div className="mt-1 grid grid-cols-3 gap-2">
            <Field id="length" label={t('book.length')} {...num('length')} />
            <Field id="width" label={t('book.width')} {...num('width')} />
            <Field id="height" label={t('book.height')} {...num('height')} />
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium text-primary">{t('book.handling')}</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {['fragile', 'hazardous', 'refrigerated', 'stackable'].map((k) => (
              <label
                key={k}
                className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-primary/10 px-3 text-sm text-primary has-[:checked]:border-accent has-[:checked]:bg-secondary"
              >
                <input
                  type="checkbox"
                  checked={Boolean(draft[k])}
                  onChange={(e) => onChange({ [k]: e.target.checked })}
                  className="h-5 w-5 accent-primary"
                />
                {t(`book.${k}`)}
              </label>
            ))}
          </div>
        </fieldset>

        <Choice
          name="insurance"
          legend={t('book.insurance')}
          value={draft.insurance}
          onChange={(v) => onChange({ insurance: v })}
          options={[
            { value: 'None', label: t('book.insNone') },
            { value: 'Standard', label: t('book.insStandard') },
            { value: 'Premium', label: t('book.insPremium') },
          ]}
        />

        <Choice
          name="deliveryType"
          legend={t('book.speed')}
          value={draft.deliveryType}
          onChange={(v) => onChange({ deliveryType: v })}
          options={[
            { value: 'Standard', label: t('book.speedStandard') },
            { value: 'Express', label: t('book.speedExpress') },
            { value: 'Same Day', label: t('book.speedSameDay') },
          ]}
        />

        <div>
          <label htmlFor="notes" className="block text-sm font-medium text-primary">
            {t('book.notes')}
          </label>
          <textarea
            id="notes"
            rows={3}
            maxLength={500}
            value={draft.notes}
            onChange={(e) => onChange({ notes: e.target.value })}
            className="mt-1 w-full rounded-xl border border-primary/15 bg-background px-4 py-3 text-base text-primary outline-none focus:border-primary"
          />
        </div>

        <UploadDocuments formData={draft} setFormData={(next) => onChange({ documents: next.documents })} />
      </div>
    </BottomSheet>
  );
}
