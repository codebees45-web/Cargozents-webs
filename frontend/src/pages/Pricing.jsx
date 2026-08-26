import MarketingLayout from '../components/marketing/MarketingLayout';
import { useTranslation } from 'react-i18next';

const Pricing = () => {
  const { t } = useTranslation('pricing');

  const plans = [
    {
      nameKey: 'buyerPlan', priceKey: 'buyerPrice', detailKey: 'buyerDetail',
      features: ['buyerF1', 'buyerF2', 'buyerF3', 'buyerF4'],
    },
    {
      nameKey: 'shipperPlan', priceKey: 'shipperPrice', detailKey: 'shipperDetail',
      features: ['shipperF1', 'shipperF2', 'shipperF3', 'shipperF4'],
      highlight: true,
    },
    {
      nameKey: 'driverPlan', priceKey: 'driverPrice', detailKey: 'driverDetail',
      features: ['driverF1', 'driverF2', 'driverF3', 'driverF4'],
    },
  ];

  return (
    <MarketingLayout
      eyebrow={t('eyebrow')}
      title={t('title')}
      subtitle={t('subtitle')}
    >
      <div className="grid gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <div
            key={plan.nameKey}
            className={`rounded-2xl border p-7 ${
              plan.highlight ? 'border-primary bg-secondary' : 'border-primary/10'
            }`}
          >
            <p className="font-mono-ls text-[11px] tracking-wide text-primary">
              {t(plan.nameKey).toUpperCase()}
            </p>
            <p className="mt-3 font-display text-3xl font-bold text-primary">{t(plan.priceKey)}</p>
            <p className="text-xs text-[#5B7A70]">{t(plan.detailKey)}</p>
            <ul className="mt-6 space-y-3">
              {plan.features.map((fKey) => (
                <li key={fKey} className="flex gap-2 text-sm text-[#5B7A70]">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
                  {t(fKey)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <p className="mt-10 text-xs text-[#5B7A70]">
        {t('note')}
      </p>
    </MarketingLayout>
  );
};

export default Pricing;
