import { Check } from 'lucide-react';

/**
 * Vertical list of trip steps.
 * steps: [{ key, label, time?: string, detail?: string, state: 'done' | 'current' | 'upcoming' }]
 * Only pass times the server actually recorded; leave `time` empty otherwise.
 */
export default function StatusTimeline({ steps = [], label }) {
  return (
    <ol aria-label={label} className="relative">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        return (
          <li key={s.key} aria-current={s.state === 'current' ? 'step' : undefined} className="relative flex gap-3 pb-5 last:pb-0">
            {!last && (
              <span
                aria-hidden="true"
                className={`absolute left-[13px] top-7 h-[calc(100%-1.5rem)] w-0.5 ${s.state === 'done' ? 'bg-accent' : 'bg-primary/15'}`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                s.state === 'done'
                  ? 'border-accent bg-accent text-navy'
                  : s.state === 'current'
                  ? 'border-accent bg-background'
                  : 'border-primary/20 bg-background'
              }`}
            >
              {s.state === 'done' && <Check className="h-4 w-4" strokeWidth={3} />}
              {s.state === 'current' && <span className="h-2.5 w-2.5 rounded-full bg-accent" />}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={`text-sm ${s.state === 'upcoming' ? 'text-muted' : 'font-semibold text-primary'}`}>{s.label}</p>
              {(s.time || s.detail) && (
                <p className="mt-0.5 text-xs text-muted">{[s.time, s.detail].filter(Boolean).join(' · ')}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
