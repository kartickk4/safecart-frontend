import { createPortal } from 'react-dom';
import { useState, useEffect, useMemo } from 'react';
import {
  X, ShieldCheck, ArrowRight, ArrowLeft, AlertTriangle, RotateCcw,
  Camera, Phone, Truck, Star, Zap, Check, Lock, RefreshCw, Clock, Award,
  CreditCard, Banknote, Search, Sparkles, TrendingDown, Plane, LayoutGrid, List, Scale,
  CheckCircle2, AlertCircle, Eye, Download, Copy, ClipboardPaste, Wallet
} from 'lucide-react';
import { shipmentAPI, profileAPI, downloadShippingLabel } from '../services/api';
import CarrierLogo from './CarrierLogo';
import RechargeModal from './RechargeModal';
import PaymentCheckoutModal from './PaymentCheckoutModal';
import KycVerificationModal from './KycVerificationModal';
import { getSafeCarrierRates } from '../utils/carrierRateFallback';
import { formatCarrierName, formatAwbCode, dedupeQuotesByLowestBrand } from '../utils/formatters';
import { validatePhone, sanitizePhone, validatePincode, sanitizePincode, validateAmount, validateWeight } from '../utils/validators';
import { addShipmentToCache } from '../utils/shipmentCache';
import { getCopiedShipmentForm, saveCopiedShipmentForm } from '../utils/shipmentFormClipboard';
import { useModalBackButton } from '../hooks/useModalBackButton';

export default function CreateShipmentModal({ isOpen, onClose, onCreated, user, initialData, onUpdateUser }) {
  useModalBackButton(isOpen, onClose, 'create_shipment');
  // Modal Step: 1 = Details Form | 2 = Courier Rates & Ratings Selection | 3 = Booking Confirmation
  const [modalStep, setModalStep] = useState(1);
  const [createdData, setCreatedData] = useState(null);
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [showKycUpgradeModal, setShowKycUpgradeModal] = useState(false);
  const isInstantOnlyKyc = user?.kycTier === 'instant';
  const isFullKycPending = user?.kycFullStatus === 'pending_review';
  const [checkoutModalData, setCheckoutModalData] = useState({
    amount: 0,
    routeFrom: '',
    routeTo: '',
    courierName: '',
    breakdown: null
  });
  const [shortfallAmount, setShortfallAmount] = useState(0);
  // Rewards & Pricing System: Hide welcome offer if user has completed at least 1 order
  const [modalShipmentsCount, setModalShipmentsCount] = useState(() => {
    return Number(user?.totalShipments || user?.shipmentsCount || 0);
  });

  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    shipmentAPI.getShipments({ limit: 1 })
      .then(res => {
        if (!isMounted) return;
        const total = res.data?.total !== undefined
          ? Number(res.data.total)
          : (Array.isArray(res.data?.shipments) ? res.data.shipments.length : (Array.isArray(res.data) ? res.data.length : 0));
        if (total > 0) {
          setModalShipmentsCount(total);
        }
      })
      .catch(() => { });
    return () => { isMounted = false; };
  }, [isOpen]);

  const welcomeSlotsRemaining = user?.welcomeOffer
    ? (user.welcomeOffer.eligible !== undefined ? user.welcomeOffer.eligible === true : (user.welcomeOffer.enabled !== false && Number(user.welcomeOffer.remainingSlots ?? 0) > 0))
    : false;
  const isFirstShipment = welcomeSlotsRemaining && modalShipmentsCount === 0 && (!user?.totalShipments || Number(user.totalShipments) === 0) && (!user?.shipmentsCount || Number(user.shipmentsCount) === 0);
  const welcomeDiscount = isFirstShipment ? 50 : 0;

  // Form Fields
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [receiverAddress, setReceiverAddress] = useState('');
  const [receiverPincode, setReceiverPincode] = useState('');
  const [parcelWeight, setParcelWeight] = useState('0.5');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [cityRoute, setCityRoute] = useState('');
  const [fundImmediately, setFundImmediately] = useState(true);
  const [paymentMode, setPaymentMode] = useState('prepaid');
  const [codSettlementOption, setCodSettlementOption] = useState('deduct_from_cod'); // 'deduct_from_cod' | 'pay_upfront'
  const [codSettlementSpeed, setCodSettlementSpeed] = useState('standard'); // 'standard' (Free, T+5) | 'express' (₹3-₹5, 24h) // 'prepaid' (Cashfree) | 'cod'
  const [shipmentType, setShipmentType] = useState('forward'); // 'forward' | 'reverse'
  const [returnAllowed, setReturnAllowed] = useState(true);
  const [photoReviewEnabled, setPhotoReviewEnabled] = useState(false);
  const [rtoProtectionEnabled, setRtoProtectionEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [carrierQuotes, setCarrierQuotes] = useState([]);
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [editingSpec, setEditingSpec] = useState(null); // 'originPin' | 'destPin' | 'weight' | 'amount' | null
  const [specDraft, setSpecDraft] = useState('');
  const [hasCopiedForm, setHasCopiedForm] = useState(() => Boolean(getCopiedShipmentForm(user)));
  const [formCopyFeedback, setFormCopyFeedback] = useState('');

  useEffect(() => {
    const syncCopied = () => setHasCopiedForm(Boolean(getCopiedShipmentForm(user)));
    window.addEventListener('securekaro_shipment_form_copied', syncCopied);
    return () => window.removeEventListener('securekaro_shipment_form_copied', syncCopied);
  }, [user]);

  const showPasteFill = hasCopiedForm || Boolean(isOpen && getCopiedShipmentForm(user));
  const [customSenderPincode, setCustomSenderPincode] = useState('');
  const senderPincode = customSenderPincode || user?.pickupAddress?.pincode || user?.pincode || '560001';

  const handleCopyFill = () => {
    const ok = saveCopiedShipmentForm(user, {
      shipmentType,
      senderPincode,
      receiverName,
      receiverPhone,
      receiverAddress,
      receiverPincode,
      parcelWeight,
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
    if (saved.senderPincode) setCustomSenderPincode(saved.senderPincode);
    if (saved.receiverName !== undefined) setReceiverName(saved.receiverName);
    if (saved.receiverPhone !== undefined) setReceiverPhone(saved.receiverPhone);
    if (saved.receiverAddress !== undefined) setReceiverAddress(saved.receiverAddress);
    if (saved.receiverPincode !== undefined) setReceiverPincode(saved.receiverPincode);
    if (saved.parcelWeight !== undefined) setParcelWeight(String(saved.parcelWeight));
    if (saved.description !== undefined) setDescription(saved.description);
    if (saved.amount !== undefined) setAmount(String(saved.amount));
    if (saved.cityRoute !== undefined) setCityRoute(saved.cityRoute);
    if (saved.paymentMode) setPaymentMode(saved.paymentMode);
    if (saved.codSettlementOption) setCodSettlementOption(saved.codSettlementOption);
    if (typeof saved.returnAllowed === 'boolean') setReturnAllowed(saved.returnAllowed);
    if (typeof saved.photoReviewEnabled === 'boolean') setPhotoReviewEnabled(saved.photoReviewEnabled);
    if (typeof saved.rtoProtectionEnabled === 'boolean') setRtoProtectionEnabled(saved.rtoProtectionEnabled);
    setError('');
    setFormCopyFeedback('pasted');
    setTimeout(() => setFormCopyFeedback(''), 2000);
  };

  // Synchronize state when initialData is passed (e.g., Repeat Shipment)
  useEffect(() => {
    if (initialData && isOpen) {
      const timer = setTimeout(() => {
        setReceiverName(initialData.receiverName || '');
        setReceiverPhone(initialData.receiverPhone || '');
        setReceiverAddress(initialData.receiverAddress || '');
        setReceiverPincode(initialData.receiverPincode || '');
        setParcelWeight(initialData.parcelWeight ? String(initialData.parcelWeight) : '0.5');
        setDescription(initialData.description || '');
        setAmount(initialData.amount ? String(initialData.amount) : '');
        setCityRoute(initialData.cityRoute || initialData.city || '');
        if (typeof initialData.fundImmediately === 'boolean') setFundImmediately(initialData.fundImmediately);
        if (typeof initialData.returnAllowed === 'boolean') setReturnAllowed(initialData.returnAllowed);
        if (typeof initialData.rtoProtectionEnabled === 'boolean') setRtoProtectionEnabled(initialData.rtoProtectionEnabled);
        setModalStep(1);
        setError('');
        setCarrierQuotes([]);
        setSelectedQuote(null);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [initialData, isOpen]);

  // Courier comparison state
  const senderAddress = user?.pickupAddress?.street || user?.address || 'Supplier Pickup Location';
  const [smartRecommendation, setSmartRecommendation] = useState(null);
  const [fetchingQuotes, setFetchingQuotes] = useState(false);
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
    const nimbusCount = activePool.filter(q => (q.aggregator || '').toLowerCase().includes('nimbus') || (q.slug || '').startsWith('nimbus')).length;
    const srCount = activePool.filter(q => (q.aggregator || '').toLowerCase().includes('shiprocket') || !(q.slug || '').startsWith('nimbus')).length;
    const airCount = activePool.filter(q => (q.mode || '').toLowerCase().includes('air') || (q.name || '').toLowerCase().includes('air')).length;
    const surfaceCount = activePool.filter(q => (q.mode || '').toLowerCase().includes('surface') || !(q.mode || '').toLowerCase().includes('air')).length;
    const savings = Math.max(0, (highest ? highest.price : 0) - (cheapest ? cheapest.price : 0));
    return {
      total: carrierQuotes.length,
      suitableCount: suitableQuotes.length,
      heavyCount: heavyQuotes.length,
      nimbusCount,
      srCount,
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

  // Phone verification state for first shipment
  const hasExistingProfilePhone = Boolean((user?.phone && String(user.phone).trim().replace(/\D/g, '').length >= 10) || user?.isPhoneVerified);
  const [phoneVerified, setPhoneVerified] = useState(hasExistingProfilePhone);
  const [verifyPhone, setVerifyPhone] = useState(user?.phone || '');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [phoneSuccessMsg, setPhoneSuccessMsg] = useState('');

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
      setPhoneSuccessMsg('Phone verified successfully!');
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

  if (!isOpen) return null;

  // Step 1 Submit: Validate details and fetch live rates to receiver pincode
  const handleProceedToCouriers = async (e) => {
    e.preventDefault();
    setError('');

    if (!phoneVerified) {
      setError('Mobile Number Required: Please enter and verify your mobile number to link it to your profile and proceed with booking.');
      return;
    }
    if (!receiverName.trim()) {
      setError(shipmentType === 'reverse' ? 'Please enter the Customer Name.' : 'Please enter the Recipient Name.');
      return;
    }
    const phoneVal = validatePhone(receiverPhone);
    if (!phoneVal.isValid) {
      setError(shipmentType === 'reverse' ? `Customer Mobile Error: ${phoneVal.error}` : `Recipient Mobile Error: ${phoneVal.error}`);
      return;
    }
    if (!receiverAddress.trim()) {
      setError(shipmentType === 'reverse' ? 'Please enter the Customer Pickup Address.' : 'Please enter the Recipient Delivery Address.');
      return;
    }
    const pinVal = validatePincode(receiverPincode);
    if (!pinVal.isValid) {
      setError(shipmentType === 'reverse' ? `Customer Pickup PIN Error: ${pinVal.error}` : `Recipient Delivery PIN Error: ${pinVal.error}`);
      return;
    }
    const amtVal = validateAmount(amount, { min: 1, max: 1000000 });
    if (!amtVal.isValid) {
      setError(`Declared Parcel Value Error: ${amtVal.error}`);
      return;
    }
    const wtVal = validateWeight(parcelWeight, { min: 0.05, max: 100 });
    if (!wtVal.isValid) {
      setError(`Parcel Weight Error: ${wtVal.error}`);
      return;
    }

    await fetchQuotes(shipmentType === 'reverse' ? 'prepaid' : paymentMode, shipmentType);
    setModalStep(2);
  };

  const fetchQuotes = async (targetMode = paymentMode, forcedShipmentType = shipmentType, overrides = {}) => {
    setFetchingQuotes(true);
    setError('');
    const isReverse = forcedShipmentType === 'reverse';
    const nextSenderPin = overrides.senderPincode ?? senderPincode;
    const nextReceiverPin = overrides.receiverPincode ?? receiverPincode;
    const nextWeight = overrides.parcelWeight ?? parcelWeight;
    const nextAmount = overrides.amount ?? amount;
    const originPin = isReverse ? nextReceiverPin : nextSenderPin;
    const destPin = isReverse ? nextSenderPin : nextReceiverPin;

    try {
      const isCod = !isReverse && targetMode === 'cod';
      const decVal = parseFloat(nextAmount) || 2500;
      const resData = await getSafeCarrierRates({
        fromPincode: originPin,
        toPincode: destPin,
        weightKg: parseFloat(nextWeight) || 0.5,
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

      if (quotes.length > 0) {
        setSelectedQuote(prev => {
          if (prev) {
            const matched = quotes.find(q => q.slug === prev.slug);
            if (matched) return matched;
          }
          if (smartRec?.carrier) {
            const recMatched = quotes.find(q => q.slug === smartRec.carrier || q.baseSlug === smartRec.carrier);
            if (recMatched) return recMatched;
          }
          return quotes[0];
        });
      }
      setError('');
    } catch (err) {
      console.error('Failed to fetch carrier quotes in modal:', err);
    } finally {
      setFetchingQuotes(false);
    }
  };

  // Step 2 Submit: Finalize booking with selected courier
  const handleFinalizeBooking = async (overrideParams = null) => {
    const validOverrides = (overrideParams && !overrideParams.nativeEvent && typeof overrideParams === 'object') ? overrideParams : null;
    if (!selectedQuote) return;
    setLoading(true);
    setError('');

    const isCod = paymentMode === 'cod';
    const deliveryFee = Number(selectedQuote.exactRate || selectedQuote.price || 0);
    const codFee = isCod ? Number(selectedQuote.codCharge ?? 0) : 0;
    const totalShippingCharge = deliveryFee;
    const currentWallet = Number(user?.walletBalance) || 0;
    const activeCount = Number(user?.activeShipmentsCount) || 0;
    const requiredReserve = 0; // Standard negative balance model - no artificial holding limit
    const totalRequired = totalShippingCharge;

    // If COD and merchant selected to deduct shipping charges from COD settlement:
    const isDeductFromSettlement = isCod && codSettlementOption === 'deduct_from_cod';

    // Always show Review Charges & Wallet Balance summary modal before finalizing booking
    if (!validOverrides?.confirmedCheckout) {
      setCheckoutModalData({
        amount: totalShippingCharge,
        routeFrom: senderPincode || 'Origin',
        routeTo: receiverPincode || 'Destination',
        courierName: selectedQuote?.courierPartner || selectedQuote?.name || 'Courier Partner',
        breakdown: {
          freight: Math.max(0, deliveryFee - codFee),
          codFee: codFee,
          requiredReserve: 0
        }
      });
      setShowCheckoutModal(true);
      setLoading(false);
      return;
    }

    try {
      const isCod = paymentMode === 'cod';
      const payload = {
        receiverName,
        receiverPhone,
        receiverAddress,
        receiverPincode,
        parcelWeight: parseFloat(parcelWeight) || 0.5,
        description: description?.trim() || 'General Merchandise Parcel',
        amount: Number(amount),
        city: cityRoute,
        senderAddress,
        senderPincode,
        senderPhone: user?.phone || verifyPhone || '',
        carrierSlug: selectedQuote.slug || selectedQuote.baseSlug,
        deliveryCharge: selectedQuote.exactRate || selectedQuote.price,
        paymentMode: shipmentType === 'reverse' ? 'prepaid' : paymentMode,
        isPrepaid: shipmentType === 'reverse' ? true : !isCod,
        codCharge: shipmentType === 'reverse' ? 0 : (isCod ? Number(selectedQuote.codCharge ?? 0) : 0),
        deductFromSettlement: isCod && codSettlementOption === 'deduct_from_cod',
        codFeePaymentMethod: isCod && codSettlementOption === 'deduct_from_cod' ? 'deduct_from_cod' : undefined,
        codSettlementSpeed: isCod && Number(amount) <= 2000 ? codSettlementSpeed : 'standard',
        fundEscrow: false,
        returnAllowed: shipmentType === 'reverse' ? false : returnAllowed,
        photoReviewEnabled: shipmentType === 'reverse' ? false : Boolean(photoReviewEnabled),
        rtoProtectionEnabled: shipmentType === 'reverse' ? false : rtoProtectionEnabled,
        shipmentType,
        isReverse: shipmentType === 'reverse'
      };

      const res = await shipmentAPI.createShipment(payload);
      try {
        const uScope = user?._id || user?.id || user?.email || (typeof localStorage !== 'undefined' ? (JSON.parse(localStorage.getItem('securekaro_user') || '{}')._id || JSON.parse(localStorage.getItem('securekaro_user') || '{}').email) : 'anon');
        addShipmentToCache(res.data, uScope, true);
        window.dispatchEvent(new CustomEvent('securekaro_shipments_updated', {
          detail: { newShipment: res.data }
        }));
        window.dispatchEvent(new Event('securekaro_refresh_shipments'));
      } catch (_) { }
      if (onUpdateUser && res.data?.walletBalanceRemaining !== undefined) {
        onUpdateUser({ ...user, walletBalance: Number(res.data.walletBalanceRemaining) });
      }
      setCreatedData(res.data);
      setModalStep(3);
    } catch (err) {
      console.error('Create Shipment Modal API Error:', err);
      if (err.response?.data?.code === 'PHONE_VERIFICATION_REQUIRED' || err.response?.data?.error === 'Phone verification required') {
        setPhoneVerified(false);
        setModalStep(1);
        setError('Phone verification required before your first shipment. Please verify your mobile number above.');
        return;
      }
      if (err.response?.status === 403 && (err.response?.data?.requiresFullKyc || err.response?.data?.code === 'FULL_KYC_REQUIRED_FOR_COD')) {
        setError(err.response?.data?.error || 'COD orders require Full KYC verification (Udyam/Trade Licence & Bank Passbook). Complete Full KYC to unlock COD.');
        setShowKycUpgradeModal(true);
        return;
      }
      if (err.response?.status === 402 ||
        err.response?.data?.code === 'INSUFFICIENT_WALLET_BALANCE' ||
        err.response?.data?.code === 'COD_PAYMENT_REQUIRED' ||
        err.response?.data?.code === 'SECURITY_BUFFER_REQUIRED') {
        const data = err.response?.data || {};
        const fee = data.totalCharge || Number(selectedQuote?.price || 0);
        setCheckoutModalData({
          amount: fee,
          routeFrom: senderPincode || 'Origin',
          routeTo: receiverPincode || 'Destination',
          courierName: selectedQuote?.courierPartner || selectedQuote?.name || 'Courier Partner',
          breakdown: {
            freight: data.deliveryCharge || fee,
            codFee: data.codCharge || 0,
            requiredReserve: 0
          }
        });
        setShowCheckoutModal(true);
        setError(data.message || 'Please complete payment via Cashfree.');
        return;
      }
      setError(err.response?.data?.message || err.response?.data?.error || err.message || 'Failed to create shipment. Please verify details and try again.');
    } finally {
      setLoading(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className={`fixed inset-0 z-[120] bg-slate-900/80 backdrop-blur-md flex items-center justify-center ${modalStep === 2 ? 'p-0' : 'sm:p-4'} overflow-hidden animate-in fade-in duration-200`}>
      <div className={`bg-white ${modalStep === 2 ? 'w-screen h-[100dvh] max-w-none max-h-none rounded-none p-4 sm:px-8 sm:py-6' : 'w-full max-w-xl max-h-[94vh] rounded-3xl p-4 sm:p-6 border border-slate-100'} shadow-2xl relative flex flex-col overflow-hidden transition-all duration-200 animate-in zoom-in-95`}>
        <button
          onClick={() => {
            if (modalStep === 3) {
              try {
                window.dispatchEvent(new Event('securekaro_refresh_shipments'));
              } catch (_) { }
            }
            onClose();
          }}
          className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="mb-4 pb-3.5 border-b border-slate-100 shrink-0 space-y-2.5">
          <div className="flex items-start gap-2.5 pr-9">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center font-bold shrink-0">
              {modalStep === 1 ? <ShieldCheck className="w-5 h-5" /> : modalStep === 2 ? <Truck className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black text-slate-900 leading-tight">
                  {modalStep === 1
                    ? 'Create Courier Shipment Booking'
                    : modalStep === 2
                      ? 'Select Delivery Courier & Review Rates'
                      : 'Shipment Booked Successfully! 🎉'}
                </h2>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 whitespace-nowrap shrink-0">
                  Step {modalStep} of {modalStep === 3 ? '3' : '2'}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-snug">
                {modalStep === 1
                  ? 'Fill recipient details to compare real-time delivery rates'
                  : modalStep === 2
                    ? `Live rates & ratings for delivery to receiver pincode ${receiverPincode}`
                    : 'Courier pickup has been scheduled and your tracking waybill is active'}
              </p>
            </div>
          </div>

          {modalStep === 1 && (
            <div className="flex items-center justify-end gap-2">
              {showPasteFill && (
                <button
                  type="button"
                  onClick={handlePasteFill}
                  title="Paste previously copied form fields & settings"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold shadow-2xs transition active:scale-[0.97] cursor-pointer whitespace-nowrap"
                >
                  {formCopyFeedback === 'pasted' ? <Check className="w-3.5 h-3.5" /> : <ClipboardPaste className="w-3.5 h-3.5" />}
                  <span>{formCopyFeedback === 'pasted' ? 'Pasted!' : 'Paste Fill'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyFill}
                title="Copy all current form fields & settings"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-[11px] font-bold shadow-2xs transition active:scale-[0.97] cursor-pointer whitespace-nowrap"
              >
                {formCopyFeedback === 'copied' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-blue-600" />}
                <span>{formCopyFeedback === 'copied' ? 'Copied!' : 'Copy Fill'}</span>
              </button>
            </div>
          )}
        </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs font-medium border border-red-200 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{error}</span>
                </div>
                {shortfallAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowRechargeModal(true)}
                    className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg text-xs transition cursor-pointer"
                  >
                    Recharge Wallet
                  </button>
                )}
              </div>
            )}

            {/* STEP 1: SHIPMENT DETAILS FORM */}
            {modalStep === 1 && (
              <div className="overflow-y-auto space-y-4 pr-1 flex-1">
                {/* Repeat Shipment Info Banner */}
                {initialData?.repeatSourceId && (
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50/60 to-blue-50 border border-blue-200/90 shadow-2xs flex items-center justify-between gap-3 animate-in fade-in duration-200">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <RotateCcw className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-black text-blue-950">
                            Repeating Shipment #{initialData.repeatSourceId}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-blue-200/80 text-blue-800">
                            Pre-filled
                          </span>
                        </div>
                        <p className="text-[11px] text-blue-700/90 font-medium">
                          Exact recipient &amp; package details copied! You can edit any field below or proceed directly to courier rates.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* ₹50 First-Order Welcome Discount Banner */}
                {isFirstShipment && (
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 shadow-2xs flex items-center gap-3 animate-in fade-in duration-200">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-black shrink-0 text-xs shadow-xs">
                      ₹50
                    </div>
                    <div>
                      <h4 className="font-extrabold text-emerald-950 text-xs">🎉 Welcome Offer (First 100 Users) — ₹50 OFF on Your First Shipment!</h4>
                      <p className="text-[11px] text-emerald-700/90 font-medium">
                        Automatically deducted at checkout on your first order.
                      </p>
                    </div>
                  </div>
                )}

                {/* Mandatory Phone Verification Before First Shipment */}
                {!phoneVerified && (
                  <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-3">
                    <div className="flex items-start gap-3">
                      <Phone className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-blue-950 text-xs">Mandatory Mobile Verification Required</h4>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-blue-200/80 text-blue-800">FIRST SHIPMENT</span>
                        </div>
                        <p className="text-[11px] text-blue-800 mt-0.5">Please verify your phone number via OTP before creating your first shipment.</p>
                      </div>
                    </div>

                    {phoneError && <p className="text-[11px] text-rose-600 font-semibold">{phoneError}</p>}
                    {phoneSuccessMsg && <p className="text-[11px] text-emerald-700 font-semibold">{phoneSuccessMsg}</p>}

                    {!phoneOtpSent ? (
                      <div className="flex gap-2">
                        <input
                          type="tel"
                          placeholder="Your 10-digit mobile number"
                          value={verifyPhone}
                          onChange={(e) => setVerifyPhone(e.target.value)}
                          className="flex-1 px-3 py-1.5 bg-white border border-blue-200 rounded-lg text-xs"
                        />
                        <button
                          type="button"
                          onClick={handleSendPhoneOtp}
                          disabled={phoneLoading || !verifyPhone}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg transition shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {phoneLoading ? 'Sending...' : 'Send OTP'}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength="6"
                            placeholder="Enter 6-digit OTP"
                            value={phoneOtp}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                              setPhoneOtp(val);
                              if (val.length === 6 && !phoneLoading) {
                                handleVerifyPhoneOtp(val);
                              }
                            }}
                            className="flex-1 px-3 py-1.5 bg-white border border-blue-200 rounded-lg text-xs font-mono font-bold tracking-widest text-center"
                          />
                          <button
                            type="button"
                            onClick={handleVerifyPhoneOtp}
                            disabled={phoneLoading || phoneOtp.length < 4}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            {phoneLoading ? 'Verifying...' : 'Verify OTP'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Shipment Type Selector: Forward Delivery vs Reverse Pickup */}
                <div className="p-1 bg-slate-100 rounded-xl border border-slate-200 flex gap-1 mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShipmentType('forward');
                      setCarrierQuotes([]);
                      setSelectedQuote(null);
                    }}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${shipmentType === 'forward'
                      ? 'bg-white text-blue-600 shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    <span>📦 Forward Delivery</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShipmentType('reverse');
                      setPaymentMode('prepaid');
                      setCarrierQuotes([]);
                      setSelectedQuote(null);
                    }}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${shipmentType === 'reverse'
                      ? 'bg-white text-blue-600 shadow-xs border border-slate-200 ring-2 ring-blue-500/15'
                      : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    <span>↩️ Reverse Pickup (RVP)</span>
                  </button>
                </div>

                <form onSubmit={handleProceedToCouriers} className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1 whitespace-nowrap">
                        {shipmentType === 'reverse' ? 'Customer Name *' : 'Recipient Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={shipmentType === 'reverse' ? 'e.g. Rahul Sharma (Customer)' : 'e.g. Priya Nair'}
                        value={receiverName}
                        onChange={(e) => setReceiverName(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1 whitespace-nowrap">
                        {shipmentType === 'reverse' ? 'Customer Phone *' : 'Recipient Phone *'}
                      </label>
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        placeholder="e.g. 9876543210"
                        value={receiverPhone}
                        onChange={(e) => {
                          const sanitized = sanitizePhone(e.target.value);
                          setReceiverPhone(sanitized);
                          if (error) setError('');
                        }}
                        className={`w-full px-3.5 py-2 bg-slate-50 border rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:bg-white transition ${receiverPhone && validatePhone(receiverPhone).isValid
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

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {shipmentType === 'reverse' ? 'Customer Pickup Address (Doorstep) *' : 'Recipient Street / Delivery Address *'}
                    </label>
                    <textarea
                      rows="2"
                      required
                      placeholder={shipmentType === 'reverse' ? 'e.g. House 42, Green Park Avenue, Near Metro Station' : 'e.g. Flat 402, Sunshine Heights, Near Dadar Station'}
                      value={receiverAddress}
                      onChange={(e) => setReceiverAddress(e.target.value)}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    ></textarea>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-700">
                          {shipmentType === 'reverse' ? 'Customer Pickup Pincode *' : 'Receiver Delivery Pincode *'}
                        </label>
                        {receiverPincode && (
                          <span className={`text-[10px] font-mono font-bold flex items-center gap-1 ${validatePincode(receiverPincode).isValid ? 'text-emerald-600' : 'text-slate-400'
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
                        required
                        placeholder={shipmentType === 'reverse' ? 'e.g. 560001 (Customer Pincode)' : 'e.g. 400001 (Mumbai)'}
                        value={receiverPincode}
                        onChange={(e) => {
                          const sanitized = sanitizePincode(e.target.value);
                          setReceiverPincode(sanitized);
                          if (error) setError('');
                        }}
                        className={`w-full px-3.5 py-2 bg-slate-50 border rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:bg-white transition ${receiverPincode && validatePincode(receiverPincode).isValid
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
                          Parcel Dead Weight (kg)
                        </label>
                        {parcelWeight && (
                          <span className={`text-[10px] font-mono font-bold ${validateWeight(parcelWeight).isValid ? 'text-emerald-600' : 'text-rose-500'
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
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Parcel Value / Amount (₹ INR) *</label>
                      <input
                        type="number"
                        required
                        placeholder="e.g. 1500"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white font-bold"
                      />
                      {amount && Number(amount) > 0 && (
                        <div className="mt-1 flex items-center justify-between text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                          <span className="font-semibold">Platform Fee:</span>
                          <span className="font-bold">FREE (₹0) ✓</span>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Shipping Route (Optional)</label>
                      <input
                        type="text"
                        placeholder="e.g. Mumbai → Bengaluru"
                        value={cityRoute}
                        onChange={(e) => setCityRoute(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                      />
                    </div>
                  </div>

                  {/* Payment Mode Selector */}
                  {shipmentType === 'reverse' ? (
                    <div className="p-3 bg-blue-50 rounded-xl border border-blue-200">
                      <div className="flex items-center gap-2">
                        <span className="text-base">↩️</span>
                        <div>
                          <p className="text-xs font-bold text-blue-950">Reverse Freight (Seller Wallet Deducted)</p>
                          <p className="text-[10px] text-blue-700">Customers do not pay for return pickups. Reverse freight is debited from your seller wallet balance upon booking.</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Payment Mode *</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPaymentMode('prepaid')}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition flex flex-col items-center justify-center gap-1 cursor-pointer ${paymentMode === 'prepaid'
                            ? 'bg-blue-50 border-[#1E56E3] text-[#1E56E3] shadow-xs ring-1 ring-[#1E56E3]'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <CreditCard className="w-4 h-4 text-[#1E56E3]" />
                            <span>Prepaid (Advance)</span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-normal">Buyer paid directly</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentMode('cod')}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition flex flex-col items-center justify-center gap-1 cursor-pointer ${paymentMode === 'cod'
                            ? 'bg-amber-50 border-amber-600 text-amber-800 shadow-xs ring-1 ring-amber-500'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <Truck className="w-4 h-4 text-amber-600" />
                            <span>Cash on Delivery</span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-normal">Courier collects cash</span>
                        </button>
                      </div>

                      {paymentMode === 'cod' && isInstantOnlyKyc && (
                        <div className="mt-2.5 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs space-y-2">
                          <div className="flex items-start gap-2">
                            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                            <div className="flex-1">
                              <p className="font-extrabold text-amber-950 text-[11px]">
                                {isFullKycPending
                                  ? 'Full KYC Under Review (Max 10-12 hrs) — COD Pending'
                                  : 'COD Requires Full KYC (Max 10-12 hrs Review)'}
                              </p>
                              <p className="text-[10px] text-amber-800 mt-0.5 leading-relaxed">
                                {isFullKycPending
                                  ? 'Your Full KYC documents are under review (Max 10-12 hrs). Prepaid shipments are available now; COD unlocks upon approval.'
                                  : 'Instant KYC unlocks Prepaid only. Upload PAN, Udyam/Trade Licence & Bank Passbook to unlock Cash on Delivery.'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowKycUpgradeModal(true)}
                            className="ml-6 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] shadow-xs transition cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{isFullKycPending ? 'View 10-12h Review Status' : 'Upgrade to Full KYC (Unlock COD)'}</span>
                          </button>
                        </div>
                      )}

                      {paymentMode === 'cod' && (
                        <div className="mt-2.5 p-3 rounded-xl bg-amber-50/90 border border-amber-200 text-xs space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-[11px] text-slate-900">COD Shipping Fee Settlement</span>
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                              {codSettlementOption === 'deduct_from_cod' ? '₹0 Upfront' : 'Pay Now'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div
                              onClick={() => setCodSettlementOption('deduct_from_cod')}
                              className={`p-2.5 rounded-xl border text-left text-[11px] transition-all cursor-pointer select-none ${codSettlementOption === 'deduct_from_cod'
                                ? 'bg-white border-amber-500 shadow-2xs ring-1 ring-amber-500 font-bold'
                                : 'bg-white/70 border-slate-200 hover:bg-white text-slate-600'
                                }`}
                            >
                              <div className="font-black text-amber-900">Deduct from Settlement</div>
                              <div className="text-[10px] text-slate-500 font-normal mt-0.5">₹0 upfront. Shipping, COD fee &amp; RTO return charges deducted from settlement.</div>
                            </div>
                            <div
                              onClick={() => setCodSettlementOption('pay_upfront')}
                              className={`p-2.5 rounded-xl border text-left text-[11px] transition-all cursor-pointer select-none ${codSettlementOption === 'pay_upfront'
                                ? 'bg-white border-amber-500 shadow-2xs ring-1 ring-amber-500 font-bold'
                                : 'bg-white/70 border-slate-200 hover:bg-white text-slate-600'
                                }`}
                            >
                              <div className="font-black text-slate-900">Pay Now (Wallet/UPI)</div>
                              <div className="text-[10px] text-slate-500 font-normal mt-0.5">Pay via Wallet/UPI now.</div>
                            </div>
                          </div>

                          {/* COD Payout Speed: Standard (Free) vs Express (₹3–₹5) */}
                          <div className="pt-2 border-t border-amber-200/70 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="font-extrabold text-[11px] text-slate-900">COD Payout Speed</span>
                              <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-blue-50 text-[#1E56E3] border border-blue-200">
                                {codSettlementSpeed === 'express' && Number(amount) <= 2000
                                  ? `₹${Number(amount) <= 1000 ? 3 : 4} Express Fee`
                                  : 'Free (₹0)'}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setCodSettlementSpeed('standard')}
                                className={`p-2 rounded-xl border text-left text-[11px] transition-colors cursor-pointer ${codSettlementSpeed === 'standard' || Number(amount) > 2000
                                  ? 'bg-white border-emerald-500 shadow-2xs ring-1 ring-emerald-500 font-bold'
                                  : 'bg-white/70 border-slate-200 hover:bg-white text-slate-600'
                                  }`}
                              >
                                <div className="font-black text-emerald-800">Standard COD · Free</div>
                                <div className="text-[10px] text-slate-500 font-normal mt-0.5">₹0 fee · Settled in 5 days</div>
                              </button>
                              <button
                                type="button"
                                disabled={Number(amount) > 2000}
                                onClick={() => {
                                  if (Number(amount) <= 2000) setCodSettlementSpeed('express');
                                }}
                                className={`p-2 rounded-xl border text-left text-[11px] transition-colors ${Number(amount) > 2000
                                  ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-75'
                                  : codSettlementSpeed === 'express'
                                    ? 'bg-white border-[#1E56E3] shadow-2xs ring-1 ring-[#1E56E3] font-bold cursor-pointer'
                                    : 'bg-white/70 border-slate-200 hover:bg-white text-slate-600 cursor-pointer'
                                  }`}
                              >
                                <div className={`font-black ${Number(amount) > 2000 ? 'text-slate-500' : 'text-[#1E56E3]'}`}>
                                  {Number(amount) > 2000
                                    ? 'Express 24h · ≤₹2,000'
                                    : `Express 24h · ₹${Number(amount) <= 1000 ? 3 : 4}`}
                                </div>
                                <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                                  {Number(amount) > 2000
                                    ? 'Only for parcel values ≤ ₹2,000'
                                    : '24h payout · ₹3 (≤₹1k), ₹4 (≤₹2k)'}
                                </div>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Parcel Description *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. PlayStation 5 Console (Factory Sealed)"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                  </div>

                  {shipmentType !== 'reverse' && (
                  <>
                  <div className={`p-3.5 rounded-2xl border-2 transition-all flex items-center justify-between ${returnAllowed ? 'bg-amber-50/90 border-amber-300 shadow-xs' : 'bg-slate-50/80 border-slate-200'
                    }`}>
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${returnAllowed ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-500'
                        }`}>
                        <RotateCcw className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-bold text-slate-900">Enable Return Option</p>
                          <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${returnAllowed ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-slate-200 text-slate-600'
                            }`}>
                            {returnAllowed ? 'Enabled' : 'Off'}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5">Allows buyer to request return within 24h of delivery</p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                      <input
                        type="checkbox"
                        checked={returnAllowed}
                        onChange={(e) => setReturnAllowed(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-300 border border-slate-300/80 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-amber-500 peer-checked:border-amber-500 shadow-inner"></div>
                    </label>
                  </div>

                  {/* Packed Parcel Photo on Weight Scale with Label (Default: OFF) */}
                  <div className={`p-3.5 rounded-2xl border-2 transition-all ${photoReviewEnabled ? 'bg-indigo-50/90 border-indigo-300 shadow-xs' : 'bg-slate-50/80 border-slate-200'
                    } flex items-center justify-between`}>
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${photoReviewEnabled ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-500'
                        }`}>
                        <Scale className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-bold text-slate-900">Packed Parcel Photo on Weight Scale with Label</p>
                          <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${photoReviewEnabled ? 'bg-indigo-100 text-indigo-800 border border-indigo-300' : 'bg-slate-200 text-slate-600'
                            }`}>
                            {photoReviewEnabled ? 'Enabled' : 'Optional (Off)'}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5">Optional: Upload parcel on scale with label before pickup</p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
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
                  )}

                  <button
                    type="submit"
                    disabled={fetchingQuotes}
                    className="w-full py-3.5 px-4 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-extrabold text-xs rounded-xl shadow-lg shadow-blue-500/20 transition flex items-center justify-center gap-2 cursor-pointer mt-4"
                  >
                    {fetchingQuotes ? (
                      <div className="flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Calculating Courier Rates &amp; Ratings...</span>
                      </div>
                    ) : (
                      <>
                        <span>Compare Courier Rates &amp; Ratings ➔</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}

            {/* STEP 2: COURIER RATES & RATINGS SELECTION */}
            {modalStep === 2 && (
              <>
              <div className="min-h-0 overflow-y-auto space-y-4 px-1 pb-2 flex-1">
                {/* Unified Route & Controls Toolbar */}
                <div className="bg-gradient-to-r from-slate-50 via-blue-50/30 to-indigo-50/30 rounded-2xl border border-slate-200/90 p-3 sm:p-3.5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
                  {/* Route & Package Specs (Click any pill to edit & recalculate rates) */}
                  <div className="flex items-center gap-2 flex-wrap relative">
                    {/* Origin -> Destination Pincodes */}
                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-blue-200/90 shadow-2xs font-mono text-xs font-bold text-slate-800">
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
                                  await fetchQuotes(paymentMode, shipmentType, { receiverPincode: pinVal.sanitized });
                                } else {
                                  setCustomSenderPincode(pinVal.sanitized);
                                  await fetchQuotes(paymentMode, shipmentType, { senderPincode: pinVal.sanitized });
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
                                await fetchQuotes(paymentMode, shipmentType, { receiverPincode: pinVal.sanitized });
                              } else {
                                setCustomSenderPincode(pinVal.sanitized);
                                await fetchQuotes(paymentMode, shipmentType, { senderPincode: pinVal.sanitized });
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
                            setSpecDraft(shipmentType === 'reverse' ? receiverPincode : senderPincode);
                          }}
                          className="flex items-center gap-1.5 text-slate-700 hover:text-blue-700 cursor-pointer transition rounded px-0.5"
                        >
                          <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                          <span className="underline decoration-dotted decoration-slate-300 underline-offset-2">{shipmentType === 'reverse' ? receiverPincode : senderPincode}</span>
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
                                  setCustomSenderPincode(pinVal.sanitized);
                                  await fetchQuotes(paymentMode, shipmentType, { senderPincode: pinVal.sanitized });
                                } else {
                                  setReceiverPincode(pinVal.sanitized);
                                  await fetchQuotes(paymentMode, shipmentType, { receiverPincode: pinVal.sanitized });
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
                                setCustomSenderPincode(pinVal.sanitized);
                                await fetchQuotes(paymentMode, shipmentType, { senderPincode: pinVal.sanitized });
                              } else {
                                setReceiverPincode(pinVal.sanitized);
                                await fetchQuotes(paymentMode, shipmentType, { receiverPincode: pinVal.sanitized });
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
                            setSpecDraft(shipmentType === 'reverse' ? senderPincode : receiverPincode);
                          }}
                          className="flex items-center gap-1.5 text-blue-700 font-extrabold hover:text-blue-900 cursor-pointer transition rounded px-0.5"
                        >
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          <span className="underline decoration-dotted decoration-blue-300 underline-offset-2">{shipmentType === 'reverse' ? senderPincode : receiverPincode}</span>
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
                        className={`flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border text-xs font-semibold shadow-2xs cursor-pointer transition ${editingSpec === 'weight' ? 'border-blue-500 ring-2 ring-blue-500/15 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-blue-300'
                          }`}
                      >
                        <span className="text-slate-400 font-medium">Weight:</span>
                        <strong className="text-slate-900 font-mono">{parcelWeight} kg</strong>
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
                              await fetchQuotes(paymentMode, shipmentType, { parcelWeight: w });
                            }}
                            onTouchEnd={async (e) => {
                              const w = e.currentTarget.value;
                              setParcelWeight(w);
                              await fetchQuotes(paymentMode, shipmentType, { parcelWeight: w });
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
                                  await fetchQuotes(paymentMode, shipmentType, { parcelWeight: wStr });
                                }}
                                className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${Number(specDraft) === w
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
                              await fetchQuotes(paymentMode, shipmentType, { amount: nextAmt });
                            }
                          }}
                          onBlur={async () => {
                            const amtVal = validateAmount(specDraft, { min: 1, max: 1000000 });
                            setEditingSpec(null);
                            if (!amtVal.isValid) return;
                            const nextAmt = String(amtVal.value);
                            if (nextAmt === String(amount)) return;
                            setAmount(nextAmt);
                            await fetchQuotes(paymentMode, shipmentType, { amount: nextAmt });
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
                        <strong className="text-slate-900 font-mono underline decoration-dotted decoration-slate-300 underline-offset-2">₹{Number(amount || 2500).toLocaleString('en-IN')}</strong>
                      </button>
                    )}
                  </div>

                  {/* Mode Selector */}
                  <div className="flex items-center gap-2 flex-wrap justify-between md:justify-end">
                    {shipmentType === 'reverse' ? (
                      <div className="inline-flex items-center p-1 bg-white rounded-xl border border-slate-200 shadow-2xs">
                        <span className="px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 bg-blue-600 text-white shadow-xs">
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reverse Pickup (RVP)</span>
                        </span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center p-0.5 bg-white rounded-xl border border-slate-200 shadow-2xs gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            if (paymentMode !== 'prepaid') {
                              setPaymentMode('prepaid');
                              await fetchQuotes('prepaid');
                            }
                          }}
                          disabled={fetchingQuotes}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${paymentMode === 'prepaid'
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
                              await fetchQuotes('cod');
                            }
                          }}
                          disabled={fetchingQuotes}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${paymentMode === 'cod'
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

                {/* Instant KYC COD Notice in Step 2 */}
                {paymentMode === 'cod' && shipmentType !== 'reverse' && isInstantOnlyKyc && (
                  <div className="bg-amber-50 border border-amber-300 rounded-2xl p-2.5 sm:p-3 flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                      <span className="text-[11px] text-amber-950 font-bold">
                        {isFullKycPending
                          ? 'Full KYC under review (Max 10-12 hrs) — COD will unlock once approved.'
                          : 'Instant KYC (Prepaid Only): COD requires Full KYC (Max 10-12 hrs review).'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowKycUpgradeModal(true)}
                      className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] shadow-xs transition cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{isFullKycPending ? 'View 10-12h Status' : 'Upgrade to Full KYC'}</span>
                    </button>
                  </div>
                )}

                {/* COD Settlement Option Selector in Step 2 */}
                {paymentMode === 'cod' && shipmentType !== 'reverse' && (
                  <div className="bg-amber-50/90 border border-amber-200/90 rounded-2xl p-2.5 sm:p-3 flex items-center justify-between gap-3 flex-wrap animate-in fade-in duration-150">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-500"></div>
                      <span className="text-xs font-black text-amber-950">COD Settlement Mode:</span>
                      <span className="text-[11px] text-amber-800 font-medium">
                        {codSettlementOption === 'deduct_from_cod'
                          ? '₹0 Upfront required — courier & COD fees deducted upon delivery'
                          : 'Pay courier charges upfront via Wallet or Cashfree'}
                      </span>
                    </div>
                    <div className="inline-flex items-center p-0.5 bg-white rounded-xl border border-amber-300 shadow-2xs gap-1">
                      <button
                        type="button"
                        onClick={() => setCodSettlementOption('deduct_from_cod')}
                        className={`px-3 py-1 rounded-lg text-xs font-black transition cursor-pointer ${codSettlementOption === 'deduct_from_cod'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                          }`}
                      >
                        ₹0 Upfront (Deduct from COD)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCodSettlementOption('pay_upfront')}
                        className={`px-3 py-1 rounded-lg text-xs font-black transition cursor-pointer ${codSettlementOption === 'pay_upfront'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                          }`}
                      >
                        Pay Now (Wallet/UPI)
                      </button>
                    </div>
                  </div>
                )}

                {/* Smart Routing Recommendation Banner removed */}

                {/* Filter Tabs & Search Bar */}
                {!fetchingQuotes && carrierQuotes.length > 0 && (
                  <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
                      <button
                        type="button"
                        onClick={() => { setCarrierTab('all'); setOnlyCloseToWeight(true); }}
                        className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${carrierTab === 'all' && onlyCloseToWeight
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
                        className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${carrierTab === 'cheapest'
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
                        className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${carrierTab === 'nimbuspost'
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
                        className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${carrierTab === 'shiprocket'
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
                        className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${carrierTab === 'surface'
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
                        className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${carrierTab === 'air'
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
                          className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${carrierTab === 'heavy'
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
                    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                      <div className="relative flex-1 min-w-[140px] md:w-44">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={carrierSearch}
                          onChange={(e) => setCarrierSearch(e.target.value)}
                          placeholder="Search Ekart, 10 K.G..."
                          className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setOnlyCloseToWeight(!onlyCloseToWeight);
                          if (carrierTab === 'heavy') setCarrierTab('all');
                        }}
                        className={`px-2.5 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer shrink-0 ${onlyCloseToWeight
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

                {/* Hero Best Deal Banner */}
                {!fetchingQuotes && carrierStats.cheapest && (
                  <div className="bg-gradient-to-r from-emerald-50 via-teal-50/60 to-blue-50 border border-emerald-300/80 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Award className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-900 bg-emerald-200/80 border border-emerald-300 px-2 py-0.5 rounded-md">
                            AI Recommended Best Deal
                          </span>
                          {carrierStats.savings > 0 && (
                            <span className="text-xs font-bold text-slate-700">
                              Save up to <strong className="text-emerald-700 font-mono font-black">₹{carrierStats.savings.toFixed(2)}</strong>!
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">
                          <strong>{carrierStats.cheapest.name || carrierStats.cheapest.courierPartner}</strong> via <strong className="text-slate-900 font-bold">{carrierStats.cheapest.aggregatorName || (carrierStats.cheapest.slug.startsWith('nimbus') ? 'NimbusPost' : 'Shiprocket')}</strong> at only <strong className="text-emerald-800 font-mono font-black">₹{Number(carrierStats.cheapest.exactRate ?? carrierStats.cheapest.price ?? 0).toFixed(2)}</strong> ({carrierStats.cheapest.eta}).
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedQuote(carrierStats.cheapest)}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5 fill-current" />
                      <span>Select Deal (₹{Number(carrierStats.cheapest.exactRate ?? carrierStats.cheapest.price ?? 0).toFixed(2)})</span>
                    </button>
                  </div>
                )}

                {/* Courier Rates Section */}
                {fetchingQuotes ? (
                  <div className="py-16 flex flex-col items-center justify-center gap-3">
                    <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
                    <p className="text-sm font-bold text-slate-800">Fetching live rates...</p>
                    <p className="text-xs text-slate-500">Comparing best courier options for your route</p>
                  </div>
                ) : sortedCarrierQuotes.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 space-y-2">
                    <p className="text-sm font-bold text-slate-700">No couriers match your filter</p>
                    <p className="text-xs">Try selecting a different tab, clearing search, or showing all weight slabs.</p>
                    <button
                      type="button"
                      onClick={() => { setCarrierTab('all'); setCarrierSearch(''); setOnlyCloseToWeight(false); }}
                      className="px-3 py-1.5 bg-slate-800 text-white rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Reset Filters &amp; Show All
                    </button>
                  </div>
                ) : rateViewMode === 'table' ? (
                  /* Enterprise Organized Row / Table View */
                  <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
                    <div className="overflow-x-auto scrollbar-thin">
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
                            const displayRate = Number(quote.exactRate ?? quote.price ?? 0);
                            const codFee = Number(quote.codCharge || 0);
                            const waFee = Number(quote.whatsappCharge || 5.00);
                            const freightFee = Number(quote.freightCharge !== undefined && (Number(quote.freightCharge) + codFee === displayRate) ? quote.freightCharge : Math.max(0, displayRate - codFee));
                            const isNimbus = quote.aggregator === 'nimbuspost' || (quote.slug && quote.slug.startsWith('nimbus'));
                            const isAir = (quote.mode || '').toLowerCase().includes('air') || (quote.name || '').toLowerCase().includes('air');
                            const isHeavy = quote.minWeightKg && quote.minWeightKg >= 5;

                            return (
                              <tr
                                key={quote.slug}
                                onClick={() => setSelectedQuote(quote)}
                                className={`cursor-pointer transition-colors duration-100 ${isSelected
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
                                        {formatCarrierName(quote.courierPartner || quote.name)}
                                      </div>
                                      {quote.badges && quote.badges.length > 0 ? (
                                        <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                                          {quote.badges.map((b, bIdx) => (
                                            <span key={bIdx} className="text-[9px] font-bold text-blue-900 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded inline-flex items-center gap-0.5">
                                              <span>{b.icon}</span>
                                              <span>{b.label}</span>
                                            </span>
                                          ))}
                                        </div>
                                      ) : quote.isLowest ? (
                                        <span className="text-[9px] font-black text-emerald-800 bg-emerald-100 border border-emerald-300 px-1.5 py-0.2 rounded inline-block mt-0.5">
                                          Lowest Rate
                                        </span>
                                      ) : null}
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
                                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${isAir ? 'bg-sky-50 text-sky-700 border border-sky-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                                    }`}>
                                    {isAir ? <Plane className="w-3 h-3" /> : <Truck className="w-3 h-3" />}
                                    <span>{isAir ? 'Air' : 'Surface'}</span>
                                  </span>
                                </td>

                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${isHeavy ? 'bg-orange-100 text-orange-900 border border-orange-200 font-extrabold' : 'bg-slate-100 text-slate-700'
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
                                    }}
                                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${isSelected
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 p-1">
                    {sortedCarrierQuotes.map((quote) => {
                      const isSelected = selectedQuote?.slug === quote.slug;
                      const displayRate = Number(quote.exactRate ?? quote.price ?? 0);
                      const codFee = Number(quote.codCharge || 0);
                      const waFee = Number(quote.whatsappCharge || 5.00);
                      const freightFee = Number(quote.freightCharge !== undefined && (Number(quote.freightCharge) + codFee === displayRate) ? quote.freightCharge : Math.max(0, displayRate - codFee));
                      const isNimbus = quote.aggregator === 'nimbuspost' || (quote.slug && quote.slug.startsWith('nimbus'));
                      const isAir = (quote.mode || '').toLowerCase().includes('air') || (quote.name || '').toLowerCase().includes('air');
                      const isHeavy = quote.minWeightKg && quote.minWeightKg >= 5;

                      return (
                        <div
                          key={quote.slug}
                          onClick={() => setSelectedQuote(quote)}
                          className={`p-3.5 rounded-2xl border transition-all duration-150 cursor-pointer flex flex-col justify-between text-left select-none relative group ${isSelected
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
                                    {formatCarrierName(quote.courierPartner || quote.name)}
                                  </h4>

                                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                    {quote.isDirectDelhivery || quote.aggregator === 'delhivery_direct' ? (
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

                                    <span className={`inline-flex items-center gap-0.5 text-[9.5px] font-bold px-1.5 py-0.2 rounded-md ${isAir ? 'bg-sky-50 text-sky-700 border border-sky-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                                      }`}>
                                      {isAir ? <Plane className="w-2.5 h-2.5" /> : <Truck className="w-2.5 h-2.5" />}
                                      <span>{isAir ? 'Air' : 'Surface'}</span>
                                    </span>

                                    <span className={`inline-flex items-center gap-1 text-[9.5px] font-bold px-1.5 py-0.2 rounded-md ${isHeavy ? 'bg-orange-100 text-orange-900 border border-orange-200 font-extrabold' : 'bg-slate-100 text-slate-700'
                                      }`}>
                                      <Scale className="w-2.5 h-2.5 text-slate-500" />
                                      <span>{quote.weightSlab || `${parcelWeight || 0.5} K.G`}</span>
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition mt-0.5 ${isSelected ? 'bg-blue-600 text-white shadow-xs' : 'border border-slate-300 bg-white group-hover:border-slate-400'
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

              {/* Bottom Actions (Pinned Footer) */}
              <div className="pt-3 pb-[max(12px,env(safe-area-inset-bottom))] border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setModalStep(1)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-600 transition flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  disabled={loading || !selectedQuote}
                  onClick={() => handleFinalizeBooking()}
                  className="flex-1 py-3 px-4 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-extrabold text-xs rounded-xl shadow-lg shadow-blue-500/20 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <span>Next: Review Charges &amp; Book</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
              </>
            )}

            {/* STEP 3: SHIPMENT CONFIRMATION & RECEIPT */}
            {modalStep === 3 && createdData && (
              <div className="overflow-y-auto space-y-4 pr-1 flex-1 text-center py-2 animate-in fade-in zoom-in-95 duration-200">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto shadow-sm">
                  <CheckCircle2 className="w-8 h-8" />
                </div>

                <div>
                  <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold px-3 py-1 rounded-full inline-flex items-center gap-1.5 mb-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    Shipment Booked Successfully!
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                    Booking Confirmed
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {(createdData.pickupStatus === 'Scheduled' || createdData.pickupStatus === 'Pickup Scheduled')
                      ? 'Courier pickup has been scheduled and your tracking waybill is active.'
                      : 'Order manifested and AWB waybill is active. Courier pickup is pending confirmation.'}
                  </p>
                </div>

                {/* Seller Cashback Credited / Pending Settlement Card */}
                {Number(createdData.sellerCashbackEarned || createdData.cashbackEarned || 0) > 0 ? (
                  <div className="mx-auto max-w-md rounded-2xl bg-gradient-to-br from-emerald-50/90 via-white to-white border border-emerald-200/85 shadow-[0_10px_28px_-14px_rgba(16,185,129,0.28)] overflow-hidden text-left">
                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                          <Wallet className="w-4.5 h-4.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-emerald-700 tabular-nums">
                              +₹{Number(createdData.sellerCashbackEarned || createdData.cashbackEarned || 0)}
                            </span>
                            <span className="text-xs font-extrabold text-slate-900 truncate">
                              Cashback Credited
                            </span>
                          </div>
                          <p className="text-[11px] font-medium text-slate-500 mt-0.5 truncate">
                            {createdData.cashbackDetails?.tierLabel || createdData.cashbackDetails?.tier
                              ? `${createdData.cashbackDetails.tierLabel || createdData.cashbackDetails.tier} · Added to Wallet`
                              : 'Added to your SecureKaro Wallet'}
                          </p>
                        </div>
                      </div>
                      {createdData.cashbackDetails?.orderNumberToday && (
                        <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-100/80 border border-emerald-200/80 px-2 py-0.5 rounded-full tabular-nums">
                          Order #{createdData.cashbackDetails.orderNumberToday}
                        </span>
                      )}
                    </div>
                  </div>
                ) : createdData.cashbackDetails?.pendingSettlement ? (
                  <div className="flex items-center gap-3 mx-auto max-w-md p-3.5 rounded-2xl bg-gradient-to-br from-amber-50/90 via-white to-white border border-amber-200/90 text-left shadow-xs">
                    <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Wallet className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-amber-950 tabular-nums">
                        ₹{createdData.cashbackDetails.expectedAmount || 8} Cashback Pending Settlement
                      </p>
                      <p className="text-[11px] text-amber-800/85 leading-snug mt-0.5">
                        {createdData.cashbackDetails.message || 'Credited once shipping charges settle on delivery.'}
                      </p>
                    </div>
                  </div>
                ) : null}

                {/* Receipt Summary Card */}
                <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200/80 text-left max-w-md mx-auto space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200/70 pb-2.5">
                    <span className="text-xs text-slate-400 font-medium">Order ID</span>
                    <span className="text-sm font-bold text-[#1E56E3] font-mono">{createdData.shipmentId}</span>
                  </div>

                  <div className="flex items-center justify-between border-b border-slate-200/70 pb-2.5">
                    <span className="text-xs text-slate-400 font-medium">AWB Tracking Code</span>
                    <span className="text-xs font-bold text-slate-900 font-mono bg-white px-2 py-0.5 rounded border border-slate-200">
                      {formatAwbCode(createdData.awbCode) || 'Assigned'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-b border-slate-200/70 pb-2.5">
                    <span className="text-xs text-slate-400 font-medium">Recipient</span>
                    <span className="text-xs font-semibold text-slate-800">{createdData.receiverName} ({createdData.receiverPhone})</span>
                  </div>

                  <div className="flex items-center justify-between border-b border-slate-200/70 pb-2.5">
                    <span className="text-xs text-slate-400 font-medium">Courier Booked</span>
                    <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#1E56E3]" />
                      <span>
                        {formatCarrierName(createdData.carrierSlug || createdData.pickupCarrier || 'Delhivery')}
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
                  </div>

                  <div className="flex items-center justify-between border-b border-slate-200/70 pb-2.5">
                    <span className="text-xs text-slate-400 font-medium">Declared Value</span>
                    <span className="text-sm font-bold text-slate-900">₹{Number(createdData.amount || 0).toLocaleString('en-IN')}</span>
                  </div>

                  {(createdData.pickupStatus === 'Scheduled' || createdData.pickupStatus === 'Pickup Scheduled') && createdData.pickupSlot ? (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400 font-medium">Pickup Slot</span>
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                        {createdData.pickupSlot}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400 font-medium">Pickup Status</span>
                      <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        Ready to Ship (Pending Courier Pickup)
                      </span>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-center gap-3 pt-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => downloadShippingLabel(createdData.shipmentId, createdData.shippingLabelUrl)}
                    className="px-4 py-2.5 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Label (PDF)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      try {
                        window.dispatchEvent(new Event('securekaro_refresh_shipments'));
                      } catch (_) { }
                      if (onCreated) onCreated(createdData);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-bold text-[#1E56E3] transition inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>View Full Details</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      try {
                        window.dispatchEvent(new Event('securekaro_refresh_shipments'));
                      } catch (_) { }
                      onClose();
                    }}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 transition cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}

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
                await handleFinalizeBooking({
                  confirmedCheckout: true,
                  paidVia: paymentResult?.paidVia,
                  paidUpfront: Boolean(paymentResult?.paidUpfront),
                  txnId: paymentResult?.txnId
                });
              }}
            />

            {/* Dynamic Reserve Buffer Recharge Modal */}
            <RechargeModal
              isOpen={showRechargeModal}
              onClose={() => setShowRechargeModal(false)}
              currentBalance={user?.walletBalance || 0}
              initialAmount={shortfallAmount || 200}
              onSuccess={(newBalance) => {
                setShowRechargeModal(false);
                setError('');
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
        </div>,
        document.body
        );
}
