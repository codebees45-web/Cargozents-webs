import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flame, MapPin } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import CargozentsMap from '../components/common/CargozentsMap';
import EmptyState from '../components/common/EmptyState';
import Skeleton from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import { useTruckTypeLabel } from '../components/agency/TruckCard';
import useVisiblePolling from '../hooks/useVisiblePolling';
import { useFleetTracking } from '../hooks/useLiveTracking';
import api from '../services/api';
import { timeSince } from '../utils/adminFormat';
import { themeColor } from '../utils/themeColor';

const INDIA_CENTER = [20.5937, 78.9629];
const POLL_MS = 60000;
const LIVE_MS = 2 * 60 * 1000;
const RECENT_MS = 10 * 60 * 1000;

const isRealPoint = (c) => Array.isArray(c) && c.length === 2 && !(c[0] === 0 && c[1] === 0);

/** How much to trust a truck's position: live GPS, recent, or old/manual/off. */
const freshnessOf = (v) => {
  const age = Date.now() - new Date(v.locationUpdatedAt || 0).getTime();
  if (!v.locationUpdatedAt) return 'old';
  if (v.locationSource === 'manual') return 'manual';
  if (!v.isSharingLocation) return 'off';
  if (age <= LIVE_MS) return 'live';
  if (age <= RECENT_MS) return 'recent';
  return 'old';
};

/**
 * Where every verified truck was last seen, across the whole network.
 * Read-only. Positions arrive live over the admin-only fleet socket and are
 * re-fetched every minute while the tab is open.
 */
export default function AdminLiveMap() {
  const { t, i18n } = useTranslation('common');
  const typeLabel = useTruckTypeLabel();
  const [vehicles, setVehicles] = useState(null);
  const [density, setDensity] = useState(null);
  const [failed, setFailed] = useState(false);
  const [showDensity, setShowDensity] = useState(false);

  const load = useCallback(async () => {
    try {
      const [{ data: v }, { data: d }] = await Promise.all([api.get('/admin/vehicles?verified=true'), api.get('/admin/fleet-density')]);
      setVehicles(v.vehicles || []);
      setDensity(d);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useVisiblePolling(load, POLL_MS);

  // One shared admin room. Only moves trucks already on the map; new ones
  // appear on the next refresh.
  useFleetTracking(true, (payload) => {
    setVehicles((prev) => {
      if (!prev) return prev;
      const idx = prev.findIndex((v) => v._id === payload.vehicleId);
      if (idx === -1) return prev;
      const next = [...prev];
      next[idx] = {
        ...next[idx],
        ...(payload.stopped
          ? { isSharingLocation: false }
          : { currentLocation: { type: 'Point', coordinates: payload.coordinates }, locationUpdatedAt: payload.locationUpdatedAt, isSharingLocation: true }),
      };
      return next;
    });
  });

  const located = (vehicles || []).filter((v) => isRealPoint(v.currentLocation?.coordinates));
  const counts = located.reduce((acc, v) => {
    const f = freshnessOf(v);
    const group = f === 'live' ? 'live' : f === 'recent' ? 'recent' : 'old';
    return { ...acc, [group]: (acc[group] || 0) + 1 };
  }, {});

  const colour = { live: themeColor('accent'), recent: themeColor('warning'), old: themeColor('muted') };
  const freshText = (v) => {
    const f = freshnessOf(v);
    if (!v.locationUpdatedAt) return t('admin.fresh_unknown');
    return t(`admin.fresh_${f}`, { time: timeSince(v.locationUpdatedAt, i18n.language) });
  };

  const markers = showDensity
    ? []
    : located.map((v) => {
        const f = freshnessOf(v);
        const [lng, lat] = v.currentLocation.coordinates;
        return {
          id: v._id,
          lat,
          lng,
          isVehicle: true,
          color: colour[f === 'live' ? 'live' : f === 'recent' ? 'recent' : 'old'],
          label: [v.registrationNumber, typeLabel(v.type), v.driver?.name || t('admin.noDriverYet'), freshText(v)].join(' · '),
        };
      });

  const heatCircles =
    showDensity && density
      ? [
          ...(density.trucks || []).map((c) => ({ lat: c[1], lng: c[0], radius: 20, color: themeColor('accent'), opacity: 0.25 })),
          ...(density.shipments || []).map((c) => ({ lat: c[1], lng: c[0], radius: 25, color: themeColor('danger'), opacity: 0.3 })),
        ]
      : [];

  const legend = showDensity
    ? [
        { key: 'trucks', className: 'bg-accent', label: t('admin.densityTrucks', { count: density?.trucks?.length || 0 }) },
        { key: 'jobs', className: 'bg-danger', label: t('admin.densityJobs', { count: density?.shipments?.length || 0 }) },
      ]
    : [
        { key: 'live', className: 'bg-accent', label: t('admin.legendLive', { count: counts.live || 0 }) },
        { key: 'recent', className: 'bg-warning', label: t('admin.legendRecent', { count: counts.recent || 0 }) },
        { key: 'old', className: 'bg-muted', label: t('admin.legendOld', { count: counts.old || 0 }) },
      ];

  return (
    <DashboardLayout title={t('admin.mapTitle')} subtitle={t('admin.mapSubtitle')}>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-primary" aria-label={t('admin.legend')}>
          {legend.map((l) => (
            <li key={l.key} className="flex items-center gap-2">
              <span aria-hidden="true" className={`inline-block h-3 w-3 rounded-full ${l.className}`} />
              {l.label}
            </li>
          ))}
        </ul>
        <button
          type="button"
          aria-pressed={showDensity}
          onClick={() => setShowDensity((s) => !s)}
          className={`inline-flex min-h-[44px] items-center gap-2 self-start rounded-full border px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:ml-auto ${
            showDensity ? 'border-primary bg-primary text-background' : 'border-primary/20 text-primary hover:bg-secondary'
          }`}
        >
          <Flame className="h-4 w-4" aria-hidden="true" />
          {t('admin.showDensity')}
        </button>
      </div>

      {failed && !vehicles ? (
        <ErrorState onRetry={load} />
      ) : !vehicles ? (
        <div role="status">
          <span className="sr-only">{t('ui.loading')}</span>
          <Skeleton className="h-[360px] w-full lg:h-[520px]" />
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">{t('admin.mapCount', { located: located.length, total: vehicles.length })}</p>
          <CargozentsMap center={located.length === 0 ? INDIA_CENTER : null} zoom={5} height="520px" markers={markers} heatCircles={heatCircles} />
          {located.length === 0 && (
            <div className="mt-4">
              <EmptyState icon={MapPin} title={t('admin.mapEmptyTitle')} body={t('admin.mapEmptyBody')} />
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
