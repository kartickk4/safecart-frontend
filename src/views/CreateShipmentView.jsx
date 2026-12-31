import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  ShieldCheck, CheckCircle2, ArrowRight, Download, Copy, Printer, Package, 
  Truck, ArrowLeft, Building, AlertTriangle, AlertCircle, ExternalLink, Link as LinkIcon, 
  Check, RotateCcw, MessageSquare, Camera, Sparkles, Bot, MapPin, Edit3, 
  Phone, Send, RefreshCw, Wallet, CreditCard, Banknote, QrCode, Landmark, Lock, X, ClipboardPaste,
  Star, ChevronRight, ChevronDown, ChevronUp, Zap, Award, Clock, Search, SlidersHorizontal, TrendingDown, Plane, Layers,
  LayoutGrid, List, Scale
} from 'lucide-react';
import { shipmentAPI, profileAPI, downloadShippingLabel } from '../services/api';
import RechargeModal from '../components/RechargeModal';
import CarrierLogo from '../components/CarrierLogo';
import PaymentCheckoutModal from '../components/PaymentCheckoutModal';
import KycVerificationModal from '../components/KycVerificationModal';
import { getSafeCarrierRates } from '../utils/carrierRateFallback';
import { formatCarrierName, formatAwbCode, dedupeQuotesByLowestBrand } from '../utils/formatters';
import { validatePhone, sanitizePhone, validatePincode, sanitizePincode, validateAmount, validateWeight } from '../utils/validators';
import { addShipmentToCache } from '../utils/shipmentCache';
import confetti from 'canvas-confetti';
import AnimatedNumber from '../components/AnimatedNumber';
import { getCopiedShipmentForm, saveCopiedShipmentForm } from '../utils/shipmentFormClipboard';



export default function CreateShipmentView({ onBack, onCreated, user, onOpenProfile, onUpdateUser }) {
  const [step, setStep] = useState(1); // 1: Form | 2: Success Confirmation Screen
  const [cashbackCounterVal, setCashbackCounterVal] = useState(0);
  const [showKycUpgradeModal, setShowKycUpgradeModal] = useState(false);
  const isInstantOnlyKyc = user?.kycTier === 'instant';
  const isFullKycPending = user?.kycFullStatus === 'pending_review';
  // Rewards system: Hide welcome offer if user has completed at least 1 order
  const [userShipmentsCount, setUserShipmentsCount] = useState(() => {
    return Number(user?.totalShipments || user?.shipmentsCount || 0);
  });

  useEffect(() => {
    let isMounted = true;
    shipmentAPI.getShipments({ limit: 1 })
      .then(res => {
        if (!isMounted) return;
        const total = res.data?.total !== undefined 
          ? Number(res.data.total) 
          : (Array.isArray(res.data?.shipments) ? res.data.shipments.length : (Array.isArray(res.data) ? res.data.length : 0));
        if (total > 0) {
          setUserShipmentsCount(total);
        }
      })
      .catch(() => {});
    return () => { isMounted = false; };
  }, []);

  const welcomeSlotsRemaining = user?.welcomeOffer
    ? (user.welcomeOffer.eligible !== undefined ? user.welcomeOffer.eligible === true : (user.welcomeOffer.enabled !== false && Number(user.welcomeOffer.remainingSlots ?? 0) > 0))
    : false;
  const isFirstShipment = welcomeSlotsRemaining && userShipmentsCount === 0 && (!user?.totalShipments || Number(user.totalShipments) === 0) && (!user?.shipmentsCount || Number(user.shipmentsCount) === 0);
  const welcomeDiscount = isFirstShipment ? 50 : 0;
  const [cashbackEarned, setCashbackEarned] = useState(0);
  const [cashbackDetails, setCashbackDetails] = useState(null);

  // Trigger celebratory confirmation burst + cashback count-up once when entering Step 2
  useEffect(() => {
    if (step !== 2) {
      setCashbackCounterVal(0);
      return;
    }
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let counterTimer;
    if (cashbackEarned > 0) {
      setCashbackCounterVal(0);
      counterTimer = setTimeout(() => {
        setCashbackCounterVal(cashbackEarned);
      }, prefersReducedMotion ? 0 : 260);
    }

    if (!prefersReducedMotion) {
      const hasCashback = cashbackEarned > 0;
      const fireTimer = setTimeout(() => {
        try {
          confetti({
            particleCount: hasCashback ? 55 : 32,
            spread: hasCashback ? 68 : 54,
            startVelocity: 32,
            gravity: 0.95,
            ticks: 160,
            origin: { y: 0.34 },
            colors: hasCashback
              ? ['#10b981', '#059669', '#1e56e3', '#f59e0b', '#34d399']
              : ['#10b981', '#1e56e3', '#38bdf8', '#34d399']
          });
        } catch (_) {}
      }, 150);

      return () => {
        clearTimeout(fireTimer);
        if (counterTimer) clearTimeout(counterTimer);
      };
    }

    return () => {
      if (counterTimer) clearTimeout(counterTimer);
    };
  }, [step, cashbackEarned]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSms, setCopiedSms] = useState(false);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [copiedPickupToken, setCopiedPickupToken] = useState(false);
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutModalData, setCheckoutModalData] = useState({
    amount: 0,
    routeFrom: '',
    routeTo: '',
    courierName: '',
    breakdown: null,
    quote: null
  });
  const [isPaymentDropdownOpen, setIsPaymentDropdownOpen] = useState(false);
  const [shipmentType, setShipmentType] = useState('forward'); // 'forward' | 'reverse'

  // Bank details are optional — users can withdraw on-demand via UPI or Bank transfer without adding bank info upfront.

  // Seller pickup address state
  const defaultPickupStreet = user?.pickupAddress?.street || user?.address || '';
  const defaultPickupCity = user?.pickupAddress?.city || user?.city || '';
  const defaultPickupState = user?.pickupAddress?.state || user?.state || '';
  const defaultPickupPincode = user?.pickupAddress?.pincode || user?.pincode || '';
  const [senderAddress, setSenderAddress] = useState(
    defaultPickupStreet ? `${defaultPickupStreet}${defaultPickupCity ? ', ' + defaultPickupCity : ''}` : ''
  );
  const [senderPincode, setSenderPincode] = useState(defaultPickupPincode);
  const [showPickupForm, setShowPickupForm] = useState(!defaultPickupStreet);
  const [pickupSavedNotice, setPickupSavedNotice] = useState('');

  // Form states
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [receiverAddress, setReceiverAddress] = useState('');
  const [receiverPincode, setReceiverPincode] = useState('');
  const [parcelWeight, setParcelWeight] = useState('0.5');
  const [parcelLength, setParcelLength] = useState('15');
  const [parcelWidth, setParcelWidth] = useState('10');
  const [parcelHeight, setParcelHeight] = useState('5');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [cityRoute, setCityRoute] = useState('');
  const [carrierSlug, setCarrierSlug] = useState('manual'); // 'manual' = user compares and selects from live rates by default
  const [showCarrierModal, setShowCarrierModal] = useState(false);
  const [showAutoCheapestModal, setShowAutoCheapestModal] = useState(false);
  const [autoCheapestQuote, setAutoCheapestQuote] = useState(null);
  const [userConfirmedCourier, setUserConfirmedCourier] = useState(false);
  const [carrierQuotes, setCarrierQuotes] = useState([]);
  const [smartRecommendation, setSmartRecommendation] = useState(null);
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [fetchingQuotes, setFetchingQuotes] = useState(false);
  const [carrierQuotesError, setCarrierQuotesError] = useState('');
  const [routeInfo, setRouteInfo] = useState(null);
  const [carrierTab, setCarrierTab] = useState('all'); // 'all' | 'cheapest' | 'nimbuspost' | 'shiprocket' | 'surface' | 'air' | 'heavy'
  const [carrierSearch, setCarrierSearch] = useState('');
  const [carrierSort, setCarrierSort] = useState('price'); // 'price' | 'rating'
  const [rateViewMode, setRateViewMode] = useState(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      return 'table';
    }
    return 'grid';
  }); // 'table' on tablet/laptop, 'grid' on mobile phones
  const [onlyCloseToWeight, setOnlyCloseToWeight] = useState(true);

  // Summary counts and stats
  const carrierStats = useMemo(() => {
    if (!carrierQuotes || carrierQuotes.length === 0) {
      return { total: 0, nimbusCount: 0, srCount: 0, airCount: 0, surfaceCount: 0, suitableCount: 0, heavyCount: 0, cheapest: null, highest: null, savings: 0 };
    }
    const targetW = parseFloat(parcelWeight) || 0.5;
    const maxCloseKg = Math.max(1.5, targetW * 2);
    const suitableQuotes = carrierQuotes.filter(q => q.isCloseToWeight !== false && (!q.minWeightKg || q.minWeightKg <= maxCloseKg));
    const heavyQuotes = carrierQuotes.filter(q => q.isCloseToWeight === false || (q.minWeightKg && q.minWeightKg > maxCloseKg));

    const activePool = onlyCloseToWeight && suitableQuotes.length > 0 ? suitableQuotes : carrierQuotes;
    const sorted = [...activePool].sort((a, b) => a.price - b.price);
    const cheapest = sorted[0];
    const highest = sorted[sorted.length - 1];
    const isSfxDirect = (q) => Boolean(q.isDirectShadowfax || q.aggregator === 'shadowfax_direct' || q.aggregator === 'direct' || ((q.baseSlug === 'shadowfax' || q.slug === 'shadowfax') && !(q.slug || '').startsWith('nimbus') && !(q.aggregator || '').toLowerCase().includes('nimbus')));
    const isDelDirect = (q) => Boolean(q.isDirectDelhivery || q.aggregator === 'delhivery_direct');
    const isNim = (q) => Boolean(!isSfxDirect(q) && !isDelDirect(q) && ((q.aggregator || '').toLowerCase().includes('nimbus') || (q.slug || '').startsWith('nimbus')));
    const isSr = (q) => Boolean(!isSfxDirect(q) && !isDelDirect(q) && !isNim(q));

    const nimbusCount = activePool.filter(isNim).length;
    const srCount = activePool.filter(isSr).length;
    const directCount = activePool.filter(q => isSfxDirect(q) || isDelDirect(q)).length;
    const airCount = activePool.filter(q => (q.mode || '').toLowerCase().includes('air') || (q.name || '').toLowerCase().includes('air')).length;
    const surfaceCount = activePool.filter(q => (q.mode || '').toLowerCase().includes('surface') || !(q.mode || '').toLowerCase().includes('air')).length;
    const savings = Math.max(0, (highest ? highest.price : 0) - (cheapest ? cheapest.price : 0));
    return {
      total: carrierQuotes.length,
      suitableCount: suitableQuotes.length,
      heavyCount: heavyQuotes.length,
      nimbusCount,
      srCount,
      directCount,
      airCount,
      surfaceCount,
      cheapest,
      highest,
      savings
    };
  }, [carrierQuotes, parcelWeight, onlyCloseToWeight]);

  const sortedCarrierQuotes = useMemo(() => {
    let list = [...carrierQuotes];
    const targetW = parseFloat(parcelWeight) || 0.5;
    const maxCloseKg = Math.max(1.5, targetW * 2);

    // Filter by Weight Proximity
    if (onlyCloseToWeight && carrierTab !== 'heavy') {
      list = list.filter(q => q.isCloseToWeight !== false && (!q.minWeightKg || q.minWeightKg <= maxCloseKg));
    } else if (carrierTab === 'heavy') {
      list = list.filter(q => q.isCloseToWeight === false || (q.minWeightKg && q.minWeightKg > maxCloseKg));
    }

    // Filter by Tab
    if (carrierTab === 'nimbuspost') {
      list = list.filter(q => (q.aggregator || '').toLowerCase().includes('nimbus') || (q.slug || '').startsWith('nimbus'));
    } else if (carrierTab === 'shiprocket') {
      list = list.filter(q => (q.aggregator || '').toLowerCase().includes('shiprocket') || !(q.slug || '').startsWith('nimbus'));
    } else if (carrierTab === 'surface') {
      list = list.filter(q => (q.mode || '').toLowerCase().includes('surface') || !(q.mode || '').toLowerCase().includes('air'));
    } else if (carrierTab === 'air') {
      list = list.filter(q => (q.mode || '').toLowerCase().includes('air') || (q.name || '').toLowerCase().includes('air'));
    } else if (carrierTab === 'cheapest') {
      list = list.slice(0, 6);
    }

    // Filter by Search Query
    if (carrierSearch.trim()) {
      const q = carrierSearch.toLowerCase();
      list = list.filter(item => 
        (item.name || '').toLowerCase().includes(q) || 
        (item.courierPartner || '').toLowerCase().includes(q) ||
        (item.aggregatorName || '').toLowerCase().includes(q) ||
        (item.serviceType || '').toLowerCase().includes(q) ||
        (item.weightSlab || '').toLowerCase().includes(q)
      );
    }

    // Deduplicate by courier brand, keeping only the lowest rate per brand
    list = dedupeQuotesByLowestBrand(list);

    // Sort
    if (carrierSort === 'price') {
      list.sort((a, b) => Number(a.exactRate ?? a.price ?? 0) - Number(b.exactRate ?? b.price ?? 0));
    } else if (carrierSort === 'rating') {
      list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }

    return list;
  }, [carrierQuotes, carrierTab, carrierSearch, carrierSort, onlyCloseToWeight, parcelWeight]);

  const [paymentMode, setPaymentMode] = useState('');
  const [codSettlementOption, setCodSettlementOption] = useState('deduct_from_cod'); // 'deduct_from_cod' (₹0 upfront) | 'pay_upfront' // 'prepaid' (Paid in Advance) | 'cod' (Cash on Delivery)
  const [codSettlementSpeed, setCodSettlementSpeed] = useState('standard'); // 'standard' (Free, T+5) | 'express' (₹3-₹5, 24h)
  const [returnAllowed, setReturnAllowed] = useState(true);
  const isNonEcommerce = user?.platformType !== 'ecommerce';
  const [photoReviewEnabled, setPhotoReviewEnabled] = useState(false);
  const [rtoProtectionEnabled, setRtoProtectionEnabled] = useState(false);
  const [rtoPrediction, setRtoPrediction] = useState(null);
  const [rtoPredicting, setRtoPredicting] = useState(false);

  // Debounced live RTO Predictor (address completeness + buyer historical RTO count)
  useEffect(() => {
    if (shipmentType === 'reverse') {
      setRtoPrediction(null);
      return;
    }
    const cleanPin = String(receiverPincode || '').replace(/\D/g, '').slice(0, 6);
    const cleanPhone = String(receiverPhone || '').replace(/\D/g, '').slice(-10);
    const trimmedAddr = String(receiverAddress || '').trim();
    if (cleanPin.length !== 6 && trimmedAddr.length < 10 && cleanPhone.length !== 10) {
      setRtoPrediction(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setRtoPredicting(true);
      try {
        const res = await shipmentAPI.predictRto({
          address: trimmedAddr,
          pincode: cleanPin,
          phone: cleanPhone,
          paymentMode: paymentMode === 'prepaid' ? 'prepaid' : 'cod',
          amount: Number(amount) || 0
        });
        if (!cancelled && res.data?.success) {
          setRtoPrediction(res.data);
        }
      } catch (_) {
        // Silent fail: never block shipment creation
      } finally {
        if (!cancelled) setRtoPredicting(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [shipmentType, receiverAddress, receiverPincode, receiverPhone, paymentMode, amount]);

  // Volumetric weight helper
  const volWeight = parseFloat((((parseFloat(parcelLength) || 15) * (parseFloat(parcelWidth) || 10) * (parseFloat(parcelHeight) || 5)) / 5000).toFixed(2));
  const activeBillableWeight = Math.max(parseFloat(parcelWeight) || 0.5, volWeight);

  // COD Upfront Fees & Settlement State
  const [codQuote, setCodQuote] = useState({
    deliveryCharge: 40,
    codCharge: 0,
    totalCharge: 40,
    walletBalance: Number(user?.walletBalance) || 0,
    canAdjustWallet: (Number(user?.walletBalance) || 0) >= 40,
    shortfall: Math.max(0, 40 - (Number(user?.walletBalance) || 0)),
    carrierName: 'Shadowfax Express'
  });
  const [fetchingCodQuote, setFetchingCodQuote] = useState(false);
  const [showCodPaymentModal, setShowCodPaymentModal] = useState(false);
  const [payingCodFee, setPayingCodFee] = useState(false);
  const [codPaymentMethod, setCodPaymentMethod] = useState('upi'); // 'upi' | 'card' | 'netbanking'
  const [codUpiId, setCodUpiId] = useState(user?.phone ? `${user.phone}@upi` : 'supplier@upi');

  // Live COD Quote calculation when COD is active
  useEffect(() => {
    if (paymentMode !== 'cod') return;
    let isMounted = true;
    const fetchQuote = async () => {
      setFetchingCodQuote(true);
      try {
        const res = await shipmentAPI.quoteCodFees({
          amount: Number(amount) || 0,
          senderPincode,
          receiverPincode,
          parcelWeight: parseFloat(parcelWeight) || 0.5,
          parcelLength: parseFloat(parcelLength) || 15,
          parcelWidth: parseFloat(parcelWidth) || 10,
          parcelHeight: parseFloat(parcelHeight) || 5,
          carrierSlug
        });
        if (isMounted && res.data) {
          setCodQuote(res.data);
        }
      } catch (_e) {
        const isShadowfax = /shadowfax/i.test(carrierSlug || '');
        const delCharge = 40;
        const cCharge = isShadowfax ? 0 : 45;
        const tot = delCharge + cCharge;
        const wb = Number(user?.walletBalance) || 0;
        if (isMounted) {
          setCodQuote({
            deliveryCharge: delCharge,
            codCharge: cCharge,
            totalCharge: tot,
            walletBalance: wb,
            canAdjustWallet: wb >= tot,
            shortfall: Math.max(0, tot - wb),
            carrierName: isShadowfax ? 'Shadowfax Direct' : 'Delhivery Express'
          });
        }
      } finally {
        if (isMounted) setFetchingCodQuote(false);
      }
    };

    const timer = setTimeout(fetchQuote, 350);
    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [paymentMode, senderPincode, receiverPincode, parcelWeight, parcelLength, parcelWidth, parcelHeight, carrierSlug, amount, user?.walletBalance]);

  // Phone verification state for mandatory first shipment phone check
  const hasExistingProfilePhone = Boolean((user?.phone && String(user.phone).trim().replace(/\D/g, '').length >= 10) || user?.isPhoneVerified);
  const [phoneVerified, setPhoneVerified] = useState(hasExistingProfilePhone);
  const [verifyPhone, setVerifyPhone] = useState(user?.phone || '');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [phoneSuccessMsg, setPhoneSuccessMsg] = useState('');
  const [resendTimer, setResendTimer] = useState(0);

  const handleSendPhoneOtp = async () => {
    if (!verifyPhone) {
      setPhoneError('Please enter your 10-digit mobile number.');
      return;
    }
    setPhoneLoading(true);
    setPhoneError('');
    setPhoneSuccessMsg('');
    try {
      const res = await profileAPI.sendPhoneOtp(verifyPhone);
      setPhoneOtpSent(true);
      setPhoneSuccessMsg(res.data?.message || 'Verification code sent via SMS.');
      setResendTimer(60);
      const timer = setInterval(() => {
        setResendTimer((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err) {
      setPhoneError(err.response?.data?.error || 'Failed to send OTP. Please check your phone number.');
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleVerifyPhoneOtp = async (otpOverride) => {
    const code = (otpOverride || phoneOtp || '').trim();
    if (!code || code.length < 6) {
      if (!otpOverride) setPhoneError('Please enter the 6-digit OTP code.');
      return;
    }
    setPhoneLoading(true);
    setPhoneError('');
    try {
      const res = await profileAPI.verifyPhoneOtp(verifyPhone, code);
      setPhoneVerified(true);
      setPhoneSuccessMsg('Phone verified successfully! You can now book your shipment.');
      const updatedPhone = res.data?.phone || verifyPhone;
      if (onUpdateUser) {
        onUpdateUser(res.data?.user || { ...user, phone: updatedPhone, isPhoneVerified: true });
      }
    } catch (err) {
      setPhoneError(err.response?.data?.error || 'Invalid or expired OTP. Please try again.');
    } finally {
      setPhoneLoading(false);
    }
  };

  // Success state
  const [createdData, setCreatedData] = useState(null);
  const [editingSpec, setEditingSpec] = useState(null); // 'originPin' | 'destPin' | 'weight' | 'amount' | null
  const [specDraft, setSpecDraft] = useState('');
  const [hasCopiedForm, setHasCopiedForm] = useState(() => Boolean(getCopiedShipmentForm(user)));
  const [formCopyFeedback, setFormCopyFeedback] = useState(''); // 'copied' | 'pasted' | ''

  useEffect(() => {
    const syncCopied = () => setHasCopiedForm(Boolean(getCopiedShipmentForm(user)));
    syncCopied();
    window.addEventListener('securekaro_shipment_form_copied', syncCopied);
    return () => window.removeEventListener('securekaro_shipment_form_copied', syncCopied);
  }, [user]);

  const handleCopyFill = () => {
    const ok = saveCopiedShipmentForm(user, {
      shipmentType,
      senderAddress,
      senderPincode,
      receiverName,
      receiverPhone,
      receiverAddress,
      receiverPincode,
      parcelWeight,
      parcelLength,
      parcelWidth,
      parcelHeight,
      description,
      amount,
      cityRoute,
      paymentMode,
      codSettlementOption,
      returnAllowed,
      photoReviewEnabled,
      rtoProtectionEnabled
    });
    if (ok) {
      setHasCopiedForm(true);
      setFormCopyFeedback('copied');
      setTimeout(() => setFormCopyFeedback(''), 2000);
    }
  };

  const handlePasteFill = () => {
    const saved = getCopiedShipmentForm(user);
    if (!saved) return;
    if (saved.shipmentType) setShipmentType(saved.shipmentType);
    if (saved.senderAddress !== undefined) setSenderAddress(saved.senderAddress);
    if (saved.senderPincode !== undefined) setSenderPincode(saved.senderPincode);
    if (saved.receiverName !== undefined) setReceiverName(saved.receiverName);
    if (saved.receiverPhone !== undefined) setReceiverPhone(saved.receiverPhone);
    if (saved.receiverAddress !== undefined) setReceiverAddress(saved.receiverAddress);
    if (saved.receiverPincode !== undefined) setReceiverPincode(saved.receiverPincode);
    if (saved.parcelWeight !== undefined) setParcelWeight(String(saved.parcelWeight));
    if (saved.parcelLength !== undefined) setParcelLength(String(saved.parcelLength));
    if (saved.parcelWidth !== undefined) setParcelWidth(String(saved.parcelWidth));
    if (saved.parcelHeight !== undefined) setParcelHeight(String(saved.parcelHeight));
    if (saved.description !== undefined) setDescription(saved.description);
    if (saved.amount !== undefined) setAmount(String(saved.amount));
    if (saved.cityRoute !== undefined) setCityRoute(saved.cityRoute);
    if (saved.paymentMode !== undefined) setPaymentMode(saved.paymentMode);
    if (saved.codSettlementOption !== undefined) setCodSettlementOption(saved.codSettlementOption);
    if (typeof saved.returnAllowed === 'boolean') setReturnAllowed(saved.returnAllowed);
    if (typeof saved.photoReviewEnabled === 'boolean') setPhotoReviewEnabled(saved.photoReviewEnabled);
    if (typeof saved.rtoProtectionEnabled === 'boolean') setRtoProtectionEnabled(saved.rtoProtectionEnabled);
    setError('');
    setFormCopyFeedback('pasted');
    setTimeout(() => setFormCopyFeedback(''), 2000);
  };

  const fetchQuotesForRoute = async (
    preferredSlug = null, 
    targetMode = paymentMode, 
    forcedShipmentType = shipmentType,
    forcedReceiverPin = null,
    forcedSenderPin = null,
    overrides = {}
  ) => {
    const isReverse = forcedShipmentType === 'reverse';
    const effectiveReceiverPin = forcedReceiverPin !== null ? forcedReceiverPin : receiverPincode;
    const effectiveSenderPin = forcedSenderPin !== null ? forcedSenderPin : senderPincode;
    const effectiveWeight = overrides.weight !== undefined ? overrides.weight : parcelWeight;
    const effectiveAmount = overrides.amount !== undefined ? overrides.amount : amount;
    const originPin = isReverse ? effectiveReceiverPin : effectiveSenderPin;
    const destPin = isReverse ? effectiveSenderPin : effectiveReceiverPin;

    if (!originPin || originPin.length < 6) {
      setError(isReverse ? 'Please enter a valid 6-digit Customer Pickup Pincode.' : 'Please provide a valid 6-digit Pickup Pincode.');
      return null;
    }
    if (!destPin || destPin.length < 6) {
      setError(isReverse ? 'Please provide a valid 6-digit Warehouse Return Destination Pincode.' : 'Please enter a valid 6-digit Receiver Delivery Pincode to view courier rates and ratings.');
      return null;
    }

    // Both pincodes are valid 6-digit codes; clear any previous validation alert
    setError('');
    setFetchingQuotes(true);
    setCarrierQuotesError('');

    try {
      const isCod = !isReverse && targetMode === 'cod';
      const decVal = parseFloat(effectiveAmount) || 2500;
      const resData = await getSafeCarrierRates({
        fromPincode: originPin,
        toPincode: destPin,
        weightKg: parseFloat(effectiveWeight) || 0.5,
        length: parseFloat(parcelLength) || 15,
        width: parseFloat(parcelWidth) || 10,
        height: parseFloat(parcelHeight) || 5,
        paymentMode: isReverse ? 'prepaid' : targetMode,
        cod: isCod ? 1 : 0,
        amount: decVal,
        declaredValue: decVal,
        isSecureShipment: false,
        isReverse: isReverse
      });

      // Backend already applies the exact platform ₹5 discount from the wallet charge
      const quotes = resData?.quotes || [];
      const smartRec = resData?.smartRecommendation || null;
      setCarrierQuotes(quotes);
      setSmartRecommendation(smartRec);
      setRouteInfo({
        fromZone: resData?.fromZone,
        toZone: resData?.toZone
      });

      let chosen = null;
      const isManualMode = (preferredSlug === 'manual' || carrierSlug === 'manual');
      if (preferredSlug && preferredSlug !== 'auto' && preferredSlug !== 'manual') {
        chosen = quotes.find(q => q.slug === preferredSlug);
      }
      if (!isManualMode) {
        if (!chosen && smartRec?.carrier) {
          chosen = quotes.find(q => q.slug === smartRec.carrier || q.baseSlug === smartRec.carrier);
        }
        if (!chosen && selectedQuote) {
          chosen = quotes.find(q => q.slug === selectedQuote.slug);
        }
        if (!chosen && quotes.length > 0) {
          chosen = quotes[0]; // Lowest price quote
        }
      } else if (selectedQuote && userConfirmedCourier) {
        // In manual mode, maintain the user's previously picked courier quote
        chosen = quotes.find(q => q.slug === selectedQuote.slug);
      }

      if (chosen && (!isManualMode || userConfirmedCourier)) {
        setSelectedQuote(chosen);
        setCarrierSlug(chosen.slug);

        // Sync codQuote state with courier-specific live COD charges
        const freight = Number(chosen.freightCharge || (isCod ? chosen.price - (chosen.codCharge || 0) : chosen.price) || 0);
        const codFee = Number(chosen.codCharge || 0);
        const total = Number(chosen.exactRate || chosen.price || (freight + codFee));
        const walletBal = Number(user?.walletBalance) || 0;
        const activeCount = codQuote?.activeShipmentsCount !== undefined ? codQuote.activeShipmentsCount : (user?.activeShipmentsCount || 0);
        const requiredReserve = 0;
        const totalRequired = total;

        setCodQuote(prev => ({
          ...prev,
          deliveryCharge: freight,
          codCharge: codFee,
          totalCharge: total,
          totalRequired,
          requiredReserve: 0,
          activeShipmentsCount: activeCount,
          walletBalance: walletBal,
          canAdjustWallet: walletBal >= totalRequired,
          shortfall: Math.max(0, totalRequired - walletBal),
          carrierName: chosen.courierPartner || chosen.name
        }));
      }

      return quotes;
    } catch (err) {
      console.error('Failed to fetch carrier quotes:', err);
      return [];
    } finally {
      setFetchingQuotes(false);
    }
  };

  const handleOpenCourierModal = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setError('');

    // Mandatory check: Supplier phone must be verified before first shipment
    if (!phoneVerified) {
      setError('Mobile Number Required: Please enter and verify your mobile number above to link it to your profile and proceed with booking.');
      setPhoneError('Please verify your mobile number here before proceeding with your shipment booking.');
      return;
    }
    if (!receiverName.trim()) {
      setError(shipmentType === 'reverse' ? 'Please enter the Customer Name.' : 'Please enter the Recipient Name.');
      return;
    }
    const phoneVal = validatePhone(receiverPhone);
    if (!phoneVal.isValid) {
      setError(shipmentType === 'reverse' ? `Customer Phone Error: ${phoneVal.error}` : `Recipient Phone Error: ${phoneVal.error}`);
      return;
    }
    if (!receiverAddress.trim()) {
      setError(shipmentType === 'reverse' ? 'Please enter the Customer Pickup Address.' : 'Please enter the Recipient Delivery Address.');
      return;
    }
    const senderPinVal = validatePincode(senderPincode);
    if (!senderPinVal.isValid) {
      setError(shipmentType === 'reverse' ? `Warehouse Return Destination PIN Error: ${senderPinVal.error}` : `Pickup PIN Error: ${senderPinVal.error}`);
      return;
    }
    const receiverPinVal = validatePincode(receiverPincode);
    if (!receiverPinVal.isValid) {
      setError(shipmentType === 'reverse' ? `Customer Pickup PIN Error: ${receiverPinVal.error}` : `Recipient Delivery PIN Error: ${receiverPinVal.error}`);
      return;
    }
    const amtVal = validateAmount(amount, { min: 1, max: 1000000 });
    if (!amtVal.isValid) {
      setError(`Parcel Declared Value Error: ${amtVal.error}`);
      return;
    }
    const wtVal = validateWeight(parcelWeight, { min: 0.05, max: 100 });
    if (!wtVal.isValid) {
      setError(`Parcel Weight Error: ${wtVal.error}`);
      return;
    }
    if (shipmentType !== 'reverse' && !paymentMode) {
      setError('Please select a Payment Mode (Prepaid or Cash on Delivery) before booking.');
      setIsPaymentDropdownOpen(true);
      return;
    }

    setShowCarrierModal(true);
    setError('');
    const quotes = await fetchQuotesForRoute(carrierSlug === 'manual' ? 'auto' : carrierSlug, shipmentType === 'reverse' ? 'prepaid' : paymentMode, shipmentType);
    if (quotes && quotes.length > 0) {
      setCarrierQuotes(quotes);
    }
  };

  const handleFinalizeWithCourier = async (quoteToUse = null) => {
    const quote = quoteToUse || selectedQuote;
    if (!quote) return;

    setUserConfirmedCourier(true);
    setCarrierSlug(quote.slug);
    setSelectedQuote(quote);
    setShowCarrierModal(false);

    const isCod = paymentMode === 'cod';
    const deliveryFee = Number(quote.freightCharge || (isCod ? quote.price - (quote.codCharge || 0) : quote.price) || quote.exactRate || 0);
    const codFee = isCod ? Number(quote.codCharge || 0) : 0;
    const totalShippingCharge = Number(quote.exactRate || quote.price || (deliveryFee + codFee));
    const currentWallet = Number(user?.walletBalance) || 0;
    const activeCount = user?.activeShipmentsCount !== undefined ? user.activeShipmentsCount : (codQuote?.activeShipmentsCount || 0);
    const requiredReserve = 0;
    const totalRequired = totalShippingCharge;

    setCodQuote(prev => ({
      ...prev,
      deliveryCharge: deliveryFee,
      codCharge: codFee,
      totalCharge: totalShippingCharge,
      totalRequired,
      requiredReserve: 0,
      activeShipmentsCount: activeCount,
      carrierName: quote.courierPartner || quote.name,
      walletBalance: currentWallet,
      canAdjustWallet: currentWallet >= totalRequired,
      shortfall: Math.max(0, totalRequired - currentWallet)
    }));

    // Always show Review Charges & Wallet Balance summary modal before booking
    setCheckoutModalData({
      amount: totalShippingCharge,
      routeFrom: senderPincode || defaultPickupCity || 'Origin',
      routeTo: receiverPincode || 'Destination',
      courierName: quote.courierPartner || quote.name || 'Courier Partner',
      breakdown: {
        freight: Math.max(0, deliveryFee - codFee),
        codFee: codFee,
        requiredReserve
      },
      quote
    });
    setShowCheckoutModal(true);
  };

  const executeBooking = async (overrideParams = null) => {
    setLoading(true);
    setError('');

    const targetCarrierSlug = overrideParams?.carrierSlug || selectedQuote?.slug || carrierSlug;
    const targetDeliveryCharge = overrideParams?.deliveryCharge || selectedQuote?.price || codQuote.deliveryCharge;

    const currentWalletBal = Number(user?.walletBalance) || 0;
    if (currentWalletBal < 0) {
      setError(`Your seller wallet balance is negative (-₹${Math.abs(currentWalletBal).toFixed(2)}). Shipment bookings are suspended until outstanding dues are cleared. Please recharge your wallet.`);
      setLoading(false);
      return;
    }

    try {
      const payload = {
        receiverName,
        receiverPhone,
        receiverAddress,
        receiverPincode,
        parcelWeight: parseFloat(parcelWeight) || 0.5,
        parcelLength: parseFloat(parcelLength) || 15,
        parcelWidth: parseFloat(parcelWidth) || 10,
        parcelHeight: parseFloat(parcelHeight) || 5,
        description: description?.trim() || 'General Merchandise Parcel',
        amount: Number(amount),
        city: cityRoute,
        senderAddress,
        senderPincode,
        senderPhone: user?.phone || verifyPhone || '',
        carrierSlug: targetCarrierSlug,
        fundEscrow: false,
        paymentMode: shipmentType === 'reverse' ? 'prepaid' : paymentMode,
        isPrepaid: shipmentType === 'reverse' ? true : paymentMode === 'prepaid',
        deductFromSettlement: paymentMode === 'cod' && codSettlementOption === 'deduct_from_cod',
        codFeePaymentMethod: paymentMode === 'cod' && codSettlementOption === 'deduct_from_cod' ? 'deduct_from_cod' : undefined,
        codSettlementSpeed: paymentMode === 'cod' && Number(amount) <= 2000 ? codSettlementSpeed : 'standard',
        returnAllowed: shipmentType === 'reverse' ? false : returnAllowed,
        photoReviewEnabled: shipmentType === 'reverse' ? false : Boolean(photoReviewEnabled),
        rtoProtectionEnabled: shipmentType === 'reverse' ? false : Boolean(rtoProtectionEnabled),
        deliveryCharge: targetDeliveryCharge,
        freightCharge: selectedQuote?.freightCharge !== undefined ? selectedQuote.freightCharge : (paymentMode === 'cod' ? Math.max(0, targetDeliveryCharge - (codQuote.codCharge || 0)) : targetDeliveryCharge),
        codCharge: shipmentType === 'reverse' ? 0 : codQuote.codCharge,
        totalCharge: selectedQuote?.exactRate || targetDeliveryCharge,
        shipmentType,
        isReverse: shipmentType === 'reverse'
      };

      if (overrideParams?.paidUpfront || overrideParams?.txnId) {
        payload.paidUpfront = true;
        payload.paymentTxnId = overrideParams.txnId || (`PAY_COD_${Date.now()}`);
      }

      const res = await shipmentAPI.createShipment(payload);

      // Instantly inject new shipment into client cache so All Shipments is up-to-date immediately
      try {
        const uScope = user?._id || user?.id || user?.email || (typeof localStorage !== 'undefined' ? (JSON.parse(localStorage.getItem('securekaro_user') || '{}')._id || JSON.parse(localStorage.getItem('securekaro_user') || '{}').email) : 'anon');
        addShipmentToCache(res.data, uScope, true);
        window.dispatchEvent(new CustomEvent('securekaro_shipments_updated', {
          detail: { newShipment: res.data }
        }));
        window.dispatchEvent(new Event('securekaro_refresh_shipments'));
      } catch (_) {}

      setCreatedData(res.data);
      const earned = res.data?.cashbackEarned !== undefined
        ? Number(res.data.cashbackEarned)
        : (res.data?.cashbackDetails?.amount !== undefined ? Number(res.data.cashbackDetails.amount) : 0);
      setCashbackEarned(earned);
      setCashbackDetails(res.data?.cashbackDetails || null);
      if (res.data?.walletBalanceRemaining !== undefined && onUpdateUser) {
        onUpdateUser({ ...user, walletBalance: Number(res.data.walletBalanceRemaining) });
      }
      setUserShipmentsCount(prev => prev + 1);
      if (onUpdateUser) {
        onUpdateUser({ totalShipments: (user?.totalShipments || 0) + 1, shipmentsCount: (user?.shipmentsCount || 0) + 1 });
      }
      setStep(2); // Move to Shipment Success Confirmation view (do not auto-popup details modal)
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) {}
    } catch (err) {
      console.error('Create Shipment API Error:', err);
      if (err.response?.status === 402 || 
          err.response?.data?.code === 'INSUFFICIENT_WALLET_BALANCE' || 
          err.response?.data?.code === 'COD_PAYMENT_REQUIRED' || 
          err.response?.data?.code === 'PREPAID_SHIPPING_PAYMENT_REQUIRED') {
        const data = err.response?.data || {};
        const fee = data.totalCharge || targetDeliveryCharge;
        setCheckoutModalData({
          amount: fee,
          routeFrom: senderPincode || defaultPickupCity || 'Origin',
          routeTo: receiverPincode || 'Destination',
          courierName: selectedQuote?.courierPartner || selectedQuote?.name || 'Courier Partner',
          breakdown: {
            freight: data.deliveryCharge || fee,
            codFee: data.codCharge || 0,
            requiredReserve: 0
          },
          quote: selectedQuote
        });
        setShowCheckoutModal(true);
        setError(data.message || 'Please complete shipping payment via Cashfree.');
      } else if (err.response?.status === 403 && (err.response?.data?.requiresFullKyc || err.response?.data?.code === 'FULL_KYC_REQUIRED_FOR_COD')) {
        const msg = err.response?.data?.error || 'COD orders require Full KYC verification (Udyam/Trade Licence & Bank Passbook). Complete Full KYC to unlock COD.';
        setError(msg);
        setShowKycUpgradeModal(true);
      } else {
        const msg = err.response?.data?.message || err.response?.data?.error || 'Failed to create shipment. Please verify bank details and recipient info.';
        setError(msg);
        if (err.response?.data?.code === 'PHONE_VERIFICATION_REQUIRED' || err.response?.data?.error === 'Phone verification required') {
          setPhoneVerified(false);
          setPhoneError('Phone verification is mandatory before booking your first shipment. Please verify below.');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (loading) return;
    setError('');

    // Mandatory check: Supplier phone must be verified before first shipment
    if (!phoneVerified) {
      setError('Mobile Number Required: Please enter and verify your mobile number above to link it to your profile and proceed with booking.');
      setPhoneError('Please verify your mobile number here before proceeding with your shipment booking.');
      return;
    }
    if (!receiverName.trim()) {
      setError(shipmentType === 'reverse' ? 'Please enter the Customer Name.' : 'Please enter the Recipient Name.');
      return;
    }
    const phoneVal = validatePhone(receiverPhone);
    if (!phoneVal.isValid) {
      setError(shipmentType === 'reverse' ? `Customer Phone Error: ${phoneVal.error}` : `Recipient Phone Error: ${phoneVal.error}`);
      return;
    }
    if (!receiverAddress.trim()) {
      setError(shipmentType === 'reverse' ? 'Please enter the Customer Pickup Address.' : 'Please enter the Recipient Delivery Address.');
      return;
    }
    const senderPinVal = validatePincode(senderPincode);
    if (!senderPinVal.isValid) {
      setError(shipmentType === 'reverse' ? `Warehouse Return Destination PIN Error: ${senderPinVal.error}` : `Pickup PIN Error: ${senderPinVal.error}`);
      return;
    }
    const receiverPinVal = validatePincode(receiverPincode);
    if (!receiverPinVal.isValid) {
      setError(shipmentType === 'reverse' ? `Customer Pickup PIN Error: ${receiverPinVal.error}` : `Recipient Delivery PIN Error: ${receiverPinVal.error}`);
      return;
    }
    const amtVal = validateAmount(amount, { min: 1, max: 1000000 });
    if (!amtVal.isValid) {
      setError(`Parcel Declared Value Error: ${amtVal.error}`);
      return;
    }
    const wtVal = validateWeight(parcelWeight, { min: 0.05, max: 100 });
    if (!wtVal.isValid) {
      setError(`Parcel Weight Error: ${wtVal.error}`);
      return;
    }
    if (shipmentType !== 'reverse' && !paymentMode) {
      setError('Please select a Payment Mode (Prepaid or Cash on Delivery) before booking.');
      setIsPaymentDropdownOpen(true);
      return;
    }

    // If user selected 'auto' (Auto-Select Cheapest Courier), show preview modal with lowest rate details first!
    if (carrierSlug === 'auto' && !userConfirmedCourier) {
      setLoading(true);
      try {
        let quotes = carrierQuotes;
        if (!quotes || quotes.length === 0) {
          quotes = await fetchQuotesForRoute('auto', shipmentType === 'reverse' ? 'prepaid' : paymentMode, shipmentType);
        }
        if (quotes && quotes.length > 0) {
          const sorted = [...quotes].sort((a, b) => a.price - b.price);
          const cheapest = sorted[0];
          setAutoCheapestQuote(cheapest);
          setShowAutoCheapestModal(true);
          return;
        }
      } catch (err) {
        console.error('Failed to resolve cheapest auto quote:', err);
      } finally {
        setLoading(false);
      }
    }

    // If user is in manual mode or has not explicitly chosen & confirmed their courier from the rates modal:
    // ALWAYS open the live courier rates comparison modal so user can view all options and pick!
    if (carrierSlug === 'manual' || !userConfirmedCourier || !selectedQuote) {
      await handleOpenCourierModal();
      return;
    }

    if (selectedQuote) {
      await handleFinalizeWithCourier(selectedQuote);
    } else {
      await handleOpenCourierModal();
    }
  };

  const handleCodUpfrontPay = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setPayingCodFee(true);
    setTimeout(async () => {
      setPayingCodFee(false);
      setShowCodPaymentModal(false);
      await executeBooking({
        txnId: `CF_COD_${Date.now()}`,
        paidUpfront: true,
        carrierSlug: selectedQuote?.slug || carrierSlug,
        deliveryCharge: selectedQuote?.price || codQuote.deliveryCharge
      });
    }, 1000);
  };

  return (
    <div className="px-4 py-5 md:p-8 max-w-4xl mx-auto space-y-5 md:space-y-8">
      {/* STEP 1: MULTI-STEP CREATION WIZARD */}
      {step === 1 && (
        <div className="space-y-5 sm:space-y-6">
          <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <button onClick={onBack} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500">
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">Create Courier Shipment Booking</h1>
                <p className="text-xs text-slate-500">Fill in the order details to book pickup with Indian carrier partners and Delivery Protection.</p>
              </div>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {hasCopiedForm && (
                <button
                  type="button"
                  onClick={handlePasteFill}
                  title="Paste previously copied form fields & settings"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold shadow-2xs transition active:scale-[0.97] cursor-pointer"
                >
                  {formCopyFeedback === 'pasted' ? <Check className="w-3.5 h-3.5" /> : <ClipboardPaste className="w-3.5 h-3.5" />}
                  <span>{formCopyFeedback === 'pasted' ? 'Pasted!' : 'Paste Fill'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyFill}
                title="Copy all current form fields & settings"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold shadow-2xs transition active:scale-[0.97] cursor-pointer"
              >
                {formCopyFeedback === 'copied' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-blue-600" />}
                <span>{formCopyFeedback === 'copied' ? 'Copied!' : 'Copy Fill'}</span>
              </button>
            </div>
          </div>

          {/* ₹50 First-Order Welcome Discount Banner */}
          {isFirstShipment && (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 shadow-sm animate-in fade-in duration-300">
              <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                <Zap className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-emerald-900">🎉 Welcome Offer (First 100 Users) — ₹50 OFF on Your First Shipment!</p>
                <p className="text-xs text-emerald-700 mt-0.5">Discount is automatically applied at checkout. Ships with zero extra charge from your first booking.</p>
              </div>
            </div>
          )}

          <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm space-y-5 sm:space-y-6">
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 text-red-700 text-xs font-medium border border-red-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setError('')}
                  className="text-red-500 hover:text-red-800 p-0.5 rounded cursor-pointer"
                  title="Dismiss"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* SHIPMENT TYPE SELECTOR: FORWARD DELIVERY VS REVERSE PICKUP */}
            <div className="p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200 flex flex-col sm:flex-row gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShipmentType('forward');
                  setPaymentMode('');
                  setSelectedQuote(null);
                  setCarrierQuotes([]);
                  if (senderPincode && receiverPincode && receiverPincode.length === 6) {
                    fetchQuotesForRoute(carrierSlug, 'prepaid', 'forward');
                  }
                }}
                className={`flex-1 py-3 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2.5 cursor-pointer ${
                  shipmentType === 'forward'
                    ? 'bg-white text-[#1E56E3] shadow-sm border border-slate-200/60 ring-2 ring-[#1E56E3]/15'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${shipmentType === 'forward' ? 'bg-blue-50 text-[#1E56E3]' : 'bg-slate-200 text-slate-500'}`}>
                  <Package className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-xs sm:text-sm">Forward Delivery</span>
                    {shipmentType === 'forward' && <span className="text-[9px] bg-blue-100 text-blue-700 font-black px-1.5 py-0.2 rounded-full">ACTIVE</span>}
                  </div>
                  <p className="text-[10px] text-slate-400 font-normal">Seller Hub → Customer Doorstep</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShipmentType('reverse');
                  setPaymentMode('prepaid'); // Reverse shipments never COD
                  setSelectedQuote(null);
                  setCarrierQuotes([]);
                  if (senderPincode && receiverPincode && receiverPincode.length === 6) {
                    fetchQuotesForRoute(carrierSlug, 'prepaid', 'reverse');
                  }
                }}
                className={`flex-1 py-3 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2.5 cursor-pointer ${
                  shipmentType === 'reverse'
                    ? 'bg-white text-[#1E56E3] shadow-sm border border-slate-200/60 ring-2 ring-[#1E56E3]/15'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${shipmentType === 'reverse' ? 'bg-blue-50 text-[#1E56E3]' : 'bg-slate-200 text-slate-500'}`}>
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-xs sm:text-sm">Reverse Pickup (RVP)</span>
                    {shipmentType === 'reverse' && <span className="text-[9px] bg-blue-100 text-[#1E56E3] font-black px-1.5 py-0.2 rounded-full">DOORSTEP QC</span>}
                  </div>
                  <p className="text-[10px] text-slate-400 font-normal">Customer Doorstep → Seller Hub</p>
                </div>
              </button>
            </div>

            {/* Mandatory Phone Verification Before First Shipment Card — hidden once verified */}
            {!phoneVerified && (
              <div className="p-6 rounded-3xl bg-gradient-to-r from-blue-50 to-indigo-50/70 border border-blue-200/90 space-y-4 shadow-2xs">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
                      <Phone className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-extrabold text-blue-950 text-sm">Mobile Phone Number Required</h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-200/80 text-blue-800">
                          PROFILE SETUP
                        </span>
                      </div>
                      <p className="text-xs text-blue-800 mt-1">
                        Your account does not have a registered mobile number yet. Please verify your 10-digit mobile number via OTP to receive courier pickup updates and book your shipment.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Phone Verification Box */}
                <div className="bg-white p-5 rounded-2xl border border-blue-200 space-y-4">
                  {phoneError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                      <span>{phoneError}</span>
                    </div>
                  )}

                  {phoneSuccessMsg && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{phoneSuccessMsg}</span>
                    </div>
                  )}

                  {!phoneOtpSent ? (
                    <div className="flex flex-col sm:flex-row items-center gap-3">
                      <div className="w-full sm:flex-1 relative">
                        <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                          Mobile Number (10 Digits) *
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 font-mono">+91</span>
                          <input
                            type="tel"
                            value={verifyPhone}
                            onChange={(e) => setVerifyPhone(e.target.value)}
                            placeholder="98765 43210"
                            className="w-full pl-12 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleSendPhoneOtp}
                        disabled={phoneLoading || !verifyPhone}
                        className="w-full sm:w-auto sm:self-end py-2.5 px-5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {phoneLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        <span>Send Verification OTP</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600">Enter the 6-digit OTP sent to <strong className="text-slate-900">{verifyPhone}</strong></span>
                        <button
                          type="button"
                          onClick={() => { setPhoneOtpSent(false); setPhoneOtp(''); }}
                          className="text-blue-600 hover:underline font-bold text-[11px] cursor-pointer"
                        >
                          Change Number
                        </button>
                      </div>

                      <div className="flex flex-col sm:flex-row items-center gap-3">
                        <input
                          type="text"
                          maxLength="6"
                          value={phoneOtp}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                            setPhoneOtp(val);
                            if (val.length === 6 && !phoneLoading) {
                              handleVerifyPhoneOtp(val);
                            }
                          }}
                          placeholder="Enter 6-digit OTP"
                          className="w-full sm:w-64 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-center text-base font-mono tracking-widest font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyPhoneOtp}
                          disabled={phoneLoading || phoneOtp.length < 4}
                          className="w-full sm:w-auto py-2.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          {phoneLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>Verify & Unlock First Shipment</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleSendPhoneOtp}
                          disabled={resendTimer > 0 || phoneLoading}
                          className="text-xs text-slate-500 hover:text-slate-800 font-bold transition disabled:opacity-40 cursor-pointer"
                        >
                          {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend OTP'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}



            {/* Courier Pickup Location Notice / Compact Hub Bar */}
            {senderAddress ? (
              <div className="flex items-center justify-between text-xs py-2.5 px-4 bg-slate-50 border border-slate-200/90 rounded-2xl text-slate-600">
                <div className="flex items-center gap-2.5 truncate">
                  <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 bg-blue-50 text-[#1E56E3]">
                    <Building className="w-3.5 h-3.5" />
                  </div>
                  <span className="truncate text-xs">
                    {shipmentType === 'reverse' ? 'Return Destination (Seller Hub): ' : 'Pickup Hub: '}
                    <strong className="text-slate-800">{senderAddress}</strong> {senderPincode ? `(Pincode: ${senderPincode})` : ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPickupForm(!showPickupForm)}
                  className="text-[11px] font-bold text-[#1E56E3] hover:underline shrink-0 ml-3"
                >
                  {showPickupForm ? 'Hide' : (shipmentType === 'reverse' ? 'Edit Warehouse Hub' : 'Edit Location')}
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-amber-900">
                      {shipmentType === 'reverse' ? 'No Seller Warehouse Return Address Set' : 'No Courier Pickup Address Set'}
                    </p>
                    <p className="text-[11px] text-amber-700 mt-0.5">
                      {shipmentType === 'reverse'
                        ? 'Couriers need your warehouse/shop address to deliver returned parcels.'
                        : 'Couriers need your warehouse/shop address to dispatch pickup executives.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPickupForm(true)}
                  className="shrink-0 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
                >
                  {shipmentType === 'reverse' ? 'Set Warehouse Address' : 'Set Pickup Address'}
                </button>
              </div>
            )}

            {/* Expandable Pickup Address Form */}
            {showPickupForm && (
              <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4 animate-in fade-in duration-200">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#1E56E3]" />
                    <span>Courier Parcel Pickup Details</span>
                  </h4>
                  {pickupSavedNotice && (
                    <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      {pickupSavedNotice}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Warehouse / Shop / Flat Pickup Address *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Shop 12, Ground Floor, MG Road Market"
                      value={senderAddress}
                      onChange={(e) => setSenderAddress(e.target.value)}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-slate-700">
                        Pickup Pincode *
                      </label>
                      {senderPincode && (
                        <span className={`text-[10px] font-mono font-bold flex items-center gap-1 ${
                          validatePincode(senderPincode).isValid ? 'text-emerald-600' : 'text-slate-400'
                        }`}>
                          {validatePincode(senderPincode).isValid ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Valid ✓</span>
                            </>
                          ) : (
                            <span>{sanitizePincode(senderPincode).length}/6</span>
                          )}
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="e.g. 560001"
                      value={senderPincode}
                      onChange={(e) => {
                        const pin = sanitizePincode(e.target.value);
                        setSenderPincode(pin);
                        if (error && error.toLowerCase().includes('pincode')) {
                          setError('');
                        }
                        if (pin.length === 6 && receiverPincode && receiverPincode.length === 6) {
                          fetchQuotesForRoute(carrierSlug, shipmentType === 'reverse' ? 'prepaid' : paymentMode, shipmentType, receiverPincode, pin);
                        }
                      }}
                      className={`w-full px-3.5 py-2 bg-slate-50 border rounded-xl text-xs font-mono font-bold focus:ring-2 focus:bg-white transition ${
                        senderPincode && validatePincode(senderPincode).isValid
                          ? 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/15'
                          : senderPincode && sanitizePincode(senderPincode).length === 6 && !validatePincode(senderPincode).isValid
                          ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15 bg-rose-50/40'
                          : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500'
                      }`}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!senderAddress || !senderPincode) return;
                      try {
                        await profileAPI.updateProfile({
                          address: senderAddress,
                          pincode: senderPincode,
                          pickupAddress: { street: senderAddress, pincode: senderPincode }
                        });
                        setPickupSavedNotice('✓ Saved to profile');
                        setTimeout(() => setPickupSavedNotice(''), 3000);
                      } catch (_err) {}
                      setShowPickupForm(false);
                    }}
                    className="px-4 py-2 bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold rounded-xl transition shadow-sm"
                  >
                    Confirm & Use for Pickup
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {shipmentType === 'reverse' ? 'Customer Name (Pickup Origin)' : 'Recipient Name'} *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={shipmentType === 'reverse' ? 'e.g. Rahul Sharma (Customer)' : 'e.g. Priya Nair'}
                    value={receiverName}
                    onChange={(e) => {
                      setReceiverName(e.target.value);
                      if (error && error.includes('Name')) setError('');
                    }}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">
                      {shipmentType === 'reverse' ? 'Customer Phone Number (for Pickup OTP)' : 'Recipient Phone Number'} *
                    </label>
                    {receiverPhone && (
                      <span className={`text-[10px] font-mono font-bold flex items-center gap-1 ${
                        validatePhone(receiverPhone).isValid ? 'text-emerald-600' : 'text-slate-400'
                      }`}>
                        {validatePhone(receiverPhone).isValid ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Valid Mobile ✓</span>
                          </>
                        ) : (
                          <span>{sanitizePhone(receiverPhone).length}/10</span>
                        )}
                      </span>
                    )}
                  </div>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    placeholder="e.g. 9876543210"
                    value={receiverPhone}
                    onChange={(e) => {
                      const sanitized = sanitizePhone(e.target.value);
                      setReceiverPhone(sanitized);
                      if (error && error.includes('Phone')) setError('');
                    }}
                    className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-xs focus:ring-2 focus:bg-white transition ${
                      receiverPhone && validatePhone(receiverPhone).isValid
                        ? 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/15'
                        : receiverPhone && sanitizePhone(receiverPhone).length === 10 && !validatePhone(receiverPhone).isValid
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15 bg-rose-50/40'
                        : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500'
                    }`}
                  />
                  {receiverPhone && sanitizePhone(receiverPhone).length === 10 && !validatePhone(receiverPhone).isValid && (
                    <p className="text-[10px] text-rose-600 font-semibold mt-1 flex items-center gap-1 animate-in fade-in duration-150">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      <span>{validatePhone(receiverPhone).error}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Parcel Value / Order Amount (₹ INR)</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 1500"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Indian Carrier Partner</label>

                  {selectedQuote ? (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <CarrierLogo slug={selectedQuote.baseSlug || selectedQuote.slug} name={selectedQuote.name} size="md" />
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-xs font-bold text-slate-900">{formatCarrierName(selectedQuote.name)}</h4>
                            <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                              <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" />
                              {selectedQuote.rating ? selectedQuote.rating.toFixed(1) : '4.6'}
                            </span>
                            {selectedQuote.isLowest && (
                              <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                Lowest Rate
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Delivery: <strong className="text-slate-800 font-mono font-bold">₹{selectedQuote.price}</strong> · ETA: <strong className="text-slate-800">{selectedQuote.eta}</strong>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleOpenCourierModal}
                        className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-lg text-xs font-semibold transition shrink-0 cursor-pointer"
                      >
                        Change
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <select
                        value={carrierSlug}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCarrierSlug(val);
                          setUserConfirmedCourier(false);
                          if (val === 'manual') {
                            handleOpenCourierModal();
                          } else if (val !== 'auto' && carrierQuotes.length > 0) {
                            const found = carrierQuotes.find(q => q.slug === val);
                            if (found) {
                              setSelectedQuote(found);
                              setUserConfirmedCourier(true);
                            }
                          } else if (val === 'auto') {
                            setSelectedQuote(null);
                          }
                        }}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500 focus:bg-white cursor-pointer"
                      >
                        <option value="manual">🔍 Manually Select Courier (Compare All Live Rates)</option>
                        <option value="auto">Auto-Select Cheapest Courier</option>
                        <option value="delhivery">Delhivery Express</option>
                        <option value="rapido">Rapido Parcel / Express (Hyperlocal & Surface)</option>
                        <option value="shadowfax">Shadowfax Technologies</option>
                        <option value="ekart">Ekart Logistics</option>
                        <option value="xpressbees">Xpressbees Logistics</option>
                        <option value="dtdc">DTDC Express</option>
                        <option value="ecom_express">Ecom Express</option>
                        <option value="bluedart">BlueDart Express</option>
                        <option value="indiapost">India Post Speed Post</option>
                      </select>

                      {carrierSlug === 'manual' && !selectedQuote && (
                        <button
                          type="button"
                          onClick={handleOpenCourierModal}
                          className="w-full py-2.5 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1E56E3] border border-blue-200 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                        >
                          <Search className="w-3.5 h-3.5" />
                          <span>Compare All Available Courier Rates &amp; Select</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Recipient / Customer Address */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {shipmentType === 'reverse' ? 'Customer Pickup Address (Doorstep)' : 'Recipient Street / Delivery Address'} *
                  <span className="text-[10px] text-slate-400 font-normal ml-1">
                    {shipmentType === 'reverse' ? '(Customer flat/house no., street, landmark for courier pickup)' : '(Flat/House no., Street, Landmark)'}
                  </span>
                </label>
                <textarea
                  rows="2"
                  required
                  placeholder={shipmentType === 'reverse' ? 'e.g. House 42, Green Park Avenue, Near Metro Station' : 'e.g. Flat 402, Sunshine Heights, Near Shivaji Park, Dadar West'}
                  value={receiverAddress}
                  onChange={(e) => {
                    setReceiverAddress(e.target.value);
                    if (error && error.includes('Address')) setError('');
                  }}
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:bg-white"
                ></textarea>
              </div>

              {/* Receiver Pincode + Parcel Weight — needed for auto carrier rate comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">
                      {shipmentType === 'reverse' ? 'Customer Pickup Pincode' : 'Receiver Pincode'} *
                    </label>
                    {receiverPincode && (
                      <span className={`text-[10px] font-mono font-bold flex items-center gap-1 ${
                        validatePincode(receiverPincode).isValid ? 'text-emerald-600' : 'text-slate-400'
                      }`}>
                        {validatePincode(receiverPincode).isValid ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Valid PIN ✓</span>
                          </>
                        ) : (
                          <span>{sanitizePincode(receiverPincode).length}/6</span>
                        )}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder={shipmentType === 'reverse' ? 'e.g. 560001 (Customer Pincode)' : 'e.g. 400001 (Mumbai)'}
                    value={receiverPincode}
                    onChange={(e) => {
                      const pin = sanitizePincode(e.target.value);
                      setReceiverPincode(pin);
                      if (error && error.toLowerCase().includes('pincode')) {
                        setError('');
                      }
                      if (pin.length === 6 && senderPincode && senderPincode.length === 6) {
                        setError('');
                        fetchQuotesForRoute(carrierSlug, shipmentType === 'reverse' ? 'prepaid' : paymentMode, shipmentType, pin, senderPincode);
                      }
                    }}
                    className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-xs font-mono focus:ring-2 focus:bg-white transition ${
                      receiverPincode && validatePincode(receiverPincode).isValid
                        ? 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/15'
                        : receiverPincode && sanitizePincode(receiverPincode).length === 6 && !validatePincode(receiverPincode).isValid
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15 bg-rose-50/40'
                        : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500'
                    }`}
                  />
                  {receiverPincode && sanitizePincode(receiverPincode).length === 6 && !validatePincode(receiverPincode).isValid && (
                    <p className="text-[10px] text-rose-600 font-semibold mt-1 flex items-center gap-1 animate-in fade-in duration-150">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      <span>{validatePincode(receiverPincode).error}</span>
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Dead Weight (kg)
                    </label>
                    {parcelWeight && (
                      <span className={`text-[10px] font-mono font-bold ${
                        validateWeight(parcelWeight).isValid ? 'text-emerald-600' : 'text-rose-500'
                      }`}>
                        {validateWeight(parcelWeight).isValid ? `${parcelWeight} kg ✓` : 'Invalid wt'}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    placeholder="0.5"
                    value={parcelWeight}
                    onChange={(e) => setParcelWeight(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  />
                </div>
              </div>

              {/* Live AI RTO Predictor Card */}
              {shipmentType !== 'reverse' && (rtoPredicting || rtoPrediction) && (
                <div className={`p-3.5 rounded-2xl border transition-all ${
                  !rtoPrediction
                    ? 'bg-slate-50 border-slate-200'
                    : rtoPrediction.riskLevel === 'HIGH'
                      ? 'bg-rose-50/80 border-rose-200'
                      : rtoPrediction.riskLevel === 'MEDIUM'
                        ? 'bg-amber-50/80 border-amber-200'
                        : 'bg-emerald-50/70 border-emerald-200'
                }`}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                        !rtoPrediction
                          ? 'bg-slate-100 text-slate-600 border-slate-200'
                          : rtoPrediction.riskLevel === 'HIGH'
                            ? 'bg-rose-100 text-rose-700 border-rose-300'
                            : rtoPrediction.riskLevel === 'MEDIUM'
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-emerald-100 text-emerald-700 border-emerald-300'
                      }`}>
                        {rtoPredicting && !rtoPrediction ? 'Analyzing...' : rtoPrediction.riskLabel}
                      </span>
                      {rtoPrediction && (
                        <span className="text-[11px] font-bold text-slate-700">
                          {rtoPrediction.rtoRiskPct}% RTO Risk · {rtoPrediction.deliveryProbability}% Delivery Chance
                        </span>
                      )}
                    </div>
                    {rtoPrediction && (
                      <span className="text-[10px] font-mono font-bold text-slate-500">
                        Address Score: {rtoPrediction.addressScore}/100
                      </span>
                    )}
                  </div>
                  {rtoPrediction && (
                    <div className="mt-2 space-y-1">
                      <p className="text-[11px] font-semibold text-slate-700">
                        {rtoPrediction.recommendation}
                      </p>
                      {Array.isArray(rtoPrediction.reasons) && rtoPrediction.reasons.length > 0 && (
                        <p className="text-[10px] text-slate-500">
                          {rtoPrediction.reasons.slice(0, 2).join(' · ')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Parcel Dimensions (L x W x H in cm) & Volumetric Weight Indicator */}
              <div className="p-3.5 bg-slate-50/80 border border-slate-200/90 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-800">Parcel Dimensions (cm)</span>
                    <span className="text-[10px] text-slate-500 ml-1.5 font-normal">Courier volumetric rate formula: (L × W × H) ÷ 5000</span>
                  </div>
                  <div className="text-[11px] font-bold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs">
                    Billable: <span className="text-indigo-600 font-mono font-black">{activeBillableWeight} kg</span>
                    {volWeight > (parseFloat(parcelWeight) || 0.5) && (
                      <span className="text-[9px] text-amber-600 ml-1 font-semibold">(Volumetric applied)</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Length (cm)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      placeholder="15"
                      value={parcelLength}
                      onChange={(e) => setParcelLength(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Width (cm)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      placeholder="10"
                      value={parcelWidth}
                      onChange={(e) => setParcelWidth(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Height (cm)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      placeholder="5"
                      value={parcelHeight}
                      onChange={(e) => setParcelHeight(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Shipping Route (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Mumbai → Bengaluru (Optional)"
                  value={cityRoute}
                  onChange={(e) => setCityRoute(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Parcel Contents Description</label>
                <textarea
                  rows="3"
                  required
                  placeholder="PlayStation 5 Console (Factory Sealed - Model CFI-1200)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:bg-white"
                ></textarea>
              </div>

              {/* Payment Mode Selection */}
              {shipmentType === 'reverse' ? (
                <div className="space-y-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-800">Reverse Logistics Freight Payment</label>
                    <p className="text-[11px] text-slate-500 -mt-0.5">Deducted from Seller Wallet (Zero Buyer Surcharges)</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-blue-50/80 border-2 border-blue-200 flex items-center justify-between shadow-2xs">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-[#1E56E3] text-white flex items-center justify-center font-bold text-xl shrink-0 shadow-sm">
                        ↩️
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs sm:text-sm font-black text-blue-950">
                            Reverse Freight &amp; Doorstep QC (Deducted from Seller Wallet)
                          </p>
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                            Seller Wallet Paid
                          </span>
                        </div>
                        <p className="text-[11px] text-blue-800 mt-1 leading-relaxed">
                          Customers never pay courier charges on return pickups. The lowest reverse freight ({selectedQuote ? `₹${selectedQuote.price}` : 'calculated live'}) is deducted directly from your seller wallet balance upon pickup booking.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-800">Payment Mode</label>
                    <p className="text-[11px] text-slate-500 -mt-0.5">How will the buyer pay for this shipment?</p>
                  </div>

                  {/* Negative Wallet Balance Alert Banner */}
                  {(Number(user?.walletBalance) || 0) < 0 && (
                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                      <div className="flex items-start gap-3">
                        <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-bold text-rose-900">
                            COD &amp; Offline Shipping Suspended — Negative Balance (-₹{Math.abs(Number(user?.walletBalance)).toFixed(2)})
                          </p>
                          <p className="text-[11px] text-rose-700 mt-0.5 leading-relaxed">
                            Your seller wallet balance is negative due to previous courier dues. Clear your dues now to instantly unlock <strong>Cash on Delivery (COD)</strong> and <strong>Prepaid</strong> bookings.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowRechargeModal(true)}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-md shadow-rose-600/20 flex items-center justify-center gap-1.5 shrink-0 transition active:scale-95 cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-300" />
                        <span>⚡ Recharge &amp; Unlock COD</span>
                      </button>
                    </div>
                  )}

                {/* Collapsible Dropdown Card */}
                <div className="rounded-2xl border-2 border-slate-200/90 bg-white overflow-hidden shadow-xs transition-all duration-200">
                  {/* Selected Mode Header — Click to open/close dropdown */}
                  <button
                    type="button"
                    onClick={() => setIsPaymentDropdownOpen(prev => !prev)}
                    className={`w-full p-3.5 text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                      paymentMode === 'cod'
                        ? 'bg-amber-50/60 hover:bg-amber-50/90'
                        : paymentMode === 'prepaid'
                        ? 'bg-blue-50/60 hover:bg-blue-50/90'
                        : 'bg-slate-50/80 hover:bg-slate-100/80'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 shadow-xs ${
                        paymentMode === 'cod'
                          ? 'bg-amber-100'
                          : paymentMode === 'prepaid'
                          ? 'bg-blue-100'
                          : 'bg-slate-200/70'
                      }`}>
                        {paymentMode === 'cod' ? '🚚' : '💳'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className={`text-xs sm:text-sm font-extrabold ${
                            paymentMode === 'cod'
                              ? 'text-amber-800'
                              : paymentMode === 'prepaid'
                              ? 'text-[#1E56E3]'
                              : 'text-slate-800'
                          }`}>
                            {paymentMode === 'cod'
                              ? 'Cash on Delivery (COD)'
                              : paymentMode === 'prepaid'
                              ? 'Prepaid (Paid in Advance)'
                              : 'Select Payment Mode'}
                          </p>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                            paymentMode === 'cod'
                              ? 'bg-amber-200/80 text-amber-900'
                              : paymentMode === 'prepaid'
                              ? 'bg-blue-200/80 text-blue-900'
                              : 'bg-slate-200 text-slate-700'
                          }`}>
                            {paymentMode ? 'Active' : 'Required'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {paymentMode === 'cod'
                            ? `Courier collects ${amount ? `₹${Number(amount).toLocaleString('en-IN')}` : 'cash'} at delivery • ${codSettlementOption === 'deduct_from_cod' ? 'Deduct fee from settlement (₹0 upfront)' : 'Pay fee now (Wallet/UPI)'}`
                            : paymentMode === 'prepaid'
                            ? 'Buyer paid you directly • ₹0 collected at delivery • Freight fee deducted from wallet'
                            : 'Choose Prepaid (Paid in Advance) or Cash on Delivery (COD)'}
                        </p>
                      </div>
                    </div>

                    <div className="w-8 h-8 rounded-xl bg-white border border-slate-200/90 flex items-center justify-center shrink-0 shadow-xs">
                      <ChevronDown className={`w-4 h-4 text-slate-600 transition-transform duration-300 ease-in-out ${
                        isPaymentDropdownOpen ? 'rotate-180 text-[#1E56E3]' : ''
                      }`} />
                    </div>
                  </button>

                  {/* Expandable Options Panel with Smooth Sliding Accordion Transition */}
                  <div className={`transition-all duration-300 ease-in-out overflow-hidden ${
                    isPaymentDropdownOpen ? 'max-h-[1400px] opacity-100 border-t border-slate-200/80 overflow-visible' : 'max-h-0 opacity-0 overflow-hidden pointer-events-none'
                  }`}>
                    <div className="p-3 bg-slate-50/70 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Prepaid (Paid in Advance) */}
                      <button
                        type="button"
                        onClick={async () => {
                          if ((Number(user?.walletBalance) || 0) < 0) {
                            alert(`🚫 Booking Suspended: Your seller wallet balance is negative (-₹${Math.abs(Number(user?.walletBalance)).toFixed(2)}). Please clear your balance in the Wallet tab.`);
                            return;
                          }
                          setPaymentMode('prepaid');
                          setTimeout(() => setIsPaymentDropdownOpen(false), 200);
                          if (senderPincode && receiverPincode && receiverPincode.length === 6) {
                            await fetchQuotesForRoute(carrierSlug, 'prepaid');
                          }
                        }}
                        className={`p-3.5 rounded-xl border-2 text-left transition-all duration-200 cursor-pointer ${
                          (Number(user?.walletBalance) || 0) < 0
                            ? 'border-slate-200 bg-slate-100/80 opacity-60 cursor-not-allowed'
                            : paymentMode === 'prepaid'
                            ? 'border-[#1E56E3] bg-blue-50/90 shadow-sm shadow-blue-100 ring-2 ring-blue-500/20'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xl">💳</span>
                          {paymentMode === 'prepaid' && (
                            <span className="w-5 h-5 rounded-full bg-[#1E56E3] flex items-center justify-center shadow-xs">
                              <Check className="w-3 h-3 text-white" />
                            </span>
                          )}
                        </div>
                        <p className={`text-xs sm:text-sm font-extrabold ${ paymentMode === 'prepaid' ? 'text-[#1E56E3]' : 'text-slate-800'}`}>Prepaid (Paid in Advance)</p>
                        <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                          Buyer already paid you directly (UPI, bank, store). Courier collects ₹0 from buyer. Courier freight fee deducted from your wallet.
                        </p>
                      </button>

                      {/* Cash on Delivery (COD) */}
                      <button
                        type="button"
                        onClick={async () => {
                          if ((Number(user?.walletBalance) || 0) < 0) {
                            alert(`🚫 COD Booking Suspended: Your seller wallet balance is negative (-₹${Math.abs(Number(user?.walletBalance)).toFixed(2)}). Please clear your balance in the Wallet tab.`);
                            return;
                          }
                          setPaymentMode('cod');
                          // Keep open so user can choose COD fee settlement option
                          if (senderPincode && receiverPincode && receiverPincode.length === 6) {
                            await fetchQuotesForRoute(carrierSlug, 'cod');
                          }
                        }}
                        className={`p-3.5 rounded-xl border-2 text-left transition-all duration-200 cursor-pointer ${
                          (Number(user?.walletBalance) || 0) < 0
                            ? 'border-slate-200 bg-slate-100/80 opacity-60 cursor-not-allowed'
                            : paymentMode === 'cod'
                            ? 'border-amber-500 bg-amber-50 shadow-sm shadow-amber-100 ring-2 ring-amber-500/20'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xl">🚚</span>
                          {paymentMode === 'cod' && (
                            <span className="w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center shadow-xs">
                              <Check className="w-3 h-3 text-white" />
                            </span>
                          )}
                        </div>
                        <p className={`text-xs sm:text-sm font-extrabold ${ paymentMode === 'cod' ? 'text-amber-700' : 'text-slate-800'}`}>Cash on Delivery (COD)</p>
                        {(Number(user?.walletBalance) || 0) < 0 ? (
                          <span className="inline-block mt-1 text-[9px] font-bold text-rose-700 bg-rose-100 border border-rose-200 px-1.5 py-0.5 rounded-full">
                            Suspended (Negative Balance)
                          </span>
                        ) : (
                          <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                            Courier collects parcel value ({amount ? `₹${Number(amount).toLocaleString('en-IN')}` : 'cash'}) at delivery. Money is remitted to your seller wallet for withdrawal.
                          </p>
                        )}
                      </button>
                    </div>

                    {/* INSTANT KYC COD RESTRICTION NOTICE */}
                    {paymentMode === 'cod' && isInstantOnlyKyc && (
                      <div className="mt-3 p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs space-y-2">
                        <div className="flex items-start gap-2.5">
                          <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                          <div className="flex-1">
                            <p className="font-extrabold text-amber-950">
                              {isFullKycPending
                                ? 'Full KYC Under Review (Max 10-12 hrs) — COD Pending'
                                : 'COD Requires Full KYC (Max 10-12 hrs Review)'}
                            </p>
                            <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                              {isFullKycPending
                                ? 'Your PAN, Udyam/Trade Licence & Bank Passbook are being reviewed by our team (Max 10-12 hrs). You can book Prepaid shipments now; COD will unlock once approved.'
                                : 'Your account has Instant KYC (Prepaid Only). Upload your PAN, Udyam/Trade Licence & Bank Passbook for Admin review (Max 10-12 hrs) to unlock Cash on Delivery.'}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pl-6">
                          <button
                            type="button"
                            onClick={() => setShowKycUpgradeModal(true)}
                            className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] shadow-xs transition cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{isFullKycPending ? 'View 10-12h Review Status' : 'Upgrade to Full KYC (Unlock COD)'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* COD SHIPPING CHARGE SETTLEMENT SELECTOR */}
                    {paymentMode === 'cod' && (
                      <div className="mt-3 p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-amber-50/90 to-orange-50/70 border border-amber-200/90 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></div>
                            <h4 className="text-xs font-black text-slate-900 uppercase tracking-tight">
                              How would you like to pay shipping charges?
                            </h4>
                          </div>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                            COD Settlement
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {/* Option 1: Deduct from Settlement (Recommended - ₹0 upfront) */}
                          <div
                            onClick={() => setCodSettlementOption('deduct_from_cod')}
                            className={`p-3 rounded-xl border transition-all cursor-pointer select-none flex items-start gap-2.5 ${
                              codSettlementOption === 'deduct_from_cod'
                                ? 'bg-white border-amber-500 shadow-xs ring-2 ring-amber-500/20'
                                : 'bg-white/70 border-slate-200/90 hover:bg-white hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="radio"
                              name="codSettlementOption"
                              checked={codSettlementOption === 'deduct_from_cod'}
                              onChange={() => setCodSettlementOption('deduct_from_cod')}
                              className="mt-0.5 text-amber-600 focus:ring-amber-500 cursor-pointer"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-black text-slate-900">Deduct from Settlement</span>
                                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  ₹0 Upfront
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-600 mt-1 leading-snug">
                                Shipping, COD fee, and RTO return charges (if delivery fails) are deducted from settlement. ₹0 upfront payment required.
                              </p>
                            </div>
                          </div>

                          {/* Option 2: Pay Upfront Now */}
                          <div
                            onClick={() => setCodSettlementOption('pay_upfront')}
                            className={`p-3 rounded-xl border transition-all cursor-pointer select-none flex items-start gap-2.5 ${
                              codSettlementOption === 'pay_upfront'
                                ? 'bg-white border-amber-500 shadow-xs ring-2 ring-amber-500/20'
                                : 'bg-white/70 border-slate-200/90 hover:bg-white hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="radio"
                              name="codSettlementOption"
                              checked={codSettlementOption === 'pay_upfront'}
                              onChange={() => setCodSettlementOption('pay_upfront')}
                              className="mt-0.5 text-amber-600 focus:ring-amber-500 cursor-pointer"
                            />
                            <div className="flex-1 min-w-0">
                              <span className="text-xs font-black text-slate-900">Pay Now (Wallet/UPI)</span>
                              <p className="text-[10px] text-slate-600 mt-1 leading-snug">
                                Pay courier charges now. Full order cash ({amount ? `₹${Number(amount).toLocaleString('en-IN')}` : 'COD cash'}) will be remitted to you upon delivery.
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* COD Payout Speed: Standard (Free) vs Express (≤₹2,000 only) */}
                        <div className="pt-3 border-t border-amber-200/70 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-extrabold text-amber-950">COD Payout Speed</span>
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white text-[#1E56E3] border border-blue-200">
                              {codSettlementSpeed === 'express' && Number(amount) <= 2000
                                ? `Express 24h · ₹${Number(amount) <= 1000 ? 3 : 4} Fee`
                                : 'Standard · Free (₹0)'}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setCodSettlementSpeed('standard')}
                              className={`p-3 rounded-xl border-2 text-left transition-colors cursor-pointer ${
                                codSettlementSpeed === 'standard' || Number(amount) > 2000
                                  ? 'bg-white border-emerald-500 shadow-xs'
                                  : 'bg-white/70 border-slate-200 hover:bg-white'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-black text-emerald-800">Standard COD</span>
                                <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">FREE</span>
                              </div>
                              <p className="text-[10px] text-slate-600 mt-1">₹0 fee · Settled in 5 days (T+5)</p>
                            </button>
                            <button
                              type="button"
                              disabled={Number(amount) > 2000}
                              onClick={() => {
                                if (Number(amount) <= 2000) setCodSettlementSpeed('express');
                              }}
                              className={`p-3 rounded-xl border-2 text-left transition-colors ${
                                Number(amount) > 2000
                                  ? 'bg-slate-100 border-slate-200 opacity-75 cursor-not-allowed'
                                  : codSettlementSpeed === 'express'
                                    ? 'bg-white border-[#1E56E3] shadow-xs cursor-pointer'
                                    : 'bg-white/70 border-slate-200 hover:bg-white cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className={`text-xs font-black ${Number(amount) > 2000 ? 'text-slate-500' : 'text-[#1E56E3]'}`}>Express 24h COD</span>
                                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${Number(amount) > 2000 ? 'bg-slate-200 text-slate-600' : 'bg-blue-100 text-[#1E56E3]'}`}>
                                  {Number(amount) > 2000 ? '≤₹2k only' : `₹${Number(amount) <= 1000 ? 3 : 4}`}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-600 mt-1">
                                {Number(amount) > 2000
                                  ? 'Only available for parcel value ₹2,000 or less'
                                  : '24h payout · ₹3 (≤₹1k), ₹4 (≤₹2k)'}
                              </p>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              )}

              {/* Return Policy, RTO Protection & Scale Photo (Forward Delivery Only) */}
              {shipmentType === 'forward' ? (
                <>
                  {/* Return Policy Selection */}
              <div className={`p-4 rounded-2xl border-2 transition-all flex items-center justify-between ${
                returnAllowed ? 'bg-amber-50/90 border-amber-300 shadow-xs' : 'bg-slate-50/80 border-slate-200'
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                    returnAllowed ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-500'
                  }`}>
                    <RotateCcw className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-slate-900">Enable Product Return Option for this Parcel</p>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        returnAllowed ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-slate-200 text-slate-700'
                      }`}>
                        {returnAllowed ? 'Returns Enabled' : 'Returns Disabled'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      When enabled, buyer can inspect and request a return within 24 hours of delivery. Included in tracking and courier notifications. You can also change this later.
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-4">
                  <input
                    type="checkbox"
                    checked={returnAllowed}
                    onChange={(e) => setReturnAllowed(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 border border-slate-300/80 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-amber-500 peer-checked:border-amber-500 shadow-inner"></div>
                </label>
              </div>

              {/* Smart RTO & Undelivered Protection (Available for all shipments: COD & Prepaid) */}
              <div className={`rounded-2xl border-2 overflow-hidden transition-all ${
                rtoProtectionEnabled
                  ? 'bg-emerald-50/90 border-emerald-400 shadow-xs'
                  : 'bg-slate-50/80 border-slate-200'
              }`}>
                <div className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                      rtoProtectionEnabled
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-200 text-slate-500'
                    }`}>
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-bold text-slate-900">RTO &amp; Undelivered Protection</p>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${rtoProtectionEnabled ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-slate-200 text-slate-700'}`}>
                          {rtoProtectionEnabled ? 'Protection Active' : 'Disabled'}
                        </span>
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                          ₹40 Seller Relief (Max 1x/week)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                        Unlocked for KYC-verified sellers shipping 5+ parcels/week. SecureKaro credits ₹40 Closed-Wallet relief if a protected parcel returns undelivered (limit 1 claim per 7 days).
                      </p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center shrink-0 ml-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rtoProtectionEnabled}
                      onChange={(e) => setRtoProtectionEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 border border-slate-300/80 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-emerald-600 peer-checked:border-emerald-600 shadow-inner"></div>
                  </label>
                </div>

                {/* Conditions panel — only shown when Protection is ON */}
                {rtoProtectionEnabled && (
                  <div className="border-t border-emerald-200 bg-white px-4 py-3.5 space-y-2.5">
                    <p className="text-[10px] font-black uppercase tracking-wider text-emerald-800">RTO Protection Benefits</p>
                    <div className="space-y-2">
                      <div className="flex items-start gap-2">
                        <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">✓</span>
                        <p className="text-[11px] text-slate-700 leading-relaxed">
                          <strong>₹40 Weekly Seller Relief:</strong> For KYC-verified sellers with 5+ parcels/week, SecureKaro credits <strong className="text-emerald-700">+₹40</strong> to your Closed Wallet once per rolling 7-day week on RTO.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Packed Parcel Photo on Weight Scale with Label (Default: OFF) */}
              <div className={`p-4 rounded-2xl border-2 transition-all ${
                photoReviewEnabled
                  ? 'bg-indigo-50/90 border-indigo-300 shadow-xs'
                  : 'bg-slate-50/80 border-slate-200'
              } flex items-center justify-between`}>
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                    photoReviewEnabled
                      ? 'bg-indigo-100 text-indigo-700'
                      : 'bg-slate-200 text-slate-500'
                  }`}>
                    <Scale className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-bold text-slate-900">Packed Parcel Photo on Weight Scale with Label</p>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        photoReviewEnabled
                          ? 'bg-indigo-100 text-indigo-800 border border-indigo-300'
                          : 'bg-slate-200 text-slate-700'
                      }`}>
                        {photoReviewEnabled ? 'Enabled' : 'Optional (Off)'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                      Optional: Turn on if you want to upload a photo of the packed parcel resting on a weight scale showing weight &amp; shipping label before courier pickup for dispute protection.
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center shrink-0 ml-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={photoReviewEnabled}
                    onChange={(e) => setPhotoReviewEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 border border-slate-300/80 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-indigo-600 peer-checked:border-indigo-600 shadow-inner"></div>
                </label>
              </div>
            </>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 px-6 bg-[#1E56E3] hover:bg-[#1649CC] shadow-blue-500/25 text-white font-extrabold text-sm rounded-2xl shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                <span>Processing Booking...</span>
              </div>
            ) : shipmentType === 'reverse' ? (
              selectedQuote ? (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>Book Reverse Pickup with {selectedQuote.name} (₹{selectedQuote.price})</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>Book Reverse Pickup</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </>
              )
            ) : userConfirmedCourier && selectedQuote ? (
              paymentMode === 'cod' ? (
                codQuote.canAdjustWallet ? (
                  <>
                    <span>Finalize COD Shipment with {formatCarrierName(selectedQuote.name)} (₹{selectedQuote.price})</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Pay & Finalize COD with {formatCarrierName(selectedQuote.name)} (₹{selectedQuote.price})</span>
                  </>
                )
              ) : (
                <>
                  <span>Finalize Shipment with {formatCarrierName(selectedQuote.name)} (₹{selectedQuote.price})</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )
            ) : (
              <>
                <Search className="w-5 h-5" />
                <span>Compare Rates &amp; Select Courier</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </>
            )}
          </button>
            </form>

            {/* Courier Rates & Customer Ratings Comparison Modal */}
            {showCarrierModal && typeof document !== 'undefined' && createPortal(
              <div className="fixed inset-0 z-[120] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-0 overflow-hidden animate-in fade-in duration-200">
                <div className="bg-white rounded-none w-screen h-[100dvh] max-w-none max-h-none shadow-2xl border-0 flex flex-col overflow-hidden">
                  
                  {/* Modal Header */}
                  <div className="px-3 py-2.5 sm:p-6 bg-gradient-to-b from-slate-50/90 to-white border-b border-slate-100 shrink-0">
                    <div className="flex items-center justify-between gap-2 sm:gap-4">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
                          {shipmentType === 'reverse' ? <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Truck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                        </span>
                        <h3 className="text-sm sm:text-xl font-black text-slate-900 tracking-tight truncate">
                          {shipmentType === 'reverse' ? (
                            <>
                              <span className="sm:hidden">Select Reverse Courier</span>
                              <span className="hidden sm:inline">Select Courier Partner for Reverse Pickup (RVP)</span>
                            </>
                          ) : (
                            <>
                              <span className="sm:hidden">Select Courier Partner</span>
                              <span className="hidden sm:inline">Select Courier Partner for Delivery</span>
                            </>
                          )}
                        </h3>
                        <span className="hidden sm:inline-flex text-[11px] font-extrabold text-blue-700 bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 rounded-full items-center gap-1 shadow-2xs shrink-0">
                          <Sparkles className="w-3 h-3 text-blue-600" />
                          {shipmentType === 'reverse' ? 'Reverse QC Arbitrage Engine' : 'Hybrid Rate Engine'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowCarrierModal(false)}
                        className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
                        title="Close Modal"
                      >
                        <X className="w-4 h-4 sm:w-5 sm:h-5" />
                      </button>
                    </div>

                    {/* Route & Shipment Meta Bar (Click any pill to edit & recalculate rates) */}
                    <div className="mt-2 pt-2 sm:mt-4 sm:pt-3 border-t border-slate-100 flex flex-nowrap sm:flex-wrap items-center justify-between gap-1.5 sm:gap-3 text-[11px] sm:text-xs text-slate-600 overflow-x-auto sm:overflow-visible scrollbar-none">
                      <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap sm:flex-wrap relative shrink-0">
                        <div className="flex items-center gap-1.5 sm:gap-2 bg-white px-2 py-1 sm:px-3 sm:py-1.5 rounded-xl border border-blue-200/90 shadow-2xs font-mono text-[11px] sm:text-xs font-bold text-slate-800 whitespace-nowrap">
                          {editingSpec === 'originPin' ? (
                            <span className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0"></span>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                autoFocus
                                value={specDraft}
                                onChange={(e) => setSpecDraft(sanitizePincode(e.target.value))}
                                onKeyDown={async (e) => {
                                  if (e.key === 'Escape') { setEditingSpec(null); return; }
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    const pinVal = validatePincode(specDraft);
                                    if (!pinVal.isValid) { setError(pinVal.error); return; }
                                    setEditingSpec(null);
                                    if (shipmentType === 'reverse') {
                                      setReceiverPincode(pinVal.sanitized);
                                      await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, pinVal.sanitized, senderPincode);
                                    } else {
                                      setSenderPincode(pinVal.sanitized);
                                      await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, receiverPincode, pinVal.sanitized);
                                    }
                                  }
                                }}
                                onBlur={async () => {
                                  const pinVal = validatePincode(specDraft);
                                  setEditingSpec(null);
                                  if (!pinVal.isValid) return;
                                  const currentOrigin = shipmentType === 'reverse' ? receiverPincode : senderPincode;
                                  if (pinVal.sanitized === currentOrigin) return;
                                  if (shipmentType === 'reverse') {
                                    setReceiverPincode(pinVal.sanitized);
                                    await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, pinVal.sanitized, senderPincode);
                                  } else {
                                    setSenderPincode(pinVal.sanitized);
                                    await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, receiverPincode, pinVal.sanitized);
                                  }
                                }}
                                className="w-16 px-1.5 py-0.5 rounded-md border border-blue-400 bg-blue-50/50 text-slate-900 font-mono text-xs font-bold outline-none"
                              />
                            </span>
                          ) : (
                            <button
                              type="button"
                              title="Click to edit origin pincode"
                              onClick={() => {
                                setEditingSpec('originPin');
                                setSpecDraft(shipmentType === 'reverse' ? (receiverPincode || '') : (senderPincode || ''));
                              }}
                              className="flex items-center gap-1.5 text-slate-700 hover:text-blue-700 cursor-pointer transition rounded px-0.5"
                            >
                              <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                              <span className="underline decoration-dotted decoration-slate-300 underline-offset-2">
                                {shipmentType === 'reverse' ? (receiverPincode || 'Customer') : (senderPincode || 'Sender')}
                              </span>
                            </button>
                          )}

                          <ArrowRight className="w-3.5 h-3.5 text-blue-500 shrink-0" />

                          {editingSpec === 'destPin' ? (
                            <span className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                autoFocus
                                value={specDraft}
                                onChange={(e) => setSpecDraft(sanitizePincode(e.target.value))}
                                onKeyDown={async (e) => {
                                  if (e.key === 'Escape') { setEditingSpec(null); return; }
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    const pinVal = validatePincode(specDraft);
                                    if (!pinVal.isValid) { setError(pinVal.error); return; }
                                    setEditingSpec(null);
                                    if (shipmentType === 'reverse') {
                                      setSenderPincode(pinVal.sanitized);
                                      await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, receiverPincode, pinVal.sanitized);
                                    } else {
                                      setReceiverPincode(pinVal.sanitized);
                                      await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, pinVal.sanitized, senderPincode);
                                    }
                                  }
                                }}
                                onBlur={async () => {
                                  const pinVal = validatePincode(specDraft);
                                  setEditingSpec(null);
                                  if (!pinVal.isValid) return;
                                  const currentDest = shipmentType === 'reverse' ? senderPincode : receiverPincode;
                                  if (pinVal.sanitized === currentDest) return;
                                  if (shipmentType === 'reverse') {
                                    setSenderPincode(pinVal.sanitized);
                                    await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, receiverPincode, pinVal.sanitized);
                                  } else {
                                    setReceiverPincode(pinVal.sanitized);
                                    await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, pinVal.sanitized, senderPincode);
                                  }
                                }}
                                className="w-16 px-1.5 py-0.5 rounded-md border border-blue-400 bg-blue-50/50 text-blue-800 font-mono text-xs font-extrabold outline-none"
                              />
                            </span>
                          ) : (
                            <button
                              type="button"
                              title="Click to edit destination pincode"
                              onClick={() => {
                                setEditingSpec('destPin');
                                setSpecDraft(shipmentType === 'reverse' ? (senderPincode || '') : (receiverPincode || ''));
                              }}
                              className="flex items-center gap-1.5 text-blue-700 font-extrabold hover:text-blue-900 cursor-pointer transition rounded px-0.5"
                            >
                              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                              <span className="underline decoration-dotted decoration-blue-300 underline-offset-2">
                                {shipmentType === 'reverse' ? (senderPincode || 'Warehouse') : receiverPincode}
                              </span>
                            </button>
                          )}
                        </div>

                        {/* Weight Pill (Click to swipe .5, 1, 2, 3... kg) */}
                        <div className="relative">
                          <button
                            type="button"
                            title="Click to adjust weight (kg)"
                            onClick={() => {
                              if (editingSpec === 'weight') {
                                setEditingSpec(null);
                              } else {
                                setEditingSpec('weight');
                                setSpecDraft(String(parcelWeight || '0.5'));
                              }
                            }}
                            className={`flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border text-xs font-semibold shadow-2xs cursor-pointer transition ${
                              editingSpec === 'weight' ? 'border-blue-500 ring-2 ring-blue-500/15 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-blue-300'
                            }`}
                          >
                            <span className="text-slate-400 font-medium">Weight:</span>
                            <strong className="text-slate-900 font-mono">{activeBillableWeight} kg</strong>
                          </button>

                          {editingSpec === 'weight' && (
                            <div className="absolute left-0 top-full mt-2 z-30 w-64 bg-white rounded-2xl border border-slate-200 shadow-xl p-3.5 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Swipe Weight (kg)</span>
                                <span className="text-sm font-black font-mono text-blue-700">{specDraft || parcelWeight} kg</span>
                              </div>
                              <input
                                type="range"
                                min="0.5"
                                max="20"
                                step="0.5"
                                value={Math.min(20, Math.max(0.5, parseFloat(specDraft) || 0.5))}
                                onChange={(e) => setSpecDraft(e.target.value)}
                                onMouseUp={async (e) => {
                                  const w = e.currentTarget.value;
                                  setParcelWeight(w);
                                  await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, receiverPincode, senderPincode, { weight: w });
                                }}
                                onTouchEnd={async (e) => {
                                  const w = e.currentTarget.value;
                                  setParcelWeight(w);
                                  await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, receiverPincode, senderPincode, { weight: w });
                                }}
                                className="w-full accent-blue-600 cursor-pointer"
                              />
                              <div className="flex flex-wrap gap-1.5">
                                {[0.5, 1, 2, 3, 5, 10].map((w) => (
                                  <button
                                    key={w}
                                    type="button"
                                    onClick={async () => {
                                      const wStr = String(w);
                                      setSpecDraft(wStr);
                                      setParcelWeight(wStr);
                                      setEditingSpec(null);
                                      await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, receiverPincode, senderPincode, { weight: wStr });
                                    }}
                                    className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                                      Number(specDraft) === w
                                        ? 'bg-blue-600 text-white border-blue-600'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50'
                                    }`}
                                  >
                                    {w} kg
                                  </button>
                                ))}
                              </div>
                              <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-100">
                                <button
                                  type="button"
                                  onClick={() => setEditingSpec(null)}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                                >
                                  Done
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Amount Pill (Click to type Amount) */}
                        {editingSpec === 'amount' ? (
                          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-blue-400 text-xs text-slate-600 font-semibold shadow-2xs">
                            <span className="text-slate-400 font-medium">Amount:</span>
                            <span className="text-slate-500 font-mono">₹</span>
                            <input
                              type="number"
                              inputMode="numeric"
                              min="1"
                              max="1000000"
                              autoFocus
                              value={specDraft}
                              onChange={(e) => setSpecDraft(e.target.value)}
                              onKeyDown={async (e) => {
                                if (e.key === 'Escape') { setEditingSpec(null); return; }
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  const amtVal = validateAmount(specDraft, { min: 1, max: 1000000 });
                                  if (!amtVal.isValid) { setError(amtVal.error); return; }
                                  const nextAmt = String(amtVal.value);
                                  setAmount(nextAmt);
                                  setEditingSpec(null);
                                  await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, receiverPincode, senderPincode, { amount: nextAmt });
                                }
                              }}
                              onBlur={async () => {
                                const amtVal = validateAmount(specDraft, { min: 1, max: 1000000 });
                                setEditingSpec(null);
                                if (!amtVal.isValid) return;
                                const nextAmt = String(amtVal.value);
                                if (nextAmt === String(amount)) return;
                                setAmount(nextAmt);
                                await fetchQuotesForRoute(carrierSlug, paymentMode, shipmentType, receiverPincode, senderPincode, { amount: nextAmt });
                              }}
                              className="w-20 px-1 py-0.5 rounded-md border border-blue-200 bg-blue-50/40 text-slate-900 font-mono text-xs font-bold outline-none"
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            title="Click to edit amount"
                            onClick={() => {
                              setEditingSpec('amount');
                              setSpecDraft(String(amount || ''));
                            }}
                            className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 hover:border-blue-300 text-xs text-slate-600 font-semibold shadow-2xs cursor-pointer transition"
                          >
                            <span className="text-slate-400 font-medium">Amount:</span>
                            <strong className="text-slate-900 font-mono underline decoration-dotted decoration-slate-300 underline-offset-2">
                              ₹{Number(amount || 2500).toLocaleString('en-IN')}
                            </strong>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2 font-medium shrink-0">
                        {shipmentType === 'reverse' ? (
                          <span className="bg-blue-50 text-blue-800 border border-blue-200 px-2 py-1 sm:px-2.5 rounded-lg font-bold whitespace-nowrap">
                            <span className="sm:hidden">↩️ Reverse QC</span>
                            <span className="hidden sm:inline">↩️ Reverse Pickup (Doorstep QC)</span>
                          </span>
                        ) : (
                          <div className="inline-flex items-center p-0.5 bg-white rounded-xl border border-slate-200 shadow-2xs gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                if (paymentMode !== 'prepaid') {
                                  setPaymentMode('prepaid');
                                  await fetchQuotesForRoute(carrierSlug, 'prepaid', shipmentType);
                                }
                              }}
                              disabled={fetchingQuotes}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                                paymentMode === 'prepaid'
                                  ? 'bg-blue-600 text-white shadow-xs'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>Prepaid</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (paymentMode !== 'cod') {
                                  setPaymentMode('cod');
                                  await fetchQuotesForRoute(carrierSlug, 'cod', shipmentType);
                                }
                              }}
                              disabled={fetchingQuotes}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                                paymentMode === 'cod'
                                  ? 'bg-amber-600 text-white shadow-xs'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              <span>Cash on Delivery (COD)</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Smart Routing Engine recommendation banner removed */}

                    {/* Interactive Aggregator Tabs & Filter Controls */}
                    {!fetchingQuotes && !carrierQuotesError && carrierQuotes.length > 0 && (
                      <div className="mt-2 pt-2 sm:mt-4 sm:pt-3 border-t border-slate-100 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2 sm:gap-3">
                        {/* Tabs */}
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none text-[11px] sm:text-xs">
                          <button
                            type="button"
                            onClick={() => { setCarrierTab('all'); setOnlyCloseToWeight(true); }}
                            className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              carrierTab === 'all' && onlyCloseToWeight
                                ? 'bg-slate-900 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            <Scale className="w-3.5 h-3.5 text-blue-400" />
                            <span>Close to {parcelWeight || 0.5} KG</span>
                            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${carrierTab === 'all' && onlyCloseToWeight ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
                              {carrierStats.suitableCount}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setCarrierTab('cheapest')}
                            className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              carrierTab === 'cheapest'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200/60 hover:bg-emerald-100'
                            }`}
                          >
                            <TrendingDown className="w-3.5 h-3.5" />
                            <span>Top Cheapest</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setCarrierTab('nimbuspost')}
                            className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              carrierTab === 'nimbuspost'
                                ? 'bg-purple-700 text-white shadow-xs'
                                : 'bg-purple-50 text-purple-700 border border-purple-200/60 hover:bg-purple-100'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                            <span>via NimbusPost</span>
                            {carrierStats.nimbusCount > 0 && (
                              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${carrierTab === 'nimbuspost' ? 'bg-white/20 text-white' : 'bg-purple-100 text-purple-800'}`}>
                                {carrierStats.nimbusCount}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setCarrierTab('shiprocket')}
                            className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              carrierTab === 'shiprocket'
                                ? 'bg-indigo-700 text-white shadow-xs'
                                : 'bg-indigo-50 text-indigo-700 border border-indigo-200/60 hover:bg-indigo-100'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                            <span>via Shiprocket</span>
                            {carrierStats.srCount > 0 && (
                              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${carrierTab === 'shiprocket' ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-800'}`}>
                                {carrierStats.srCount}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setCarrierTab('surface')}
                            className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              carrierTab === 'surface'
                                ? 'bg-amber-700 text-white shadow-xs'
                                : 'bg-amber-50 text-amber-800 border border-amber-200/60 hover:bg-amber-100'
                            }`}
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>Surface</span>
                            {carrierStats.surfaceCount > 0 && (
                              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${carrierTab === 'surface' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-900'}`}>
                                {carrierStats.surfaceCount}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setCarrierTab('air')}
                            className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              carrierTab === 'air'
                                ? 'bg-sky-600 text-white shadow-xs'
                                : 'bg-sky-50 text-sky-700 border border-sky-200/60 hover:bg-sky-100'
                            }`}
                          >
                            <Plane className="w-3.5 h-3.5" />
                            <span>Air Express</span>
                            {carrierStats.airCount > 0 && (
                              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${carrierTab === 'air' ? 'bg-white/20 text-white' : 'bg-sky-100 text-sky-800'}`}>
                                {carrierStats.airCount}
                              </span>
                            )}
                          </button>

                          {carrierStats.heavyCount > 0 && (
                            <button
                              type="button"
                              onClick={() => { setCarrierTab('heavy'); setOnlyCloseToWeight(false); }}
                              className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                                carrierTab === 'heavy'
                                  ? 'bg-orange-700 text-white shadow-xs'
                                  : 'bg-orange-50 text-orange-800 border border-orange-200/70 hover:bg-orange-100'
                              }`}
                              title="Bulk heavy freight slabs (5 KG - 20 KG)"
                            >
                              <Scale className="w-3.5 h-3.5" />
                              <span>Heavy Cargo (5-20 KG)</span>
                              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${carrierTab === 'heavy' ? 'bg-white/20 text-white' : 'bg-orange-200 text-orange-900'}`}>
                                {carrierStats.heavyCount}
                              </span>
                            </button>
                          )}
                        </div>

                        {/* Search, Weight Toggle, Sort & View Mode */}
                        <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap overflow-x-auto sm:overflow-visible scrollbar-none sm:flex-nowrap">
                          <div className="relative flex-1 min-w-[130px] md:w-44 shrink-0 sm:shrink">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={carrierSearch}
                              onChange={(e) => setCarrierSearch(e.target.value)}
                              placeholder="Search courier..."
                              className="w-full pl-8 pr-3 py-1 sm:py-1.5 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                            />
                            {carrierSearch && (
                              <button
                                type="button"
                                onClick={() => setCarrierSearch('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                              >
                                ×
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setOnlyCloseToWeight(!onlyCloseToWeight);
                              if (carrierTab === 'heavy') setCarrierTab('all');
                            }}
                            className={`px-2.5 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                              onlyCloseToWeight
                                ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                            title={onlyCloseToWeight ? 'Click to show all weight slabs including heavy 10-20 KG' : 'Click to filter only couriers matching your parcel weight'}
                          >
                            <Scale className="w-3 h-3 text-blue-600" />
                            <span>{onlyCloseToWeight ? `≤${parcelWeight || 0.5} KG Matching` : 'All Weights'}</span>
                          </button>

                          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl text-xs font-semibold">
                            <button
                              type="button"
                              onClick={() => setCarrierSort('price')}
                              className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${carrierSort === 'price' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'}`}
                              title="Sort by lowest price"
                            >
                              ₹ Price
                            </button>
                            <button
                              type="button"
                              onClick={() => setCarrierSort('rating')}
                              className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${carrierSort === 'rating' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'}`}
                              title="Sort by customer rating"
                            >
                              ★ Rating
                            </button>
                          </div>

                          <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl text-xs font-semibold">
                            <button
                              type="button"
                              onClick={() => setRateViewMode('grid')}
                              className={`p-1.5 rounded-lg transition cursor-pointer ${rateViewMode === 'grid' ? 'bg-white text-blue-600 shadow-2xs' : 'text-slate-500 hover:text-slate-900'}`}
                              title="Cards View"
                            >
                              <LayoutGrid className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRateViewMode('table')}
                              className={`p-1.5 rounded-lg transition cursor-pointer ${rateViewMode === 'table' ? 'bg-white text-blue-600 shadow-2xs' : 'text-slate-500 hover:text-slate-900'}`}
                              title="Organized Table View"
                            >
                              <List className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Modal Body: Courier Cards / Table */}
                  <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 scrollbar-thin bg-slate-50/40">
                    
                    {/* Hero Best Value Recommendation Banner */}
                    {!fetchingQuotes && !carrierQuotesError && carrierStats.cheapest && (
                      <div className="bg-gradient-to-r from-emerald-50 via-teal-50/60 to-blue-50 border border-emerald-300/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                        <div className="flex items-start gap-3.5">
                          <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
                            <Award className="w-6 h-6" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-900 bg-emerald-200/70 border border-emerald-300 px-2 py-0.5 rounded-md">
                                Recommended Best Deal
                              </span>
                              {carrierStats.savings > 0 && (
                                <span className="text-xs font-bold text-slate-700">
                                  Save up to <strong className="text-emerald-700 font-mono font-black">₹{carrierStats.savings.toFixed(2)}</strong> on this shipment!
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-600 mt-1">
                              <strong>{carrierStats.cheapest.name || carrierStats.cheapest.courierPartner}</strong> via <strong className="text-slate-900 font-bold">{carrierStats.cheapest.aggregatorName || (carrierStats.cheapest.isDirectShadowfax || carrierStats.cheapest.aggregator === 'shadowfax_direct' || carrierStats.cheapest.baseSlug === 'shadowfax' ? 'Shadowfax Direct' : carrierStats.cheapest.slug.startsWith('nimbus') ? 'NimbusPost' : 'Shiprocket')}</strong> offers the lowest delivery rate at only <strong className="text-emerald-800 font-mono font-black text-sm">₹{carrierStats.cheapest.price}</strong> ({carrierStats.cheapest.eta}).
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedQuote(carrierStats.cheapest);
                            setCarrierSlug(carrierStats.cheapest.slug);
                          }}
                          className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                        >
                          <Zap className="w-3.5 h-3.5 fill-current" />
                          <span>Select Best Deal (₹{carrierStats.cheapest.price})</span>
                        </button>
                      </div>
                    )}

                    {fetchingQuotes ? (
                      <div className="py-20 text-center space-y-3">
                        <div className="w-10 h-10 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                        <p className="text-sm font-bold text-slate-800">Fetching live rates...</p>
                        <p className="text-xs text-slate-500">Comparing best courier options for your route</p>
                      </div>
                    ) : carrierQuotesError ? (
                      <div className="p-5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs space-y-3 text-center py-10">
                        <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
                        <p className="text-sm font-bold">{carrierQuotesError}</p>
                        <p className="text-slate-500">Please verify that both pickup and destination pincodes are serviceable.</p>
                        <button
                          type="button"
                          onClick={() => fetchQuotesForRoute(carrierSlug)}
                          className="px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 transition cursor-pointer"
                        >
                          Retry Comparison
                        </button>
                      </div>
                    ) : sortedCarrierQuotes.length === 0 ? (
                      <div className="py-16 text-center space-y-2 text-slate-500">
                        <Search className="w-8 h-8 mx-auto text-slate-400" />
                        <p className="text-sm font-bold text-slate-700">No couriers match your filter</p>
                        <p className="text-xs">Try selecting a different tab, clearing search, or showing all weight slabs.</p>
                        <button
                          type="button"
                          onClick={() => { setCarrierTab('all'); setCarrierSearch(''); setOnlyCloseToWeight(false); }}
                          className="px-3.5 py-1.5 bg-slate-900 text-white rounded-xl text-xs font-semibold mt-2 cursor-pointer"
                        >
                          Reset Filters &amp; Show All
                        </button>
                      </div>
                    ) : rateViewMode === 'table' ? (
                      /* Enterprise Organized Table View */
                      <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
                        <div className="overflow-x-auto max-h-[55vh] scrollbar-thin">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-slate-50/90 text-[10.5px] font-bold text-slate-500 uppercase tracking-wider sticky top-0 border-b border-slate-200 z-10 backdrop-blur-xs">
                              <tr>
                                <th className="py-2.5 px-3.5">Courier Partner</th>
                                <th className="py-2.5 px-3">Gateway</th>
                                <th className="py-2.5 px-3">Mode</th>
                                <th className="py-2.5 px-3">Weight Slab</th>
                                <th className="py-2.5 px-3">Est. Delivery</th>
                                <th className="py-2.5 px-3 text-right">Freight</th>
                                {paymentMode === 'cod' && <th className="py-2.5 px-3 text-right">COD Fee</th>}
                                <th className="py-2.5 px-3.5 text-right font-black text-slate-700">Total Rate</th>
                                <th className="py-2.5 px-3 text-center">Rating</th>
                                <th className="py-2.5 px-3.5 text-center">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {sortedCarrierQuotes.map((quote) => {
                                const isSelected = selectedQuote?.slug === quote.slug;
                                const isNimbus = (quote.aggregator || '').toLowerCase().includes('nimbus') || (quote.slug || '').startsWith('nimbus');
                                const isAir = (quote.mode || '').toLowerCase().includes('air') || (quote.name || '').toLowerCase().includes('air');
                                const displayRate = Number(quote.price || 0);
                                const codFee = Number(quote.codCharge || 0);
                                const freightFee = Number(quote.freightCharge || (displayRate - codFee));
                                const isHeavy = quote.minWeightKg && quote.minWeightKg >= 5;

                                return (
                                  <tr
                                    key={quote.slug}
                                    onClick={() => {
                                      setSelectedQuote(quote);
                                      setCarrierSlug(quote.slug);
                                    }}
                                    className={`cursor-pointer transition-colors duration-100 ${
                                      isSelected
                                        ? 'bg-blue-50/70 border-l-4 border-l-blue-600 font-semibold'
                                        : 'hover:bg-slate-50/80'
                                    }`}
                                  >
                                    <td className="py-2.5 px-3.5">
                                      <div className="flex items-center gap-2.5">
                                        <CarrierLogo
                                          slug={quote.baseSlug || quote.slug}
                                          name={quote.name}
                                          size="sm"
                                          className="shrink-0"
                                        />
                                        <div className="min-w-0">
                                          <div className="font-extrabold text-slate-900 truncate">
                                            {quote.courierPartner || quote.name}
                                          </div>
                                          <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                                            {quote.badges && quote.badges.length > 0 ? (
                                              quote.badges.map((b, bIdx) => (
                                                <span key={bIdx} className="text-[9px] font-bold text-blue-900 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded inline-flex items-center gap-0.5">
                                                  <span>{b.icon}</span>
                                                  <span>{b.label}</span>
                                                </span>
                                              ))
                                            
                                            ) : quote.isLowest ? (
                                              <span className="text-[9px] font-black text-emerald-800 bg-emerald-100 border border-emerald-300 px-1.5 py-0.2 rounded inline-block">
                                                Lowest Rate
                                              </span>
                                            ) : null}
                                          </div>
                                        </div>
                                      </div>
                                    </td>

                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                      {quote.isDirectDelhivery || quote.aggregator === 'delhivery_direct' ? (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                                          <span className="w-1.5 h-1.5 rounded-full bg-red-600"></span>
                                          Delhivery Direct
                                        </span>
                                      ) : quote.isDirectShadowfax || quote.aggregator === 'shadowfax_direct' || quote.aggregator === 'direct' ? (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                                          Shadowfax Direct
                                        </span>
                                      ) : isNimbus ? (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full">
                                          <span className="w-1.5 h-1.5 rounded-full bg-purple-600"></span>
                                          NimbusPost
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-600"></span>
                                          Shiprocket
                                        </span>
                                      )}
                                    </td>

                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                      <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                        isAir ? 'bg-sky-50 text-sky-700 border border-sky-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                                      }`}>
                                        {isAir ? <Plane className="w-3 h-3" /> : <Truck className="w-3 h-3" />}
                                        <span>{isAir ? 'Air' : 'Surface'}</span>
                                      </span>
                                    </td>

                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                      <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                        isHeavy ? 'bg-orange-100 text-orange-900 border border-orange-200 font-extrabold' : 'bg-slate-100 text-slate-700'
                                      }`}>
                                        <Scale className="w-3 h-3 text-slate-500" />
                                        <span>{quote.weightSlab || `${parcelWeight || 0.5} K.G`}</span>
                                      </span>
                                    </td>

                                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700 font-medium">
                                      <div className="flex items-center gap-1">
                                        <Clock className="w-3 h-3 text-blue-600 shrink-0" />
                                        <span>{quote.eta || '2-3 Days'}</span>
                                      </div>
                                    </td>

                                    <td className="py-2.5 px-3 text-right font-mono text-slate-700 font-semibold">
                                      ₹{freightFee.toFixed(2)}
                                    </td>

                                    {paymentMode === 'cod' && (
                                      <td className="py-2.5 px-3 text-right font-mono text-emerald-700 font-bold">
                                        ₹{codFee.toFixed(2)}
                                      </td>
                                    )}

                                    <td className="py-2.5 px-3.5 text-right font-mono font-black text-slate-900 text-sm">
                                      ₹{displayRate.toFixed(2)}
                                    </td>

                                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                      <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" />
                                        {quote.rating ? quote.rating.toFixed(1) : '4.7'}
                                      </span>
                                    </td>

                                    <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedQuote(quote);
                                          setCarrierSlug(quote.slug);
                                        }}
                                        className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                                          isSelected
                                            ? 'bg-blue-600 text-white shadow-2xs'
                                            : 'bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700'
                                        }`}
                                      >
                                        {isSelected ? 'Selected ✓' : 'Select'}
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : (
                      /* Spacious Organized 3-Column Grid View */
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                        {sortedCarrierQuotes.map((quote) => {
                          const isSelected = selectedQuote?.slug === quote.slug;
                          const isNimbus = (quote.aggregator || '').toLowerCase().includes('nimbus') || (quote.slug || '').startsWith('nimbus');
                          const isAir = (quote.mode || '').toLowerCase().includes('air') || (quote.name || '').toLowerCase().includes('air');
                          const displayRate = Number(quote.price || 0);
                          const codFee = Number(quote.codCharge || 0);
                          const freightFee = Number(quote.freightCharge !== undefined && (Number(quote.freightCharge) + codFee === displayRate) ? quote.freightCharge : Math.max(0, displayRate - codFee));
                          const isHeavy = quote.minWeightKg && quote.minWeightKg >= 5;

                          return (
                            <div
                              key={quote.slug}
                              onClick={() => {
                                setSelectedQuote(quote);
                                setCarrierSlug(quote.slug);
                              }}
                              className={`p-3.5 rounded-2xl border transition-all duration-150 cursor-pointer flex flex-col justify-between text-left select-none relative group ${
                                isSelected
                                  ? 'border-blue-600 bg-blue-50/20 ring-2 ring-blue-500 shadow-md scale-[1.01]'
                                  : 'border-slate-200/90 bg-white hover:border-blue-300 hover:shadow-xs'
                              }`}
                            >
                              {/* Top Header: Logo, Name, Gateway, Mode, Weight Slab & Radio */}
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <CarrierLogo 
                                      slug={quote.baseSlug || quote.slug} 
                                      name={quote.name} 
                                      size="md" 
                                      className={`shrink-0 ${isSelected ? 'ring-2 ring-blue-500 shadow-2xs' : 'shadow-2xs'}`}
                                    />
                                    <div className="min-w-0">
                                      <h4 className="text-sm font-extrabold text-slate-900 truncate leading-snug">
                                        {quote.courierPartner || quote.name}
                                      </h4>
                                      
                                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                        {quote.isDirectDelhivery ? (
                                          <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.2 rounded-full">
                                            <span className="w-1.5 h-1.5 rounded-full bg-red-600"></span>
                                            Delhivery Direct
                                          </span>
                                        ) : quote.isDirectShadowfax || quote.aggregator === 'shadowfax_direct' || quote.aggregator === 'direct' ? (
                                          <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.2 rounded-full">
                                            <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                                            Shadowfax Direct
                                          </span>
                                        ) : isNimbus ? (
                                          <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.2 rounded-full">
                                            <span className="w-1.5 h-1.5 rounded-full bg-purple-600"></span>
                                            NimbusPost
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.2 rounded-full">
                                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-600"></span>
                                            Shiprocket
                                          </span>
                                        )}

                                        <span className={`inline-flex items-center gap-0.5 text-[9.5px] font-bold px-1.5 py-0.2 rounded-md ${
                                          isAir ? 'bg-sky-50 text-sky-700 border border-sky-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                                        }`}>
                                          {isAir ? <Plane className="w-2.5 h-2.5" /> : <Truck className="w-2.5 h-2.5" />}
                                          <span>{isAir ? 'Air' : 'Surface'}</span>
                                        </span>

                                        <span className={`inline-flex items-center gap-1 text-[9.5px] font-bold px-1.5 py-0.2 rounded-md ${
                                          isHeavy ? 'bg-orange-100 text-orange-900 border border-orange-200 font-extrabold' : 'bg-slate-100 text-slate-700'
                                        }`}>
                                          <Scale className="w-2.5 h-2.5 text-slate-500" />
                                          <span>{quote.weightSlab || `${parcelWeight || 0.5} K.G`}</span>
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition mt-0.5 ${
                                    isSelected ? 'bg-blue-600 text-white shadow-xs' : 'border border-slate-300 bg-white group-hover:border-slate-400'
                                  }`}>
                                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                  </div>
                                </div>

                                {/* Mid Strip: Full ETA and Rating */}
                                <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-slate-100">
                                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                                    <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                    <span>{quote.eta || '2-3 Days'}</span>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] font-bold text-amber-900 bg-amber-50 border border-amber-200/80 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                                      <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" />
                                      {quote.rating ? quote.rating.toFixed(1) : '4.7'}
                                    </span>

                                    {quote.badges && quote.badges.length > 0 ? (
                                      quote.badges.map((b, bIdx) => (
                                        <span key={bIdx} className="text-[9px] font-bold text-blue-900 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5">
                                          <span>{b.icon}</span>
                                          <span>{b.label}</span>
                                        </span>
                                      ))
                                    
                                    ) : quote.isLowest ? (
                                      <span className="text-[9.5px] font-black text-emerald-800 bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 rounded">
                                        Lowest Rate
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                              </div>

                              {/* Bottom Pricing Container */}
                              <div className="mt-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                                <div>
                                  <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">
                                    {paymentMode === 'cod' ? 'Total COD Rate' : 'Total Rate'}
                                  </span>
                                  <span className="text-base font-black text-slate-900 font-mono leading-tight">
                                    ₹{displayRate.toFixed(2)}
                                  </span>
                                </div>

                                <div className="text-right text-[10.5px]">
                                  {paymentMode === 'cod' ? (
                                    <div className="font-medium text-slate-600 space-y-0.2">
                                      <div>Freight: <strong className="text-slate-800 font-mono">₹{freightFee.toFixed(2)}</strong></div>
                                      <div>COD: <strong className="text-emerald-700 font-mono font-bold">₹{codFee.toFixed(2)}</strong></div>
                                    </div>
                                  ) : (
                                    <span className="text-slate-500 font-medium">All taxes incl.</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Modal Footer / Finalization Bar */}
                  <div className="px-3 py-2 sm:p-4 bg-white border-t border-slate-200 flex items-center justify-between gap-2 sm:gap-3 flex-wrap shadow-lg shrink-0 z-20 pb-[max(12px,env(safe-area-inset-bottom))]">
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0 w-full sm:w-auto">
                      {selectedQuote ? (
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0 w-full sm:w-auto">
                          <CarrierLogo 
                            slug={selectedQuote.baseSlug || selectedQuote.slug} 
                            name={selectedQuote.name} 
                            size="sm" 
                            className="hidden sm:flex shadow-2xs"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap">
                              <span className="hidden sm:inline text-xs text-slate-500 font-medium shrink-0">Selected Courier:</span>
                              <strong className="text-xs sm:text-sm font-black text-slate-900 truncate">{selectedQuote.courierPartner || selectedQuote.name}</strong>
                              {selectedQuote.isDirectShadowfax || selectedQuote.aggregator === 'shadowfax_direct' || selectedQuote.aggregator === 'direct' || ((selectedQuote.baseSlug === 'shadowfax' || selectedQuote.slug === 'shadowfax') && !selectedQuote.slug.startsWith('nimbus') && !(selectedQuote.aggregator || '').toLowerCase().includes('nimbus')) ? (
                                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 whitespace-nowrap shrink-0">
                                  via Shadowfax Direct
                                </span>
                              ) : selectedQuote.isDirectDelhivery || selectedQuote.aggregator === 'delhivery_direct' ? (
                                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 whitespace-nowrap shrink-0">
                                  via Delhivery Direct
                                </span>
                              ) : (selectedQuote.aggregator || '').toLowerCase().includes('nimbus') || selectedQuote.slug.startsWith('nimbus') ? (
                                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200 whitespace-nowrap shrink-0">
                                  via NimbusPost
                                </span>
                              ) : (
                                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200 whitespace-nowrap shrink-0">
                                  via Shiprocket
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">
                              Rate: <strong className="text-emerald-700 font-mono font-black">₹{Number(selectedQuote.price || 0).toFixed(2)}</strong> · <strong>{selectedQuote.eta}</strong>
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                          <span>Please select a courier partner from the options above.</span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                      <button
                        type="button"
                        onClick={() => setShowCarrierModal(false)}
                        className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        disabled={loading || !selectedQuote}
                        onClick={() => handleFinalizeWithCourier(selectedQuote)}
                        className="flex-1 sm:flex-initial px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {loading ? (
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        ) : (
                          <>
                            <span>Confirm &amp; Finalize {selectedQuote ? `(₹${Number(selectedQuote.price || 0).toFixed(2)})` : ''}</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>,
              document.body
            )}

            {/* Auto-Selected Cheapest Courier Preview Modal */}
            {showAutoCheapestModal && autoCheapestQuote && typeof document !== 'undefined' && createPortal(
              <div className="fixed inset-0 z-[130] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
                <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-md w-full shadow-2xl border border-slate-100 space-y-4 relative animate-in zoom-in-95 duration-200">
                  <button
                    type="button"
                    onClick={() => setShowAutoCheapestModal(false)}
                    className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>

                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100 shadow-xs">
                      <Zap className="w-6 h-6 fill-current" />
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-full border border-emerald-200">
                        Lowest Route Rate Found
                      </span>
                      <h3 className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
                        Auto-Selected Lowest Courier
                      </h3>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-50 to-emerald-50/40 border border-emerald-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <CarrierLogo 
                          slug={autoCheapestQuote.baseSlug || autoCheapestQuote.slug} 
                          name={autoCheapestQuote.name} 
                          size="md" 
                          className="shadow-xs"
                        />
                        <div>
                          <h4 className="text-sm font-extrabold text-slate-900 leading-tight">
                            {formatCarrierName(autoCheapestQuote.courierPartner || autoCheapestQuote.name)}
                          </h4>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Transit: <strong className="text-slate-700">{autoCheapestQuote.eta || '1-2 Days'}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Lowest Freight</span>
                        <span className="text-xl font-black text-emerald-700 font-mono">
                          ₹{Number(autoCheapestQuote.price || 0).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between text-xs text-slate-600 font-medium">
                      <span>Route: <strong className="font-mono text-slate-800">{senderPincode}</strong> ➔ <strong className="font-mono text-slate-800">{receiverPincode}</strong></span>
                      <span>Weight: <strong className="font-mono text-slate-800">{parcelWeight} kg</strong></span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed">
                    Our multi-carrier engine analyzed all available partners and confirmed <strong>{formatCarrierName(autoCheapestQuote.courierPartner || autoCheapestQuote.name)}</strong> offers the lowest delivery rate.
                  </p>

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAutoCheapestModal(false);
                        handleFinalizeWithCourier(autoCheapestQuote);
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md shadow-emerald-600/20 transition flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                    >
                      <Check className="w-4 h-4" />
                      <span>Confirm &amp; Book ({formatCarrierName(autoCheapestQuote.courierPartner || autoCheapestQuote.name)} · ₹{Number(autoCheapestQuote.price || 0).toFixed(2)})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAutoCheapestModal(false);
                        setShowCarrierModal(true);
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs border border-slate-200 transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5 text-blue-600" />
                      <span>Compare All Other Available Rates Instead</span>
                    </button>
                  </div>
                </div>
              </div>,
              document.body
            )}

            {/* COD Upfront Payment Modal */}
            {showCodPaymentModal && (
              <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200 select-none">
                <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-100 space-y-5 relative">
                  <button
                    type="button"
                    onClick={() => setShowCodPaymentModal(false)}
                    className="absolute top-5 right-5 p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>

                  <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">Pay COD Upfront Booking Fee</h3>
                      <p className="text-[11px] text-slate-500">Required courier delivery + COD charge settlement</p>
                    </div>
                  </div>

                  {/* Charge Breakdown */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Courier Delivery Charge:</span>
                      <span className="font-mono font-bold text-slate-800">₹{codQuote.deliveryCharge}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>COD Handling Fee:</span>
                      <span className="font-mono font-bold text-slate-800">₹{codQuote.codCharge}</span>
                    </div>
                    <div className="flex justify-between text-slate-500 text-[10px]">
                      <span>Current Wallet Balance:</span>
                      <span className="font-mono">₹{codQuote.walletBalance} {codQuote.shortfall > 0 ? `(Shortfall: ₹${codQuote.shortfall})` : ''}</span>
                    </div>
                    <div className="border-t border-slate-200 pt-2 flex justify-between font-extrabold text-slate-900 text-sm">
                      <span>Total Upfront Payable:</span>
                      <span className="text-[#1E56E3] font-mono text-base">₹{codQuote.totalCharge}</span>
                    </div>
                  </div>

                  {/* Payment Method Switcher */}
                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Choose Payment Method</label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setCodPaymentMethod('upi')}
                        className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center gap-1 ${
                          codPaymentMethod === 'upi' ? 'border-[#1E56E3] bg-blue-50 text-[#1E56E3] font-bold' : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        <QrCode className="w-4 h-4" />
                        <span className="text-[11px]">UPI / QR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCodPaymentMethod('card')}
                        className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center gap-1 ${
                          codPaymentMethod === 'card' ? 'border-[#1E56E3] bg-blue-50 text-[#1E56E3] font-bold' : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        <CreditCard className="w-4 h-4" />
                        <span className="text-[11px]">Card</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCodPaymentMethod('netbanking')}
                        className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center gap-1 ${
                          codPaymentMethod === 'netbanking' ? 'border-[#1E56E3] bg-blue-50 text-[#1E56E3] font-bold' : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        <Landmark className="w-4 h-4" />
                        <span className="text-[11px]">NetBanking</span>
                      </button>
                    </div>
                  </div>

                  {codPaymentMethod === 'upi' && (
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center space-y-2">
                      <p className="text-[10px] text-slate-500 font-medium">Instant UPI Verification (Google Pay / Cashfree / Paytm)</p>
                      <input
                        type="text"
                        value={codUpiId}
                        onChange={(e) => setCodUpiId(e.target.value)}
                        placeholder="supplier@upi"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-center text-slate-800"
                      />
                    </div>
                  )}

                  {codPaymentMethod === 'card' && (
                    <div className="space-y-2 text-xs">
                      <input
                        type="text"
                        placeholder="Card Number •••• •••• •••• 4242"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input type="text" placeholder="MM/YY" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-center" />
                        <input type="password" placeholder="CVV" maxLength={3} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-center" />
                      </div>
                    </div>
                  )}

                  {codPaymentMethod === 'netbanking' && (
                    <select className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800">
                      <option value="hdfc">HDFC Bank</option>
                      <option value="icici">ICICI Bank</option>
                      <option value="sbi">State Bank of India (SBI)</option>
                      <option value="axis">Axis Bank</option>
                    </select>
                  )}

                  <button
                    type="button"
                    disabled={payingCodFee}
                    onClick={handleCodUpfrontPay}
                    className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2"
                  >
                    {payingCodFee ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>Pay ₹{codQuote.totalCharge} & Create Shipment</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: SHIPMENT SUCCESS / CONFIRMATION SUCCESS RECEIPT SCREEN */}
      {step === 2 && createdData && (() => {
        const isCodOrder = createdData.paymentMode === 'cod';
        const formattedAmount = createdData?.amount 
          ? Number(createdData.amount).toLocaleString('en-IN') 
          : '0';
        const assignedCarrierName = formatCarrierName(createdData.pickupCarrier || createdData.autoSelectedCarrier?.name || createdData.carrierSlug);

        return (
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-lg space-y-6 sm:space-y-8 sk-confirm-card text-center">
            
            {/* Top Status Icon & Header */}
            <div className="space-y-3">
              <div className="relative w-16 h-16 mx-auto">
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-3xl border-2 sk-confirm-ring ${
                    createdData.isReverse || createdData.shipmentType === 'reverse'
                      ? 'border-blue-400/70'
                      : 'border-emerald-400/80'
                  }`}
                />
                <div className={`relative w-16 h-16 rounded-3xl ${createdData.isReverse || createdData.shipmentType === 'reverse' ? 'bg-blue-50 text-blue-600 border-blue-200' : 'bg-emerald-50 text-emerald-600 border-emerald-200'} flex items-center justify-center shadow-inner border sk-confirm-seal`}>
                  {createdData.isReverse || createdData.shipmentType === 'reverse' ? (
                    <RotateCcw className="w-8 h-8" />
                  ) : (
                    <svg viewBox="0 0 24 24" className="w-9 h-9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" className="sk-confirm-check" />
                    </svg>
                  )}
                </div>
              </div>
              <div>
                <span className={`sk-confirm-step sk-confirm-d1 ${createdData.isReverse || createdData.shipmentType === 'reverse' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'} border text-xs font-bold px-3 py-1 rounded-full inline-flex items-center gap-1.5 mb-2`}>
                  <span className={`w-2 h-2 rounded-full ${createdData.isReverse || createdData.shipmentType === 'reverse' ? 'bg-blue-500' : 'bg-emerald-500'}`}></span>
                  {createdData.isReverse || createdData.shipmentType === 'reverse' ? 'Reverse Pickup Booked & Scheduled' : 'Courier Shipment Booked & Pickup Scheduled'}
                </span>
                <h1 className="sk-confirm-step sk-confirm-d2 text-2xl sm:text-3xl font-black text-slate-900 mt-1">
                  {createdData.isReverse || createdData.shipmentType === 'reverse' ? 'Reverse Pickup Booked Successfully!' : 'Shipment Booked Successfully!'}
                </h1>
                <p className="sk-confirm-step sk-confirm-d2 text-xs text-slate-500 mt-1">
                  {createdData.isReverse || createdData.shipmentType === 'reverse'
                    ? 'Courier executive will visit the customer doorstep for Doorstep QC inspection and return delivery to your hub.'
                    : 'Courier pickup is scheduled and your official AWB tracking number has been generated.'}
                </p>

                {/* Seller Cashback Credited / Pending Settlement Card */}
                {cashbackEarned > 0 ? (
                  <div className="mx-auto max-w-sm mt-4 rounded-2xl bg-gradient-to-br from-emerald-50/95 via-white to-white border border-emerald-200/90 shadow-[0_12px_30px_-14px_rgba(16,185,129,0.34)] text-left sk-cashback-reward sk-cashback-sheen">
                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                          <Sparkles className="w-4.5 h-4.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-base font-black text-emerald-700 tabular-nums font-mono">
                              +<AnimatedNumber value={cashbackCounterVal} prefix="₹" duration={720} formatIndian={true} />
                            </span>
                            <span className="text-xs font-extrabold text-slate-900 truncate">
                              Cashback Credited
                            </span>
                          </div>
                          <p className="text-[11px] font-medium text-slate-500 mt-0.5 truncate">
                            {cashbackDetails?.tierLabel || cashbackDetails?.tier
                              ? `${cashbackDetails.tierLabel || cashbackDetails.tier} · Added to Wallet`
                              : 'Added to your SecureKaro Wallet'}
                          </p>
                        </div>
                      </div>
                      {cashbackDetails?.orderNumberToday && (
                        <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-100/80 border border-emerald-200/80 px-2 py-0.5 rounded-full tabular-nums">
                          Order #{cashbackDetails.orderNumberToday}
                        </span>
                      )}
                    </div>
                  </div>
                ) : cashbackDetails?.pendingSettlement ? (
                  <div className="flex items-center gap-3 mx-auto max-w-sm mt-4 p-3.5 rounded-2xl bg-gradient-to-br from-amber-50/90 via-white to-white border border-amber-200/90 text-left shadow-xs sk-cashback-reward sk-cashback-sheen">
                    <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Wallet className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-amber-950 tabular-nums">
                        ₹{cashbackDetails.expectedAmount || 8} Cashback Pending Settlement
                      </p>
                      <p className="text-[11px] text-amber-800/85 leading-snug mt-0.5">
                        {cashbackDetails.message || 'Credited once shipping charges settle on delivery.'}
                      </p>
                    </div>
                  </div>
                ) : null}

                {/* ₹50 First-Order Discount Applied Notice */}
                {isFirstShipment && (
                  <div className="flex items-center justify-center gap-1.5 mt-2 sk-confirm-step sk-confirm-d3">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                      <Zap className="w-3 h-3" />
                      ₹50 Welcome Discount Applied
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Receipt Card */}
            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200/80 text-left max-w-md mx-auto space-y-3.5 sk-confirm-step sk-confirm-d4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="text-xs font-bold text-slate-400 uppercase">Order ID</span>
                <span className="text-base font-extrabold text-[#1E56E3] font-mono">{createdData.shipmentId}</span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="text-xs font-bold text-slate-400 uppercase">AWB Tracking Code</span>
                <span className="text-xs font-bold text-slate-900 font-mono bg-white px-2.5 py-1 rounded border border-slate-200 break-all max-w-[220px] text-right">
                  {formatAwbCode(createdData.awbCode) || 'Assigned'}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="text-xs font-bold text-slate-400 uppercase">Recipient</span>
                <span className="text-xs font-bold text-slate-900">{createdData.receiverName} ({createdData.receiverPhone})</span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="text-xs font-bold text-slate-400 uppercase">Parcel Declared Value</span>
                <span className="text-base font-black text-slate-900">₹{formattedAmount}</span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="text-xs font-bold text-slate-400 uppercase">Courier Booked</span>
                <div className="text-right">
                  <span className="text-xs font-black text-slate-900 flex items-center justify-end gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#1E56E3]" />
                    <span>
                      {assignedCarrierName}
                      {(() => {
                        const slug = String(createdData.carrierSlug || '').toLowerCase();
                        const gw = (createdData.nimbusOrderId || createdData.nimbusAwb || slug.startsWith('nimbus_'))
                          ? 'via NimbusPost'
                          : (createdData.shiprocketOrderId || createdData.shiprocketShipmentId || slug.startsWith('sr_') || slug.startsWith('shiprocket_'))
                            ? 'via Shiprocket'
                            : (createdData.delhiveryWaybill || createdData.shadowfaxAwb || slug === 'delhivery' || slug === 'shadowfax')
                              ? 'Direct'
                              : '';
                        return gw ? <span className="text-[10px] font-bold text-slate-500 ml-1">({gw})</span> : null;
                      })()}
                    </span>
                  </span>
                  <span className="block text-[10px] font-semibold text-emerald-600">
                    ✅ Official Courier AWB Assigned
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="text-xs font-bold text-slate-400 uppercase">Payment Mode</span>
                {isCodOrder ? (
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                    🚚 COD (Courier collects ₹{formattedAmount})
                  </span>
                ) : (
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-blue-100 text-[#1E56E3] border border-blue-200">
                    💳 Prepaid (₹0 to Collect)
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 uppercase">Return Policy</span>
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${createdData.returnAllowed !== false ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                  <RotateCcw className="w-3 h-3" />
                  {createdData.returnAllowed !== false ? '24h Inspection Window' : 'Returns Disabled'}
                </span>
              </div>
            </div>

            {/* COURIER PICKUP STATUS CARD */}
            <div className="bg-gradient-to-br from-emerald-50/90 via-teal-50/30 to-white p-6 rounded-3xl border border-emerald-200/90 text-left max-w-md mx-auto space-y-4 shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-xs shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5 flex-wrap">
                    <span>
                      {(createdData.pickupStatus === 'Scheduled' || createdData.pickupStatus === 'Pickup Scheduled')
                        ? 'Courier Pickup Auto-Scheduled'
                        : 'Manifest Generated (Ready to Ship)'}
                    </span>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                      (createdData.pickupStatus === 'Scheduled' || createdData.pickupStatus === 'Pickup Scheduled')
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-amber-100 text-amber-800 border-amber-300'
                    }`}>
                      {(createdData.pickupStatus === 'Scheduled' || createdData.pickupStatus === 'Pickup Scheduled')
                        ? 'Confirmed'
                        : 'Pickup Pending'}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">{assignedCarrierName} auto-booked</p>
                </div>
              </div>

              <div className="p-3 bg-white rounded-2xl border border-emerald-100 shadow-2xs space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Pickup Slot:</span>
                  <span className="font-bold text-slate-900">
                    {(createdData.pickupStatus === 'Scheduled' || createdData.pickupStatus === 'Pickup Scheduled') && createdData.pickupSlot
                      ? createdData.pickupSlot
                      : 'Pending courier pickup confirmation'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">AWB Code:</span>
                  <span className="font-mono font-black text-blue-700">{formatAwbCode(createdData.awbCode) || 'Assigned'}</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                📦 Please print and affix the shipping label securely onto the package before the courier executive arrives for pickup.
              </p>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => downloadShippingLabel(createdData.shipmentId, createdData.shippingLabelUrl)}
                className="px-5 py-2.5 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold shadow-md inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Label PDF</span>
              </button>

              <button
                onClick={onBack}
                className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition"
              >
                Return to Dashboard
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onCreated) onCreated(createdData);
                }}
                className="px-5 py-2.5 rounded-xl border border-blue-200 bg-blue-50/60 hover:bg-blue-100/80 text-xs font-bold text-[#1E56E3] transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>View Full Details</span>
              </button>
            </div>
          </div>
        );
      })()}

      {/* Review Charges, Wallet Balance & Payment Checkout Modal */}
      <PaymentCheckoutModal
        isOpen={showCheckoutModal}
        onClose={() => setShowCheckoutModal(false)}
        routeFrom={checkoutModalData.routeFrom || senderPincode || 'Origin'}
        routeTo={checkoutModalData.routeTo || receiverPincode || 'Destination'}
        amount={checkoutModalData.amount || selectedQuote?.price || 0}
        walletBalance={user?.walletBalance || 0}
        courierName={checkoutModalData.courierName || selectedQuote?.name || 'Courier Partner'}
        breakdown={checkoutModalData.breakdown}
        paymentMode={shipmentType === 'reverse' ? 'prepaid' : paymentMode}
        isDeductFromSettlement={shipmentType !== 'reverse' && paymentMode === 'cod' && codSettlementOption === 'deduct_from_cod'}
        parcelWeight={parcelWeight}
        user={user}
        onUpdateUser={onUpdateUser}
        onPaymentSuccess={async (paymentResult) => {
          setShowCheckoutModal(false);
          await executeBooking({
            carrierSlug: checkoutModalData?.quote?.slug || selectedQuote?.slug || carrierSlug,
            deliveryCharge: checkoutModalData?.amount || selectedQuote?.price || codQuote.deliveryCharge,
            deductFromSettlement: paymentResult?.paidVia === 'DEDUCT_FROM_COD',
            paidVia: paymentResult?.paidVia,
            paidUpfront: Boolean(paymentResult?.paidUpfront),
            txnId: paymentResult?.txnId
          });
        }}
      />

      {/* Wallet Recharge Modal */}
      <RechargeModal
        isOpen={showRechargeModal}
        onClose={() => setShowRechargeModal(false)}
        currentBalance={user?.walletBalance || 0}
        initialAmount={codQuote?.shortfall || 200}
        onSuccess={(newBalance) => {
          if (onUpdateUser) {
            onUpdateUser({ ...user, walletBalance: newBalance });
          }
          setShowRechargeModal(false);
        }}
      />

      {/* Full KYC Upgrade Modal */}
      <KycVerificationModal
        isOpen={showKycUpgradeModal}
        onClose={() => setShowKycUpgradeModal(false)}
        user={user}
        initialTier="full"
        onVerified={(updatedUser) => {
          if (onUpdateUser && updatedUser) {
            onUpdateUser(updatedUser);
          }
          setShowKycUpgradeModal(false);
        }}
      />
    </div>
  );
}
