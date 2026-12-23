import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import StepHeader from '../components/ui/StepHeader';
import StickyActionBar from '../components/ui/StickyActionBar';
import api from '../services/api';
import useStepParam from '../hooks/useStepParam';
import useOnlineStatus from '../hooks/useOnlineStatus';
import { parseCsv, toCsv, downloadCsv } from '../utils/csv';

const MAX_ROWS = 500;
const MAX_BYTES = 2 * 1024 * 1024;

// Column order of the template. `required` columns must be present in the header.
export const COLUMNS = [
  { key: 'goodsType', required: true, example: 'Cement bags' },
  { key: 'weight', required: true, example: '1200' },
  { key: 'vehicleRequired', required: true, example: 'Mini Truck' },
  { key: 'scheduledDate', required: true, example: '2027-01-31' },
  { key: 'scheduledTime', required: false, example: '09:30' },
  { key: 'pickupAddress', required: true, example: 'Plot 4, MIDC, Andheri East' },
  { key: 'pickupCity', required: true, example: 'Mumbai' },
  { key: 'pickupState', required: true, example: 'Maharashtra' },
  { key: 'pickupPincode', required: true, example: '400093' },
  { key: 'pickupLat', required: true, example: '19.1136' },
  { key: 'pickupLng', required: true, example: '72.8697' },
  { key: 'dropAddress', required: true, example: 'Hinjewadi Phase 1' },
  { key: 'dropCity', required: true, example: 'Pune' },
  { key: 'dropState', required: true, example: 'Maharashtra' },
  { key: 'dropPincode', required: true, example: '411057' },
  { key: 'dropLat', required: true, example: '18.5913' },
  { key: 'dropLng', required: true, example: '73.7389' },
  { key: 'dropContactName', required: false, example: 'Ravi' },
  { key: 'dropContactPhone', required: false, example: '9876543210' },
  { key: 'specialInstructions', required: false, example: 'Call before arriving' },
  { key: 'insuranceOpted', required: false, example: 'no' },
];
const KEYS = COLUMNS.map((c) => c.key);

const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

/** Post many shipments from one CSV: choose file, check rows, post. */
export default function ShipperBulkUpload() {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const { step, goTo, back } = useStepParam(3);
  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [records, setRecords] = useState([]);
  const [preview, setPreview] = useState(null); // dryRun response
  const [result, setResult] = useState(null); // real run response
  const [busy, setBusy] = useState(false);

  // A refresh loses the file, so later steps fall back to step 1.
  const current = step === 3 && result ? 3 : step >= 2 && preview ? 2 : 1;

  const colLabel = (key) => t(`bulk.col.${key}`, { defaultValue: key });
  const errorText = (e) =>
    `${e.field ? `${colLabel(e.field)}: ` : ''}${t(`bulk.err.${e.code}`, { ...(e.params || {}), defaultValue: e.message })}`;

  const downloadTemplate = () =>
    downloadCsv(toCsv(KEYS, [COLUMNS.map((c) => c.example)]), 'cargozents-bulk-template.csv');

  const chooseFile = (e) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    setFileError('');
    setPreview(null);
    setResult(null);
  };

  const checkFile = async () => {
    if (!file) {
      setFileError(t('bulk.pickFile'));
      return;
    }
    if (!/\.csv$/i.test(file.name)) {
      setFileError(t('bulk.notCsv'));
      return;
    }
    if (file.size > MAX_BYTES) {
      setFileError(t('bulk.tooBig'));
      return;
    }

    setBusy(true);
    setFileError('');
    try {
      const text = await file.text();
      const parsed = parseCsv(text, KEYS);
      if (parsed.unclosedQuote) throw new Error(t('bulk.badQuotes'));
      const missing = COLUMNS.filter((c) => c.required && !parsed.headers.includes(c.key)).map((c) => colLabel(c.key));
      if (missing.length) throw new Error(t('bulk.missingColumns', { columns: missing.join(', ') }));
      if (!parsed.records.length) throw new Error(t('bulk.noRows'));
      if (parsed.records.length > MAX_ROWS) throw new Error(t('bulk.tooManyRows', { max: MAX_ROWS }));

      const { data } = await api.post('/shipments/bulk', { dryRun: true, rows: parsed.records.map((r) => r.values) });
      setRecords(parsed.records);
      setPreview(data);
      goTo(2);
    } catch (err) {
      setFileError(err.response?.data?.message || err.message || t('bulk.checkFailed'));
    } finally {
      setBusy(false);
    }
  };

  const postRows = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/shipments/bulk', { rows: records.map((r) => r.values) });
      setResult(data);
      goTo(3);
    } catch (err) {
      setFileError(err.response?.data?.message || t('bulk.postFailed'));
    } finally {
      setBusy(false);
    }
  };

  const lineOf = (row) => records[row.index]?.line ?? row.row + 1;
  const goodRows = preview?.rows.filter((r) => r.ok) || [];
  const badRows = preview?.rows.filter((r) => !r.ok) || [];

  return (
    <DashboardLayout title={t('bulk.title')} showMobileTitle={false}>
      <div className="mx-auto max-w-2xl">
        <StepHeader
          step={current}
          total={3}
          title={t(`bulk.step${current}Title`)}
          subtitle={t(`bulk.step${current}Subtitle`)}
          onBack={current === 2 ? back : undefined}
        />

        {current === 1 && (
          <div className="mt-6 space-y-6">
            <ol className="space-y-3 text-base text-primary">
              {['how1', 'how2', 'how3'].map((k, i) => (
                <li key={k} className="flex gap-3">
                  <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-primary">
                    {i + 1}
                  </span>
                  <span>{t(`bulk.${k}`)}</span>
                </li>
              ))}
            </ol>

            <button
              type="button"
              onClick={downloadTemplate}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-primary/20 px-5 text-base font-semibold text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Download className="h-5 w-5" aria-hidden="true" />
              {t('bulk.downloadTemplate')}
            </button>

            <div>
              <label
                htmlFor="bulk-file"
                className={`flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition hover:bg-secondary focus-within:outline focus-within:outline-2 focus-within:outline-primary ${
                  fileError ? 'border-danger' : 'border-primary/25'
                }`}
              >
                <FileSpreadsheet className="h-8 w-8 text-primary" aria-hidden="true" />
                <span className="text-base font-semibold text-primary">{file ? file.name : t('bulk.chooseFile')}</span>
                <span className="text-sm text-muted">{file ? t('bulk.changeFile') : t('bulk.fileHint', { max: MAX_ROWS })}</span>
                <input
                  ref={inputRef}
                  id="bulk-file"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={chooseFile}
                  aria-invalid={fileError ? true : undefined}
                  aria-describedby={fileError ? 'bulk-file-err' : undefined}
                  className="sr-only"
                />
              </label>
              {fileError && (
                <p id="bulk-file-err" role="alert" className="mt-2 flex items-start gap-2 text-sm text-danger">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {fileError}
                </p>
              )}
            </div>

            <details className="rounded-2xl border border-primary/10 bg-background p-4">
              <summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-primary">{t('bulk.columnsTitle')}</summary>
              <ul className="mt-2 space-y-2 text-sm">
                {COLUMNS.map((c) => (
                  <li key={c.key} className="flex flex-wrap justify-between gap-x-3">
                    <span className="font-mono text-primary">{c.key}</span>
                    <span className="text-muted">
                      {colLabel(c.key)} · {c.required ? t('bulk.required') : t('ui.optional')}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-muted">{t('bulk.truckHelp')}</p>
            </details>
          </div>
        )}

        {current === 2 && preview && (
          <div className="mt-6 space-y-6">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-primary/10 bg-background p-4">
                <p className="text-sm text-muted">{t('bulk.ready')}</p>
                <p className="font-display text-2xl font-bold text-primary">{preview.summary.valid}</p>
              </div>
              <div className={`rounded-2xl border bg-background p-4 ${badRows.length ? 'border-danger/40' : 'border-primary/10'}`}>
                <p className="text-sm text-muted">{t('bulk.needFixing')}</p>
                <p className="font-display text-2xl font-bold text-primary">{preview.summary.invalid}</p>
              </div>
            </div>

            {badRows.length > 0 && (
              <section aria-labelledby="bad-heading">
                <h2 id="bad-heading" className="font-display text-lg font-semibold text-primary">
                  {t('bulk.fixTitle')}
                </h2>
                <p className="mt-1 text-sm text-muted">{t('bulk.fixHint')}</p>
                <ul className="mt-3 space-y-3">
                  {badRows.map((r) => (
                    <li key={r.index} className="rounded-2xl border border-danger/30 bg-background p-4">
                      <p className="font-semibold text-primary">{t('bulk.lineN', { line: lineOf(r) })}</p>
                      <ul className="mt-1 space-y-1 text-sm text-danger">
                        {r.errors.map((e, i) => (
                          <li key={i}>{errorText(e)}</li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {goodRows.length > 0 && (
              <section aria-labelledby="good-heading">
                <h2 id="good-heading" className="font-display text-lg font-semibold text-primary">
                  {t('bulk.readyTitle')}
                </h2>
                <ul className="mt-3 divide-y divide-primary/10 rounded-2xl border border-primary/10 bg-background">
                  {goodRows.map((r) => {
                    const v = records[r.index]?.values || {};
                    return (
                      <li key={r.index} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-primary">
                            {v.pickupCity} → {v.dropCity}
                          </span>
                          <span className="block truncate text-muted">
                            {t('bulk.lineN', { line: lineOf(r) })} · {v.goodsType} · {t('ui.kg', { kg: v.weight })} · {t('bulk.km', { km: Math.round(r.distanceKm) })}
                          </span>
                        </span>
                        <span className="shrink-0 font-semibold text-primary">{money(r.estimatedPrice)}</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-2 text-sm text-muted">{t('bulk.priceNote')}</p>
              </section>
            )}

            {fileError && (
              <p role="alert" className="text-sm text-danger">
                {fileError}
              </p>
            )}
          </div>
        )}

        {current === 3 && result && (
          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-primary/10 bg-background p-4">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-semibold text-primary">{t('bulk.posted', { count: result.summary.valid })}</p>
                <p className="mt-1 text-sm text-muted">{t('bulk.postedHint')}</p>
              </div>
            </div>
            {result.summary.invalid > 0 && (
              <div className="rounded-2xl border border-danger/30 bg-background p-4">
                <p className="font-semibold text-primary">{t('bulk.notPosted', { count: result.summary.invalid })}</p>
                <ul className="mt-2 space-y-1 text-sm text-danger">
                  {result.rows
                    .filter((r) => !r.ok)
                    .map((r) => (
                      <li key={r.index}>
                        {t('bulk.lineN', { line: lineOf(r) })}: {r.errors.map(errorText).join('; ')}
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {current === 1 && (
        <StickyActionBar
          primary={{ label: t('bulk.checkFile'), onClick: checkFile, loading: busy, disabled: !online }}
        />
      )}
      {current === 2 && (
        <StickyActionBar
          primary={{
            label: t('bulk.postN', { count: goodRows.length }),
            onClick: postRows,
            loading: busy,
            disabled: !goodRows.length || !online,
          }}
          secondary={{ label: t('bulk.chooseAnother'), onClick: back }}
        >
          {goodRows.length > 0 && t('bulk.totalEstimate', { amount: money(preview.summary.estimatedTotal) })}
        </StickyActionBar>
      )}
      {current === 3 && (
        <StickyActionBar
          primary={{ label: t('shipper.allShipments'), onClick: () => navigate('/shipper/shipments?status=requested') }}
          secondary={{
            label: t('bulk.uploadMore'),
            onClick: () => {
              setFile(null);
              setPreview(null);
              setResult(null);
              if (inputRef.current) inputRef.current.value = '';
              navigate('/shipper/bulk-upload', { replace: true });
            },
          }}
        />
      )}
    </DashboardLayout>
  );
}
