import MarketingLayout from '../components/marketing/MarketingLayout';
import { useTranslation } from 'react-i18next';

const About = () => {
  const { t } = useTranslation('about');

  return (
    <MarketingLayout
      eyebrow={t('eyebrow')}
      title={t('title')}
      subtitle={t('subtitle')}
    >
      <div className="space-y-6 text-sm leading-relaxed text-[#5B7A70] md:text-base">
        <p>{t('p1')}</p>
        <p>{t('p2')}</p>
        <p>{t('p3')}</p>
      </div>

      <div className="mt-14 grid gap-8 border-t border-primary/10 pt-10 sm:grid-cols-3">
        {[
          { label: t('whoWeServe'), body: t('whoWeServeBody') },
          { label: t('whatWeFix'), body: t('whatWeFixBody') },
          { label: t('how'), body: t('howBody') },
        ].map((item) => (
          <div key={item.label}>
            <p className="font-mono-ls text-[11px] tracking-wide text-primary">{item.label}</p>
            <p className="mt-2 text-sm text-[#5B7A70]">{item.body}</p>
          </div>
        ))}
      </div>
    </MarketingLayout>
  );
};

export default About;
