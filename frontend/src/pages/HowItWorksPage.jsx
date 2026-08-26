import MarketingLayout from '../components/marketing/MarketingLayout';
import { useTranslation } from 'react-i18next';

const HowItWorksPage = () => {
  const { t } = useTranslation('howItWorksPage');

  const steps = [
    { titleKey: 'step1title', bodyKey: 'step1body' },
    { titleKey: 'step2title', bodyKey: 'step2body' },
    { titleKey: 'step3title', bodyKey: 'step3body' },
  ];

  return (
    <MarketingLayout
      eyebrow={t('eyebrow')}
      title={t('title')}
      subtitle={t('subtitle')}
    >
      <div className="space-y-6">
        {steps.map((step) => (
          <div key={step.titleKey} className="rounded-2xl border border-primary/10 bg-secondary/40 p-6">
            <h2 className="font-display text-xl font-semibold text-primary">{t(step.titleKey)}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5B7A70]">{t(step.bodyKey)}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-2xl border border-accent/30 bg-accent/10 p-6">
        <p className="font-mono-ls text-[11px] tracking-[0.2em] text-primary">{t('whyItMatters')}</p>
        <p className="mt-2 text-sm leading-relaxed text-[#5B7A70]">
          {t('whyItMattersBody')}
        </p>
      </div>
    </MarketingLayout>
  );
};

export default HowItWorksPage;
