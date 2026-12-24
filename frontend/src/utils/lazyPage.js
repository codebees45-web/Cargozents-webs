import { lazy } from 'react';

const RELOADED = 'cz_chunk_reload';

const readFlag = () => {
  try {
    return sessionStorage.getItem(RELOADED) === '1';
  } catch {
    return true; // Storage blocked: never risk a reload loop.
  }
};
const writeFlag = (on) => {
  try {
    if (on) sessionStorage.setItem(RELOADED, '1');
    else sessionStorage.removeItem(RELOADED);
  } catch {
    /* storage blocked */
  }
};

/**
 * React.lazy for a route, so each page's code loads only when it is opened.
 * If the page's file is gone (a new version went live while this tab was
 * open), reload once to pick up the new build; a second failure is shown by
 * RouteErrorBoundary.
 */
export default function lazyPage(load) {
  return lazy(() =>
    load()
      .then((mod) => {
        writeFlag(false);
        return mod;
      })
      .catch((err) => {
        if (!readFlag()) {
          writeFlag(true);
          window.location.reload();
          return new Promise(() => {});
        }
        throw err;
      })
  );
}
