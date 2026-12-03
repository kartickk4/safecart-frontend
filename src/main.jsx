import React, { Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import CookieConsentBanner from './components/CookieConsentBanner.jsx';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import './index.css';

// Instant canonical redirect: automatically forward visitors from onrender to securekaro.in
if (typeof window !== 'undefined') {
  const host = window.location.hostname;
  if (host === 'safecart-frontend.onrender.com' || host === 'securekaro-frontend.onrender.com') {
    window.location.replace(`https://securekaro.in${window.location.pathname}${window.location.search}${window.location.hash}`);
  }
}

// Automatically recover from stale Vite chunk hashes across deployments
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event?.preventDefault?.();
    console.warn('[SecureKaro] Stale deployment asset detected, auto-reloading page with cache-bust...');
    const now = Date.now();
    const cleanUrl = window.location.pathname + (window.location.search ? window.location.search + '&' : '?') + '_v=' + now;
    window.location.replace(cleanUrl);
  });
}

const GlobalFallback = () => (
  <div className="min-h-screen bg-[#F7F9FC] flex flex-col items-center justify-center p-6 text-center select-none">
    <div className="w-10 h-10 border-[3px] border-blue-100 border-t-[#1E56E3] rounded-full animate-spin shadow-xs" />
    <span className="text-xs font-bold text-slate-500 tracking-wide mt-3">Loading SecureKaro...</span>
  </div>
);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <Suspense fallback={<GlobalFallback />}>
        <App />
        <CookieConsentBanner />
      </Suspense>
    </ErrorBoundary>
  </React.StrictMode>,
);
