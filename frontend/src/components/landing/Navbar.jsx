import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Menu, X } from 'lucide-react';
import Logo from '../common/Logo';
import { useTheme } from '../../context/ThemeContext';
import LanguageModal from '../common/LanguageModal';

const ThemeToggle = () => {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle dark mode"
      className="relative flex h-8 w-14 items-center rounded-full border border-primary/20 bg-secondary/60 px-1 transition"
    >
      <span
        className={`flex h-6 w-6 items-center justify-center rounded-full bg-accent text-[11px] transition-transform ${
          isDark ? 'translate-x-6' : 'translate-x-0'
        }`}
      >
        {isDark ? '' : ''}
      </span>
    </button>
  );
};

const Navbar = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isLangModalOpen, setIsLangModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const currentLangLabel =
    i18n.language === 'hi' ? 'HI' :
    i18n.language === 'ta' ? 'TA' :
    i18n.language === 'te' ? 'TE' :
    i18n.language === 'bn' ? 'BN' :
    i18n.language === 'kn' ? 'KN' :
    i18n.language === 'ml' ? 'ML' :
    i18n.language === 'mr' ? 'MR' :
    i18n.language === 'gu' ? 'GU' :
    i18n.language === 'pa' ? 'PA' :
    i18n.language === 'or' ? 'OR' :
    i18n.language === 'ur' ? 'UR' : 'EN';

  return (
    <header
      className={`fixed top-0 z-50 w-full px-4 py-3 pt-safe transition-all duration-300 sm:px-6 sm:py-4 md:px-16 ${
        isScrolled
          ? 'border-b border-primary/10 bg-background/95 backdrop-blur-md shadow-sm'
          : 'border-transparent bg-background/80 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
        <a href="/" className="shrink-0 transition hover:opacity-80">
          <span className="sm:hidden"><Logo size="sm" /></span>
          <span className="hidden sm:inline-flex"><Logo /></span>
        </a>
        <nav className="hidden gap-6 font-mono-ls text-[13px] text-muted lg:flex">
          <a href="/about" className="relative py-1 transition hover:text-primary">{t('nav.about')}</a>
          <a href="/how-it-works" className="relative py-1 transition hover:text-primary">{t('nav.howItWorks')}</a>
          <a href="/industries" className="relative py-1 transition hover:text-primary">{t('nav.industries')}</a>
          <a href="/pricing" className="relative py-1 transition hover:text-primary">{t('nav.pricing')}</a>
          <a href="/contact" className="relative py-1 transition hover:text-primary">{t('nav.contact')}</a>
        </nav>
        <div className="flex items-center gap-1.5 sm:gap-3">
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <button
            onClick={() => setIsLangModalOpen(true)}
            className="hidden lg:flex items-center gap-1.5 rounded-full border border-primary/20 px-3 py-1.5 text-sm font-semibold text-primary transition hover:bg-primary/5 hover:border-primary/40"
          >
            <Globe className="h-4 w-4" />
            <span>{currentLangLabel}</span>
          </button>
          <a href="/login" className="flex min-h-[44px] items-center rounded-lg px-2.5 py-2 text-xs font-bold text-primary transition hover:text-accent sm:min-h-0 sm:px-4 sm:text-sm">
            {t('login.logIn')}
          </a>
          <a href="/signup" className="flex min-h-[44px] items-center rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-background shadow-sm transition hover:shadow-glow sm:min-h-0 sm:px-4 sm:text-sm">
            {t('login.signUp')}
          </a>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-primary/15 text-primary transition hover:bg-primary/5 lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer (<1024px) */}
      {mobileMenuOpen && (
        <div className="mt-3 rounded-2xl border border-primary/10 bg-background/95 p-4 shadow-xl backdrop-blur-md lg:hidden">
          <nav className="flex flex-col space-y-1 font-mono-ls text-xs text-muted">
            <a href="/about" onClick={() => setMobileMenuOpen(false)} className="flex min-h-[44px] items-center rounded-lg px-3 transition hover:bg-primary/5 hover:text-primary">{t('nav.about')}</a>
            <a href="/how-it-works" onClick={() => setMobileMenuOpen(false)} className="flex min-h-[44px] items-center rounded-lg px-3 transition hover:bg-primary/5 hover:text-primary">{t('nav.howItWorks')}</a>
            <a href="/industries" onClick={() => setMobileMenuOpen(false)} className="flex min-h-[44px] items-center rounded-lg px-3 transition hover:bg-primary/5 hover:text-primary">{t('nav.industries')}</a>
            <a href="/pricing" onClick={() => setMobileMenuOpen(false)} className="flex min-h-[44px] items-center rounded-lg px-3 transition hover:bg-primary/5 hover:text-primary">{t('nav.pricing')}</a>
            <a href="/contact" onClick={() => setMobileMenuOpen(false)} className="flex min-h-[44px] items-center rounded-lg px-3 transition hover:bg-primary/5 hover:text-primary">{t('nav.contact')}</a>
          </nav>
          <div className="mt-3 flex items-center justify-between border-t border-primary/10 pt-3">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setIsLangModalOpen(true);
              }}
              className="flex min-h-[44px] items-center gap-2 rounded-full border border-primary/20 px-4 py-2 text-xs font-semibold text-primary transition hover:bg-primary/5"
            >
              <Globe className="h-4 w-4" />
              <span>Language: {currentLangLabel}</span>
            </button>
            <div className="sm:hidden">
              <ThemeToggle />
            </div>
          </div>
        </div>
      )}

      <LanguageModal
        isOpen={isLangModalOpen}
        onClose={() => setIsLangModalOpen(false)}
      />
    </header>
  );
};

export default Navbar;
