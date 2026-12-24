import axios from 'axios';

const isNonLocalhostDev =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  !['localhost', '127.0.0.1'].includes(window.location.hostname);

export const getApiBaseUrl = () => {
  if (isNonLocalhostDev) return '/api';
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  return import.meta.env.DEV ? 'http://localhost:5000/api' : '/api';
};

export const getSocketUrl = () => {
  if (isNonLocalhostDev && typeof window !== 'undefined') return window.location.origin;
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL.replace(/\/api$/, '');
  if (!import.meta.env.DEV && typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:5000';
};

const api = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT to every outgoing request if the user is logged in.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('loadshare_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global 401 handling: token expired/invalid -> force logout.
// Skip auth routes (login, register, etc.) so they can handle their own errors.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthRoute = error.config?.url?.includes('/auth/');
    if (error.response?.status === 401 && !isAuthRoute) {
      const currentToken = localStorage.getItem('loadshare_token');
      const sentAuth =
        error.config?.headers?.Authorization ||
        error.config?.headers?.authorization;
      const sentToken =
        typeof sentAuth === 'string' && sentAuth.startsWith('Bearer ')
          ? sentAuth.slice(7)
          : null;

      // Only clear the session if the 401 came from the currently active token.
      // This prevents a stale/in-flight request from an earlier session or
      // another tab from logging out a freshly logged-in user.
      if (currentToken && sentToken && sentToken === currentToken) {
        localStorage.removeItem('loadshare_token');
        localStorage.removeItem('loadshare_user');
        // Loaded on demand: session.js imports the socket, which imports this file.
        import('../utils/session')
          .then(({ clearSessionData }) => clearSessionData())
          .catch(() => {})
          .finally(() => window.location.replace('/login'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;