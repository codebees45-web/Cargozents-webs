import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../components/common/DashboardLayout';
import FormInput from '../components/common/FormInput';
import FormSelect from '../components/common/FormSelect';
import FormTextarea from '../components/common/FormTextarea';
import GeoPointFields from '../components/common/GeoPointFields';
import MapView from '../components/common/MapView';
import StickyActionBar from '../components/ui/StickyActionBar';
import useVehicleCatalog from '../hooks/useVehicleCatalog';
import api from '../services/api';
import { useAuth } from '../hooks/useAuth';

const emptyGeoPoint = { address: '', city: '', state: '', pincode: '', coordinates: ['', ''] };

const PostShipment = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('orderId');
  const { t } = useTranslation(['shipment', 'common']);

  // Truck classes and their weight limits come from the server catalog.
  const { vehicles } = useVehicleCatalog();
  const VEHICLE_OPTIONS = vehicles.map((v) => ({
    value: v.vehicleType,
    label: `${t(`common:vehicles.${v.name}`, { defaultValue: v.name })} · ${t('common:ui.upTo', { kg: v.maxWeightKg })}`,
  }));

  const PAID_BY_OPTIONS = [
    {
      value: 'shipper',
      label: t('shipment:paidBy.shipper', 'Sender pays (Prepaid by you)'),
    },
    {
      value: 'buyer',
      label: t('shipment:paidBy.buyer', 'Receiver pays on delivery (To-Pay)'),
    },
  ];

  const [form, setForm] = useState({
    goodsType: '',
    weight: '',
    volume: '',
    vehicleRequired: '',
    scheduledDate: '',
    scheduledTime: '',
    specialInstructions: '',
    insuranceOpted: false,
    deliveryPaidBy: 'shipper',
  });
  const [pickup, setPickup] = useState(emptyGeoPoint);
  const [stops, setStops] = useState([]);
  const [drop, setDrop] = useState(emptyGeoPoint);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null); // { shipment, priceBreakdown, distanceKm }
  const [prefillNotice, setPrefillNotice] = useState('');

  // Pre-fill pickup from the shipper's saved default address, if set.
  useEffect(() => {
    const saved = user?.shipperProfile?.pickupAddress;
    if (saved?.address) {
      setPickup({
        address: saved.address,
        city: saved.city,
        state: saved.state,
        pincode: saved.pincode,
        coordinates: saved.location?.coordinates?.[0] ? saved.location.coordinates : ['', ''],
      });
    }
  }, [user]);

  // If arriving from "Post shipment" on a confirmed order, pre-fill goods,
  // weight, and drop address straight from that order — the shipper just
  // reviews and adjusts vehicle/schedule instead of re-typing everything.
  useEffect(() => {
    if (!orderId) return;
    api
      .get(`/orders/${orderId}`)
      .then(({ data }) => {
        const order = data.order;
        const goodsType = order.items.map((i) => i.product?.name).filter(Boolean).join(', ') || t('shipment:post.orderGoods', 'Order goods');
        const weight = order.items.reduce((sum, i) => sum + (i.product?.weightPerUnit || 0) * i.quantity, 0);

        setForm((f) => ({ ...f, goodsType, weight: weight || f.weight, deliveryPaidBy: 'buyer' }));
        setDrop({
          address: order.deliveryAddress.line1,
          city: order.deliveryAddress.city,
          state: order.deliveryAddress.state,
          pincode: order.deliveryAddress.pincode,
          coordinates: order.deliveryAddress.location?.coordinates?.[0] ? order.deliveryAddress.location.coordinates : ['', ''],
        });
        setPrefillNotice(t('shipment:post.prefillNotice', { id: order._id.slice(-8).toUpperCase(), name: order.buyer?.name, defaultValue: `Pre-filled from order #${order._id.slice(-8).toUpperCase()} for ${order.buyer?.name}.` }));
      })
      .catch(() => setError(t('shipment:post.prefillError', 'Could not load that order to pre-fill — you can still fill this in manually.')));
  }, [orderId, t]);

  const setField = (name) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm({ ...form, [name]: value });
  };

  const useMyLocationForPickup = () => {
    if (!navigator.geolocation) {
      setError(t('shipment:post.geoNotAvailable', 'Geolocation is not available in this browser — enter pickup coordinates manually.'));
      return;
    }
    setError('');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setPickup((p) => ({ ...p, coordinates: [lng, lat] }));
        try {
          const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${encodeURIComponent(
            lat
          )}&lon=${encodeURIComponent(lng)}`;
          const res = await fetch(url, { headers: { Accept: 'application/json' } });
          const data = await res.json();
          if (data) {
            const addr = data.address || {};
            const city = addr.city || addr.town || addr.village || addr.county || addr.state_district || '';
            const state = addr.state || '';
            const pincode = (addr.postcode || '').replace(/\D/g, '').slice(0, 6);
            const fullAddress =
              data.display_name ||
              [addr.house_number, addr.road, addr.suburb || addr.neighbourhood, city].filter(Boolean).join(', ');
            setPickup((p) => ({
              ...p,
              coordinates: [lng, lat],
              address: fullAddress || p.address,
              city: city || p.city,
              state: state || p.state,
              pincode: pincode || p.pincode,
            }));
          }
        } catch {
          // Coordinates are already saved even if reverse-geocoding fails offline
        } finally {
          setLocating(false);
        }
      },
      () => {
        setError(t('shipment:post.geoError', 'Could not read your location — enter pickup coordinates manually.'));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const validCoords = (geoPoint) =>
    geoPoint.coordinates[0] !== '' && geoPoint.coordinates[1] !== '' && geoPoint.address && geoPoint.city && geoPoint.state && geoPoint.pincode;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!validCoords(pickup) || !validCoords(drop) || stops.some(s => !validCoords(s))) {
      setError(t('shipment:post.incompleteError', 'Fill in complete pickup, all intermediate stops, and drop details, including coordinates.'));
      return;
    }

    const truck = vehicles.find((v) => v.vehicleType === form.vehicleRequired);
    if (truck && Number(form.weight) > truck.maxWeightKg) {
      setError(t('common:shipper.overTruckLimit', { kg: truck.maxWeightKg }));
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/shipments', {
        order: orderId || undefined,
        goodsType: form.goodsType,
        weight: Number(form.weight),
        volume: form.volume ? Number(form.volume) : undefined,
        vehicleRequired: form.vehicleRequired,
        pickup: {
          address: pickup.address,
          city: pickup.city,
          state: pickup.state,
          pincode: pickup.pincode,
          location: { type: 'Point', coordinates: pickup.coordinates.map(Number) },
        },
        drop: {
          address: drop.address,
          city: drop.city,
          state: drop.state,
          pincode: drop.pincode,
          location: { type: 'Point', coordinates: drop.coordinates.map(Number) },
        },
        intermediateStops: stops.map((stop) => ({
          address: stop.address,
          city: stop.city,
          state: stop.state,
          pincode: stop.pincode,
          location: { type: 'Point', coordinates: stop.coordinates.map(Number) },
        })),
        scheduledDate: form.scheduledDate,
        scheduledTime: form.scheduledTime,
        specialInstructions: form.specialInstructions,
        insuranceOpted: form.insuranceOpted,
        deliveryPaidBy: form.deliveryPaidBy,
      });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.message || t('shipment:post.submitError', 'Could not post this shipment. Please check the details and try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    const { shipment, priceBreakdown, distanceKm } = result;
    return (
      <DashboardLayout title={t('shipment:result.title', 'Shipment posted')} subtitle={t('common:shipper.postedSubtitle')}>
        <div className="max-w-lg rounded-2xl border border-primary/15 bg-secondary/10 p-6">
          <p className="font-mono-ls text-xs text-primary">{t('shipment:result.shipmentNo', 'SHIPMENT')} #{shipment._id.slice(-8).toUpperCase()}</p>
          <p className="mt-1 text-sm text-muted">
            {shipment.pickup.city} → {shipment.drop.city} · {distanceKm} km · {shipment.vehicleRequired.replace('_', ' ')}
          </p>

          <div className="mt-6 space-y-2 border-t border-primary/10 pt-4 font-mono-ls text-xs">
            <div className="flex justify-between text-muted">
              <span>{t('shipment:breakdown.distance', 'Distance charge')}</span>
              <span>₹{priceBreakdown.distanceCharge}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>{t('shipment:breakdown.weight', 'Weight charge')}</span>
              <span>₹{priceBreakdown.weightCharge}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>{t('shipment:breakdown.loading', 'Loading charge')}</span>
              <span>₹{priceBreakdown.loadingCharge}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>{t('shipment:breakdown.toll', 'Toll (est.)')}</span>
              <span>₹{priceBreakdown.toll}</span>
            </div>
            {priceBreakdown.permitCharge > 0 && (
              <div className="flex justify-between text-muted">
                <span>{t('shipment:breakdown.permit', 'Interstate permit')}</span>
                <span>₹{priceBreakdown.permitCharge}</span>
              </div>
            )}
            {priceBreakdown.insuranceCharge > 0 && (
              <div className="flex justify-between text-muted">
                <span>{t('shipment:breakdown.insurance', 'Insurance')}</span>
                <span>₹{priceBreakdown.insuranceCharge}</span>
              </div>
            )}
            <div className="flex justify-between text-muted">
              <span>{t('shipment:breakdown.stateTax', 'State tax')}</span>
              <span>₹{priceBreakdown.stateTax}</span>
            </div>
            {priceBreakdown.surgeCharge > 0 && (
              <div className="flex justify-between text-warning font-bold">
                <span>{t('shipment:breakdown.surge', 'Surge pricing')}</span>
                <span>₹{priceBreakdown.surgeCharge}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-primary/10 pt-2 text-sm font-semibold text-primary">
              <span>{t('shipment:breakdown.total', 'Estimated total')}</span>
              <span>₹{shipment.estimatedPrice}</span>
            </div>
          </div>

          <p className="mt-4 text-xs text-muted">
            {t('shipment:result.disclaimer', 'Final price may be lower if this load is matched with a driver already on a nearby empty return leg.')}
          </p>

        </div>
        <StickyActionBar
          primary={{ label: t('common:shipper.trackThis'), onClick: () => navigate(`/shipper/shipments/${shipment._id}/track`) }}
          secondary={{
            label: t('shipment:result.postAnother', 'Post another'),
            onClick: () => {
              setResult(null);
              setForm({ ...form, goodsType: '', weight: '', volume: '', specialInstructions: '' });
            },
          }}
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title={t('shipment:post.title', 'Post a shipment')} subtitle={t('shipment:post.subtitle', 'Tell us what\'s moving and where — we\'ll find a truck.')}>
      {prefillNotice && (
        <div className="mb-6 max-w-3xl rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary">{prefillNotice}</div>
      )}
      <form onSubmit={handleSubmit} className="max-w-3xl space-y-8">
        <section className="grid gap-4 rounded-xl border border-primary/10 bg-secondary/10 p-5 sm:grid-cols-2">
          <FormInput label={t('shipment:post.goodsType', 'GOODS TYPE')} name="goodsType" value={form.goodsType} onChange={setField('goodsType')} placeholder={t('shipment:post.goodsTypePlaceholder', 'e.g. Textiles, machinery parts')} />
          <FormSelect label={t('shipment:post.vehicleRequired', 'VEHICLE REQUIRED')} name="vehicleRequired" value={form.vehicleRequired} onChange={setField('vehicleRequired')} options={VEHICLE_OPTIONS} />
          <FormInput label={t('shipment:post.weight', 'WEIGHT (KG)')} type="number" name="weight" value={form.weight} onChange={setField('weight')} placeholder={t('dashboard:auto.500', "500")} />
          <FormInput label={t('shipment:post.volume', 'VOLUME (M³, OPTIONAL)')} type="number" name="volume" value={form.volume} onChange={setField('volume')} placeholder={t('dashboard:auto.25', "2.5")} required={false} />
          <FormInput label={t('shipment:post.date', 'SCHEDULED DATE')} type="date" name="scheduledDate" value={form.scheduledDate} onChange={setField('scheduledDate')} />
          <FormInput label={t('shipment:post.time', 'SCHEDULED TIME')} type="time" name="scheduledTime" value={form.scheduledTime} onChange={setField('scheduledTime')} required={false} />
        </section>

        <GeoPointFields label={t('shipment:post.pickup', 'PICKUP')} value={pickup} onChange={setPickup} onUseMyLocation={useMyLocationForPickup} locating={locating} />
        
        {stops.map((stop, index) => (
          <div key={index} className="relative space-y-2 sm:space-y-0">
            <div className="flex justify-end sm:hidden">
              <button 
                type="button"
                onClick={() => setStops(stops.filter((_, i) => i !== index))}
                className="min-h-[36px] text-xs font-bold text-danger hover:underline"
              >
                {t('shipment:post.removeStop', 'Remove Stop')}
              </button>
            </div>
            <GeoPointFields 
              label={`${t('shipment:post.stop', 'STOP')} ${index + 1}`} 
              value={stop} 
              onChange={(val) => {
                const newStops = [...stops];
                newStops[index] = val;
                setStops(newStops);
              }} 
            />
            <button 
              type="button"
              onClick={() => setStops(stops.filter((_, i) => i !== index))}
              className="hidden sm:block absolute top-4 right-4 text-xs font-bold text-danger hover:underline"
            >
              {t('shipment:post.removeStop', 'Remove Stop')}
            </button>
          </div>
        ))}
        
        <div className="flex justify-end">
          <button 
            type="button" 
            onClick={() => setStops([...stops, emptyGeoPoint])}
            className="text-xs font-bold text-accent hover:underline"
          >
            {t('shipment:post.addStop', '+ Add Intermediate Stop')}
          </button>
        </div>

        <GeoPointFields label={t('shipment:post.drop', 'FINAL DROP')} value={drop} onChange={setDrop} />

        {validCoords(pickup) && validCoords(drop) && (
          <section className="rounded-xl border border-primary/10 bg-secondary/10 p-5">
            <h3 className="font-mono-ls text-xs tracking-wide text-primary">{t('shipment:post.preview', 'ROUTE PREVIEW')}</h3>
            <div className="mt-4">
              <MapView
                markers={[
                  { id: 'pickup', lat: pickup.coordinates[1], lng: pickup.coordinates[0], label: `${t('shipment:post.pickup')} ${pickup.address}` },
                  ...stops.map((stop, i) => ({ id: `stop-${i}`, lat: stop.coordinates[1], lng: stop.coordinates[0], label: `${t('shipment:post.stop')} ${i+1}: ${stop.address}` })),
                  { id: 'drop', lat: drop.coordinates[1], lng: drop.coordinates[0], label: `${t('shipment:post.drop')}: ${drop.address}` },
                ]}
                route={[
                  [pickup.coordinates[1], pickup.coordinates[0]],
                  ...stops.map(stop => [stop.coordinates[1], stop.coordinates[0]]),
                  [drop.coordinates[1], drop.coordinates[0]],
                ]}
                height="320px"
              />
            </div>
          </section>
        )}

        <section className="grid gap-4 rounded-xl border border-primary/10 bg-secondary/10 p-5 sm:grid-cols-2">
          <div>
            <FormSelect
              label={t('shipment:post.payment', 'WHO PAYS DELIVERY CHARGES?')}
              name="deliveryPaidBy"
              value={form.deliveryPaidBy}
              onChange={setField('deliveryPaidBy')}
              options={PAID_BY_OPTIONS}
            />
            <p className="mt-1.5 text-xs text-muted">
              {form.deliveryPaidBy === 'buyer'
                ? 'The buyer/receiver will pay the transport fee when the load reaches them.'
                : 'You (the shipper/sender) will pay the transport fee for this shipment.'}
            </p>
          </div>
          <label className="flex items-center gap-2 self-end pb-2.5">
            <input type="checkbox" checked={form.insuranceOpted} onChange={setField('insuranceOpted')} className="h-4 w-4 rounded border-primary/30 accent-accent" />
            <span className="text-sm text-primary">{t('shipment:post.insurance', 'Add shipment insurance')}</span>
          </label>
          <div className="sm:col-span-2">
            <FormTextarea
              label={t('shipment:post.instructions', 'SPECIAL INSTRUCTIONS')}
              name="specialInstructions"
              value={form.specialInstructions}
              onChange={setField('specialInstructions')}
              placeholder={t('shipment:post.instructionsPlaceholder', 'Fragile items, loading dock access, contact person on site…')}
            />
          </div>
        </section>

        {error && <p className="text-sm text-danger">{error}</p>}

        <StickyActionBar
          primary={{
            type: 'submit',
            label: submitting ? t('shipment:post.posting', 'Posting…') : t('shipment:post.submit', 'Get price & post shipment'),
            loading: submitting,
          }}
        />
      </form>
    </DashboardLayout>
  );
};

export default PostShipment;