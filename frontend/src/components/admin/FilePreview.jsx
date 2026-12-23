import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, FileX2, RotateCcw } from 'lucide-react';
import Skeleton from '../ui/Skeleton';
import api from '../../services/api';

const frame = 'w-full rounded-xl border border-primary/10 bg-secondary';
const linkClass =
  'inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
const isWebUrl = (u) => /^https?:\/\//i.test(u || '');

/** data:<type>;base64,... as a Blob. Browsers won't open data URLs in a new tab, but they will open blob URLs. */
const dataUrlToBlob = (dataUrl) => {
  const comma = dataUrl.indexOf(',');
  const head = dataUrl.slice(5, comma);
  const body = dataUrl.slice(comma + 1);
  const type = head.split(';')[0] || 'application/octet-stream';
  const text = head.includes(';base64') ? atob(body) : decodeURIComponent(body);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) bytes[i] = text.charCodeAt(i);
  return new Blob([bytes], { type });
};

function Frame({ url, type, label }) {
  const { t } = useTranslation('common');
  const [broken, setBroken] = useState(false);
  const isPdf = type === 'application/pdf';
  const isImage = !isPdf && (!type || type.startsWith('image/'));

  return (
    <div className="space-y-1">
      {isPdf ? (
        <iframe title={label} src={url} className={`${frame} h-[50vh]`} />
      ) : isImage && !broken ? (
        <img src={url} alt={label} onError={() => setBroken(true)} className={`${frame} max-h-[50vh] object-contain`} />
      ) : (
        <p className={`${frame} p-4 text-sm text-primary`}>{t('admin.cannotPreview')}</p>
      )}
      <a href={url} target="_blank" rel="noopener noreferrer" className={linkClass}>
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
        {t('admin.openFullSize')}
      </a>
    </div>
  );
}

/**
 * One file to check. `file` is either
 *   { documentId, label } — a private verification document, fetched through
 *     the signed-in file route and shown from a local blob, never a public URL;
 *   { src, label } — a photo the API already returned (data URL or link).
 */
export default function FilePreview({ file }) {
  const { t } = useTranslation('common');
  const { documentId, src, label } = file || {};
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    let objectUrl = null;

    if (documentId) {
      setView({ status: 'loading' });
      api
        .get(`/users/documents/${documentId}/file`, { responseType: 'blob' })
        .then(({ data }) => {
          if (cancelled) return;
          objectUrl = URL.createObjectURL(data);
          setView({ status: 'ready', url: objectUrl, type: data.type || '' });
        })
        .catch(async (err) => {
          // Files hosted elsewhere: the route answers 404 with their address.
          let url = null;
          try {
            const body = JSON.parse(await err.response.data.text());
            if (isWebUrl(body.url)) url = body.url;
          } catch {
            // not a JSON body
          }
          if (cancelled) return;
          if (url) setView({ status: 'external', url });
          else setView({ status: err?.response?.status === 404 ? 'missing' : 'failed' });
        });
    } else if (src?.startsWith('data:')) {
      try {
        const blob = dataUrlToBlob(src);
        objectUrl = URL.createObjectURL(blob);
        setView({ status: 'ready', url: objectUrl, type: blob.type });
      } catch {
        setView({ status: 'missing' });
      }
    } else if (src) {
      setView({ status: 'ready', url: src, type: /\.pdf($|\?)/i.test(src) ? 'application/pdf' : '' });
    } else {
      setView({ status: 'none' });
    }

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [documentId, src, attempt]);

  if (view.status === 'loading') {
    return (
      <div role="status">
        <span className="sr-only">{t('ui.loading')}</span>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }
  if (view.status === 'none') {
    return (
      <p className={`${frame} flex min-h-[120px] items-center justify-center gap-2 p-4 text-sm text-primary`}>
        <FileX2 className="h-5 w-5 shrink-0" aria-hidden="true" />
        {t('admin.notProvided')}
      </p>
    );
  }
  if (view.status === 'external') {
    return (
      <div className={`${frame} p-4`}>
        <p className="text-sm text-primary">{t('admin.fileElsewhere')}</p>
        <a href={view.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          {t('admin.openFile')}
        </a>
      </div>
    );
  }
  if (view.status === 'missing') {
    return <p className={`${frame} p-4 text-sm text-primary`}>{t('admin.fileMissing')}</p>;
  }
  if (view.status === 'failed') {
    return (
      <div role="alert" className={`${frame} p-4 text-sm text-primary`}>
        <p>{t('admin.fileFailed')}</p>
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/20 px-4 font-semibold transition hover:bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {t('ui.retry')}
        </button>
      </div>
    );
  }
  return <Frame url={view.url} type={view.type} label={label} />;
}
