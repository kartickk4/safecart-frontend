import { useState, useEffect } from 'react';
import { Cookie, X, Check } from 'lucide-react';

const STORAGE_KEY = 'sk_cookie_consent_v1';

/**
 * DPDP Act, 2023 & e-Privacy Cookie / Browser Storage Consent Banner.
 * Allows visitors to Accept All, Reject Non-Essential (Essential Only), or Manage preferences.
 */
export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(() => {
    try {
      return !localStorage.getItem(STORAGE_KEY);
    } catch {
      return false;
    }
  });
  const [managing, setManaging] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? Boolean(JSON.parse(saved)?.analytics) : false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const handleReopen = () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          setAnalyticsEnabled(Boolean(parsed?.analytics));
        }
      } catch (_) {}
      setManaging(true);
      setVisible(true);
    };

    window.addEventListener('sk-open-cookie-consent', handleReopen);
    return () => window.removeEventListener('sk-open-cookie-consent', handleReopen);
  }, []);

  const savePreference = (mode, analytics) => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          mode,
          essential: true,
          analytics: Boolean(analytics),
          updatedAt: new Date().toISOString()
        })
      );
    } catch (_) {}
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie and Storage Consent"
      className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-[120] bg-white border border-slate-200/90 rounded-2xl shadow-2xl shadow-slate-900/15 p-4 md:p-5 text-slate-800 animate-in fade-in slide-in-from-bottom-4 duration-200"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
          <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#1E56E3] flex items-center justify-center shrink-0">
            <Cookie className="w-4 h-4" />
          </div>
          <span>Cookies &amp; Privacy Notice (DPDP Act)</span>
        </div>
        <button
          type="button"
          onClick={() => savePreference('essential_only', false)}
          aria-label="Dismiss with essential cookies only"
          className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-[11.5px] text-slate-600 leading-relaxed mt-2">
        SecureKaro uses strictly necessary cookies and local storage for authentication, 2FA security, and shipment tracking. No third-party ad tracking pixels are active.
      </p>

      {managing && (
        <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2.5 text-[11.5px]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-bold text-slate-900 block">Strictly Necessary Cookies</span>
              <span className="text-[10.5px] text-slate-500">Login session, security tokens, CSRF &amp; rate-limit protection</span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 shrink-0">Always On</span>
          </div>
          <label className="flex items-center justify-between gap-2 cursor-pointer pt-1.5 border-t border-slate-200/70">
            <div>
              <span className="font-bold text-slate-900 block">Performance &amp; Diagnostics</span>
              <span className="text-[10.5px] text-slate-500">Helps improve page load reliability</span>
            </div>
            <input
              type="checkbox"
              checked={analyticsEnabled}
              onChange={(e) => setAnalyticsEnabled(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-[#1E56E3] focus:ring-blue-500 cursor-pointer"
            />
          </label>
        </div>
      )}

      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => savePreference('essential_only', false)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
        >
          Reject Non-Essential
        </button>
        {!managing ? (
          <button
            type="button"
            onClick={() => setManaging(true)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer"
          >
            Manage
          </button>
        ) : (
          <button
            type="button"
            onClick={() => savePreference('custom', analyticsEnabled)}
            className="px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#1E56E3] text-xs font-bold transition cursor-pointer"
          >
            Save Choice
          </button>
        )}
        <button
          type="button"
          onClick={() => savePreference('accepted_all', true)}
          className="ml-auto px-3.5 py-2 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold shadow-sm transition inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Accept All</span>
        </button>
      </div>
    </div>
  );
}
