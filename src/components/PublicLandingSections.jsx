import { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  Truck,
  Plane,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Scale,
  Clock,
  Phone,
  Mail,
  MessageSquare,
  Search,
  Building2,
  Calculator,
} from 'lucide-react';
import RateCalculatorWidget from './RateCalculatorWidget';

function useScrollReveal() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return [ref, visible];
}

function RevealSection({ id, className = '', children }) {
  const [ref, visible] = useScrollReveal();
  return (
    <section
      id={id}
      ref={ref}
      className={`sk-reveal ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </section>
  );
}

export default function PublicLandingSections({ onScrollToAuth, onOpenLegal, onOpenTrack }) {
  const [actualKg, setActualKg] = useState(0.5);
  const [lengthCm, setLengthCm] = useState(20);
  const [widthCm, setWidthCm] = useState(15);
  const [heightCm, setHeightCm] = useState(10);
  const [trackInput, setTrackInput] = useState('');

  const volumetricKg = Number(((lengthCm * widthCm * heightCm) / 5000).toFixed(2));
  const chargeableKg = Math.max(actualKg, volumetricKg);
  const isVolumetric = volumetricKg > actualKg;
  const maxBar = Math.max(chargeableKg, 1);

  const handleTrackSubmit = (e) => {
    e.preventDefault();
    const cleaned = trackInput.trim();
    if (!cleaned) {
      onOpenTrack?.();
      return;
    }
    window.location.assign(`/track/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="w-full bg-[#F4F7FC] text-slate-900">
      {/* 1. LIVE Courier Rate Calculator */}
      <RevealSection id="rate-calculator" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-14 sm:pb-20 scroll-mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/80 text-[11px] font-extrabold uppercase tracking-wider text-[#1E56E3]">
              <Calculator className="w-3.5 h-3.5" />
              <span>Live Rate Calculator</span>
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 leading-tight">
              Check real shipping rates <span className="text-[#1E56E3]">before you ship</span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Enter any two Indian pincodes to compare live quotes across Delhivery Direct, Shadowfax Direct, NimbusPost &amp; Shiprocket — automatically deduplicated to the lowest rate.
            </p>
          </div>
          <button
            type="button"
            onClick={onScrollToAuth}
            className="btn-press inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-sm font-bold shadow-sm cursor-pointer self-start md:self-auto shrink-0"
          >
            <span>Book This Rate</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/85 shadow-[0_12px_40px_-18px_rgba(15,31,75,0.14)] overflow-hidden">
          <RateCalculatorWidget
            defaultPickup=""
            defaultDelivery="110001"
            variant="embedded"
            onGetStarted={onScrollToAuth}
          />
        </div>
      </RevealSection>

      {/* 2. Transparent Pricing Plans (always visible for sellers & KYC verification) */}
      <RevealSection id="pricing" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 sm:pb-20 scroll-mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#1E56E3]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Transparent Shipping Tariffs</span>
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 leading-tight">
              Starting at <span className="text-[#1E56E3]">₹31 / 500 gm</span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Zero monthly subscription. Pay only when you book a shipment across 29,000+ pincodes in India.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Surface Card */}
          <div className="shadow-card-hover bg-white rounded-3xl border-2 border-[#1E56E3]/25 p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center">
                  <Truck className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Most Popular
                </span>
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900">Surface Shipping</h3>
                <p className="text-xs text-slate-500 mt-1">Best for everyday B2C parcels &amp; heavier boxes</p>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-4xl font-black tracking-tight text-slate-900 tabular-nums">₹31</span>
                <span className="text-sm font-semibold text-slate-500">/ 500 gm</span>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-600">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>29,000+ Indian pincodes covered</span></li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>Delhivery, Shadowfax, Ekart, Xpressbees</span></li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>All-inclusive GST rate display</span></li>
              </ul>
            </div>
            <p className="text-[11px] font-medium text-slate-400 pt-3 border-t border-slate-100">
              Final charge depends on zone, weight &amp; COD selection.
            </p>
          </div>

          {/* Air Express Card */}
          <div className="shadow-card-hover bg-white rounded-3xl border border-slate-200/90 p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Plane className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                  Fast Delivery
                </span>
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900">Air Express</h3>
                <p className="text-xs text-slate-500 mt-1">Priority inter-city delivery for urgent orders</p>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-4xl font-black tracking-tight text-slate-900 tabular-nums">₹69</span>
                <span className="text-sm font-semibold text-slate-500">/ 500 gm</span>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-600">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" /><span>Faster metro-to-metro transit (1–3 days)</span></li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" /><span>Live AWB tracking &amp; scan webhooks</span></li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" /><span>Automatic WhatsApp delivery alerts</span></li>
              </ul>
            </div>
            <p className="text-[11px] font-medium text-slate-400 pt-3 border-t border-slate-100">
              Air Express availability depends on origin &amp; destination lane.
            </p>
          </div>

          {/* Platform Account Card */}
          <div className="shadow-card-hover bg-white rounded-3xl border border-slate-200/90 p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                  Free Forever
                </span>
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900">Platform Account</h3>
                <p className="text-xs text-slate-500 mt-1">Full shipping dashboard with zero fixed cost</p>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-4xl font-black tracking-tight text-slate-900 tabular-nums">₹0</span>
                <span className="text-sm font-semibold text-slate-500">/ month</span>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-600">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>₹5 off every eligible live shipping rate</span></li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>Smart NDR recovery via WhatsApp</span></li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>RTO Risk Predictor before dispatch</span></li>
              </ul>
            </div>
            <p className="text-[11px] font-medium text-slate-400 pt-3 border-t border-slate-100">
              Closed shipping wallet funds used only for bookings on securekaro.in.
            </p>
          </div>
        </div>
      </RevealSection>

      {/* 3. Interactive Volumetric vs Actual Weight Estimator */}
      <RevealSection id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-24 scroll-mt-24">
        <div className="bg-white rounded-3xl border border-slate-200/85 p-6 sm:p-8 lg:p-10 shadow-[0_12px_40px_-20px_rgba(15,31,75,0.12)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#1E56E3]">
                <Scale className="w-3.5 h-3.5" />
                <span>How Charges Work</span>
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-1.5">
                Actual vs Volumetric Weight
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Couriers bill whichever is higher between your parcel&apos;s dead weight and box size (<span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">L × W × H ÷ 5000</span>).
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <span className="text-slate-600">Actual Weight</span>
                  <span className="font-mono text-slate-900 tabular-nums">{actualKg.toFixed(1)} kg</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="10"
                  step="0.5"
                  value={actualKg}
                  onChange={(e) => setActualKg(Number(e.target.value))}
                  className="w-full accent-[#1E56E3] cursor-pointer"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Length', val: lengthCm, set: setLengthCm, max: 80 },
                  { label: 'Width', val: widthCm, set: setWidthCm, max: 60 },
                  { label: 'Height', val: heightCm, set: setHeightCm, max: 60 },
                ].map((dim) => (
                  <div key={dim.label}>
                    <div className="flex justify-between text-[11px] font-bold mb-1.5">
                      <span className="text-slate-500">{dim.label}</span>
                      <span className="font-mono text-slate-900 tabular-nums">{dim.val}cm</span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max={dim.max}
                      step="1"
                      value={dim.val}
                      onChange={(e) => dim.set(Number(e.target.value))}
                      className="w-full accent-[#1E56E3] cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                <span className="text-xs font-semibold text-slate-500">Dead Weight</span>
                <p className="text-2xl font-black text-slate-900 font-mono tabular-nums">{actualKg.toFixed(2)} kg</p>
                <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-slate-500 sk-scale-bar"
                    style={{ transform: `scaleX(${Math.min(1, actualKg / maxBar)})` }}
                  />
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                <span className="text-xs font-semibold text-slate-500">Volumetric</span>
                <p className="text-2xl font-black text-slate-900 font-mono tabular-nums">{volumetricKg.toFixed(2)} kg</p>
                <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-500 sk-scale-bar"
                    style={{ transform: `scaleX(${Math.min(1, volumetricKg / maxBar)})` }}
                  />
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-blue-50 border-2 border-[#1E56E3]/30 space-y-2">
                <span className="text-xs font-bold text-[#1E56E3]">Billed Weight</span>
                <p className="text-2xl font-black text-[#1E56E3] font-mono tabular-nums">{chargeableKg.toFixed(2)} kg</p>
                <span className="block text-[11px] font-semibold text-blue-700/80">
                  {isVolumetric ? 'Volumetric applies' : 'Actual weight applies'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="shadow-card-hover p-4 rounded-2xl border border-slate-200/75 bg-white space-y-1.5">
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                <p className="text-xs font-black text-slate-900">Smart WhatsApp NDR</p>
                <p className="text-[11px] text-slate-500 leading-snug">Buyers reschedule failed attempts in 1 click to cut RTOs.</p>
              </div>
              <div className="shadow-card-hover p-4 rounded-2xl border border-slate-200/75 bg-white space-y-1.5">
                <ShieldCheck className="w-4 h-4 text-[#1E56E3]" />
                <p className="text-xs font-black text-slate-900">RTO Risk Predictor</p>
                <p className="text-[11px] text-slate-500 leading-snug">Flags suspicious COD orders &amp; pincodes before dispatch.</p>
              </div>
              <div className="shadow-card-hover p-4 rounded-2xl border border-slate-200/75 bg-white space-y-1.5">
                <Clock className="w-4 h-4 text-amber-600" />
                <p className="text-xs font-black text-slate-900">₹5 Off Every Rate</p>
                <p className="text-[11px] text-slate-500 leading-snug">Auto-applied discount plus up to ₹10 cashback per order.</p>
              </div>
            </div>
          </div>
        </div>
      </RevealSection>

      {/* 4. Dark Navy Corporate Footer */}
      <footer className="w-full bg-[#071436] text-slate-300">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo.jpg"
                  alt="SecureKaro Logistics"
                  className="w-9 h-9 rounded-xl object-cover bg-white border border-white/20"
                />
                <span className="text-lg font-black text-white tracking-tight">SecureKaro Logistics</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                B2C Logistics Aggregator &amp; Courier Shipping Platform enabling sellers to compare live rates, generate AWB labels, manage NDR via WhatsApp, and track parcels across India.
              </p>
              <div className="pt-1 space-y-1 text-xs">
                <p className="flex items-center gap-2 text-slate-200 font-semibold">
                  <Building2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>Registered Business: SecureKaro Logistics</span>
                </p>
                <p className="text-[11px] font-mono text-slate-400 pl-5">
                  Trade Licence: 0917P453826577951
                </p>
                <p className="text-[11px] text-slate-400 pl-5">
                  Kolkata, West Bengal, India
                </p>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">Company &amp; Legal</h3>
              <ul className="space-y-2 text-xs">
                <li><button type="button" onClick={() => onOpenLegal?.('contact')} className="hover:text-white transition cursor-pointer">Contact Us</button></li>
                <li><button type="button" onClick={() => onOpenLegal?.('terms')} className="hover:text-white transition cursor-pointer">Terms &amp; Conditions</button></li>
                <li><button type="button" onClick={() => onOpenLegal?.('privacy')} className="hover:text-white transition cursor-pointer">Privacy Policy</button></li>
                <li><button type="button" onClick={() => onOpenLegal?.('shipping')} className="hover:text-white transition cursor-pointer">Shipping Policy</button></li>
                <li><button type="button" onClick={() => onOpenLegal?.('refunds')} className="hover:text-white transition cursor-pointer">Refund &amp; Cancellation</button></li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">Business Contact</h3>
              <ul className="space-y-2.5 text-xs">
                <li>
                  <a href="tel:+917044255626" className="inline-flex items-center gap-2 text-slate-200 hover:text-white font-semibold font-mono">
                    <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>+91 7044255626</span>
                  </a>
                </li>
                <li>
                  <a href="mailto:logistic@securekaro.in" className="inline-flex items-center gap-2 text-slate-200 hover:text-white font-semibold font-mono">
                    <Mail className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span>logistic@securekaro.in</span>
                  </a>
                </li>
                <li>
                  <a href="mailto:support@securekaro.in" className="inline-flex items-center gap-2 text-slate-400 hover:text-white font-mono">
                    <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span>support@securekaro.in</span>
                  </a>
                </li>
              </ul>
              <p className="text-[11px] text-slate-400 pt-1">
                Shipping Tariff: <strong className="text-white">From ₹31.00 / 500 gm</strong> (Surface) · ₹69.00 / 500 gm (Air) · Account: ₹0
              </p>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">Track Your Parcel</h3>
              <form onSubmit={handleTrackSubmit} className="flex items-center bg-white rounded-xl p-1 gap-1">
                <Search className="w-4 h-4 text-slate-400 ml-2 shrink-0" />
                <input
                  type="text"
                  value={trackInput}
                  onChange={(e) => setTrackInput(e.target.value)}
                  placeholder="Enter AWB or Order ID"
                  className="w-full px-1.5 py-2 text-xs text-slate-900 bg-transparent outline-none"
                />
                <button
                  type="submit"
                  className="btn-press px-3 py-2 rounded-lg bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  Track
                </button>
              </form>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Closed Shipping Wallet: Funds added via PhonePe are used exclusively for booking courier shipments on securekaro.in.
              </p>
            </div>
          </div>

          <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="text-2xl sm:text-4xl font-black tracking-tight text-white/15 select-none">
              SecureKaro Logistics
            </span>
            <p className="text-[11px] text-slate-400">
              © {new Date().getFullYear()} SecureKaro Logistics. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
