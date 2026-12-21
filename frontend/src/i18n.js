import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import Backend from 'i18next-http-backend';
import LanguageDetector from 'i18next-browser-languagedetector';

const loadFont = (lng) => {
  if (typeof document === 'undefined') return;
  
  const fontMap = {
    hi: 'Noto Sans Devanagari',
    mr: 'Noto Sans Devanagari',
    ta: 'Noto Sans Tamil',
    te: 'Noto Sans Telugu',
    kn: 'Noto Sans Kannada',
    ml: 'Noto Sans Malayalam',
    bn: 'Noto Sans Bengali',
    as: 'Noto Sans Bengali',
    gu: 'Noto Sans Gujarati',
    pa: 'Noto Sans Gurmukhi',
    or: 'Noto Sans Oriya',
    ur: 'Noto Nastaliq Urdu',
  };

  const fontName = fontMap[lng];
  if (fontName) {
    const fontId = `font-${lng}`;
    if (!document.getElementById(fontId)) {
      const link = document.createElement('link');
      link.id = fontId;
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${fontName.replace(/ /g, '+')}:wght@400;500;600;700&display=swap`;
      document.head.appendChild(link);
    }
    document.body.style.fontFamily = `"${fontName}", sans-serif`;
    
    // Add a specific class to the body to handle line-height bumps for scripts that need more vertical space
    document.body.classList.add('indic-script-active');
  } else {
    document.body.style.fontFamily = ''; // Revert to default Latin sans-serif
    document.body.classList.remove('indic-script-active');
  }
};

i18n
  .use(Backend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: 'en',
    supportedLngs: ['en', 'hi', 'bn', 'te', 'mr', 'ta', 'ur', 'gu', 'kn', 'or', 'ml', 'pa', 'as'],
    ns: ['common', 'home', 'auth', 'about', 'howItWorksPage', 'industries', 'pricing', 'contact', 'dashboard', 'shipment'],
    defaultNS: 'common',
    load: 'currentOnly',
    debug: false,
    interpolation: {
      escapeValue: false, // not needed for react as it escapes by default
    },
    backend: {
      // Lazy load from the specific namespace JSON with a stable cache key
      loadPath: `/locales/{{lng}}/{{ns}}.json?v=${import.meta.env.VITE_APP_VERSION || '1.0.0'}`,
    },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'cargozents_lang',
      caches: ['localStorage'],
    }
  });

// Handle RTL, HTML lang attribute, and Font injection on language change
i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') {
    document.documentElement.dir = lng === 'ur' ? 'rtl' : 'ltr';
    document.documentElement.lang = lng;
    loadFont(lng);
  }
});

// Run once on boot to ensure correct initial state
if (i18n.isInitialized && typeof document !== 'undefined') {
  const lng = i18n.language || 'en';
  document.documentElement.dir = lng === 'ur' ? 'rtl' : 'ltr';
  document.documentElement.lang = lng;
  loadFont(lng);
}

export default i18n;
