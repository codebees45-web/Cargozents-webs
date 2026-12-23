import { useCallback, useSyncExternalStore } from 'react';

/** True while the media query matches, e.g. useMediaQuery('(min-width: 1024px)'). */
export default function useMediaQuery(query) {
  const subscribe = useCallback(
    (notify) => {
      const mql = window.matchMedia(query);
      if (mql.addEventListener) {
        mql.addEventListener('change', notify);
        return () => mql.removeEventListener('change', notify);
      }
      mql.addListener(notify);
      return () => mql.removeListener(notify);
    },
    [query]
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  );
}
