import { useState } from 'react';
import { ShieldCheck, ArrowRight, Timer, X } from 'lucide-react';

export default function AdBanner({ onBookNow, onNavigateTrack }) {
  const [isDismissed, setIsDismissed] = useState(() => {
    return sessionStorage.getItem('securekaro_ad_dismissed') === 'true';
  });

  if (isDismissed) return null;

  const handleDismiss = () => {
    setIsDismissed(true);
    sessionStorage.setItem('securekaro_ad_dismissed', 'true');
  };

  const handleBookClick = () => {
    if (typeof onBookNow === 'function') {
      onBookNow();
    } else if (typeof onNavigateTrack === 'function') {
      onNavigateTrack();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'create-shipment' }));
    }
  };

  return (
    <div className="relative overflow-hidden rounded-3xl border border-blue-200/70 bg-gradient-to-br from-white via-[#F8FAFF] to-[#EEF4FF] shadow-[0_10px_30px_-10px_rgba(30,86,227,0.12)] transition-all duration-300 hover:border-[#1E56E3]/40 hover:shadow-[0_14px_34px_-10px_rgba(30,86,227,0.18)]">
      {/* Top 3px brand accent line */}
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#1E56E3] via-amber-400 to-emerald-400 z-20" />

      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[168px] sm:min-h-[188px]">
        {/* Left Content Column */}
        <div className="lg:col-span-8 p-5 sm:p-7 flex flex-col justify-between gap-4 relative z-10">
          {/* Top bar: status tag & mobile dismiss */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                <Timer className="w-3.5 h-3.5 text-amber-500" />
                <span>2-Minute Express Booking</span>
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Real-time Delivery Protected</span>
              </span>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              className="lg:hidden w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
              title="Dismiss Banner"
              aria-label="Dismiss Banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Headline & Copy */}
          <div className="space-y-2 max-w-2xl">
            <h3 className="text-lg sm:text-xl md:text-[22px] font-extrabold text-slate-900 tracking-tight leading-snug">
              &ldquo;Abb currier book kijiya aur woh bhi{' '}
              <span className="text-amber-600">meggi banna sa pahaila</span>{' '}
              <span className="text-[#1E56E3]">SecureKaro</span> se&rdquo;
            </h3>
            <p className="text-xs sm:text-[13px] text-slate-600 font-medium leading-relaxed">
              Compare live rates across Delhivery, Shadowfax &amp; Shiprocket, generate labels in seconds, and protect every parcel end-to-end.
            </p>
          </div>

          {/* Primary CTA */}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleBookClick}
              className="px-5 py-2.5 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs sm:text-[13px] shadow-md shadow-blue-500/20 transition inline-flex items-center gap-2 active:scale-95 cursor-pointer"
            >
              <span>Book Shipment Now</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right Visual Artwork Column */}
        <div className="hidden lg:block lg:col-span-4 relative overflow-hidden bg-[#EFF6FF]">
          <img
            src="/promo-banner-art.jpg"
            alt="SecureKaro Express Courier Booking"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          {/* Soft light-surface left edge blend */}
          <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#F1F6FF] to-transparent" />

          <button
            type="button"
            onClick={handleDismiss}
            className="absolute top-4 right-4 z-20 w-7 h-7 rounded-lg bg-white/85 backdrop-blur-sm text-slate-500 hover:text-slate-900 hover:bg-white border border-slate-200/80 shadow-xs flex items-center justify-center transition cursor-pointer"
            title="Dismiss Banner"
            aria-label="Dismiss Banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
