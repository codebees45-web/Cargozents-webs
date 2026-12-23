import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { MotionConfig } from 'framer-motion';
import App from './App.jsx';
import { ThemeProvider } from './context/ThemeContext'; // Import our global theme engine
import 'leaflet/dist/leaflet.css';
import './styles/index.css'; // Keep your correct CSS path!
import './i18n'; // Initialize i18next

registerSW({ immediate: true });

// Older builds cached API responses for 24h. Drop that cache on existing installs.
if (typeof window !== 'undefined' && 'caches' in window) {
  window.caches.delete('cargozents-api-cache').catch(() => {});
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
      <React.Suspense fallback={<div className="flex min-h-[100dvh] items-center justify-center bg-background text-primary">Loading...</div>}>
        <App />
      </React.Suspense>
      </MotionConfig>
    </ThemeProvider>
  </React.StrictMode>
);