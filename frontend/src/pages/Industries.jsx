import MarketingLayout from '../components/marketing/MarketingLayout';
import { useTranslation } from 'react-i18next';

const Industries = () => {
  const { t } = useTranslation('industries');

  const industries = [
    { nameKey: 'agriculture', bodyKey: 'agricultureBody' },
    { nameKey: 'retail', bodyKey: 'retailBody' },
    { nameKey: 'construction', bodyKey: 'constructionBody' },
    { nameKey: 'coldChain', bodyKey: 'coldChainBody' },
  ];

  return (
    <MarketingLayout
      eyebrow={t('eyebrow')}
      title={t('title')}
      subtitle={t('subtitle')}
    >
      <div className="grid gap-6 md:grid-cols-2">
        {industries.map((item) => (
          <div key={item.nameKey} className="rounded-2xl border border-primary/10 bg-secondary/40 p-6">
            <h2 className="font-display text-lg font-semibold text-primary">{t(item.nameKey)}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5B7A70]">{t(item.bodyKey)}</p>
          </div>
        ))}
      </div>
    </MarketingLayout>
  );
};

export default Industries;
