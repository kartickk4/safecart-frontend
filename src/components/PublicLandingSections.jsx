import { useState } from 'react';
import {
  ArrowRight,
  Truck,
  Plane,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Scale,
  MapPin,
  Clock,
  Phone,
  Mail,
  MessageSquare,
  Package,
  Search,
  Building2,
} from 'lucide-react';

const SAMPLE_ROUTES = [
  {
    id: 'xpressbees',
    name: 'Xpressbees Surface',
    mode: 'Surface',
    etaDays: 4,
    etaLabel: '3–4 days',
    price: 37,
    tag: 'Cheapest',
  },
  {
    id: 'delhivery',
    name: 'Delhivery Express',
    mode: 'Surface Express',
    etaDays: 2,
    etaLabel: '1–2 days',
    price: 38,
    tag: 'Fastest',
  },
  {
    id: 'ekart',
    name: 'Ekart Logistics',
    mode: 'Surface',
    etaDays: 4,
    etaLabel: '3–4 days',
    price: 40,
    tag: null,
  },
  {
    id: 'shadowfax',
    name: 'Shadowfax',
    mode: 'Surface Express',
    etaDays: 3,
    etaLabel: '2–3 days',
    price: 47,
    tag: null,
  },
];

export default function PublicLandingSections({ onScrollToAuth, onOpenLegal, onOpenTrack }) {
  const [sortBy, setSortBy] = useState('price');
  const [actualKg, setActualKg] = useState(0.5);
  const [lengthCm, setLengthCm] = useState(20);
  const [widthCm, setWidthCm] = useState(15);
  const [heightCm, setHeightCm] = useState(10);
  const [trackInput, setTrackInput] = useState('');

  const volumetricKg = Number(((lengthCm * widthCm * heightCm) / 5000).toFixed(2));
  const chargeableKg = Math.max(actualKg, volumetricKg);
  const isVolumetric = volumetricKg > actualKg;

  const sortedSample = [...SAMPLE_ROUTES].sort((a, b) =>
    sortBy === 'price' ? a.price - b.price : a.etaDays - b.etaDays
  );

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
    <div className="w-full bg-[#F7F9FC] text-slate-900 border-t border-slate-200/80">
      {/* 1. Transparent Pricing Plans (directly visible to visitors & KYC reviewers) */}
      <section id="pricing" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#1E56E3]">
              Transparent Shipping Tariffs
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 leading-tight">
              Honest rates starting at <span className="text-[#1E56E3]">₹31 / 500g</span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              No monthly subscription fee, no hidden platform lock-in. Pay only when you book a shipment across India.
            </p>
          </div>
          <button
            type="button"
            onClick={onScrollToAuth}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-sm font-bold shadow-sm transition cursor-pointer self-start md:self-auto shrink-0"
          >
            <span>Start Shipping Free</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Surface Card */}
          <div className="bg-white rounded-3xl border-2 border-[#1E56E3]/25 p-6 shadow-xs flex flex-col justify-between gap-6">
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
          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs flex flex-col justify-between gap-6">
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
          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs flex flex-col justify-between gap-6">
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
      </section>

      {/* 2. Live Route Comparison Showcase (inspired by clarity, 100% original SecureKaro UI) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20">
        <div className="rounded-[2rem] bg-gradient-to-br from-[#0F1F4B] via-[#17399D] to-[#1E56E3] p-6 sm:p-10 lg:p-12 text-white shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-200">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Smart Courier Arbitrage</span>
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
              One dashboard, the <span className="text-emerald-300">lowest rate</span> automatically.
            </h2>
            <p className="text-sm sm:text-base text-blue-100/90 leading-relaxed">
              We compare Direct carrier accounts alongside top aggregators and automatically hide the pricier duplicate — so you always pick the best price or fastest ETA.
            </p>
            <div className="pt-2 flex flex-wrap gap-2 text-xs font-semibold text-blue-100">
              <span className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15">Delhivery Direct</span>
              <span className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15">Shadowfax Direct</span>
              <span className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15">NimbusPost</span>
              <span className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15">Shiprocket</span>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white text-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-1.5 text-sm sm:text-base font-black text-slate-900">
                  <MapPin className="w-4 h-4 text-[#1E56E3]" />
                  <span>Kolkata → Local Zone</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">0.5 kg · Prepaid · Illustrative local route (incl. GST)</p>
              </div>
              <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setSortBy('price')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    sortBy === 'price' ? 'bg-[#1E56E3] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Lowest Price
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('speed')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    sortBy === 'speed' ? 'bg-[#1E56E3] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Fastest
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {sortedSample.map((c, idx) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition ${
                    idx === 0
                      ? 'bg-blue-50/60 border-[#1E56E3]/35'
                      : 'bg-slate-50/60 border-slate-200/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <Package className="w-4 h-4 text-[#1E56E3]" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-slate-900 truncate">{c.name}</span>
                        {c.tag && (
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                            c.tag === 'Cheapest'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-blue-100 text-[#1E56E3]'
                          }`}>
                            {c.tag}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{c.mode} · {c.etaLabel}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-lg font-black text-slate-900 tabular-nums">₹{c.price}</span>
                    <span className="block text-[10px] font-semibold text-slate-400">incl. GST</span>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 text-center">
              Sample estimates only. Sign in to compare live pincode-by-pincode rates for your shipment.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Interactive Volumetric vs Actual Weight Estimator */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20">
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 lg:p-10 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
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
                Couriers bill whichever is higher between your parcel&apos;s dead weight and its box size (<span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">L × W × H ÷ 5000</span>).
              </p>
            </div>

            <div className="space-y-3.5">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-600">Actual Weight</span>
                  <span className="font-mono text-slate-900">{actualKg.toFixed(1)} kg</span>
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
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <span className="text-slate-500">{dim.label}</span>
                      <span className="font-mono text-slate-900">{dim.val}cm</span>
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

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="text-xs font-semibold text-slate-500">Dead Weight</span>
              <p className="text-2xl font-black text-slate-900 font-mono tabular-nums">{actualKg.toFixed(2)} kg</p>
              <span className="text-[11px] text-slate-400">On weighing scale</span>
            </div>
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="text-xs font-semibold text-slate-500">Volumetric Weight</span>
              <p className="text-2xl font-black text-slate-900 font-mono tabular-nums">{volumetricKg.toFixed(2)} kg</p>
              <span className="text-[11px] text-slate-400">{lengthCm}×{widthCm}×{heightCm} ÷ 5000</span>
            </div>
            <div className="p-5 rounded-2xl bg-blue-50 border-2 border-[#1E56E3]/30 space-y-1">
              <span className="text-xs font-bold text-[#1E56E3]">Billed Weight</span>
              <p className="text-2xl font-black text-[#1E56E3] font-mono tabular-nums">{chargeableKg.toFixed(2)} kg</p>
              <span className="text-[11px] font-semibold text-blue-700/80">
                {isVolumetric ? 'Volumetric applies' : 'Actual weight applies'}
              </span>
            </div>

            {/* 3 Core Features Row */}
            <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="p-4 rounded-2xl border border-slate-200/70 bg-white space-y-1">
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                <p className="text-xs font-black text-slate-900">Smart WhatsApp NDR</p>
                <p className="text-[11px] text-slate-500 leading-snug">Buyers reschedule failed attempts in 1 click to cut RTOs.</p>
              </div>
              <div className="p-4 rounded-2xl border border-slate-200/70 bg-white space-y-1">
                <ShieldCheck className="w-4 h-4 text-[#1E56E3]" />
                <p className="text-xs font-black text-slate-900">RTO Risk Predictor</p>
                <p className="text-[11px] text-slate-500 leading-snug">Flags suspicious COD orders &amp; pincodes before dispatch.</p>
              </div>
              <div className="p-4 rounded-2xl border border-slate-200/70 bg-white space-y-1">
                <Clock className="w-4 h-4 text-amber-600" />
                <p className="text-xs font-black text-slate-900">₹5 Off Every Rate</p>
                <p className="text-[11px] text-slate-500 leading-snug">Auto-applied discount plus up to ₹10 cashback per order.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Dark Navy Corporate Footer (Business Name, Trade Licence, Contact, Policies & Track) */}
      <footer className="w-full bg-[#071436] text-slate-300">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8">
            {/* Business Identity Column */}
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

            {/* Links Column */}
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

            {/* Contact Column */}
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
                Shipping Tariff: <strong className="text-white">From ₹31.00 / 500g</strong> (Surface) · ₹69.00 / 500g (Air) · Account: ₹0
              </p>
            </div>

            {/* Quick Track Column */}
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
                  className="px-3 py-2 rounded-lg bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold shrink-0 cursor-pointer transition"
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
