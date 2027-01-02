import { memo, useState, useEffect, useRef } from 'react';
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

const PublicLandingSections = memo(function PublicLandingSections({ onScrollToAuth, onOpenLegal, onOpenTrack }) {
  const [actualKg, setActualKg] = useState(0.5);
  const [lengthCm, setLengthCm] = useState(20);
  const [widthCm, setWidthCm] = useState(15);
  const [heightCm, setHeightCm] = useState(10);
  const [trackInput, setTrackInput] = useState('');

  const volumetricKg = Number(((lengthCm * widthCm * heightCm) / 5000).toFixed(2));
  const chargeableKg = Math.max(actualKg, volumetricKg);
  const isVolumetric = volumetricKg > actualKg;
  const maxBar = Math.max(chargeableKg, 1);
  const weightDiff = Math.abs(volumetricKg - actualKg).toFixed(2);
  // Visual box scale factors (generous proportions so box fills the blueprint stage)
  const boxL = Math.round(80 + (lengthCm / 80) * 86);
  const boxW = Math.round(66 + (widthCm / 60) * 72);
  const boxH = Math.round(46 + (heightCm / 60) * 76);
  const PARCEL_PRESETS = [
    { label: 'Apparel', kg: 0.5, l: 25, w: 18, h: 6 },
    { label: 'Shoebox', kg: 0.8, l: 32, w: 22, h: 12 },
    { label: 'Books', kg: 2.5, l: 24, w: 16, h: 10 },
    { label: 'Appliance', kg: 2.0, l: 42, w: 34, h: 28 },
  ];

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
      {/* 0. Clear Intro & Dual-Audience Overview */}
      <RevealSection id="overview" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="shadow-card-hover bg-white rounded-3xl border border-slate-200/85 p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200/80 text-[11px] font-extrabold uppercase tracking-wider text-[#1E56E3]">
                For Individual Customers
              </span>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                Send Parcels Across India
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Calculate shipping charges using pickup and destination PIN codes, weight, and parcel dimensions (L × W × H ÷ 5000). Compare available courier options, book a doorstep pickup, and track your parcel from pickup to delivery — with ₹0 monthly fee.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={onScrollToAuth}
                className="btn-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                <span>Book a Parcel</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <a
                href="#rate-calculator"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F4F7FC] hover:bg-blue-50 border border-slate-200 text-slate-800 text-xs sm:text-sm font-bold"
              >
                <span>Calculate Rates</span>
              </a>
            </div>
          </div>

          <div className="shadow-card-hover bg-white rounded-3xl border border-slate-200/85 p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                For Online Sellers &amp; Businesses
              </span>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                Courier Shipping Solutions for Online Sellers
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Built for Instagram sellers, WhatsApp shops, D2C brands, and e-commerce businesses shipping through Delhivery Direct, Shadowfax Direct, Shiprocket, and NimbusPost integrations.
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 pt-1">
                <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>Compare live courier rates</span></li>
                <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>Generate AWB shipping labels</span></li>
                <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>Track parcels in real time</span></li>
                <li className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>Eligible COD &amp; return shipments</span></li>
                <li className="flex items-center gap-1.5 sm:col-span-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>WhatsApp delivery notifications, where supported</span></li>
              </ul>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={onScrollToAuth}
                className="btn-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                <span>Seller Registration</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <a
                href="/pricing"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F4F7FC] hover:bg-blue-50 border border-slate-200 text-slate-800 text-xs sm:text-sm font-bold"
              >
                <span>View Pricing</span>
              </a>
            </div>
          </div>
        </div>
      </RevealSection>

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
              Starting at <span className="text-[#1E56E3]">₹32 / 500 gm</span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Local (Zone A, first 500 gm) starting rate. Zero monthly subscription — pay only when you book across 19,000+ pincodes in India.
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
                <span className="text-4xl font-black tracking-tight text-slate-900 tabular-nums">₹32</span>
                <span className="text-sm font-semibold text-slate-500">local / 500 gm</span>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-600">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>19,000+ Indian pincodes covered</span></li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>Delhivery, Shadowfax, Ekart, Xpressbees</span></li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>Live multi-carrier rate comparison</span></li>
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
                <span className="text-4xl font-black tracking-tight text-slate-900 tabular-nums">₹55–69</span>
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

        {/* Full Transparent Tariff & Fee Schedule (INR) */}
        <div className="mt-6 bg-white rounded-3xl border border-slate-200/85 shadow-[0_12px_36px_-20px_rgba(15,31,75,0.12)] overflow-hidden">
          <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-slate-900">Complete Tariff &amp; Fee Schedule (INR ₹)</h3>
              <p className="text-xs text-slate-500">Exact chargeable services &amp; wallet top-up limits on SecureKaro Logistics</p>
            </div>
            <a
              href="/pricing"
              onClick={(e) => { e.preventDefault(); onOpenLegal?.('services'); }}
              className="text-xs font-extrabold text-[#1E56E3] hover:underline whitespace-nowrap"
            >
              Open Full Pricing Page →
            </a>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-white border-b border-slate-100 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Service / Item</th>
                  <th className="px-6 py-3">Rate / Range (INR)</th>
                  <th className="px-6 py-3">Billing Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <td className="px-6 py-3.5 font-bold text-slate-900">Local Shipping (Zone A, first 500 gm)</td>
                  <td className="px-6 py-3.5 font-mono font-extrabold text-[#1E56E3] tabular-nums">From ₹32.00</td>
                  <td className="px-6 py-3.5 text-slate-500">Local Zone A only · live carrier rate at checkout</td>
                </tr>
                <tr>
                  <td className="px-6 py-3.5 font-bold text-slate-900">Air Express (Forward, first 500 gm)</td>
                  <td className="px-6 py-3.5 font-mono font-extrabold text-slate-900 tabular-nums">₹55 – ₹69</td>
                  <td className="px-6 py-3.5 text-slate-500">Varies by zone (A–E) &amp; carrier · live quote at checkout</td>
                </tr>
                <tr>
                  <td className="px-6 py-3.5 font-bold text-slate-900">RTO (Return to Origin)</td>
                  <td className="px-6 py-3.5 font-mono font-extrabold text-slate-900">Per carrier tariff</td>
                  <td className="px-6 py-3.5 text-slate-500">Charged per carrier tariff if delivery fails / refused</td>
                </tr>
                <tr>
                  <td className="px-6 py-3.5 font-bold text-slate-900">Reverse Pickup / Return Shipping</td>
                  <td className="px-6 py-3.5 font-mono font-extrabold text-slate-900">Live carrier quote</td>
                  <td className="px-6 py-3.5 text-slate-500">Doorstep QC return to seller warehouse</td>
                </tr>
                <tr>
                  <td className="px-6 py-3.5 font-bold text-slate-900">COD Handling Fee</td>
                  <td className="px-6 py-3.5 font-mono font-extrabold text-slate-900">Varies by carrier</td>
                  <td className="px-6 py-3.5 text-slate-500">₹0 on Shadowfax 360 · live fee shown before booking</td>
                </tr>
                <tr>
                  <td className="px-6 py-3.5 font-bold text-slate-900">Closed Shipping Wallet Top-Up</td>
                  <td className="px-6 py-3.5 font-mono font-extrabold text-emerald-700 tabular-nums">₹200 – ₹1,00,000</td>
                  <td className="px-6 py-3.5 text-slate-500">UPI / Cards / NetBanking via Cashfree</td>
                </tr>
                <tr>
                  <td className="px-6 py-3.5 font-bold text-slate-900">Platform Account Subscription</td>
                  <td className="px-6 py-3.5 font-mono font-extrabold text-emerald-700 tabular-nums">₹0.00 / month</td>
                  <td className="px-6 py-3.5 text-slate-500">Zero setup or monthly platform fee</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Standard Shipping Zones (A–E) Reference Strip + Weight Rounding Note */}
          <div className="px-6 py-4 bg-slate-50/60 border-t border-slate-100 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                Standard Shipping Zones (A–E)
              </p>
              <p className="text-[11px] text-slate-500">
                Rates are fetched live from courier partners based on route &amp; zone.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {[
                { zone: 'Zone A', desc: 'Within City (Local)' },
                { zone: 'Zone B', desc: 'Within State / Regional' },
                { zone: 'Zone C', desc: 'Metro to Metro' },
                { zone: 'Zone D', desc: 'Rest of India' },
                { zone: 'Zone E', desc: 'Special / NE / J&K' },
              ].map((item) => (
                <div
                  key={item.zone}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200/80"
                >
                  <span className="block text-[11px] font-black text-[#1E56E3]">{item.zone}</span>
                  <span className="block text-[11px] text-slate-600 leading-snug">{item.desc}</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              <strong className="text-slate-700">Billing Rule:</strong> Shipments are billed on actual or volumetric weight (<span className="font-mono">L × W × H ÷ 5000</span>), whichever is higher, rounded up to the nearest <strong className="text-slate-700">500 gm slab</strong>. Final live carrier freight is shown before booking — zero hidden platform fees.
            </p>
          </div>
        </div>
      </RevealSection>

      {/* 3. Interactive 3D Isometric Parcel Lab (Actual vs Volumetric Weight) */}
      <RevealSection id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-24 scroll-mt-24 space-y-5">
        <div className="sk-card-accent bg-white rounded-3xl border border-slate-200/85 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.16)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Live 3D Isometric Parcel Visualizer Stage */}
          <div className={`lg:col-span-5 relative overflow-hidden p-6 sm:p-8 text-white flex flex-col justify-between gap-6 transition-colors duration-300 ${
            isVolumetric
              ? 'bg-gradient-to-br from-[#191B36] via-[#1B244D] to-[#4A2F0F]'
              : 'bg-gradient-to-br from-[#0B1733] via-[#10234E] to-[#17398A]'
          }`}>
            <div aria-hidden="true" className="sk-blueprint-grid pointer-events-none absolute inset-0 opacity-60" />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -top-16 -right-12 w-52 h-52 rounded-full blur-3xl transition-colors duration-300 ${
                isVolumetric ? 'bg-amber-400/20' : 'bg-blue-400/20'
              }`}
            />

            {/* Top Preset Strip */}
            <div className="relative z-10 flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-blue-200">
                <Scale className="w-3.5 h-3.5" />
                Live Parcel Lab
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                {PARCEL_PRESETS.map((preset) => {
                  const active = actualKg === preset.kg && lengthCm === preset.l && widthCm === preset.w && heightCm === preset.h;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setActualKg(preset.kg);
                        setLengthCm(preset.l);
                        setWidthCm(preset.w);
                        setHeightCm(preset.h);
                      }}
                      className={`press-spring px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-slate-900 border-white shadow-sm'
                          : 'bg-white/10 text-blue-100 border-white/15 hover:bg-white/20'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Isometric 3D Box */}
            <div className="relative z-10 h-64 sm:h-72 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="relative w-full h-full flex items-center justify-center"
              >
                {/* Ground shadow */}
                <div
                  className={`absolute bottom-4 rounded-full blur-2xl transition-[width,opacity,background-color] duration-300 ${
                    isVolumetric ? 'bg-amber-500/40' : 'bg-sky-400/35'
                  }`}
                  style={{ width: `${Math.max(140, Math.min(280, (boxL + boxW) * 0.95))}px`, height: '30px' }}
                />

                {/* Isometric SVG Box that morphs smoothly with L/W/H */}
                <svg
                  viewBox="0 0 300 230"
                  className="w-full max-w-[360px] h-full overflow-visible drop-shadow-[0_18px_32px_rgba(0,0,0,0.42)]"
                >
                  {(() => {
                    const cx = 148;
                    const cy = 140 + (boxH * 0.22);
                    const lx = boxL * 0.72;
                    const ly = boxL * 0.36;
                    const wx = boxW * 0.72;
                    const wy = boxW * 0.36;
                    const h = boxH * 0.9;

                    const bCenter = `${cx},${cy}`;
                    const bLeft = `${cx - lx},${cy - ly}`;
                    const bRight = `${cx + wx},${cy - wy}`;

                    const tCenter = `${cx},${cy - h}`;
                    const tLeft = `${cx - lx},${cy - ly - h}`;
                    const tRight = `${cx + wx},${cy - wy - h}`;
                    const tBack = `${cx - lx + wx},${cy - ly - wy - h}`;

                    const topFill = isVolumetric ? '#FBBF24' : '#38BDF8';
                    const leftFill = isVolumetric ? '#D97706' : '#1E56E3';
                    const rightFill = isVolumetric ? '#B45309' : '#153BA3';

                    return (
                      <g>
                        {/* Left face */}
                        <polygon
                          points={`${bLeft} ${bCenter} ${tCenter} ${tLeft}`}
                          fill={leftFill}
                          stroke="rgba(255,255,255,0.22)"
                          strokeWidth="1.2"
                        />
                        {/* Right face */}
                        <polygon
                          points={`${bCenter} ${bRight} ${tRight} ${tCenter}`}
                          fill={rightFill}
                          stroke="rgba(255,255,255,0.18)"
                          strokeWidth="1.2"
                        />
                        {/* Top face */}
                        <polygon
                          points={`${tLeft} ${tBack} ${tRight} ${tCenter}`}
                          fill={topFill}
                          stroke="rgba(255,255,255,0.38)"
                          strokeWidth="1.2"
                        />
                        {/* Packing tape stripe across top */}
                        <line
                          x1={(cx - lx + cx - lx + wx) / 2}
                          y1={(cy - ly - h + cy - ly - wy - h) / 2}
                          x2={(cx + wx + cx) / 2}
                          y2={(cy - wy - h + cy - h) / 2}
                          stroke="rgba(255,255,255,0.58)"
                          strokeWidth="7"
                          strokeLinecap="round"
                        />
                        {/* Shipping label sticker on right face */}
                        <polygon
                          points={`${cx + wx * 0.22},${cy - wy * 0.22 - h * 0.62} ${cx + wx * 0.62},${cy - wy * 0.62 - h * 0.62} ${cx + wx * 0.62},${cy - wy * 0.62 - h * 0.22} ${cx + wx * 0.22},${cy - wy * 0.22 - h * 0.22}`}
                          fill="rgba(255,255,255,0.88)"
                          rx="2"
                        />
                        {/* Floating L, W, H tags */}
                        <text x={cx - lx * 0.58 - 8} y={cy - ly * 0.4 + 22} fill="rgba(255,255,255,0.95)" fontSize="11.5" fontWeight="800" textAnchor="end">
                          L {lengthCm} cm
                        </text>
                        <text x={cx + wx * 0.58 + 8} y={cy - wy * 0.4 + 22} fill="rgba(255,255,255,0.95)" fontSize="11.5" fontWeight="800" textAnchor="start">
                          W {widthCm} cm
                        </text>
                        <text x={cx + wx + 12} y={cy - wy - h * 0.5 + 4} fill="rgba(255,255,255,0.95)" fontSize="11.5" fontWeight="800" textAnchor="start">
                          H {heightCm} cm
                        </text>
                      </g>
                    );
                  })()}
                </svg>
              </div>
            </div>

            {/* Bottom Live Billed Weight Readout */}
            <div className="relative z-10 p-3.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-100/80 block">
                  Courier Bills On
                </span>
                <span
                  key={chargeableKg}
                  className="sk-weight-pop inline-block text-2xl font-black text-white font-mono tabular-nums leading-tight"
                >
                  {chargeableKg.toFixed(2)} kg
                </span>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                isVolumetric
                  ? 'bg-amber-400/20 text-amber-200 border-amber-300/35'
                  : 'bg-emerald-400/20 text-emerald-200 border-emerald-300/35'
              }`}>
                {isVolumetric ? `Vol. +${weightDiff} kg` : 'Actual Wins'}
              </span>
            </div>
          </div>

          {/* Right: Sliders & Side-by-Side Comparison Deck */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#1E56E3]">
                    <Scale className="w-3.5 h-3.5" />
                    How Charges Work
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-1">
                    Actual vs Volumetric Weight
                  </h2>
                </div>
                <span className="font-mono text-[11px] font-bold bg-[#F4F7FC] border border-slate-200/80 text-slate-600 px-2.5 py-1 rounded-lg">
                  L × W × H ÷ 5000
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Drag any slider or tap a preset box on the left — couriers automatically bill whichever weight is higher.
              </p>
            </div>

            {/* Styled Interactive Sliders */}
            <div className="space-y-4 p-4 sm:p-5 rounded-2xl bg-[#F4F7FC] border border-slate-200/75">
              <div>
                <div className="flex justify-between text-xs font-bold mb-2">
                  <span className="text-slate-700">Actual Dead Weight</span>
                  <span className="font-mono font-extrabold text-[#1E56E3] tabular-nums bg-white px-2 py-0.5 rounded-md border border-slate-200/70">
                    {actualKg.toFixed(1)} kg
                  </span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="10"
                  step="0.5"
                  value={actualKg}
                  onChange={(e) => setActualKg(Number(e.target.value))}
                  aria-label="Actual weight in kilograms"
                  className="sk-range w-full"
                  style={{
                    background: `linear-gradient(to right, #1E56E3 ${((actualKg - 0.5) / 9.5) * 100}%, #CBD5E1 ${((actualKg - 0.5) / 9.5) * 100}%)`
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                {[
                  { label: 'Length', val: lengthCm, set: setLengthCm, max: 80 },
                  { label: 'Width', val: widthCm, set: setWidthCm, max: 60 },
                  { label: 'Height', val: heightCm, set: setHeightCm, max: 60 },
                ].map((dim) => {
                  const pct = ((dim.val - 5) / (dim.max - 5)) * 100;
                  return (
                    <div key={dim.label}>
                      <div className="flex justify-between text-[11px] font-bold mb-2">
                        <span className="text-slate-600">{dim.label}</span>
                        <span className="font-mono font-bold text-slate-900 tabular-nums">{dim.val} cm</span>
                      </div>
                      <input
                        type="range"
                        min="5"
                        max={dim.max}
                        step="1"
                        value={dim.val}
                        onChange={(e) => dim.set(Number(e.target.value))}
                        aria-label={`${dim.label} in centimeters`}
                        className="sk-range w-full"
                        style={{
                          background: `linear-gradient(to right, ${isVolumetric ? '#F59E0B' : '#0EA5E9'} ${pct}%, #CBD5E1 ${pct}%)`
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Tug-of-War Metric Comparison Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className={`p-4 rounded-2xl border transition-colors duration-200 space-y-2 ${
                !isVolumetric
                  ? 'bg-blue-50/70 border-[#1E56E3]/35'
                  : 'bg-slate-50/80 border-slate-200/80'
              }`}>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Dead Weight</span>
                <p className="text-2xl font-black text-slate-900 font-mono tabular-nums">{actualKg.toFixed(2)} kg</p>
                <div className="h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1E56E3] origin-left transition-transform duration-300"
                    style={{
                      transform: `scaleX(${Math.min(1, actualKg / maxBar)})`,
                      transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)'
                    }}
                  />
                </div>
              </div>

              <div className={`p-4 rounded-2xl border transition-colors duration-200 space-y-2 ${
                isVolumetric
                  ? 'bg-amber-50/80 border-amber-300/80'
                  : 'bg-slate-50/80 border-slate-200/80'
              }`}>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Volumetric</span>
                <p className="text-2xl font-black text-slate-900 font-mono tabular-nums">{volumetricKg.toFixed(2)} kg</p>
                <div className="h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                  <div
                    className={`h-full rounded-full origin-left transition-transform duration-300 ${
                      isVolumetric ? 'bg-amber-500' : 'bg-sky-500'
                    }`}
                    style={{
                      transform: `scaleX(${Math.min(1, volumetricKg / maxBar)})`,
                      transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)'
                    }}
                  />
                </div>
              </div>

              <div className={`p-4 rounded-2xl border-2 transition-colors duration-200 space-y-1.5 ${
                isVolumetric
                  ? 'bg-amber-50 border-amber-400/60'
                  : 'bg-blue-50 border-[#1E56E3]/40'
              }`}>
                <span className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  isVolumetric ? 'text-amber-700' : 'text-[#1E56E3]'
                }`}>
                  Billed Weight
                </span>
                <p
                  key={`billed-${chargeableKg}`}
                  className={`sk-weight-pop text-2xl font-black font-mono tabular-nums ${
                    isVolumetric ? 'text-amber-700' : 'text-[#1E56E3]'
                  }`}
                >
                  {chargeableKg.toFixed(2)} kg
                </p>
                <span className={`block text-[11px] font-bold ${
                  isVolumetric ? 'text-amber-700/85' : 'text-blue-700/85'
                }`}>
                  {isVolumetric ? 'Volumetric applies' : 'Actual weight applies'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Clean 3-Column Protection & Savings Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="shadow-card-hover p-5 rounded-2xl border border-slate-200/80 bg-white flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center shrink-0">
              <MessageSquare className="w-4.5 h-4.5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900">Smart WhatsApp NDR</p>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">Buyers reschedule failed attempts in 1 click to cut RTO losses.</p>
            </div>
          </div>

          <div className="shadow-card-hover p-5 rounded-2xl border border-slate-200/80 bg-white flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200/70 text-[#1E56E3] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4.5 h-4.5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900">RTO Risk Predictor</p>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">Flags suspicious COD orders &amp; pincodes before dispatch.</p>
            </div>
          </div>

          <div className="shadow-card-hover p-5 rounded-2xl border border-slate-200/80 bg-white flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-4.5 h-4.5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900">₹5 Off Every Rate</p>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">Auto-applied ₹5 discount on every live shipping rate.</p>
            </div>
          </div>
        </div>

        {/* Store Channel Integrations Showcase (Shopify & WooCommerce) */}
        <div className="mt-6 p-5 sm:p-6 rounded-3xl border border-slate-200/90 bg-white shadow-card-hover flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                ₹0 Extra Cost
              </span>
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Store Channel Sync
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              Connect Shopify &amp; WooCommerce in Minutes
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              Automatically fetch open orders, order dates, customer addresses, item weights &amp; COD/Prepaid status straight into SecureKaro. Click <strong>Ship Now</strong> to book and push the AWB tracking link back to your store.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border border-slate-200/90 bg-slate-50/70">
              <svg viewBox="0 0 256 292" className="w-6 h-6 shrink-0" aria-label="Shopify" role="img">
                <path fill="#95BF47" d="M223.774 57.34c-.201-1.46-1.48-2.268-2.537-2.357-1.055-.088-23.383-1.743-23.383-1.743s-15.507-15.395-17.209-17.099c-1.703-1.703-5.029-1.185-6.32-.805-.19.056-3.388 1.043-8.678 2.68-5.18-14.906-14.322-28.604-30.405-28.604-.444 0-.901.018-1.358.044C129.31 3.407 123.644.779 118.75.779c-37.465 0-55.364 46.835-60.976 70.635-14.558 4.511-24.9 7.718-26.221 8.133-8.126 2.549-8.383 2.805-9.45 10.462C21.3 95.806.038 260.235.038 260.235l165.678 31.042 89.77-19.42S223.973 58.8 223.775 57.34zM156.49 40.848l-14.019 4.339c.005-.988.01-1.96.01-3.023 0-9.264-1.286-16.723-3.349-22.636 8.287 1.04 13.806 10.469 17.358 21.32zm-27.638-19.483c2.304 5.773 3.802 14.058 3.802 25.238 0 .572-.005 1.095-.01 1.624-9.117 2.824-19.024 5.89-28.953 8.966 5.575-21.516 16.025-31.908 25.161-35.828zm-11.131-10.537c1.617 0 3.246.549 4.805 1.622-12.007 5.65-24.877 19.88-30.312 48.297l-22.886 7.088C75.694 46.16 90.81 10.828 117.72 10.828z" />
                <path fill="#5E8E3E" d="M221.237 54.983c-1.055-.088-23.383-1.743-23.383-1.743s-15.507-15.395-17.209-17.099c-.637-.634-1.496-.959-2.394-1.099l-12.527 256.233 89.762-19.418S223.972 58.8 223.774 57.34c-.201-1.46-1.48-2.268-2.537-2.357" />
                <path fill="#FFFFFF" d="M135.242 104.585l-11.069 32.926s-9.698-5.176-21.586-5.176c-17.428 0-18.305 10.937-18.305 13.693 0 15.038 39.2 20.8 39.2 56.024 0 27.713-17.577 45.558-41.277 45.558-28.44 0-42.984-17.7-42.984-17.7l7.615-25.16s14.95 12.835 27.565 12.835c8.243 0 11.596-6.49 11.596-11.232 0-19.616-32.16-20.491-32.16-52.724 0-27.129 19.472-53.382 58.778-53.382 15.145 0 22.627 4.338 22.627 4.338" />
              </svg>
              <div className="leading-tight">
                <span className="block text-xs font-extrabold text-slate-900">Shopify</span>
                <span className="block text-[10px] text-slate-500">OAuth &amp; Webhooks</span>
              </div>
            </div>
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border border-slate-200/90 bg-slate-50/70">
              <svg viewBox="0 0 64 40" className="w-9 h-6 shrink-0" aria-label="WooCommerce" role="img">
                <rect x="0" y="0" width="64" height="32" rx="7" fill="#7F54B3" />
                <path fill="#7F54B3" d="M37 32 L45 32 L45 39 Z" />
                <text x="32" y="22" textAnchor="middle" fill="#FFFFFF" fontFamily="system-ui, -apple-system, Segoe UI, sans-serif" fontWeight="900" fontSize="18" letterSpacing="-0.5">woo</text>
              </svg>
              <div className="leading-tight">
                <span className="block text-xs font-extrabold text-slate-900">WooCommerce</span>
                <span className="block text-[10px] text-slate-500">REST API Sync</span>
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
                <li><a href="/about" className="hover:text-white transition">About SecureKaro</a></li>
                <li><a href="/pricing" className="hover:text-white transition">Pricing &amp; Tariffs</a></li>
                <li><a href="/track" className="hover:text-white transition">Track Parcel</a></li>
                <li><a href="/contact" onClick={(e) => { if (onOpenLegal) { e.preventDefault(); onOpenLegal('contact'); } }} className="hover:text-white transition">Contact Us</a></li>
                <li><a href="/shipping" onClick={(e) => { if (onOpenLegal) { e.preventDefault(); onOpenLegal('shipping'); } }} className="hover:text-white transition">Shipping Policy</a></li>
                <li><a href="/refund" onClick={(e) => { if (onOpenLegal) { e.preventDefault(); onOpenLegal('refunds'); } }} className="hover:text-white transition">Refund &amp; Cancellation</a></li>
                <li><a href="/terms" onClick={(e) => { if (onOpenLegal) { e.preventDefault(); onOpenLegal('terms'); } }} className="hover:text-white transition">Terms &amp; Conditions</a></li>
                <li><a href="/privacy" onClick={(e) => { if (onOpenLegal) { e.preventDefault(); onOpenLegal('privacy'); } }} className="hover:text-white transition">Privacy Policy</a></li>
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
                Shipping Tariff: <strong className="text-white">From ₹32.00 (local Zone A, 500 gm)</strong> · Outstation: live carrier quote · Account: ₹0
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
                  aria-label="Enter AWB or Order ID to track parcel"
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
                Closed Shipping Wallet: Funds added via Cashfree are used exclusively for booking courier shipments on securekaro.in.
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
});

export default PublicLandingSections;
