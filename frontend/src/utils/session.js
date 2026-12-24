import socket from '../services/socketService';

// Kept after logout: they belong to the device, not to the account.
const KEEP = ['theme', 'cargozents_lang'];
// Older builds kept API responses here (see main.jsx).
const PRIVATE_CACHES = ['cargozents-api-cache'];

/**
 * Removes what this browser holds for the signed-in account: the session,
 * the cart, sign-up leftovers, anything in sessionStorage, old cached API
 * responses and the live socket. The caller then reloads the page, which
 * also drops everything held in memory.
 */
export async function clearSessionData() {
  try {
    socket.disconnect();
  } catch {
    /* not connected */
  }
  try {
    Object.keys(localStorage)
      .filter((key) => !KEEP.includes(key))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    /* storage blocked */
  }
  try {
    sessionStorage.clear();
  } catch {
    /* storage blocked */
  }
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const names = await window.caches.keys();
      await Promise.all(names.filter((n) => PRIVATE_CACHES.includes(n)).map((n) => window.caches.delete(n)));
    } catch {
      /* cache storage unavailable */
    }
  }
}
