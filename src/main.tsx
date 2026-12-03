import {Capacitor} from '@capacitor/core';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import {ThemeProvider} from './components/ThemeContext.tsx';
import './index.css';

// Inside Capacitor native APK, unregister any stale Workbox Service Worker so APK updates take effect immediately.
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  if (Capacitor.isNativePlatform()) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
  } else {
    registerSW({
      immediate: true,
      onRegisteredSW() {
        // PWA service worker active for offline caching and installability
      },
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>
);
