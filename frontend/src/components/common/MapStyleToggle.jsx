const MapStyleToggle = ({ mode, onChange }) => (
  <div className="pointer-events-auto absolute right-3 top-3 z-[400] flex overflow-hidden rounded-full border border-primary/20 bg-background/90 text-[11px] font-semibold shadow-md backdrop-blur-sm">
    <button
      type="button"
      onClick={() => onChange('street')}
      className={`px-3 py-1 transition ${
        mode === 'street' ? 'bg-primary text-white' : 'text-primary/80 hover:bg-primary/10'
      }`}
    >
      Street
    </button>
    <button
      type="button"
      onClick={() => onChange('satellite')}
      className={`px-3 py-1 transition ${
        mode === 'satellite' ? 'bg-primary text-white' : 'text-primary/80 hover:bg-primary/10'
      }`}
    >
      Satellite
    </button>
  </div>
);

export default MapStyleToggle;
