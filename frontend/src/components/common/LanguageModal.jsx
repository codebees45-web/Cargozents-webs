import { X, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';

const LANGUAGES = [
  { code: 'en', native: 'English', label: 'GB English' },
  { code: 'hi', native: 'हिन्दी', label: 'IN Hindi' },
  { code: 'ta', native: 'தமிழ்', label: 'Tamil' },
  { code: 'te', native: 'తెలుగు', label: 'Telugu' },
  { code: 'kn', native: 'ಕನ್ನಡ', label: 'Kannada' },
  { code: 'ml', native: 'മലയാളം', label: 'Malayalam' },
  { code: 'mr', native: 'मराठी', label: 'Marathi' },
  { code: 'gu', native: 'ગુજરાતી', label: 'Gujarati' },
  { code: 'bn', native: 'বাংলা', label: 'Bengali' },
  { code: 'pa', native: 'ਪੰਜਾਬੀ', label: 'Punjabi' },
  { code: 'or', native: 'ଓଡ଼ିଆ', label: 'Odia' },
  { code: 'ur', native: 'اردو', label: 'Urdu' }
];

const LanguageModal = ({ isOpen, onClose }) => {
  const { i18n } = useTranslation();

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-4">
      {/* Click outside to close */}
      <div className="absolute inset-0" onClick={onClose}></div>

      {/* Modal Content */}
      <div className="relative w-full max-w-xl max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-background border border-primary/10 pb-safe shadow-2xl">
        <div className="flex items-center justify-between border-b border-primary/10 px-5 py-3">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-accent" />
            <h2 className="text-base font-semibold text-primary">
              Select Language / भाषा चुनें
            </h2>
          </div>
          <button
            onClick={onClose}
            className="flex min-h-[40px] sm:min-h-0 items-center gap-1 rounded-md px-3 py-1 text-[13px] font-medium text-muted hover:bg-primary/5 hover:text-primary transition"
          >
            <X className="h-4 w-4" />
            Close
          </button>
        </div>

        <div className="px-5 py-4">
          <p className="mb-4 text-[13px] text-muted">
            Choose your preferred language for the app
          </p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {LANGUAGES.map((lang) => {
              const isActive = i18n.language === lang.code || (i18n.language === 'en-US' && lang.code === 'en');
              return (
                <button
                  key={lang.code}
                  onClick={() => {
                    i18n.changeLanguage(lang.code);
                    onClose();
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 px-2 transition-all ${
                    isActive
                      ? 'border-accent bg-accent/5 shadow-sm shadow-accent/10 scale-[1.02]'
                      : 'border-primary/10 hover:border-accent/30 hover:bg-primary/5'
                  }`}
                >
                  <span
                    className={`text-[13px] font-bold ${
                      isActive ? 'text-primary' : 'text-primary/80'
                    }`}
                  >
                    {lang.label}
                  </span>
                  <span
                    className={`text-[11px] ${
                      isActive ? 'text-accent font-semibold' : 'text-muted'
                    }`}
                  >
                    {lang.native}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default LanguageModal;
