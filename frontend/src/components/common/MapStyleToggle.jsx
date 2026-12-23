import { useTranslation } from 'react-i18next';

// Lives inside the map's own stacking context (CargozentsMap uses `isolate`),
// so it can never sit on top of the bottom tab bar.
const MapStyleToggle = ({ mode, onChange }) => {
  const { t } = useTranslation('common');
  const options = [
    ['street', t('ui.mapStreet')],
    ['satellite', t('ui.mapSatellite')],
  ];
  return (
    <div
      role="group"
      aria-label={t('ui.mapStyle')}
      className="pointer-events-auto absolute right-3 top-3 z-10 flex gap-1 rounded-full border border-primary/20 bg-background p-1 text-xs font-semibold shadow-md"
    >
      {options.map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={mode === value}
          onClick={() => onChange(value)}
          className={`min-h-[44px] min-w-[44px] rounded-full px-3 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
            mode === value ? 'bg-accent text-navy' : 'text-primary hover:bg-secondary'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
};

export default MapStyleToggle;
