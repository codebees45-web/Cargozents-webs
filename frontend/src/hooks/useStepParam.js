import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Keeps a multi-step flow's step in the URL (?step=2), so the phone's back
 * button goes back one step and a refresh keeps the user's place.
 */
export default function useStepParam(total, { param = 'step' } = {}) {
  const [params, setParams] = useSearchParams();
  const raw = Number(params.get(param));
  const step = Number.isInteger(raw) && raw >= 1 && raw <= total ? raw : 1;

  const goTo = useCallback(
    (next) => {
      const clamped = Math.min(Math.max(1, next), total);
      if (clamped === step) return;
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          p.set(param, String(clamped));
          return p;
        },
        // Forward steps add history entries; going back replaces nothing.
        { replace: false }
      );
    },
    [param, setParams, step, total]
  );

  return { step, goTo, next: () => goTo(step + 1), back: () => window.history.back() };
}
