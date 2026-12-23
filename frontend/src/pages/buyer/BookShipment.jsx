import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../../components/common/DashboardLayout';
import StepHeader from '../../components/ui/StepHeader';
import StickyActionBar from '../../components/ui/StickyActionBar';
import WhereStep, { DistanceLine } from '../../components/booking/WhereStep';
import WhatStep, { categoryLabel } from '../../components/booking/WhatStep';
import ConfirmStep from '../../components/booking/ConfirmStep';
import {
  loadDraft,
  saveDraft,
  clearDraft,
  validateWhere,
  validateWhat,
  validateConfirm,
  quoteInput,
  buildOrderPayload,
  shortPlace,
  hasPoint,
} from '../../components/booking/bookingDraft';
import useStepParam from '../../hooks/useStepParam';
import useOnlineStatus from '../../hooks/useOnlineStatus';
import orderService from '../../services/orderService';
import pricingService from '../../services/pricingService';
import mapsService from '../../services/mapsService';
import { flash } from '../../utils/flash';

const TOTAL = 3;

// Server field paths that belong to a field on the confirm step.
const SERVER_FIELD = {
  'delivery.contactName': 'receiverName',
  'delivery.contactPhone': 'receiverPhone',
  'shipment.pickupSchedule': 'pickupSchedule',
};

const focusFirstError = () =>
  requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());

/**
 * Book a truck in three steps: where, what and which truck, confirm.
 * The step lives in the URL so the phone's back button goes back one step.
 */
export default function BookShipment() {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const { step, goTo, back } = useStepParam(TOTAL);

  const [draft, setDraft] = useState(loadDraft);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const update = useCallback((patch) => {
    setDraft((d) => ({ ...d, ...patch }));
    // A field's error goes away as soon as the customer changes it.
    setErrors((e) => {
      const keys = Object.keys(patch).filter((k) => e[k]);
      if (keys.length === 0) return e;
      const next = { ...e };
      keys.forEach((k) => delete next[k]);
      return next;
    });
  }, []);

  useEffect(() => saveDraft(draft), [draft]);

  // Road distance, from the server, whenever both points are set.
  const [distance, setDistance] = useState({ state: 'idle' });
  const distanceReq = useRef(0);
  const { pickupLatitude: pLat, pickupLongitude: pLng, deliveryLatitude: dLat, deliveryLongitude: dLng } = draft;
  const loadDistance = useCallback(() => {
    if ([pLat, pLng, dLat, dLng].some((v) => v === '' || v === null || v === undefined)) {
      setDistance({ state: 'idle' });
      return;
    }
    const id = ++distanceReq.current;
    setDistance({ state: 'loading' });
    mapsService
      .calculateDistance(pLat, pLng, dLat, dLng)
      .then((r) => {
        if (id !== distanceReq.current) return;
        const km = Number(r?.distance);
        setDistance(km > 0 ? { state: 'ready', km, estimated: Boolean(r?.estimated) } : { state: 'error' });
      })
      .catch(() => id === distanceReq.current && setDistance({ state: 'error' }));
  }, [pLat, pLng, dLat, dLng]);
  useEffect(loadDistance, [loadDistance]);

  // Server prices for every truck class, refreshed when anything priced changes.
  const [quotes, setQuotes] = useState({ state: 'idle', list: [] });
  const quoteReq = useRef(0);
  const km = distance.state === 'ready' ? distance.km : 0;
  const input = useMemo(() => quoteInput(draft, km), [draft, km]);
  const inputKey = JSON.stringify(input);
  const loadQuotes = useCallback(() => {
    const body = JSON.parse(inputKey);
    if (!(body.distance > 0) || !(body.weight > 0)) {
      setQuotes({ state: 'idle', list: [] });
      return undefined;
    }
    const id = ++quoteReq.current;
    setQuotes((q) => ({ ...q, state: 'loading' }));
    const timer = setTimeout(() => {
      pricingService
        .getQuotes(body)
        .then((r) => id === quoteReq.current && setQuotes({ state: 'ready', list: r?.quotes || [] }))
        .catch(() => id === quoteReq.current && setQuotes({ state: 'error', list: [] }));
    }, 350);
    return () => clearTimeout(timer);
  }, [inputKey]);
  useEffect(loadQuotes, [loadQuotes]);

  const smallestFit = useMemo(
    () => [...quotes.list].filter((q) => q.fits).sort((a, b) => a.maxWeightKg - b.maxWeightKg)[0]?.name || '',
    [quotes.list]
  );

  // Keep a truck picked: the smallest one that fits, unless the customer's choice still fits.
  useEffect(() => {
    if (quotes.state !== 'ready') return;
    const current = quotes.list.find((q) => q.name === draft.vehicleName);
    if (!current?.fits && draft.vehicleName !== smallestFit) update({ vehicleName: smallestFit });
  }, [quotes, smallestFit, draft.vehicleName, update]);

  // Arriving on a later step without the earlier answers (new tab, after
  // booking, edited URL) starts again from step 1.
  useEffect(() => {
    const whereOk = Object.keys(validateWhere(draft, t)).length === 0;
    const whatOk = Number(draft.weight) > 0 && Boolean(draft.vehicleName);
    if ((step >= 2 && !whereOk) || (step === 3 && !whatOk)) navigate({ search: '' }, { replace: true });
  }, [step, draft, t, navigate]);

  const selected = quotes.list.find((q) => q.name === draft.vehicleName);
  const total = selected?.fits ? selected.pricing?.total : undefined;
  const truckLabel = draft.vehicleName ? t(`vehicles.${draft.vehicleName}`, { defaultValue: draft.vehicleName }) : '';

  const fail = (e) => {
    setErrors(e);
    focusFirstError();
  };

  const submit = async () => {
    const e = validateConfirm(draft, t);
    if (Object.keys(e).length) return fail(e);
    if (!(total > 0)) {
      flash.error(t('book.noPrice'));
      return undefined;
    }
    setSubmitting(true);
    try {
      const payload = buildOrderPayload(draft, km, categoryLabel(t, draft.goodsCategory));
      const res = await orderService.createOrder(payload);
      const orderId = res?.order?._id;
      clearDraft();
      navigate(orderId ? `/buyer/orders/${orderId}/track` : '/buyer/orders', { replace: true });
    } catch (err) {
      const list = err.response?.data?.errors || [];
      const fieldErrors = {};
      list.forEach((x) => {
        const f = SERVER_FIELD[(x.path || []).join('.')];
        if (f) fieldErrors[f] = x.message;
      });
      if (Object.keys(fieldErrors).length) fail(fieldErrors);
      else flash.error(err.response?.data?.message || t('book.bookFailed'));
    } finally {
      setSubmitting(false);
    }
    return undefined;
  };

  const primary = (() => {
    if (step === 1) {
      return {
        label: t('book.continue'),
        disabled: distance.state === 'loading',
        onClick: () => {
          const e = validateWhere(draft, t);
          if (Object.keys(e).length) return fail(e);
          if (distance.state !== 'ready') return loadDistance();
          setErrors({});
          return goTo(2);
        },
      };
    }
    if (step === 2) {
      return {
        label: truckLabel ? t('book.continueWith', { truck: truckLabel }) : t('book.continue'),
        disabled: quotes.state === 'loading',
        onClick: () => {
          const e = validateWhat(draft, quotes.list, t);
          if (Object.keys(e).length) return fail(e);
          setErrors({});
          return goTo(3);
        },
      };
    }
    return {
      label: submitting ? t('book.booking') : t('book.bookTruck', { truck: truckLabel }),
      loading: submitting,
      disabled: !online || quotes.state !== 'ready' || !(total > 0),
      onClick: submit,
    };
  })();

  const titles = [t('book.whereTitle'), t('book.whatTitle'), t('book.confirmTitle')];
  const route =
    hasPoint(draft, 'pickup') && hasPoint(draft, 'delivery')
      ? t('book.routeSummary', { from: shortPlace(draft, 'pickup'), to: shortPlace(draft, 'delivery') })
      : '';

  return (
    <DashboardLayout title={t('tabs.book')} showMobileTitle={false}>
      <div className="mx-auto max-w-2xl">
        <StepHeader
          step={step}
          total={TOTAL}
          title={titles[step - 1]}
          subtitle={step === 1 ? t('book.whereSubtitle') : route}
          onBack={back}
        />

        {step === 2 && (
          <div className="-mt-3 mb-5">
            <DistanceLine distance={{ ...distance, retry: loadDistance }} />
          </div>
        )}

        {step === 1 && <WhereStep draft={draft} onChange={update} errors={errors} distance={{ ...distance, retry: loadDistance }} />}
        {step === 2 && (
          <WhatStep
            draft={draft}
            onChange={update}
            errors={errors}
            quotes={{ ...quotes, retry: loadQuotes }}
            smallestFit={smallestFit}
          />
        )}
        {step === 3 && <ConfirmStep draft={draft} onChange={update} errors={errors} onChangeTruck={back} />}

        <StickyActionBar primary={primary} keepTabs={step === 1}>
          {step === 3 && (
            <div className="flex items-end justify-between gap-3 sm:block">
              <div>
                <p className="text-sm font-semibold text-primary">{t('book.totalToPay')}</p>
                <p className="text-xs text-muted">{t('book.totalIncludes')}</p>
              </div>
              <p className="font-display text-2xl font-bold text-primary" aria-live="polite">
                {typeof total === 'number' ? `₹${total.toLocaleString('en-IN')}` : '—'}
              </p>
            </div>
          )}
        </StickyActionBar>
      </div>
    </DashboardLayout>
  );
}
