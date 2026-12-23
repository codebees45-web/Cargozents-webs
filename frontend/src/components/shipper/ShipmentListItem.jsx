import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Truck } from 'lucide-react';
import StatusBadge from '../ui/StatusBadge';

export const ACTIVE_SHIPMENT = ['assigned', 'accepted', 'picked_up', 'in_transit'];

const formatDate = (d, lng) =>
  d ? new Date(d).toLocaleDateString(lng === 'en' ? 'en-IN' : lng, { day: 'numeric', month: 'short' }) : '';

/** One shipment as a tappable row. Opens its tracking screen. */
export default function ShipmentListItem({ shipment: s, highlight = false }) {
  const { t, i18n } = useTranslation('common');
  const price = s.finalPrice || s.estimatedPrice;
  const noDriver = s.status === 'requested' && s.needsAdmin;
  const details = [
    s.goodsType,
    s.weight ? t('ui.kg', { kg: s.weight }) : '',
    s.scheduledDate ? t('shipper.pickupOn', { date: formatDate(s.scheduledDate, i18n.language) }) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Link
      to={`/shipper/shipments/${s._id}/track`}
      className={`flex min-h-[72px] items-center gap-3 rounded-2xl border bg-background p-4 transition hover:border-primary/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
        highlight ? 'border-2 border-accent' : 'border-primary/10'
      }`}
    >
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
        <Truck className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-primary">
          {s.pickup?.city || '—'} → {s.drop?.city || '—'}
        </span>
        {details && <span className="mt-0.5 block truncate text-sm text-muted">{details}</span>}
        <span className="mt-2 flex flex-wrap items-center gap-2">
          <StatusBadge status={s.status} />
          {noDriver && <span className="text-sm text-muted">{t('shipper.teamAssigning')}</span>}
        </span>
      </span>
      {price ? <span className="shrink-0 font-display text-base font-bold text-primary">₹{Number(price).toLocaleString('en-IN')}</span> : null}
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
    </Link>
  );
}
