import { useState, useEffect } from 'react';
import {
  Calculator, Truck, MapPin, Package, ArrowRight, Sparkles,
  CheckCircle2, AlertCircle, RefreshCw, ChevronDown, ChevronUp,
  IndianRupee, ShieldCheck, Zap, Info, Clock, Star, RotateCcw, ArrowLeftRight, X
} from 'lucide-react';
import CarrierLogo from './CarrierLogo';
import { SkeletonLoader, ButtonLoader, SpinnerArc, TextShimmer } from './Loaders';
import { getSafeCarrierRates, generateClientFallbackQuotes } from '../utils/carrierRateFallback';
import { validatePincode, sanitizePincode } from '../utils/validators';

const POPULAR_DESTINATIONS = [
  { name: 'Delhi', pincode: '110001' },
  { name: 'Mumbai', pincode: '400001' },
  { name: 'Bengaluru', pincode: '560001' },
  { name: 'Kolkata', pincode: '700111' },
  { name: 'Patna', pincode: '800001' },
  { name: 'Guwahati', pincode: '781001' }
];

const WEIGHT_PRESETS = [0.5, 1.0, 2.0, 3.0, 5.0];

// In-memory cache for India Post pincode -> District, State lookups
const pincodeLocationCache = new Map();

function usePincodeLocation(pin, isValidFormat) {
  const [state, setState] = useState({ status: 'idle', label: '' });

  useEffect(() => {
    const clean = (pin || '').trim();
    if (!isValidFormat || clean.length !== 6) {
      setState({ status: 'idle', label: '' });
      return;
    }

    if (pincodeLocationCache.has(clean)) {
      setState(pincodeLocationCache.get(clean));
      return;
    }

    const controller = new AbortController();
    setState({ status: 'loading', label: '' });

    fetch(`https://api.postalpincode.in/pincode/${clean}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        const entry = Array.isArray(data) ? data[0] : null;
        const office = entry?.Status === 'Success' && Array.isArray(entry.PostOffice) ? entry.PostOffice[0] : null;
        if (office) {
          const district = (office.District || office.Name || '').trim();
          const region = (office.State || '').trim();
          const label = [district, region].filter(Boolean).join(', ');
          const result = { status: 'found', label };
          pincodeLocationCache.set(clean, result);
          setState(result);
        } else {
          const result = { status: 'not_found', label: 'Pincode not found' };
          pincodeLocationCache.set(clean, result);
          setState(result);
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setState({ status: 'idle', label: '' });
        }
      });

    return () => controller.abort();
  }, [pin, isValidFormat]);

  return state;
}

const getQuoteFinalRate = (q) => {
  if (!q) return 0;
  const rate = Number(q.exactRate ?? q.price ?? q.totalRate ?? q.totalCodRate ?? q.freightCharge ?? 0);
  return isNaN(rate) ? 0 : rate;
};

const getCleanCarrierName = (q) => {
  const raw = (q.carrierName || q.name || q.courierPartner || q.slug || '').toLowerCase();
  const isRev = q.isReverse || raw.includes('reverse');
  if (raw.includes('shadowfax')) return isRev ? 'Shadowfax Reverse 360' : 'Shadowfax 360 Express';
  if (raw.includes('delhivery')) return isRev ? 'Delhivery Reverse Express' : 'Delhivery Express';
  if (raw.includes('xpressbees')) return isRev ? 'Xpressbees Reverse Logistics' : (q.mode === 'Air' ? 'Xpressbees Air Express' : 'Xpressbees Surface');
  if (raw.includes('ekart')) return isRev ? 'Ekart Reverse Return' : 'Ekart Logistics';
  if (raw.includes('bluedart') || raw.includes('blue dart')) return isRev ? 'BlueDart Apex Reverse' : 'BlueDart Express';
  if (raw.includes('dtdc')) return 'DTDC Priority Express';
  if (raw.includes('rapido')) return 'Rapido Parcel Express';
  if (raw.includes('ecom')) return isRev ? 'Ecom Express Reverse Pickup' : 'Ecom Express';
  if (raw.includes('post')) return 'India Post Speed Post';
  return q.carrierName || q.name || q.courierPartner || (isRev ? 'Reverse Courier' : 'Express Courier');
};

export default function RateCalculatorWidget({
  onSelectCarrier,
  onGetStarted,
  defaultPickup = '700049',
  defaultDelivery = '110001',
  variant = 'card' // 'card' | 'embedded' | 'standalone'
}) {
  const [freightType, setFreightType] = useState('forward'); // 'forward' | 'reverse'
  const [fromPincode, setFromPincode] = useState(defaultPickup);
  const [toPincode, setToPincode] = useState(defaultDelivery);
  const [weightKg, setWeightKg] = useState(0.5);
  const [customWeight, setCustomWeight] = useState('');
  const [isCustomWeight, setIsCustomWeight] = useState(false);
  const [paymentMode, setPaymentMode] = useState('prepaid'); // 'prepaid' | 'cod'
  const [declaredValue, setDeclaredValue] = useState(1500);

  // Dimensions (Required for accurate volumetric weight & all carrier quotes including Speed Post)
  const [length, setLength] = useState(15);
  const [width, setWidth] = useState(10);
  const [height, setHeight] = useState(5);

  // Results & Loading
  const [loading, setLoading] = useState(false);
  const [quotes, setQuotes] = useState([]);
  const [error, setError] = useState('');
  const [hasCalculated, setHasCalculated] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [swapCount, setSwapCount] = useState(0);

  // Volumetric weight calculation: (L * W * H) / 5000
  const volumetricWeight = parseFloat(((parseFloat(length) || 0) * (parseFloat(width) || 0) * (parseFloat(height) || 0) / 5000).toFixed(2));
  const deadWeightNum = parseFloat(weightKg) || 0.5;
  const chargeableWeight = Math.max(deadWeightNum, volumetricWeight);
  const isVolumetricHigher = volumetricWeight > deadWeightNum;
  const maxBarWeight = Math.max(deadWeightNum, volumetricWeight, 0.5);
  const fromValid = Boolean(fromPincode && validatePincode(fromPincode).isValid);
  const toValid = Boolean(toPincode && validatePincode(toPincode).isValid);
  const fromLoc = usePincodeLocation(fromPincode, fromValid);
  const toLoc = usePincodeLocation(toPincode, toValid);
  const routeReady = fromValid && toValid;

  const handleCalculateRates = async (e, forcedFreightType = null, forcedFromPin = null, forcedToPin = null) => {
    if (e && e.preventDefault) e.preventDefault();
    setError('');

    const effectiveFrom = (forcedFromPin !== null ? forcedFromPin : fromPincode || '').trim();
    const effectiveTo = (forcedToPin !== null ? forcedToPin : toPincode || '').trim();

    const currentFreight = forcedFreightType || freightType;
    const isReverseFreight = currentFreight === 'reverse';

    const pinFromVal = validatePincode(effectiveFrom);
    if (!pinFromVal.isValid) {
      setError(isReverseFreight ? `Return Pickup PIN Error: ${pinFromVal.error}` : `Pickup PIN Error: ${pinFromVal.error}`);
      return;
    }
    const pinToVal = validatePincode(effectiveTo);
    if (!pinToVal.isValid) {
      setError(isReverseFreight ? `Return Destination PIN Error: ${pinToVal.error}` : `Delivery PIN Error: ${pinToVal.error}`);
      return;
    }

    setLoading(true);
    setHasCalculated(true);

    try {
      const payload = {
        fromPincode: effectiveFrom,
        toPincode: effectiveTo,
        weightKg: chargeableWeight,
        paymentMode: isReverseFreight ? 'prepaid' : paymentMode,
        cod: isReverseFreight ? 0 : (paymentMode === 'cod' ? 1 : 0),
        declaredValue: parseFloat(declaredValue) || 1500,
        amount: parseFloat(declaredValue) || 1500,
        dimensions: {
          length: Math.max(1, parseFloat(length) || 15),
          width: Math.max(1, parseFloat(width) || 10),
          height: Math.max(1, parseFloat(height) || 5)
        },
        isReverse: isReverseFreight,
        shipmentType: currentFreight
      };

      const resData = await getSafeCarrierRates(payload);
      const carrierQuotes = resData?.quotes || [];

      // Sort quotes ascending by true total charge (exactRate / price)
      const sorted = [...carrierQuotes].sort((a, b) => {
        return getQuoteFinalRate(a) - getQuoteFinalRate(b);
      });

      setQuotes(sorted);
      if (sorted.length > 0) {
        setSelectedQuote(sorted[0]);
      }
      setError('');
    } catch (err) {
      console.warn('Rate calculation error:', err);
      // Guarantee fallback rates are shown
      const fallback = generateClientFallbackQuotes(
        effectiveFrom,
        effectiveTo,
        chargeableWeight,
        isReverseFreight,
        !isReverseFreight && paymentMode === 'cod'
      );
      setQuotes(fallback);
      if (fallback.length > 0) setSelectedQuote(fallback[0]);
      setError('');
    } finally {
      setLoading(false);
    }
  };

  // Initial calculation on mount if both pincodes present
  useEffect(() => {
    if (fromPincode && toPincode && fromPincode.length === 6 && toPincode.length === 6) {
      const timer = setTimeout(() => handleCalculateRates(), 0);
      return () => clearTimeout(timer);
    }
  }, []);

  const isReverseMode = freightType === 'reverse';

  const lowestRate = quotes.length > 0
    ? getQuoteFinalRate(quotes[0]).toFixed(2)
    : (isReverseMode ? '50.72' : '34.00');

  const lowestRateNum = parseFloat(lowestRate) || 34;
  const standardCounterRate = Math.round(lowestRateNum * 1.8);
  const potentialSavings = Math.max(25, standardCounterRate - Math.round(lowestRateNum));

  const handleSwapPincodes = () => {
    setSwapCount((c) => c + 1);
    const temp = fromPincode;
    setFromPincode(toPincode);
    setToPincode(temp);
    setError('');
    if (toPincode && temp && toPincode.length === 6 && temp.length === 6) {
      handleCalculateRates(null, freightType, toPincode, temp);
    }
  };

  return (
    <div className="sk-card-accent w-full bg-white rounded-3xl border border-slate-200/80 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.18)] overflow-hidden">
      {/* BRANDED CONSOLE HEADER */}
      <div className={`relative overflow-hidden px-5 sm:px-7 py-5 text-white transition-colors duration-300 ${isReverseMode
        ? 'bg-gradient-to-br from-[#131836] via-[#1E2356] to-[#3730A3]'
        : 'bg-gradient-to-br from-[#0B1733] via-[#10234E] to-[#17398A]'
        }`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-10 w-44 h-44 rounded-full bg-blue-400/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 left-12 w-36 h-36 rounded-full bg-emerald-400/10 blur-2xl"
        />

        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm text-[10px] font-bold uppercase tracking-wider text-blue-100">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-400" />
              </span>
              Live Courier Rate Calculator
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-white tracking-tight mt-2">
              {isReverseMode ? 'Reverse Freight Rate Console' : 'Compare Live Courier Rates'}
            </h3>
            <p className="text-xs text-blue-100/75 mt-0.5">
              {isReverseMode
                ? 'Doorstep return pickups across Delhivery, Shadowfax & Xpressbees'
                : 'Delhivery · Shadowfax · Xpressbees · Ekart — free doorstep pickup'}
            </p>
          </div>

          {/* Forward Mode COD / Prepaid Sliding Toggle (glass pill inside header) */}
          {!isReverseMode && (
            <div className="relative grid grid-cols-2 p-1 bg-white/10 border border-white/15 backdrop-blur-sm rounded-xl self-start sm:self-auto min-w-[160px] shrink-0">
              <span
                aria-hidden="true"
                className="sk-seg-thumb absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-sm"
                style={{ transform: paymentMode === 'cod' ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)' }}
              />
              <button
                type="button"
                onClick={() => setPaymentMode('prepaid')}
                className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors duration-200 cursor-pointer ${paymentMode === 'prepaid'
                  ? 'text-[#1E56E3]'
                  : 'text-white/80 hover:text-white'
                  }`}
              >
                Prepaid
              </button>
              <button
                type="button"
                onClick={() => setPaymentMode('cod')}
                className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors duration-200 cursor-pointer ${paymentMode === 'cod'
                  ? 'text-amber-600'
                  : 'text-white/80 hover:text-white'
                  }`}
              >
                COD
              </button>
            </div>
          )}
        </div>
      </div>

      <div className={variant === 'embedded' ? 'p-4 sm:p-6' : 'p-5 sm:p-7'}>
        {/* FREIGHT TYPE SLIDING TOGGLE (FORWARD vs REVERSE) */}
        <div className="relative grid grid-cols-2 p-1 bg-[#F1F5FB] rounded-2xl border border-slate-200/75">
          <span
            aria-hidden="true"
            className={`sk-seg-thumb absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-xl bg-white shadow-sm border ${isReverseMode ? 'border-indigo-100' : 'border-blue-100'
              }`}
            style={{ transform: isReverseMode ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)' }}
          />
          <button
            type="button"
            onClick={() => {
              setFreightType('forward');
              handleCalculateRates(null, 'forward');
            }}
            className={`relative z-10 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-colors duration-200 flex items-center justify-center gap-2 cursor-pointer ${!isReverseMode
              ? 'text-[#1E56E3]'
              : 'text-slate-500 hover:text-slate-900'
              }`}
          >
            <Truck className="w-4 h-4" />
            <span>Forward Freight</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFreightType('reverse');
              handleCalculateRates(null, 'reverse');
            }}
            className={`relative z-10 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-colors duration-200 flex items-center justify-center gap-2 cursor-pointer ${isReverseMode
              ? 'text-indigo-700'
              : 'text-slate-500 hover:text-slate-900'
              }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reverse Freight</span>
          </button>
        </div>

        {/* INPUT FORM */}
        <form onSubmit={handleCalculateRates} className="pt-5 space-y-5">
          {/* CONNECTED ROUTE CONSOLE (PICKUP ⇄ DELIVERY) */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F4F7FC] border border-slate-200/75 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2.5 sm:gap-3 items-start">
              {/* Pickup Pincode */}
              <div className="min-w-0">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-1.5">
                  <span className={`w-2 h-2 rounded-full ${isReverseMode ? 'bg-indigo-500' : 'bg-[#1E56E3]'}`} />
                  {isReverseMode ? 'Return Pickup' : 'Pickup PIN'}
                </label>
                <div className="relative">
                  <MapPin className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${fromValid ? 'text-emerald-600' : 'text-slate-400'
                    }`} />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    aria-label={isReverseMode ? 'Return pickup pincode' : 'Pickup pincode'}
                    value={fromPincode}
                    onChange={(e) => {
                      const pin = sanitizePincode(e.target.value);
                      setFromPincode(pin);
                      if (error) setError('');
                      if (pin.length === 6 && toPincode && toPincode.length === 6) {
                        handleCalculateRates(null, freightType, pin, toPincode);
                      }
                    }}
                    placeholder={isReverseMode ? '110001' : '400001'}
                    className={`w-full pl-10 pr-14 py-3 bg-white border rounded-xl text-sm font-mono font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 transition-[border-color,box-shadow] duration-200 ${fromLoc.status === 'not_found'
                      ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/12 bg-rose-50/30'
                      : fromValid
                        ? 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/12'
                        : fromPincode && fromPincode.length === 6 && !fromValid
                          ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/12 bg-rose-50/30'
                          : 'border-slate-200 focus:border-[#1E56E3] focus:ring-blue-500/12'
                      }`}
                  />
                  {fromPincode && (
                    <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${fromValid && fromLoc.status !== 'not_found' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-400'
                      }`}>
                      {fromValid && fromLoc.status !== 'not_found' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      ) : fromLoc.status === 'not_found' ? (
                        <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                      ) : (
                        `${fromPincode.length}/6`
                      )}
                    </span>
                  )}
                </div>
                {fromLoc.status === 'loading' && (
                  <p className="mt-1.5 text-[11px] font-medium text-slate-400">Checking location...</p>
                )}
                {fromLoc.status === 'found' && (
                  <p className="sk-field-in mt-1.5 flex items-start gap-1 text-[11px] font-semibold text-emerald-700 leading-snug">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{fromLoc.label}</span>
                  </p>
                )}
                {fromLoc.status === 'not_found' && (
                  <p className="sk-field-in mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{fromLoc.label}</span>
                  </p>
                )}
              </div>

              {/* Animated Route Connector + Swap Button */}
              <div className="flex sm:flex-col items-center justify-center sm:pt-7 gap-2">
                <div className="hidden sm:block w-14 h-[2px] rounded-full overflow-hidden bg-slate-200">
                  {routeReady && <div className="w-full h-full sk-route-dash-flow" />}
                </div>
                <button
                  type="button"
                  onClick={handleSwapPincodes}
                  title="Swap origin and destination"
                  aria-label="Swap pickup and delivery pincodes"
                  className="press-spring w-9 h-9 rounded-full bg-white border border-slate-200 shadow-xs hover:border-[#1E56E3] hover:text-[#1E56E3] text-slate-600 flex items-center justify-center cursor-pointer transition-colors duration-150"
                >
                  <ArrowLeftRight
                    className="w-4 h-4 transition-transform duration-300"
                    style={{
                      transform: `rotate(${swapCount * 180}deg)`,
                      transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)'
                    }}
                  />
                </button>
                <div className="hidden sm:block w-14 h-[2px] rounded-full overflow-hidden bg-slate-200">
                  {routeReady && <div className="w-full h-full sk-route-dash-flow" />}
                </div>
              </div>

              {/* Delivery Pincode */}
              <div className="min-w-0">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  {isReverseMode ? 'Return Warehouse' : 'Delivery PIN'}
                </label>
                <div className="relative">
                  <MapPin className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${toValid ? 'text-emerald-600' : 'text-slate-400'
                    }`} />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    aria-label={isReverseMode ? 'Return warehouse pincode' : 'Delivery pincode'}
                    value={toPincode}
                    onChange={(e) => {
                      const pin = sanitizePincode(e.target.value);
                      setToPincode(pin);
                      if (error) setError('');
                      if (pin.length === 6 && fromPincode && fromPincode.length === 6) {
                        handleCalculateRates(null, freightType, fromPincode, pin);
                      }
                    }}
                    placeholder={isReverseMode ? '400001' : '110001'}
                    className={`w-full pl-10 pr-14 py-3 bg-white border rounded-xl text-sm font-mono font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 transition-[border-color,box-shadow] duration-200 ${toLoc.status === 'not_found'
                      ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/12 bg-rose-50/30'
                      : toValid
                        ? 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/12'
                        : toPincode && toPincode.length === 6 && !toValid
                          ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/12 bg-rose-50/30'
                          : 'border-slate-200 focus:border-[#1E56E3] focus:ring-blue-500/12'
                      }`}
                  />
                  {toPincode && (
                    <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${toValid && toLoc.status !== 'not_found' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-400'
                      }`}>
                      {toValid && toLoc.status !== 'not_found' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      ) : toLoc.status === 'not_found' ? (
                        <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                      ) : (
                        `${toPincode.length}/6`
                      )}
                    </span>
                  )}
                </div>
                {toLoc.status === 'loading' && (
                  <p className="mt-1.5 text-[11px] font-medium text-slate-400">Checking location...</p>
                )}
                {toLoc.status === 'found' && (
                  <p className="sk-field-in mt-1.5 flex items-start gap-1 text-[11px] font-semibold text-emerald-700 leading-snug">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{toLoc.label}</span>
                  </p>
                )}
                {toLoc.status === 'not_found' && (
                  <p className="sk-field-in mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{toLoc.label}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Quick City Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 text-[11px]">
              <span className="shrink-0 font-semibold text-slate-400 mr-0.5">
                {isReverseMode ? 'Quick Return:' : 'Popular:'}
              </span>
              {POPULAR_DESTINATIONS.map((dest) => {
                const active = toPincode === dest.pincode;
                return (
                  <button
                    key={dest.pincode}
                    type="button"
                    onClick={() => {
                      setToPincode(dest.pincode);
                      if (error) setError('');
                      if (fromPincode && fromPincode.length === 6) {
                        handleCalculateRates(null, freightType, fromPincode, dest.pincode);
                      }
                    }}
                    className={`press-spring shrink-0 px-2.5 py-1 rounded-full font-semibold transition-colors duration-150 border cursor-pointer ${active
                      ? 'bg-[#1E56E3] text-white border-[#1E56E3] shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200/90 hover:border-blue-300 hover:text-[#1E56E3]'
                      }`}
                  >
                    {dest.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* WEIGHT PRESETS & CHARGEABLE BADGE */}
          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-bold text-slate-700 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#1E56E3]" />
                Parcel Weight
              </span>
              <span
                key={chargeableWeight}
                className="sk-weight-pop inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200/70 text-[11px] font-extrabold text-[#1E56E3] tabular-nums"
              >
                Chargeable: {chargeableWeight} kg
                {isVolumetricHigher && (
                  <span className="text-[10px] font-bold text-amber-600">· Vol.</span>
                )}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {WEIGHT_PRESETS.map((w) => {
                const active = !isCustomWeight && weightKg === w;
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => {
                      setWeightKg(w);
                      setIsCustomWeight(false);
                    }}
                    className={`press-spring px-3.5 py-2 rounded-xl text-xs font-bold transition-[background-color,color,border-color,box-shadow] duration-150 border cursor-pointer tabular-nums ${active
                      ? 'bg-[#1E56E3] text-white border-[#1E56E3] shadow-md shadow-blue-600/20'
                      : 'bg-[#F4F7FC] text-slate-700 border-slate-200/80 hover:bg-blue-50 hover:border-blue-200 hover:text-[#1E56E3]'
                      }`}
                  >
                    {w} kg
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setIsCustomWeight(true)}
                className={`press-spring px-3.5 py-2 rounded-xl text-xs font-bold transition-[background-color,color,border-color,box-shadow] duration-150 border cursor-pointer ${isCustomWeight
                  ? 'bg-[#1E56E3] text-white border-[#1E56E3] shadow-md shadow-blue-600/20'
                  : 'bg-[#F4F7FC] text-slate-700 border-slate-200/80 hover:bg-blue-50 hover:border-blue-200 hover:text-[#1E56E3]'
                  }`}
              >
                Custom
              </button>

              {isCustomWeight && (
                <div className="sk-field-in flex items-center gap-1.5 bg-white border border-blue-200 rounded-xl px-2.5 py-1.5 shadow-xs">
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="100"
                    aria-label="Custom parcel weight in kilograms"
                    value={customWeight || weightKg}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0.1;
                      setCustomWeight(e.target.value);
                      setWeightKg(val);
                    }}
                    className="w-16 text-xs font-mono font-bold text-slate-900 focus:outline-none tabular-nums"
                    placeholder="0.5"
                    autoFocus
                  />
                  <span className="text-[11px] text-slate-500 font-bold">kg</span>
                </div>
              )}
            </div>
          </div>

          {/* PARCEL DIMENSIONS (FIXED & REQUIRED FOR ALL CARRIERS INCLUDING SPEED POST) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-slate-800 font-bold inline-flex items-center gap-1.5">
                Parcel Dimensions (L × W × H in cm)
                <span className="text-rose-500">*</span>
              </span>
              <span className="text-[10px] font-bold text-[#1E56E3] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                Required
              </span>
            </div>

            <div className="sk-accordion" data-open="true">
              <div className="sk-accordion-inner">
                <div className="mt-1 p-4 rounded-2xl bg-[#F4F7FC] border border-slate-200/80 space-y-3">
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { label: 'Length (cm)', val: length, setter: setLength },
                      { label: 'Width (cm)', val: width, setter: setWidth },
                      { label: 'Height (cm)', val: height, setter: setHeight }
                    ].map((dim) => (
                      <div key={dim.label}>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          {dim.label} <span className="text-rose-500">*</span>
                        </label>
                        <input
                          required
                          type="number"
                          min="1"
                          aria-label={dim.label}
                          value={dim.val}
                          onChange={(e) => dim.setter(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-[#1E56E3] focus:ring-2 focus:ring-blue-500/15 tabular-nums transition-[border-color,box-shadow]"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Live Actual vs Volumetric Comparison */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600 font-semibold">Actual Weight</span>
                      <span className="font-mono font-bold text-slate-800 tabular-nums">{deadWeightNum} kg</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className="h-full origin-left rounded-full bg-[#1E56E3] transition-transform duration-300"
                        style={{
                          transform: `scaleX(${Math.min(1, deadWeightNum / maxBarWeight)})`,
                          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)'
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-1">
                      <span className="text-slate-600 font-semibold">Volumetric ({length}×{width}×{height}/5000)</span>
                      <span className={`font-mono font-bold tabular-nums ${isVolumetricHigher ? 'text-amber-600' : 'text-slate-800'}`}>
                        {volumetricWeight} kg {isVolumetricHigher ? '(billed)' : ''}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className={`h-full origin-left rounded-full transition-transform duration-300 ${isVolumetricHigher ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                        style={{
                          transform: `scaleX(${Math.min(1, volumetricWeight / maxBarWeight)})`,
                          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)'
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* COD VALUE ACCORDION (IF COD AND FORWARD MODE) */}
          <div className="sk-accordion" data-open={!isReverseMode && paymentMode === 'cod' ? 'true' : 'false'}>
            <div className="sk-accordion-inner">
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-extrabold text-amber-900 block">COD Order Value</span>
                  <span className="text-[11px] text-amber-700 block">Amount courier collects at doorstep</span>
                </div>
                <div className="flex items-center gap-1 bg-white px-3 py-2 rounded-xl border border-amber-200 shadow-xs">
                  <span className="text-xs font-bold text-amber-900">₹</span>
                  <input
                    type="number"
                    min="100"
                    max="50000"
                    aria-label="COD order value in INR"
                    value={declaredValue}
                    onChange={(e) => setDeclaredValue(e.target.value)}
                    className="w-20 text-xs font-mono font-bold text-slate-900 focus:outline-none tabular-nums"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* SUBMIT BUTTON */}
          <ButtonLoader
            type="submit"
            loading={loading}
            loadingText="Calculating Live Rates..."
            icon={<Calculator className="w-4 h-4" />}
            className={`sk-cta-sheen btn-press w-full py-3.5 rounded-2xl text-sm font-extrabold shadow-lg transition-colors duration-200 ${isReverseMode
              ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 shadow-indigo-600/25'
              : 'bg-gradient-to-r from-[#1E56E3] to-[#1240B8] hover:from-[#1848C4] hover:to-[#0F359A] shadow-blue-600/25'
              }`}
          >
            {isReverseMode ? 'Check Reverse Pickup Rates' : 'Check Available Courier Rates'}
          </ButtonLoader>

          {error && (
            <div className="sk-field-in p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError('')}
                className="text-rose-500 hover:text-rose-800 p-0.5 rounded cursor-pointer"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </form>

        {/* LOADING SKELETON DISPLAY */}
        {loading && (
          <div className="mt-6 pt-5 border-t border-slate-100 space-y-3.5 animate-in fade-in duration-200">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-slate-700 uppercase tracking-wide flex items-center gap-2">
                <SpinnerArc size="sm" color="text-[#1E56E3]" />
                <TextShimmer variant="blue">Fetching Real-Time Courier Rates...</TextShimmer>
              </span>
              <span className="text-slate-400 font-semibold text-[11px]">Delhivery · Shadowfax · Xpressbees</span>
            </div>
            <SkeletonLoader type="carrier" count={3} />
          </div>
        )}

        {/* RESULTS DISPLAY */}
        {!loading && quotes.length > 0 && (
          <div className="mt-6 pt-5 border-t border-slate-100 space-y-3.5 animate-in fade-in duration-300">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-[#1E56E3]" />
                {quotes.length} {isReverseMode ? 'Reverse Couriers Available' : 'Couriers Available'}
              </span>
              <span className="text-slate-500 font-semibold text-[11px]">
                Sorted by lowest rate
              </span>
            </div>

            {/* SAVINGS CALLOUT BANNER */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-500/20 flex items-center justify-between gap-3 text-emerald-950 mask-rise">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-extrabold">
                    {isReverseMode
                      ? `Reverse Pickup Starting at ₹${lowestRate}!`
                      : `Save ~₹${potentialSavings} Per Parcel vs Courier Counter!`}
                  </p>
                  <p className="text-[11px] text-emerald-700 leading-tight">
                    {isReverseMode
                      ? 'Fast & reliable reverse parcel pickup from customer doorstep to your hub'
                      : `Retail counters charge ₹${standardCounterRate}+. SecureKaro rates start at only ₹${lowestRate}.`}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs font-black text-emerald-600 bg-emerald-100/70 px-2 py-1 rounded-lg">
                {isReverseMode ? 'Reverse Pickup' : '~45% OFF'}
              </span>
            </div>

            {/* QUOTES LIST */}
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {quotes.map((q, idx) => {
                const isCheapest = idx === 0;
                const totalRate = getQuoteFinalRate(q);
                const formattedRate = totalRate.toFixed(2);
                const displayName = getCleanCarrierName(q);
                const isSelected = selectedQuote?.slug === q.slug;
                const isCodMode = !isReverseMode && paymentMode === 'cod';
                const codFee = Number(q.codCharge || 0);
                const freightPart = isCodMode ? Math.max(0, totalRate - codFee) : totalRate;

                const delayIndex = (idx % 4) + 1;

                return (
                  <div
                    key={q.slug || idx}
                    onClick={() => setSelectedQuote(q)}
                    className={`p-3.5 rounded-2xl border transition grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_104px_145px] items-center gap-3 cursor-pointer mask-rise mask-rise-delay-${delayIndex} ${isSelected
                      ? 'bg-blue-50/70 border-[#1E56E3] shadow-sm'
                      : isCheapest
                        ? 'bg-emerald-50/40 border-emerald-300 hover:border-emerald-400'
                        : 'bg-slate-50/70 border-slate-200/80 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CarrierLogo slug={q.slug} name={q.carrierName || q.name} size="sm" />
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-black text-slate-900">
                            {displayName}
                          </span>
                          {isCheapest && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded-md">
                              Best Value
                            </span>
                          )}
                          {isReverseMode ? (
                            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.2 rounded border border-indigo-200">
                              Reverse Pickup
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-slate-500 bg-white px-1.5 py-0.2 rounded border border-slate-200">
                              {q.mode || 'Surface'}
                            </span>
                          )}
                          {q.zone && String(q.zone).trim() && !/domestic/i.test(String(q.zone)) && (
                            <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200">
                              {String(q.zone).replace(/\s*\(.*?\)\s*/g, '').trim()}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                          <span className="flex items-center gap-0.5">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {q.estimatedDays || q.eta || '2-3 Days'}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-0.5 text-amber-600 font-bold">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            {q.rating || 4.8}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Middle delivery duration readout */}
                    {(() => {
                      const rawEta = String(q.estimatedDays || q.eta || '');
                      let daysLabel = '';
                      const dmyMatch = rawEta.match(/(\d{2})-(\d{2})-(\d{4})/);
                      if (dmyMatch) {
                        const targetDate = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        const diffDays = Math.max(1, Math.round((targetDate - today) / (1000 * 60 * 60 * 24)));
                        daysLabel = `${diffDays} ${diffDays === 1 ? 'Day' : 'Days'}`;
                      } else {
                        const rangeMatch = rawEta.match(/(\d+(?:\s*[-–]\s*\d+)?)\s*days?/i);
                        if (rangeMatch) {
                          daysLabel = `${rangeMatch[1].replace(/\s+/g, '')} Days`;
                        }
                      }
                      if (!daysLabel) return <div className="hidden sm:block" />;
                      return (
                        <div className="hidden sm:flex flex-col items-center justify-center px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200/80 w-full">
                          <span className="text-xs font-black text-slate-800 leading-tight">{daysLabel}</span>
                          <span className="text-[10px] font-medium text-slate-500 leading-tight">Est. Delivery</span>
                        </div>
                      );
                    })()}

                    <div className="text-right shrink-0">
                      <div className="text-sm sm:text-base font-black text-slate-900 font-mono">
                        ₹{formattedRate}
                      </div>
                      {isReverseMode ? (
                        <span className="text-[10px] text-indigo-600 block -mt-0.5 font-bold">
                          Reverse Return
                        </span>
                      ) : isCodMode && codFee > 0 ? (
                        <span className="text-[10px] text-amber-700 block -mt-0.5 font-bold">
                          Freight ₹{freightPart.toFixed(0)} + COD ₹{codFee.toFixed(0)}
                        </span>
                      ) : (
                        <span className="text-[10px] text-emerald-600 block -mt-0.5 font-bold">
                          All-inclusive (₹4 off)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* CTA ACTION */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  if (onSelectCarrier && selectedQuote) {
                    onSelectCarrier({
                      ...selectedQuote,
                      fromPincode,
                      toPincode,
                      weightKg: chargeableWeight,
                      paymentMode: isReverseMode ? 'prepaid' : paymentMode,
                      freightType,
                      isReverse: isReverseMode
                    });
                  }
                  if (onGetStarted) {
                    onGetStarted({
                      fromPincode,
                      toPincode,
                      weightKg: chargeableWeight,
                      carrier: selectedQuote,
                      freightType,
                      isReverse: isReverseMode
                    });
                  }
                }}
                className="sk-cta-sheen btn-press w-full py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white text-xs sm:text-sm font-extrabold rounded-2xl shadow-lg shadow-emerald-600/20 transition-colors duration-200 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {isReverseMode
                    ? `Book Return at ₹${selectedQuote ? (selectedQuote.exactRate || selectedQuote.price) : lowestRate} with ${selectedQuote ? getCleanCarrierName(selectedQuote) : 'Cheapest Carrier'}`
                    : `Ship at ₹${selectedQuote ? (selectedQuote.exactRate || selectedQuote.price) : lowestRate} with ${selectedQuote ? getCleanCarrierName(selectedQuote) : 'Cheapest Carrier'}`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-[11px] text-slate-500 text-center mt-2 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>
                  {isReverseMode
                    ? 'Buyer Doorstep Inspection • Tamper-proof Bag • Direct Warehouse Delivery'
                    : 'Free Doorstep Pickup • Instant AWB • ₹50 Welcome Discount Included'}
                </span>
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

