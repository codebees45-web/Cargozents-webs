import { useEffect, useState } from 'react';

/**
 * Editable quantity stepper (- [input] +) so buyers can either tap +/-
 * or type bulk quantities (e.g. 2500 bricks) directly without deleting
 * the item when clearing the field.
 */
const QuantityStepper = ({ quantity, max, onChange, variant = 'outline' }) => {
  const [draft, setDraft] = useState(String(quantity));

  useEffect(() => {
    setDraft(String(quantity));
  }, [quantity]);

  const handleInputChange = (e) => {
    const raw = e.target.value;
    if (raw === '') {
      setDraft('');
      return;
    }
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(1, max ? Math.min(parsed, max) : parsed);
    setDraft(String(clamped));
    onChange(clamped);
  };

  const handleBlur = () => {
    if (draft === '' || Number(draft) < 1) {
      setDraft(String(quantity));
    }
  };

  const isSolid = variant === 'solid';
  const wrapperClass = isSolid
    ? 'flex items-center gap-1.5 sm:gap-2 rounded-full border border-primary bg-primary px-1.5 py-1 text-white'
    : 'flex items-center gap-1.5 sm:gap-2 rounded-full border border-primary/20 px-1.5 py-1 text-primary';
  const btnClass = isSolid
    ? 'flex h-8 w-8 sm:h-6 sm:w-6 items-center justify-center rounded-full text-sm font-bold transition hover:bg-white/20 disabled:opacity-40'
    : 'flex h-8 w-8 sm:h-6 sm:w-6 items-center justify-center rounded-full text-sm font-bold text-primary transition hover:bg-primary/10 disabled:opacity-40';
  const inputClass = isSolid
    ? 'w-14 bg-transparent text-center font-mono-ls text-base sm:text-xs font-bold text-white outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none'
    : 'w-16 bg-transparent text-center font-mono-ls text-base sm:text-xs font-bold text-primary outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none';

  return (
    <div className={wrapperClass}>
      <button
        type="button"
        onClick={() => onChange(quantity - 1)}
        aria-label="Decrease quantity"
        className={btnClass}
      >
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={draft}
        onChange={handleInputChange}
        onBlur={handleBlur}
        aria-label="Quantity"
        className={inputClass}
      />
      <button
        type="button"
        onClick={() => (max == null || quantity < max ? onChange(quantity + 1) : null)}
        disabled={max != null && quantity >= max}
        aria-label="Increase quantity"
        className={btnClass}
      >
        +
      </button>
    </div>
  );
};

export default QuantityStepper;
