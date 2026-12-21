// Lightweight global event emitter for in-site flash notification cards.
// Works both inside React components and from plain JS helpers / intercepted alert().

let listeners = new Set();
let nextId = 1;

export const subscribeFlash = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const showFlash = (message, type = 'info', duration = 4500) => {
  const text = typeof message === 'string' ? message : String(message ?? '');
  if (!text.trim()) return;

  const item = {
    id: nextId++,
    message: text,
    type,
    duration,
  };
  listeners.forEach((fn) => fn(item));
};

export const flash = {
  success: (msg, duration) => showFlash(msg, 'success', duration),
  error: (msg, duration = 6000) => showFlash(msg, 'error', duration),
  warning: (msg, duration = 5000) => showFlash(msg, 'warning', duration),
  info: (msg, duration) => showFlash(msg, 'info', duration),
};

// Infer severity from plain text when routing legacy alert() calls into flash cards.
export const inferFlashType = (msg) => {
  const s = String(msg || '').toLowerCase();
  if (/fail|error|invalid|could not|unable|denied|unauthorized|wrong|not found/.test(s)) {
    return 'error';
  }
  if (/success|saved|updated|created|verified|sent|copied|placed|approved|paid/.test(s)) {
    return 'success';
  }
  if (/warn|please|required|missing|select|enter|limit|only /.test(s)) {
    return 'warning';
  }
  return 'info';
};

export default flash;
