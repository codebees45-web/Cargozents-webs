import Navbar from '../components/landing/Navbar';
import Hero from '../components/landing/Hero';
import ProblemSection from '../components/landing/ProblemSection';
import HowItWorks from '../components/landing/HowItWorks';
import RolesSection from '../components/landing/RolesSection';
import CtaSection from '../components/landing/CtaSection';
import Logo from '../components/common/Logo';
import CrtOverlay from '../components/common/CrtOverlay';
import { useTranslation } from 'react-i18next';

const Landing = () => {
  const { t } = useTranslation();
  return (
    <div className="min-h-[100dvh] bg-background relative">
      <CrtOverlay />
      <Navbar />
      <main>
        {/* Light Section */}
        <Hero />
        
        {/* Blend Light -> Dark */}
        <div className="h-32 w-full bg-gradient-to-b from-white to-[#0A110E]"></div>
        
        {/* Dark Navy Section */}
        <div className="dark bg-[#0A110E] text-white relative">
          <ProblemSection />
        </div>
        
        {/* Blend Dark -> Light */}
        <div className="h-32 w-full bg-gradient-to-b from-[#0A110E] to-white"></div>
        
        {/* Light Section */}
        <div className="bg-white text-primary relative">
          <HowItWorks />
        </div>
        
        {/* Blend Light -> Dark */}
        <div className="h-32 w-full bg-gradient-to-b from-white to-[#0A110E]"></div>
        
        {/* Dark Navy Section */}
        <div className="dark bg-[#0A110E] text-white relative">
          <RolesSection />
        </div>
        
        {/* Dark Section (CTA) */}
        <div className="dark bg-[#0A110E] text-white relative">
          <CtaSection />
        </div>
      </main>
      
      <footer className="border-t border-primary/10 bg-background px-6 py-10 md:px-16 pb-safe">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 md:flex-row">
          <Logo size="sm" />
          <nav className="flex flex-wrap justify-center gap-4 sm:gap-6 font-mono-ls text-[11px] text-[#5B7A70]">
            <a href="/faqs" className="py-2 transition-colors hover:text-primary">{t('footer.faqs')}</a>
            <a href="/terms" className="py-2 transition-colors hover:text-primary">{t('footer.terms')}</a>
            <a href="/privacy" className="py-2 transition-colors hover:text-primary">{t('footer.privacy')}</a>
          </nav>
          <p className="font-mono-ls text-xs text-[#5B7A70] text-center md:text-right">
            &copy; {new Date().getFullYear()} CARGOZENTS. {t('footer.builtFor')}
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
