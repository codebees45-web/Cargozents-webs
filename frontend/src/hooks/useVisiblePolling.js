import { useEffect, useRef } from 'react';

/**
 * Calls `load` now and every `intervalMs` while the page is visible.
 * Stops while the tab or app is hidden and refreshes once on return.
 * Pass intervalMs = 0 to load once without polling.
 */
export default function useVisiblePolling(load, intervalMs) {
  const timer = useRef(null);

  useEffect(() => {
    const stop = () => clearInterval(timer.current);
    const start = () => {
      stop();
      if (intervalMs > 0) timer.current = setInterval(load, intervalMs);
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else {
        load();
        start();
      }
    };

    load();
    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [load, intervalMs]);
}
