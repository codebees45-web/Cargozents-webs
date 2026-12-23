import { useTranslation } from 'react-i18next';

// Every status string used by orders, shipments and payments, normalised to
// one label key and one tone. Colour is only a dot; the text carries meaning
// and keeps contrast on the neutral surface in light and dark mode.
const STATUS_MAP = {
  placed: ['placed', 'info'],
  'order placed': ['placed', 'info'],
  confirmed_by_shipper: ['confirmed', 'info'],
  confirmed: ['confirmed', 'info'],
  awaiting_shipment: ['awaiting', 'warning'],
  shipment_requested: ['requested', 'warning'],
  requested: ['requested', 'warning'],
  'admin review': ['review', 'warning'],
  draft: ['draft', 'neutral'],
  submitted: ['submitted', 'info'],
  approved: ['approved', 'info'],
  assigned: ['assigned', 'progress'],
  'driver assigned': ['assigned', 'progress'],
  accepted: ['accepted', 'progress'],
  'driver accepted': ['accepted', 'progress'],
  picked_up: ['pickedUp', 'progress'],
  'picked up': ['pickedUp', 'progress'],
  in_transit: ['inTransit', 'progress'],
  'in transit': ['inTransit', 'progress'],
  out_for_delivery: ['outForDelivery', 'progress'],
  delivered: ['delivered', 'success'],
  completed: ['completed', 'success'],
  cancelled: ['cancelled', 'danger'],
  rejected: ['rejected', 'danger'],
  pending: ['pending', 'warning'],
  paid: ['paid', 'success'],
  success: ['paid', 'success'],
  failed: ['failed', 'danger'],
  refunded: ['refunded', 'neutral'],
  processing: ['processing', 'progress'],
  open: ['open', 'warning'],
  in_progress: ['inProgress', 'progress'],
  resolved: ['resolved', 'success'],
};

const DOT = {
  neutral: 'bg-muted',
  info: 'bg-primary',
  warning: 'bg-warning',
  progress: 'bg-accent',
  success: 'bg-success',
  danger: 'bg-danger',
};

export const statusTone = (status) => {
  const entry = STATUS_MAP[String(status || '').trim().toLowerCase()];
  return entry ? entry[1] : 'neutral';
};

/** One badge for every order, shipment and payment status. */
export default function StatusBadge({ status, label, className = '' }) {
  const { t } = useTranslation('common');
  const entry = STATUS_MAP[String(status || '').trim().toLowerCase()];
  const text = label || (entry ? t(`statusLabels.${entry[0]}`) : status || t('statusLabels.unknown'));
  const tone = entry ? entry[1] : 'neutral';

  return (
    <span
      className={`inline-flex min-h-[28px] items-center gap-1.5 whitespace-nowrap rounded-full border border-primary/15 bg-secondary px-2.5 py-1 text-xs font-semibold text-primary ${className}`}
    >
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${DOT[tone]}`} />
      {text}
    </span>
  );
}
