import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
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
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header 
      className={`fixed top-0 z-50 w-full px-6 py-4 transition-all duration-300 md:px-16 ${
        isScrolled 
          ? 'border-b border-primary/10 bg-background/95 backdrop-blur-md shadow-sm' 
          : 'border-transparent bg-background/80 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between">
        <a href="/" className="transition hover:opacity-80">
          <Logo />
        </a>
        <nav className="hidden gap-6 font-mono-ls text-[13px] text-muted md:flex">
          <a href="/about" className="relative py-1 transition hover:text-primary">{t('nav.about')}</a>
          <a href="/how-it-works" className="relative py-1 transition hover:text-primary">{t('nav.howItWorks')}</a>
          <a href="/industries" className="relative py-1 transition hover:text-primary">{t('nav.industries')}</a>
          <a href="/pricing" className="relative py-1 transition hover:text-primary">{t('nav.pricing')}</a>
          <a href="/contact" className="relative py-1 transition hover:text-primary">{t('nav.contact')}</a>
        </nav>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <button 
            onClick={() => setIsLangModalOpen(true)}
            className="hidden md:flex items-center gap-1.5 rounded-full border border-primary/20 px-3 py-1.5 text-sm font-semibold text-primary transition hover:bg-primary/5 hover:border-primary/40"
          >
            <Globe className="h-4 w-4" />
            <span>{i18n.language === 'hi' ? 'HI' : i18n.language === 'ta' ? 'TA' : i18n.language === 'te' ? 'TE' : i18n.language === 'bn' ? 'BN' : i18n.language === 'kn' ? 'KN' : i18n.language === 'ml' ? 'ML' : i18n.language === 'mr' ? 'MR' : i18n.language === 'gu' ? 'GU' : i18n.language === 'pa' ? 'PA' : i18n.language === 'or' ? 'OR' : i18n.language === 'ur' ? 'UR' : 'EN'}</span>
          </button>
          <a href="/login" className="rounded-lg px-4 py-2 text-sm font-bold text-primary transition hover:text-accent">
            {t('login.logIn')}
          </a>
          <a href="/signup" className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-background shadow-sm transition hover:shadow-glow">
            {t('login.signUp')}
          </a>
        </div>
      </div>
      <LanguageModal 
        isOpen={isLangModalOpen} 
        onClose={() => setIsLangModalOpen(false)} 
      />
    </header>
  );
};

export default Navbar;