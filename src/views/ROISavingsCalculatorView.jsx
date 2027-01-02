import { useState, useMemo } from 'react';
import {
  Calculator, TrendingUp, TrendingDown, ShieldCheck, AlertTriangle,
  CheckCircle2, XCircle, Info, Package, Truck, BarChart3,
  IndianRupee, ChevronDown, ChevronUp, Sparkles, ArrowRight,
  FileText, RefreshCcw, HelpCircle,
  Zap, Clock, Lock, MessageSquare, Banknote
} from 'lucide-react';

function SimpleTooltip({ text, children }) {
  const [show, setShow] = useState(false);
  return (
    <span
      className="relative inline-flex items-center cursor-pointer"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onClick={() => setShow(!show)}
    >
      {children}
      {show && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 bg-slate-900 text-white text-[11px] font-normal rounded-lg px-2.5 py-1.5 shadow-lg max-w-[210px] text-center leading-tight">
          {text}
        </span>
      )}
    </span>
  );
}

function CompactSlider({ label, value, onChange, min, max, step = 1, suffix = '', hint, color = 'blue' }) {
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  const trackColor = color === 'rose' ? '#f43f5e' : color === 'emerald' ? '#10b981' : '#2563eb';

  return (
    <div className="space-y-1.5 py-1">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-slate-800">{label}</span>
          {hint && (
            <SimpleTooltip text={hint}>
              <Info className="w-3.5 h-3.5 text-slate-400 hover:text-slate-600 transition" />
            </SimpleTooltip>
          )}
        </div>
        <div className="flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={e => onChange(Math.min(max, Math.max(min, Number(e.target.value) || 0)))}
            className="w-16 text-right text-xs font-bold text-slate-900 bg-transparent focus:outline-none"
          />
          {suffix && <span className="text-[11px] font-semibold text-slate-500">{suffix}</span>}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-full cursor-pointer appearance-none bg-slate-200"
        style={{
          background: `linear-gradient(to right, ${trackColor} 0%, ${trackColor} ${pct}%, #e2e8f0 ${pct}%, #e2e8f0 100%)`
        }}
      />
      <div className="flex justify-between text-[10px] text-slate-400 font-medium">
        <span>{min}{suffix}</span>
        <span>{max}{suffix}</span>
      </div>
    </div>
  );
}

const REAL_BENEFITS = [
  {
    id: 'rto-drop',
    title: 'Reduce Doorstep Rejections',
    badge: 'Prepaid First',
    badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Package,
    iconBg: 'bg-emerald-100',
    iconColor: 'text-emerald-700',
    summary: 'When buyers confirm and pay through a verified SecureKaro link before dispatch, orders are far less likely to be rejected at the doorstep compared to unverified COD.',
    impact: 'Helps avoid wasted forward & return courier freight'
  },
  {
    id: 'fast-payouts',
    title: 'Direct Bank Payouts',
    badge: 'Cashfree Payouts',
    badgeStyle: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: Zap,
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-700',
    summary: 'Traditional COD couriers often settle payouts days after delivery. Once delivery is verified and closed, SecureKaro initiates payouts via Cashfree IMPS/UPI (subject to banking windows).',
    impact: 'Clear settlement flow without long manual follow-ups'
  },
  {
    id: 'cheapest-courier',
    title: 'Compare Live Courier Rates',
    badge: 'Multi-Carrier',
    badgeStyle: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: Truck,
    iconBg: 'bg-indigo-100',
    iconColor: 'text-indigo-700',
    summary: 'Compares live rates across Delhivery Direct, Shadowfax Direct, Shiprocket, and NimbusPost so you can choose the best rate and serviceability per pincode before booking.',
    impact: 'Local Zone A starts from ₹32 / 500 gm'
  },
  {
    id: 'zero-fraud',
    title: 'Verified Payment Links',
    badge: 'Gateway Verified',
    badgeStyle: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: Lock,
    iconBg: 'bg-rose-100',
    iconColor: 'text-rose-700',
    summary: 'Buyers pay directly through Cashfree payment links instead of sending manual GPay or Paytm screenshots, protecting against edited payment proof.',
    impact: 'Webhook-verified payment status before dispatch'
  },
  {
    id: 'return-shield',
    title: '24h Return Window',
    badge: 'Strict 24h Window',
    badgeStyle: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: ShieldCheck,
    iconBg: 'bg-amber-100',
    iconColor: 'text-amber-700',
    summary: 'Returns follow a clear 24-hour window after delivery with OTP verification and defect photos required for partial discount requests.',
    impact: 'Reduces late return disputes and unclear claims'
  },
  {
    id: 'rto-relief',
    title: 'Up to ₹40 RTO Relief',
    badge: 'Up to ₹40 Relief',
    badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Banknote,
    iconBg: 'bg-emerald-100',
    iconColor: 'text-emerald-700',
    summary: 'On eligible protected parcels returned undelivered, SecureKaro credits up to ₹40 (capped at actual RTO freight charge) to your wallet to cushion return losses.',
    impact: 'Helps soften unavoidable failed-delivery charges'
  },
  {
    id: 'buyer-trust',
    title: 'Build Buyer Confidence',
    badge: 'Verified Delivery',
    badgeStyle: 'bg-teal-50 text-teal-700 border-teal-200',
    icon: TrendingUp,
    iconBg: 'bg-teal-100',
    iconColor: 'text-teal-700',
    summary: 'New buyers are often hesitant to send direct UPI advance to unknown Instagram or WhatsApp shops. Live tracking, OTP sign-off, and clear return rules help build trust.',
    impact: 'Gives hesitant buyers a clearer, safer ordering flow'
  },
  {
    id: 'whatsapp-updates',
    title: 'Automated WhatsApp Updates',
    badge: 'Real-Time Alerts',
    badgeStyle: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    icon: MessageSquare,
    iconBg: 'bg-cyan-100',
    iconColor: 'text-cyan-700',
    summary: 'Sends automated WhatsApp updates with live tracking links, 1-tap NDR reattempt/address options, pre-pickup cancels, and SMS OTP delivery & return confirmation.',
    impact: 'Fewer "Where is my parcel?" support messages'
  }
];

const COMPARISON_ROWS = [
  {
    feature: 'Doorstep Rejection Risk (RTO)',
    without: 'Unverified COD orders carry higher doorstep rejection risk',
    withKaro: 'Prepaid verification & WhatsApp NDR help recover more deliveries'
  },
  {
    feature: 'Payment Settlement Flow',
    without: 'Longer manual COD remittance cycles',
    withKaro: 'Automated Cashfree IMPS/UPI payout initiation after confirmation'
  },
  {
    feature: 'Payment Verification',
    without: 'Risk of fake or edited Paytm & GPay screenshots',
    withKaro: 'Server-verified Cashfree payment links via signed webhooks'
  },
  {
    feature: 'Courier Rates',
    without: 'Stuck with one courier rate per lane',
    withKaro: 'Live comparison across 4 carrier integrations (local from ₹32 / 500 gm)'
  },
  {
    feature: 'Return Window & Claims',
    without: 'Unclear timelines and late return requests',
    withKaro: 'Clear 24h window with OTP & photo evidence rules'
  },
  {
    feature: 'Failed Delivery Burden',
    without: 'Seller bears entire return shipping loss',
    withKaro: 'Up to ₹40 RTO relief (capped at RTO freight) on eligible orders'
  },
  {
    feature: 'Buyer Trust on Instagram/WhatsApp',
    without: 'Buyers hesitate to send direct UPI advance',
    withKaro: 'Live tracking, OTP delivery proof & clear return flow'
  }
];

export default function ROISavingsCalculatorView({ onNavigateCreateShipment }) {
  // Simple Inputs
  const [monthlyOrders, setMonthlyOrders] = useState(100);
  const [avgOrderValue, setAvgOrderValue] = useState(800);
  const [codPercentage, setCodPercentage] = useState(70);
  const [rtoRate, setRtoRate] = useState(28);
  const [protectionAdoptionRate, setProtectionAdoptionRate] = useState(60);
  const [avgShippingCost, setAvgShippingCost] = useState(110);
  const [returnFraudPerMonth, setReturnFraudPerMonth] = useState(3);
  const [fakePaymentsPerMonth, setFakePaymentsPerMonth] = useState(2000);

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [benefitsTab, setBenefitsTab] = useState('grid'); // 'grid' | 'comparison'

  // Platform fee is FREE — 0% for all users
  const SERVICE_FEE_RATE = 0;
  const MIN_FEE = 0;
  const calcFee = (_val) => 0; // Always 0

  const results = useMemo(() => {
    const totalGMV = monthlyOrders * avgOrderValue;
    const codOrders = Math.round(monthlyOrders * (codPercentage / 100));
    const directPrepaidOrders = monthlyOrders - codOrders;

    const codConvertedToProtected = Math.round(codOrders * (protectionAdoptionRate / 100));
    const remainingCodOrders = codOrders - codConvertedToProtected;
    const totalProtectedOrders = directPrepaidOrders + codConvertedToProtected;

    // Costs without SecureKaro
    const rtoLossPerOrder = avgOrderValue + (avgShippingCost * 2);
    const rtoCountWithout = Math.round(codOrders * (rtoRate / 100));
    const rtoLossWithout = rtoCountWithout * rtoLossPerOrder;
    const returnFraudLossWithout = returnFraudPerMonth * avgOrderValue;
    const fakePaymentLossWithout = fakePaymentsPerMonth;
    const shippingOverpayWithout = monthlyOrders * 30;
    const totalLossWithout = rtoLossWithout + returnFraudLossWithout + fakePaymentLossWithout + shippingOverpayWithout;

    // Costs with SecureKaro
    const rtoProtectedRate = 0.04;
    const rtoCountProtected = Math.round(totalProtectedOrders * rtoProtectedRate);
    const rtoCountRemainingCod = Math.round(remainingCodOrders * (rtoRate / 100));
    const rtoLossWith = (rtoCountProtected + rtoCountRemainingCod) * rtoLossPerOrder;

    const returnFraudLossWith = Math.round(returnFraudPerMonth * avgOrderValue * 0.15);
    const protectionShare = totalProtectedOrders / (monthlyOrders || 1);
    const fakePaymentLossWith = Math.round(fakePaymentsPerMonth * (1 - protectionShare));

    // Fee
    const singleFee = calcFee(avgOrderValue);
    const platformFee = totalProtectedOrders * singleFee;

    const totalSavings = (rtoLossWithout - rtoLossWith) +
      (returnFraudLossWithout - returnFraudLossWith) +
      (fakePaymentLossWithout - fakePaymentLossWith) +
      shippingOverpayWithout;

    const netBenefit = totalSavings; // No platform fee
    const roi = totalSavings > 0 ? '∞' : '0'; // ROI is infinite when fee = 0

    return {
      totalGMV,
      codOrders,
      directPrepaidOrders,
      totalProtectedOrders,
      remainingCodOrders,
      singleFee,
      rtoCountWithout,
      rtoLossWithout,
      rtoCountWith: rtoCountProtected + rtoCountRemainingCod,
      rtoLossWith,
      returnFraudLossWithout,
      returnFraudLossWith,
      fakePaymentLossWithout,
      fakePaymentLossWith,
      shippingOverpayWithout,
      platformFee,
      totalSavings,
      netBenefit,
      roi,
    };
  }, [monthlyOrders, avgOrderValue, codPercentage, rtoRate, protectionAdoptionRate, avgShippingCost, returnFraudPerMonth, fakePaymentsPerMonth]);

  const fmt = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const isPositive = results.netBenefit > 0;

  return (
    <div className="min-h-full bg-slate-50/70 p-3 sm:p-5 md:p-6 text-slate-800">
      <div className="max-w-4xl mx-auto space-y-4">

        {/* Clean, Compact Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white px-5 py-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-slate-900">Profit & Savings Calculator</h1>
                <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                  FREE
                </span>
              </div>
              <p className="text-xs text-slate-500">
                See how much money you save every month by stopping fake returns, rejected parcels, and payment scams.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateCreateShipment ? onNavigateCreateShipment() : window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'create-shipment' }))}
            className="flex items-center justify-center gap-1.5 px-4 py-2 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs rounded-xl shadow-xs transition whitespace-nowrap self-start sm:self-center"
          >
            <span>Create Shipment</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3 Simple Truth Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-amber-900 mb-0.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
              <span>Normal COD has risk</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-snug">
              If a buyer orders with normal COD, they can still reject the parcel at the door.
            </p>
          </div>

          <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl p-3 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-blue-900 mb-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
              <span>Prepaid protection stops returns</span>
            </div>
            <p className="text-[11px] text-blue-800 leading-snug">
              When buyers pay via SecureKaro link first, they almost never reject the package.
            </p>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-emerald-900 mb-0.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
              <span>Real numbers only</span>
            </div>
            <p className="text-[11px] text-emerald-800 leading-snug">
              Move the sliders to match your business numbers to get an accurate estimate.
            </p>
          </div>
        </div>

        {/* Main 2-Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">

          {/* Left Column: Sliders (7 cols) */}
          <div className="md:col-span-7 space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-blue-600" />
                  Your Business Details
                </span>
                <span className="text-[10px] text-slate-400">Basic numbers</span>
              </div>

              <CompactSlider
                label="Parcels sent per month"
                value={monthlyOrders}
                onChange={setMonthlyOrders}
                min={10} max={1500} step={10}
                hint="How many total orders you send in one month"
              />

              <CompactSlider
                label="Average item price"
                value={avgOrderValue}
                onChange={setAvgOrderValue}
                min={200} max={5000} step={50}
                suffix=" ₹"
                hint="Average price of one item sold"
              />

              <CompactSlider
                label="Customers asking for COD"
                value={codPercentage}
                onChange={setCodPercentage}
                min={0} max={100} step={5}
                suffix="%"
                color="rose"
                hint="What % of your buyers want Cash on Delivery"
              />

              <CompactSlider
                label="Parcels rejected by buyers (RTO)"
                value={rtoRate}
                onChange={setRtoRate}
                min={5} max={50} step={1}
                suffix="%"
                color="rose"
                hint="What % of COD parcels come back rejected"
              />

              <CompactSlider
                label="Buyers who agree to Prepaid / Delivery Protection"
                value={protectionAdoptionRate}
                onChange={setProtectionAdoptionRate}
                min={10} max={100} step={5}
                suffix="%"
                color="emerald"
                hint="How many of your COD buyers agree to pay via SecureKaro link"
              />
            </div>

            {/* Advanced toggle for extra details */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="w-full flex items-center justify-between text-xs font-semibold text-slate-700"
              >
                <span>Additional details (courier & fraud costs)</span>
                <span className="text-blue-600 text-xs font-bold flex items-center gap-1">
                  {showAdvanced ? 'Hide' : 'Show'}
                  {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </span>
              </button>

              {showAdvanced && (
                <div className="mt-3 pt-3 border-t border-slate-100 space-y-3 animate-in fade-in">
                  <CompactSlider
                    label="Courier cost for returned parcel"
                    value={avgShippingCost}
                    onChange={setAvgShippingCost}
                    min={60} max={250} step={10}
                    suffix=" ₹"
                    hint="Going + coming back shipping cost charged by courier"
                  />

                  <CompactSlider
                    label="Fake / damaged returns in a month"
                    value={returnFraudPerMonth}
                    onChange={setReturnFraudPerMonth}
                    min={0} max={15} step={1}
                    suffix=" pkts"
                    color="rose"
                    hint="Orders where buyer returned empty box or wrong item"
                  />

                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="font-semibold text-slate-700">Fake UPI screenshots loss / month</span>
                    <div className="flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200">
                      <span className="text-slate-400 font-bold">₹</span>
                      <input
                        type="number"
                        value={fakePaymentsPerMonth}
                        onChange={e => setFakePaymentsPerMonth(Math.max(0, Number(e.target.value) || 0))}
                        className="w-16 text-right text-xs font-bold text-slate-900 bg-transparent focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Clean, Compact Result Card (5 cols) */}
          <div className="md:col-span-5 space-y-3">

            {/* Compact Green Result Card */}
            <div className={`p-4 sm:p-5 rounded-2xl text-white shadow-md ${
              isPositive
                ? 'bg-gradient-to-br from-[#0f766e] via-[#0d9488] to-[#115e59]'
                : 'bg-gradient-to-br from-rose-600 via-rose-700 to-rose-900'
            }`}>
              <div className="flex items-center justify-between opacity-90 text-[11px] font-bold uppercase tracking-wider mb-1">
                <span>Estimated Monthly Net Gain</span>
                <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] lowercase first-letter:uppercase font-semibold">
                  {results.roi}x return on fees
                </span>
              </div>

              <div className="text-3xl sm:text-4xl font-extrabold tracking-tight my-1.5">
                {isPositive ? '+' : ''}{fmt(results.netBenefit)}
              </div>

              <p className="text-[11px] text-white/85 leading-snug">
                SecureKaro platform is completely FREE — 0% platform fee. You keep 100% of your order value minus only courier charges.
              </p>

              {/* 4 Stat Boxes - Compact & Clean */}
              <div className="grid grid-cols-2 gap-2 mt-4 pt-3.5 border-t border-white/20 text-xs">
                <div className="bg-white/10 rounded-xl p-2.5">
                  <p className="text-[9px] font-bold text-white/70 uppercase">Gross Cost Recovered</p>
                  <p className="text-base font-black mt-0.5">{fmt(results.totalSavings)}</p>
                </div>
                <div className="bg-emerald-400/20 rounded-xl p-2.5 border border-emerald-300/30">
                  <p className="text-[9px] font-bold text-emerald-200 uppercase">Platform Fee</p>
                  <p className="text-base font-black mt-0.5 text-emerald-200">FREE ✔</p>
                </div>
                <div className="bg-white/10 rounded-xl p-2.5">
                  <p className="text-[9px] font-bold text-white/70 uppercase">Protected Orders</p>
                  <p className="text-sm font-bold mt-0.5">{results.totalProtectedOrders} of {monthlyOrders}</p>
                </div>
                <div className="bg-white/10 rounded-xl p-2.5">
                  <p className="text-[9px] font-bold text-white/70 uppercase">Platform Is Free</p>
                  <p className="text-sm font-bold mt-0.5">₹0 per order</p>
                </div>
              </div>
            </div>

            {/* Simple Breakdown Accordion */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
              <button
                type="button"
                onClick={() => setShowBreakdown(!showBreakdown)}
                className="w-full flex items-center justify-between text-xs font-bold text-slate-800"
              >
                <span className="flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  Where does this money come from?
                </span>
                {showBreakdown ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
              </button>

              {showBreakdown && (
                <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-2 text-xs animate-in fade-in">
                  <div className="flex justify-between items-center text-slate-600 text-[11px]">
                    <span>Stopped rejected parcels:</span>
                    <span className="font-bold text-emerald-700">+{fmt(results.rtoLossWithout - results.rtoLossWith)}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 text-[11px]">
                    <span>Saved from fake return frauds:</span>
                    <span className="font-bold text-emerald-700">+{fmt(results.returnFraudLossWithout - results.returnFraudLossWith)}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 text-[11px]">
                    <span>Courier price comparison savings:</span>
                    <span className="font-bold text-emerald-700">+{fmt(results.shippingOverpayWithout)}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 text-[11px]">
                    <span>Saved from fake payment screenshots:</span>
                    <span className="font-bold text-emerald-700">+{fmt(results.fakePaymentLossWithout - results.fakePaymentLossWith)}</span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-xs font-bold">
                    <span className="text-emerald-700">SecureKaro Platform Fee:</span>
                    <span className="text-emerald-700 font-black">FREE (Rs 0)</span>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Summary Note */}
            <div className="p-3 bg-blue-50/70 border border-blue-200/60 rounded-xl text-[11px] text-blue-900 leading-snug">
              💡 <strong>Simple Tip:</strong> Just share verified SecureKaro tracking with customers on WhatsApp or Instagram before shipping. You get peace of mind and zero fake rejections.
            </div>

          </div>
        </div>

        {/* ── Real Benefits of Using SecureKaro Section ───────────────── */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
          
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1 rounded-md bg-blue-50 text-blue-600">
                  <Sparkles className="w-4 h-4" />
                </span>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Real Benefits of Using SecureKaro
                </h2>
                <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                  8 Real Gains
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                What sellers actually gain by switching from risky normal COD to verified prepaid shipping.
              </p>
            </div>

            {/* View Switcher: Grid vs Comparison */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl text-xs font-semibold self-start sm:self-center">
              <button
                type="button"
                onClick={() => setBenefitsTab('grid')}
                className={`px-3 py-1.5 rounded-lg transition ${
                  benefitsTab === 'grid'
                    ? 'bg-white text-blue-700 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                8 Core Benefits
              </button>
              <button
                type="button"
                onClick={() => setBenefitsTab('comparison')}
                className={`px-3 py-1.5 rounded-lg transition ${
                  benefitsTab === 'comparison'
                    ? 'bg-white text-blue-700 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                COD vs SecureKaro
              </button>
            </div>
          </div>

          {/* TAB 1: 8 Benefit Cards Grid */}
          {benefitsTab === 'grid' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-in fade-in">
              {REAL_BENEFITS.map((benefit) => {
                const IconComponent = benefit.icon;
                return (
                  <div
                    key={benefit.id}
                    className="flex flex-col justify-between p-3.5 rounded-xl border border-slate-200/90 hover:border-blue-300 bg-slate-50/50 hover:bg-white hover:shadow-2xs transition group"
                  >
                    <div>
                      {/* Top icon and badge */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${benefit.iconBg} ${benefit.iconColor}`}>
                          <IconComponent className="w-4 h-4" />
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${benefit.badgeStyle}`}>
                          {benefit.badge}
                        </span>
                      </div>

                      {/* Title */}
                      <h3 className="text-xs font-bold text-slate-900 leading-snug group-hover:text-blue-600 transition">
                        {benefit.title}
                      </h3>

                      {/* Easy words explanation */}
                      <p className="text-[11px] text-slate-600 leading-relaxed mt-1.5">
                        {benefit.summary}
                      </p>
                    </div>

                    {/* Money / Practical impact pill */}
                    <div className="mt-3 pt-2.5 border-t border-slate-200/70 text-[10px] font-semibold text-emerald-800 bg-emerald-50/70 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">
                      <TrendingUp className="w-3 h-3 text-emerald-600 flex-shrink-0" />
                      <span>{benefit.impact}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: Side-by-Side Comparison Table */}
          {benefitsTab === 'comparison' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 animate-in fade-in">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
                    <th className="py-2.5 px-3 w-1/3">Selling Situation</th>
                    <th className="py-2.5 px-3 w-1/3 text-rose-700 bg-rose-50/60">
                      Selling on WhatsApp / Normal COD
                    </th>
                    <th className="py-2.5 px-3 w-1/3 text-emerald-700 bg-emerald-50/60">
                      With SecureKaro Delivery Protection
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {COMPARISON_ROWS.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70 transition">
                      <td className="py-2.5 px-3 font-semibold text-slate-800">
                        {row.feature}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 bg-rose-50/20">
                        <div className="flex items-start gap-1.5">
                          <XCircle className="w-3.5 h-3.5 text-rose-500 flex-shrink-0 mt-0.5" />
                          <span>{row.without}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-900 bg-emerald-50/20 font-medium">
                        <div className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                          <span>{row.withKaro}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Bottom Call to Action strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-blue-50 via-indigo-50/70 to-emerald-50/70 p-3.5 rounded-xl border border-blue-200/60">
            <div>
              <p className="text-xs font-bold text-slate-900">
                Ready to stop losing money on returned parcels?
              </p>
              <p className="text-[11px] text-slate-600">
                Create your first protected shipment in 30 seconds. No subscription or setup fee.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateCreateShipment ? onNavigateCreateShipment() : window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'create-shipment' }))}
              className="flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition whitespace-nowrap self-start sm:self-center"
            >
              <span>Create Protected Shipment</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>

        {/* Small Bottom Disclaimer */}
        <p className="text-[10px] text-slate-400 text-center leading-normal">
          * Estimates are based on your inputs. SecureKaro platform is 100% free with ₹0 platform fee.
        </p>

      </div>
    </div>
  );
}
