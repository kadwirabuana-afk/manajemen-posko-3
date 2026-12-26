import {Capacitor} from '@capacitor/core';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import {ThemeProvider} from './components/ThemeContext.tsx';
import {SmoothScrollProvider} from './components/SmoothScrollProvider.tsx';
import {initBackgroundServiceWorker} from './lib/swBackground.ts';
import './index.css';

if (typeof window !== 'undefined') {
  (window as unknown as {gm_authFailure?: () => void}).gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const origConsoleError = console.error;
  const origConsoleWarn = console.warn;
  console.error = (...args: unknown[]) => {
    const msg = args.map((a) => String(a)).join(' ');
    if (
      msg.includes('Could not reach Cloud Firestore backend') &&
      msg.includes('The client will operate in offline mode')
    ) {
      origConsoleWarn.apply(console, args);
      window.dispatchEvent(new CustomEvent('firestore-offline-fallback'));
      return;
    }
    origConsoleError.apply(console, args);
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  };
}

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
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          initBackgroundServiceWorker(registration);
        }
      },
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <SmoothScrollProvider>
          <App />
        </SmoothScrollProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>
);
