import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../components/common/DashboardLayout';
import TruckLoader from '../components/common/TruckLoader';
import EmptyState from '../components/common/EmptyState';
import FormInput from '../components/common/FormInput';
import FormSelect from '../components/common/FormSelect';
import api from '../services/api';
import { verifyDocumentWithParivahan } from '../services/driverService';
import { useAuth } from '../context/AuthContext';
import AIDocumentScanner from '../components/common/AIDocumentScanner';

const VEHICLE_OPTIONS = [
  { value: 'mini_truck', label: 'Mini Truck' },
  { value: 'tempo', label: 'Tempo' },
  { value: 'open_body', label: 'Open Body Truck' },
  { value: 'container', label: 'Container Truck' },
  { value: 'trailer', label: 'Trailer' },
];

const DOC_TYPES = {
  driving_license: { label: 'Driving License', vehicleScoped: false },
  selfie: { label: 'Selfie', vehicleScoped: false },
  rc: { label: 'RC (Registration Certificate)', vehicleScoped: true },
  permit: { label: 'Permit', vehicleScoped: true },
  insurance: { label: 'Insurance', vehicleScoped: true },
  vehicle_photo: { label: 'Vehicle Photo', vehicleScoped: true },
};

const STATUS_STYLES = { pending: 'text-warning', approved: 'text-success', rejected: 'text-danger' };

const PARIVAHAN_LABEL = {
  verified: { text: 'Parivahan: verified', cls: 'text-success' },
  name_mismatch: { text: 'Parivahan: name mismatch — admin will review', cls: 'text-danger' },
  owner_mismatch: { text: 'Parivahan: owner mismatch — admin will review', cls: 'text-danger' },
  invalid_or_expired: { text: 'Parivahan: expired/invalid', cls: 'text-danger' },
  invalid_or_cancelled: { text: 'Parivahan: RC cancelled', cls: 'text-danger' },
  failed: { text: 'Parivahan check failed — try again', cls: 'text-warning' },
};
const DocumentCenter = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const { user } = useAuth();
  const [vehicles, setVehicles] = useState(null);
  const [documents, setDocuments] = useState(null);
  const [error, setError] = useState('');

  const [vehicleForm, setVehicleForm] = useState({ registrationNumber: '', type: '', capacityWeight: '', capacityVolume: '' });
  const [vehicleSubmitting, setVehicleSubmitting] = useState(false);

  const [docForm, setDocForm] = useState({ type: '', file: null, vehicleId: '', expiryDate: '' });
  const [docSubmitting, setDocSubmitting] = useState(false);
  const [isScanning, setIsScanning] = useState(false);

  const [verifyDobFor, setVerifyDobFor] = useState(null); // document id currently asking for DOB
  const [dobInput, setDobInput] = useState('');
  const [verifyingId, setVerifyingId] = useState(null);

  const loadAll = async () => {
    try {
      const [dRes] = await Promise.all([
        api.get('/users/documents')
      ]);
      setDocuments(dRes.data.documents || []);
    } catch (err) {
      setError('Could not load your documents.');
    }

    if (user?.role === 'driver' || user?.role === 'agency') {
      try {
        const vRes = await api.get('/drivers/vehicles/mine');
        setVehicles(vRes.data.vehicles || []);
      } catch (err) {
        console.error('Failed to load vehicles', err);
      }
    } else {
      setVehicles([]); // Non-drivers don't have vehicles
    }
  };

  useEffect(() => { loadAll(); }, [user?.role]);

  const submitVehicle = async (e) => {
    e.preventDefault();
    setVehicleSubmitting(true);
    setError('');
    try {
      await api.post('/drivers/vehicles', {
        ...vehicleForm,
        capacityWeight: Number(vehicleForm.capacityWeight),
        capacityVolume: vehicleForm.capacityVolume ? Number(vehicleForm.capacityVolume) : undefined,
      });
      setVehicleForm({ registrationNumber: '', type: '', capacityWeight: '', capacityVolume: '' });
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not register this vehicle.');
    } finally {
      setVehicleSubmitting(false);
    }
  };

  const submitDocument = async (e) => {
    e.preventDefault();
    setDocSubmitting(true);
    setError('');
    try {
      const isVehicleScoped = DOC_TYPES[docForm.type]?.vehicleScoped;
      
      const formData = new FormData();
      formData.append('type', docForm.type);
      if (isVehicleScoped && docForm.vehicleId) {
        formData.append('vehicleId', docForm.vehicleId);
      }
      if (docForm.expiryDate) {
        formData.append('expiryDate', docForm.expiryDate);
      }
      formData.append('document', docForm.file);

      await api.post('/users/documents', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setDocForm({ type: '', file: null, vehicleId: '', expiryDate: '' });
      // Clear file input manually
      const fileInput = document.getElementById('document-upload-input');
      if (fileInput) fileInput.value = '';
      
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit this document.');
    } finally {
      setDocSubmitting(false);
    }
  };

  const isVehicleScoped = DOC_TYPES[docForm.type]?.vehicleScoped;

  const runParivahanCheck = async (doc, dob) => {
    setError('');
    setVerifyingId(doc._id);
    try {
      await verifyDocumentWithParivahan(doc._id, doc.type === 'driving_license' ? { dob } : {});
      setVerifyDobFor(null);
      setDobInput('');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Parivahan check failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <DashboardLayout title={t('dashboard:auto.vehiclesdocumen', "Vehicles & documents")} subtitle={t('dashboard:auto.getverifiedtost', "Get verified to start receiving load matches.")}>
      {error && <p className="mb-6 text-sm text-danger">{error}</p>}

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Vehicle registration (Only for Drivers/Agencies) */}
        {(user?.role === 'driver' || user?.role === 'agency') && (
        <section>
          <h2 className="font-display text-lg font-semibold text-primary">{t('dashboard:auto.registeravehicl', "Register a vehicle")}</h2>
          <form onSubmit={submitVehicle} className="mt-4 space-y-4 rounded-xl border border-primary/10 bg-secondary/10 p-5">
            <FormInput
              label={t('dashboard:auto.registrationnum', "REGISTRATION NUMBER")}
              name="registrationNumber"
              value={vehicleForm.registrationNumber}
              onChange={(e) => setVehicleForm({ ...vehicleForm, registrationNumber: e.target.value })}
              placeholder={t('dashboard:auto.tn01ab1234', "TN01AB1234")}
            />
            <FormSelect
              label={t('dashboard:auto.vehicletype', "VEHICLE TYPE")}
              name="type"
              value={vehicleForm.type}
              onChange={(e) => setVehicleForm({ ...vehicleForm, type: e.target.value })}
              options={VEHICLE_OPTIONS}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormInput
                label={t('dashboard:auto.capacitykg', "CAPACITY (KG)")}
                type="number"
                name="capacityWeight"
                value={vehicleForm.capacityWeight}
                onChange={(e) => setVehicleForm({ ...vehicleForm, capacityWeight: e.target.value })}
                placeholder={t('dashboard:auto.1500', "1500")}
              />
              <FormInput
                label={t('dashboard:auto.volumemoptional', "VOLUME (M³, OPTIONAL)")}
                type="number"
                name="capacityVolume"
                value={vehicleForm.capacityVolume}
                onChange={(e) => setVehicleForm({ ...vehicleForm, capacityVolume: e.target.value })}
                placeholder={t('dashboard:auto.8', "8")}
                required={false}
              />
            </div>
            <button
              type="submit"
              disabled={vehicleSubmitting}
              className="w-full min-h-[44px] rounded-lg bg-accent py-2.5 text-sm font-semibold text-primary transition hover:shadow-glow disabled:opacity-60"
            >
              {vehicleSubmitting ? 'Registering…' : 'Register vehicle'}
            </button>
          </form>

          <div className="mt-6">
            {vehicles === null ? (
              <TruckLoader fullScreen={false} />
            ) : vehicles.length === 0 ? (
              <EmptyState title={t('dashboard:auto.novehiclesyet', "No vehicles yet")} body={t('dashboard:auto.registeryourfir', "Register your first vehicle above to start uploading its documents.")} />
            ) : (
              <ul className="divide-y divide-white/5 rounded-xl border border-primary/10">
                {vehicles.map((v) => (
                  <li key={v._id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <span className="font-mono-ls text-xs text-primary">
                      {v.registrationNumber} · {v.type.replace('_', ' ')}
                    </span>
                    <span className={`font-mono-ls text-[11px] ${v.isVerified ? 'text-success' : 'text-warning'}`}>
                      {v.isVerified ? 'VERIFIED' : 'PENDING VERIFICATION'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        )}

        {/* Document upload */}
        <section>
          <h2 className="font-display text-lg font-semibold text-primary">{t('dashboard:auto.uploadadocument', "Upload a document")}</h2>
          <form onSubmit={submitDocument} className="mt-4 space-y-4 rounded-xl border border-primary/10 bg-secondary/10 p-5">
            <FormSelect
              label={t('dashboard:auto.documenttype', "DOCUMENT TYPE")}
              name="type"
              value={docForm.type}
              onChange={(e) => setDocForm({ ...docForm, type: e.target.value, vehicleId: '' })}
              options={Object.entries(DOC_TYPES)
                .filter(([_, conf]) => (user?.role === 'driver' || user?.role === 'agency') ? true : !conf.vehicleScoped)
                .map(([value, { label }]) => ({ value, label }))}
            />
            {isVehicleScoped && (user?.role === 'driver' || user?.role === 'agency') && (
              <FormSelect
                label={t('dashboard:auto.vehicle', "VEHICLE")}
                name="vehicleId"
                value={docForm.vehicleId}
                onChange={(e) => setDocForm({ ...docForm, vehicleId: e.target.value })}
                options={(vehicles || []).map((v) => ({ value: v._id, label: `${v.registrationNumber} (${v.type.replace('_', ' ')})` }))}
                placeholder={vehicles?.length ? 'Select a vehicle' : 'Register a vehicle first'}
              />
            )}
            <div className="flex flex-col gap-2">
              <label className="font-mono-ls text-[10px] font-bold tracking-wider text-muted">DOCUMENT FILE (IMAGE/PDF)</label>
              <input
                id="document-upload-input"
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => {
                  const file = e.target.files[0];
                  setDocForm({ ...docForm, file });
                  if (file) setIsScanning(true);
                }}
                className="w-full min-h-[44px] rounded-lg border border-primary/20 bg-secondary/30 px-4 py-2.5 text-base sm:text-sm text-primary transition focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                required
              />
              <label className="sm:hidden inline-flex items-center justify-center min-h-[44px] w-full rounded-lg border border-primary/25 bg-primary/10 px-4 py-2 text-xs font-semibold text-primary cursor-pointer">
                Scan / Capture with Camera
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    setDocForm({ ...docForm, file });
                    setIsScanning(true);
                  }}
                  className="hidden"
                />
              </label>
              {isScanning && (
                <AIDocumentScanner 
                  file={docForm.file} 
                  onScanComplete={() => {
                    setIsScanning(false);
                    const futureDate = new Date();
                    futureDate.setFullYear(futureDate.getFullYear() + 5);
                    const formattedDate = futureDate.toISOString().split('T')[0];
                    setDocForm(prev => ({ ...prev, expiryDate: formattedDate }));
                  }} 
                />
              )}
            </div>
            <div className="relative">
              <FormInput
                label={t('dashboard:auto.expirydateifapp', "EXPIRY DATE (IF APPLICABLE)")}
                type="date"
                name="expiryDate"
                value={docForm.expiryDate}
                onChange={(e) => setDocForm({ ...docForm, expiryDate: e.target.value })}
                required={false}
              />
              {docForm.expiryDate && !isScanning && docForm.file && (
                <span className="absolute right-3 top-9 rounded bg-accent/20 px-2 py-0.5 font-mono-ls text-[9px] text-accent">
                  ✨ AI EXTRACTED
                </span>
              )}
            </div>
            <button
              type="submit"
              disabled={docSubmitting || (isVehicleScoped && !vehicles?.length)}
              className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-primary transition hover:shadow-glow disabled:opacity-60"
            >
              {docSubmitting ? 'Submitting…' : 'Submit for review'}
            </button>
          </form>

          <div className="mt-6">
            {documents === null ? (
              <TruckLoader fullScreen={false} />
            ) : documents.length === 0 ? (
              <EmptyState title={t('dashboard:auto.nodocumentssubm', "No documents submitted yet")} body={t('dashboard:auto.submitteddocume', "Submitted documents will appear here with their review status.")} />
            ) : (
              <ul className="divide-y divide-white/5 rounded-xl border border-primary/10">
                {documents.map((d) => {
                  const canVerify = d.type === 'driving_license' || d.type === 'rc';
                  const badge = d.parivahan?.checked ? PARIVAHAN_LABEL[d.parivahan.status] : null;
                  const askingDob = verifyDobFor === d._id;
                  return (
                    <li key={d._id} className="px-4 py-3">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <span className="font-mono-ls text-xs text-primary">
                          {DOC_TYPES[d.type]?.label || d.type}
                          {d.vehicle?.registrationNumber && ` · ${d.vehicle.registrationNumber}`}
                        </span>
                        <div className="flex items-center gap-3">
                          {canVerify && (
                            <button
                              type="button"
                              disabled={verifyingId === d._id}
                              onClick={() =>
                                d.type === 'driving_license' ? setVerifyDobFor(d._id) : runParivahanCheck(d)
                              }
                              className="text-[11px] font-semibold text-primary underline decoration-dotted disabled:opacity-60"
                            >
                              {verifyingId === d._id
                                ? 'Checking…'
                                : d.parivahan?.checked
                                ? 'Re-check via Parivahan'
                                : 'Verify via Parivahan'}
                            </button>
                          )}
                          <span className={`font-mono-ls text-[11px] ${STATUS_STYLES[d.status]}`}>
                            {d.status.toUpperCase()}
                            {d.status === 'rejected' && d.rejectionReason ? ` — ${d.rejectionReason}` : ''}
                          </span>
                        </div>
                      </div>
                      {badge && <p className={`mt-1 text-[11px] ${badge.cls}`}>{badge.text}</p>}
                      {askingDob && (
                        <div className="mt-2 flex flex-col sm:flex-row gap-2">
                          <input
                            type="date"
                            value={dobInput}
                            onChange={(e) => setDobInput(e.target.value)}
                            className="min-h-[44px] sm:min-h-0 rounded-lg border border-primary/15 bg-secondary/10 px-3 py-1.5 text-base sm:text-xs text-primary outline-none focus:border-primary/60"
                          />
                          <button
                            type="button"
                            disabled={!dobInput || verifyingId === d._id}
                            onClick={() => runParivahanCheck(d, dobInput)}
                            className="min-h-[44px] sm:min-h-0 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-primary disabled:opacity-60"
                          >
                            Confirm DOB &amp; verify
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
};

export default DocumentCenter;
