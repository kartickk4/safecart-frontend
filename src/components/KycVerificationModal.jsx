import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldCheck, X, Camera, CheckCircle2, AlertCircle,
  ArrowRight, ArrowLeft, RefreshCw, CreditCard, UserCheck,
  MapPin, Lock, RotateCcw, Building2, Landmark, Upload,
  Clock, FileText, Banknote
} from 'lucide-react';
import { profileAPI } from '../services/api';
import CameraCaptureModal from './CameraCaptureModal';

const PAN_REGEX = /^[A-Z]{3}[ABCFGHLJPT][A-Z][0-9]{4}[A-Z]$/;
const PINCODE_REGEX = /^[1-9][0-9]{5}$/;

const fileToCompressedDataUri = (file, maxDim = 1400, quality = 0.84) =>
  new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file provided'));
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Could not process selected image.'));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

const applyMaskBoxesToDataUri = (imageDataUri, maskBoxes) =>
  new Promise((resolve) => {
    if (!imageDataUri || !Array.isArray(maskBoxes) || maskBoxes.length === 0) {
      resolve('');
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        ctx.fillStyle = '#000000';
        for (const box of maskBoxes) {
          if (!Array.isArray(box) || box.length !== 4) continue;
          const [ymin, xmin, ymax, xmax] = box;
          if (ymax <= ymin || xmax <= xmin) continue;
          const x = Math.max(0, Math.floor((xmin / 1000) * img.width) - 2);
          const y = Math.max(0, Math.floor((ymin / 1000) * img.height) - 2);
          const w = Math.min(img.width - x, Math.ceil(((xmax - xmin) / 1000) * img.width) + 4);
          const h = Math.min(img.height - y, Math.ceil(((ymax - ymin) / 1000) * img.height) + 4);
          if (w > 0 && h > 0) {
            ctx.fillRect(x, y, w, h);
          }
        }
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      } catch (_) {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = imageDataUri;
  });

export default function KycVerificationModal({
  isOpen,
  onClose,
  user,
  initialAddress,
  initialTier,
  onVerified
}) {
  const isInstantVerified = user?.kycStatus === 'verified' || user?.kycTier === 'instant' || user?.kycTier === 'full';
  const isInstantPending = user?.kycStatus === 'pending_review';
  const isFullPending = user?.kycFullStatus === 'pending_review';
  const isFullApproved = user?.kycTier === 'full' || user?.kycFullStatus === 'approved';
  const isLockedInStatusView = isInstantPending || isFullPending || isFullApproved;

  const [hasSubmittedInSession, setHasSubmittedInSession] = useState(false);
  const [rawStep, setStep] = useState(0); // 0: Disclosure & Tier, 1: PAN, 2: Aadhaar, 3: Selfie & Address, 4: Full KYC Docs, 5: Result, 6: Final Review
  const step = isLockedInStatusView ? 5 : (rawStep === 5 && !hasSubmittedInSession ? 0 : rawStep);
  const [selectedTierState, setSelectedTier] = useState(() => {
    if (initialTier === 'full' || initialTier === 'instant') return initialTier;
    return isInstantVerified ? 'full' : 'instant';
  });
  const selectedTier = isInstantVerified ? 'full' : selectedTierState;
  const [dpdpConsent, setDpdpConsent] = useState(false);

  const pushedHistoryRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handleCloseModal = useCallback(() => {
    if (pushedHistoryRef.current && typeof window !== 'undefined') {
      pushedHistoryRef.current = false;
      window.history.back();
    }
    onCloseRef.current?.();
  }, []);

  // Trap hardware/browser Back button while KycVerificationModal is open so pressing Back
  // closes only the KYC modal (returning to Dashboard) instead of navigating to a previous tab.
  // When a child modal (e.g. CameraCaptureModal) pops its own state, window.history.state.__kycModal
  // remains truthy so KycVerificationModal stays open.
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return undefined;

    if (!pushedHistoryRef.current) {
      window.history.pushState({ ...(window.history.state || {}), __kycModal: true }, '');
      pushedHistoryRef.current = true;
    }

    const handleKycPopState = () => {
      if (!pushedHistoryRef.current) return;
      if (window.history.state?.__kycModal) return;
      pushedHistoryRef.current = false;
      onCloseRef.current?.();
    };

    window.addEventListener('popstate', handleKycPopState);
    return () => {
      window.removeEventListener('popstate', handleKycPopState);
    };
  }, [isOpen]);

  // Step 1: PAN
  const [panNumber, setPanNumber] = useState('');
  const [panImageDataUri, setPanImageDataUri] = useState('');
  const [panPrecheck, setPanPrecheck] = useState(null);
  const [panChecking, setPanChecking] = useState(false);

  // Step 2: Aadhaar (Card Photos)
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [aadhaarFrontDataUri, setAadhaarFrontDataUri] = useState('');
  const [aadhaarBackDataUri, setAadhaarBackDataUri] = useState('');
  const [maskedAadhaarDataUri, setMaskedAadhaarDataUri] = useState('');
  const [aadhaarPrecheck, setAadhaarPrecheck] = useState(null);
  const [aadhaarChecking, setAadhaarChecking] = useState(false);
  const [reviewSourceStep, setReviewSourceStep] = useState(3);

  // Step 3: Selfie & Pickup Address
  const [selfieDataUri, setSelfieDataUri] = useState('');
  const [pickupAddress, setPickupAddress] = useState(() => ({
    street: initialAddress?.street || user?.pickupAddress?.street || user?.address || '',
    city: initialAddress?.city || user?.pickupAddress?.city || user?.city || '',
    state: initialAddress?.state || user?.pickupAddress?.state || user?.state || '',
    pincode: initialAddress?.pincode || user?.pickupAddress?.pincode || user?.pincode || '',
    landmark: initialAddress?.landmark || user?.pickupAddress?.landmark || ''
  }));

  // Step 4: Full KYC Documents (for COD unlock)
  const [panDocImage, setPanDocImage] = useState('');
  const [businessDocType, setBusinessDocType] = useState('udyam');
  const [businessDocImage, setBusinessDocImage] = useState('');
  const [bankDocImage, setBankDocImage] = useState('');
  const [fullBankHolder, setFullBankHolder] = useState(
    () => user?.kycVerifiedName || user?.bankDetails?.accountHolderName || user?.fullName || ''
  );
  const [fullBankAccount, setFullBankAccount] = useState('');
  const [fullBankIfsc, setFullBankIfsc] = useState(() => user?.bankDetails?.ifscCode || '');
  const [fullBankName, setFullBankName] = useState(() => user?.bankDetails?.bankName || '');
  const [fullSelfieImage, setFullSelfieImage] = useState('');

  // Sub-modals & UI states
  const [cameraTarget, setCameraTarget] = useState(null); // null | 'pan' | 'aadhaarFront' | 'aadhaarBack' | 'selfie' | 'fullPan' | 'fullBusiness' | 'fullBank' | 'fullSelfie'
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resultData, setResultData] = useState(() =>
    isLockedInStatusView
      ? {
          kycStatus: user?.kycStatus || (isFullApproved ? 'verified' : 'pending_review'),
          kycTier: user?.kycTier || 'none',
          kycReviewReason: user?.kycReviewReason || '',
          kycFullStatus: user?.kycFullStatus || 'none',
          kycFullSubmittedAt: user?.kycFullSubmittedAt || null,
          kycFullReviewReason: user?.kycFullReviewReason || '',
          kycVerifiedName: user?.kycVerifiedName || '',
          kycPanMasked: user?.kycPanMasked || '',
          kycAadhaarLast4: user?.kycAadhaarLast4 || ''
        }
      : null
  );

  if (!isOpen) return null;

  const panNormalized = panNumber.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  const isPanFormatValid = PAN_REGEX.test(panNormalized);
  const isPincodeValid = PINCODE_REGEX.test((pickupAddress.pincode || '').trim());

  const getPanFeedback = () => {
    if (!panNormalized) return { tone: 'neutral', text: 'Format: 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F)' };
    if (panNormalized.length < 10) {
      return { tone: 'pending', text: `${panNormalized.length}/10 characters entered` };
    }
    if (!isPanFormatValid) {
      return { tone: 'error', text: 'Invalid PAN format. Expected 5 letters + 4 digits + 1 letter.' };
    }
    const entityChar = panNormalized[3];
    const entityLabel = entityChar === 'P' ? 'Individual PAN' : entityChar === 'C' ? 'Company PAN' : 'Valid PAN entity';
    return { tone: 'valid', text: `${entityLabel} · Format valid — snap PAN card to match` };
  };

  const panFeedback = getPanFeedback();

  const openPanCamera = () => {
    setError('');
    if (!isPanFormatValid) {
      setError('Please enter a valid 10-character PAN number before capturing your PAN card.');
      return;
    }
    setCameraTarget('pan');
  };

  const runAadhaarPrecheck = async ({ frontUri, backUri, numOverride }) => {
    const cleanedAadhaar = (numOverride !== undefined ? numOverride : aadhaarNumber)
      .replace(/\D/g, '')
      .slice(0, 12);
    if (cleanedAadhaar.length !== 12) {
      setError('Please enter your 12-digit Aadhaar number before verifying Aadhaar card photos.');
      return false;
    }

    setError('');
    setAadhaarChecking(true);
    setAadhaarPrecheck(null);
    setMaskedAadhaarDataUri('');
    try {
      const payload = {
        aadhaarNumber: cleanedAadhaar,
        aadhaarFrontImage: frontUri,
        aadhaarBackImage: backUri
      };

      const res = await profileAPI.precheckAadhaar(payload);
      const data = res?.data || {};
      if (data.success && data.readable) {
        const masked = await applyMaskBoxesToDataUri(frontUri, data.maskBoxes);
        setMaskedAadhaarDataUri(masked || '');
        setAadhaarPrecheck({
          status: 'passed',
          mode: 'photo',
          qrSignatureVerified: Boolean(data.qrSignatureVerified),
          extractedAadhaarMasked: data.extractedAadhaarMasked || '',
          extractedName: data.extractedName || '',
          extractedDob: data.extractedDob || '',
          extractedGender: data.extractedGender || '',
          extractedFatherName: data.extractedFatherName || '',
          extractedAddress: data.extractedAddress || '',
          instruction: data.instruction || ''
        });
        return true;
      }

      const instruction =
        data.instruction ||
        'Aadhaar card photos could not be verified. Please retake clear, glare-free front and back photos.';
      setAadhaarPrecheck({ status: 'failed', mode: 'photo', instruction });
      setError(instruction);
      return false;
    } catch (err) {
      const instruction =
        err.response?.data?.instruction ||
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        'Could not verify Aadhaar card photos. Please retake in clear lighting.';
      setAadhaarPrecheck({ status: 'failed', mode: 'photo', instruction });
      setError(instruction);
      return false;
    } finally {
      setAadhaarChecking(false);
    }
  };

  const handleImageSelected = async (target, file) => {
    if (!file) return;
    setError('');
    try {
      const dataUri = await fileToCompressedDataUri(file);
      if (target === 'pan') {
        setPanChecking(true);
        setPanPrecheck(null);
        try {
          const res = await profileAPI.precheckPan({
            panNumber: panNormalized,
            panImage: dataUri
          });
          const data = res?.data || {};
          if (data.success && data.readable && data.matchesEnteredPan) {
            setPanImageDataUri(dataUri);
            setPanPrecheck({
              status: 'passed',
              extractedPanMasked: data.extractedPanMasked || '',
              extractedName: data.extractedName || '',
              registryFullName: data.registryFullName || '',
              panRegistryVerified: data.panRegistryVerified === true,
              instruction: data.instruction || ''
            });
          } else {
            const instruction =
              data.instruction ||
              'PAN card could not be verified. Please retake a clear, glare-free photo of your PAN card.';
            setPanImageDataUri('');
            setPanPrecheck({ status: 'failed', instruction });
            setError(instruction);
          }
        } catch (precheckErr) {
          const instruction =
            precheckErr.response?.data?.instruction ||
            precheckErr.response?.data?.error ||
            precheckErr.response?.data?.message ||
            precheckErr.message ||
            'Could not verify PAN card readability. Please retake in clear lighting.';
          setPanImageDataUri('');
          setPanPrecheck({ status: 'failed', instruction });
          setError(instruction);
        } finally {
          setPanChecking(false);
        }
      } else if (target === 'aadhaarFront') {
        setAadhaarFrontDataUri(dataUri);
        setMaskedAadhaarDataUri('');
        setAadhaarPrecheck(null);
        if (aadhaarBackDataUri && aadhaarNumber.replace(/\D/g, '').length === 12) {
          await runAadhaarPrecheck({
            frontUri: dataUri,
            backUri: aadhaarBackDataUri
          });
        }
      } else if (target === 'aadhaarBack') {
        setAadhaarBackDataUri(dataUri);
        setAadhaarPrecheck(null);
        if (aadhaarFrontDataUri && aadhaarNumber.replace(/\D/g, '').length === 12) {
          await runAadhaarPrecheck({
            frontUri: aadhaarFrontDataUri,
            backUri: dataUri
          });
        }
      } else if (target === 'selfie') {
        setSelfieDataUri(dataUri);
      } else if (target === 'fullPan') {
        setPanDocImage(dataUri);
      } else if (target === 'fullBusiness') {
        setBusinessDocImage(dataUri);
      } else if (target === 'fullBank') {
        setBankDocImage(dataUri);
      } else if (target === 'fullSelfie') {
        setFullSelfieImage(dataUri);
      }
    } catch (err) {
      setPanChecking(false);
      setAadhaarChecking(false);
      setError(err.message || 'Could not process image. Please try again.');
    }
  };

  const handleNextStep = async () => {
    setError('');
    if (step === 1) {
      if (panChecking) {
        return;
      }
      if (!isPanFormatValid) {
        setError('Please enter a valid 10-character PAN number (e.g. ABCDE1234F).');
        return;
      }
      if (!panImageDataUri || panPrecheck?.status !== 'passed') {
        setError(
          panPrecheck?.instruction ||
            'Please capture a clear, readable live photo of your matching PAN card before proceeding.'
        );
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (aadhaarChecking) {
        return;
      }
      if (aadhaarNumber.replace(/\D/g, '').length !== 12) {
        setError('Please enter your 12-digit Aadhaar number.');
        return;
      }
      if (!aadhaarFrontDataUri || !aadhaarBackDataUri) {
        setError('Please capture both front and back photos of your Aadhaar card.');
        return;
      }
      if (aadhaarPrecheck?.status !== 'passed') {
        if (!aadhaarPrecheck) {
          const ok = await runAadhaarPrecheck({
            frontUri: aadhaarFrontDataUri,
            backUri: aadhaarBackDataUri
          });
          if (!ok) return;
        } else {
          setError(
            aadhaarPrecheck.instruction ||
              'Aadhaar card photos could not be verified. Please retake clear front and back photos.'
          );
          return;
        }
      }
      setStep(3);
    }
  };

  const handleBeginKyc = () => {
    setError('');
    if (!dpdpConsent) {
      setError('Please tick the DPDP data processing consent checkbox before continuing.');
      return;
    }
    if (selectedTier === 'full' && isInstantVerified) {
      setStep(4);
      return;
    }
    setStep(1);
  };

  const executeInstantKycSubmit = async () => {
    setError('');
    setSubmitting(true);
    try {
      const cleanedAadhaar = aadhaarNumber.replace(/\D/g, '').slice(0, 12);
      const payload = {
        agreedToKycDpdpConsent: true,
        kycDpdpConsentVersion: '2026-12-01',
        kycDpdpConsentScope: selectedTier === 'full' ? 'instant_and_full_kyc' : 'instant_kyc',
        panNumber: panNormalized,
        panImage: panImageDataUri,
        ...(cleanedAadhaar.length === 12 ? { aadhaarNumber: cleanedAadhaar } : {}),
        aadhaarFrontImage: aadhaarFrontDataUri,
        aadhaarBackImage: aadhaarBackDataUri,
        maskedAadhaarImage: maskedAadhaarDataUri || undefined,
        selfieImage: selfieDataUri,
        pickupAddress: {
          street: pickupAddress.street.trim(),
          city: pickupAddress.city.trim(),
          state: pickupAddress.state.trim(),
          pincode: pickupAddress.pincode.trim(),
          landmark: (pickupAddress.landmark || '').trim()
        }
      };

      const res = await profileAPI.verifyKyc(payload);
      const data = res.data || {};
      setResultData(data);
      setHasSubmittedInSession(true);
      if (selectedTier === 'full' && data.kycStatus === 'verified') {
        if (panImageDataUri && !panDocImage) {
          setPanDocImage(panImageDataUri);
        }
        setStep(4);
      } else {
        setStep(5);
      }
    } catch (err) {
      const serverMsg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        'Verification failed. Please check your details and try again.';
      setError(serverMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitKyc = async (e) => {
    e.preventDefault();
    setError('');

    if (!selfieDataUri) {
      setError('Please capture a live selfie to match against your ID.');
      return;
    }
    if (!pickupAddress.street.trim() || !pickupAddress.city.trim() || !pickupAddress.state.trim()) {
      setError('Please confirm your street, city, and state for pickup verification.');
      return;
    }
    if (!isPincodeValid) {
      setError('Please enter a valid 6-digit Indian pincode.');
      return;
    }

    if (selectedTier === 'instant') {
      setReviewSourceStep(3);
      setStep(6);
      return;
    }

    await executeInstantKycSubmit();
  };

  const executeFullKycSubmit = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await profileAPI.submitFullKyc({
        agreedToKycDpdpConsent: true,
        kycDpdpConsentVersion: '2026-12-01',
        kycDpdpConsentScope: 'full_kyc_cod',
        panDocImage,
        businessDocType,
        businessDocImage,
        bankDocImage,
        bankDetails: {
          accountHolderName: fullBankHolder.trim(),
          accountNumber: fullBankAccount.replace(/\D/g, '').trim(),
          ifscCode: fullBankIfsc.toUpperCase().trim(),
          bankName: fullBankName.trim()
        },
        selfieDocImage: fullSelfieImage,
        maskedAadhaarImage: maskedAadhaarDataUri || undefined
      });
      const data = res.data || {};
      const merged = {
        ...resultData,
        ...data,
        kycStatus: data.kycStatus || user?.kycStatus || 'verified',
        kycTier: data.kycTier || user?.kycTier || 'instant',
        kycFullStatus: data.kycFullStatus || 'pending_review'
      };
      setResultData(merged);
      setHasSubmittedInSession(true);
      setStep(5);
    } catch (err) {
      const serverMsg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        'Full KYC submission failed. Please check your documents and try again.';
      setError(serverMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitFullKyc = async (e) => {
    e.preventDefault();
    setError('');

    if (!dpdpConsent) {
      setError('DPDP consent is required to submit Full KYC documents.');
      return;
    }
    if (!panDocImage) {
      setError('Please capture or upload a clear photo of your PAN card.');
      return;
    }
    if (!businessDocImage) {
      setError(
        `Please capture or upload your ${businessDocType === 'udyam' ? 'Udyam Registration Certificate' : 'Trade Licence'}.`
      );
      return;
    }
    if (!bankDocImage) {
      setError('Please capture or upload your Bank Passbook front page or Cancelled Cheque.');
      return;
    }
    const cleanFullAcc = fullBankAccount.replace(/\D/g, '').trim();
    const cleanFullIfsc = fullBankIfsc.toUpperCase().trim();
    if (!fullBankHolder.trim() || fullBankHolder.trim().length < 2) {
      setError('Please enter the Account Holder Name matching your KYC & Bank Passbook.');
      return;
    }
    if (!cleanFullAcc || cleanFullAcc.length < 6 || cleanFullAcc.length > 20) {
      setError('Please enter a valid Bank Account Number (6–20 digits) matching your Passbook/Cheque.');
      return;
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanFullIfsc)) {
      setError('Please enter a valid 11-character IFSC Code (e.g. HDFC0001234).');
      return;
    }
    if (!fullSelfieImage) {
      setError('Please capture a live face selfie to complete Full KYC.');
      return;
    }

    setReviewSourceStep(4);
    setStep(6);
  };

  const getCameraConfig = () => {
    switch (cameraTarget) {
      case 'pan':
      case 'fullPan':
        return {
          title: 'Capture PAN Card',
          subtitle: 'Place PAN card flat in good lighting with text clearly readable'
        };
      case 'aadhaarFront':
        return {
          title: 'Capture Aadhaar Front',
          subtitle: 'Ensure your photo, name, and DOB are sharp and glare-free'
        };
      case 'aadhaarBack':
        return {
          title: 'Capture Aadhaar Back',
          subtitle: 'Ensure your full address and pincode are clearly visible'
        };
      case 'selfie':
        return {
          title: 'Take Live Selfie',
          subtitle: 'Look straight at the camera in even lighting (no sunglasses)'
        };
      case 'fullBusiness':
        return {
          title: businessDocType === 'udyam' ? 'Capture Udyam Certificate' : 'Capture Trade Licence',
          subtitle: 'Ensure registration number, business name, and seal are legible'
        };
      case 'fullBank':
        return {
          title: 'Capture Bank Passbook / Cheque',
          subtitle: 'Ensure account holder name, account number, and IFSC are clear'
        };
      case 'fullSelfie':
        return {
          title: 'Capture Live Face Selfie',
          subtitle: 'Center your face clearly in good lighting for identity matching'
        };
      default:
        return { title: 'Take Photo', subtitle: 'Position clearly in frame' };
    }
  };

  const camConfig = getCameraConfig();

  const renderAadhaarDetailsCard = () => (
    <div className="rounded-xl bg-white border border-emerald-200/80 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Verified Aadhaar Details</span>
        </span>
        <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
          Verified
        </span>
      </div>

      <div className="space-y-1.5 text-xs border-t border-slate-100 pt-2">
        {aadhaarPrecheck.extractedAadhaarMasked && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500 font-medium">Aadhaar Number</span>
            <span className="font-mono font-bold text-slate-900 tabular-nums">
              {aadhaarPrecheck.extractedAadhaarMasked}
            </span>
          </div>
        )}
        {aadhaarPrecheck.extractedName && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500 font-medium shrink-0">Name</span>
            <span className="font-bold text-slate-900 text-right truncate">
              {aadhaarPrecheck.extractedName}
            </span>
          </div>
        )}
        {aadhaarPrecheck.extractedDob && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500 font-medium">Date of Birth</span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {aadhaarPrecheck.extractedDob}
            </span>
          </div>
        )}
        {aadhaarPrecheck.extractedGender && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500 font-medium">Gender</span>
            <span className="font-semibold text-slate-900">{aadhaarPrecheck.extractedGender}</span>
          </div>
        )}
        {aadhaarPrecheck.extractedAddress && (
          <div className="flex items-start justify-between gap-3">
            <span className="text-slate-500 font-medium shrink-0">Address</span>
            <span className="font-medium text-slate-800 text-right leading-snug">
              {aadhaarPrecheck.extractedAddress}
            </span>
          </div>
        )}
      </div>

      <p className="text-[11px] font-semibold text-emerald-800 bg-emerald-50/70 border border-emerald-100 rounded-lg px-2.5 py-2 leading-relaxed">
        Please confirm your Aadhaar details above are correct, then click <strong>Continue to Selfie &amp; Address</strong> below.
      </p>
    </div>
  );

  const stepsMeta =
    selectedTier === 'full'
      ? isInstantVerified
        ? [{ id: 4, label: 'Business & Bank Docs' }]
        : [
            { id: 1, label: 'PAN Card' },
            { id: 2, label: 'Aadhaar' },
            { id: 3, label: 'Selfie & Address' },
            { id: 4, label: 'Business & Bank' }
          ]
      : [
          { id: 1, label: 'PAN Card' },
          { id: 2, label: 'Aadhaar' },
          { id: 3, label: 'Selfie & Address' }
        ];

  const isDocSlotTarget = (target) =>
    target === 'fullPan' || target === 'fullBusiness' || target === 'fullBank';

  const renderDocUploadSlot = ({
    label,
    hint,
    imageUri,
    target,
    onClear,
    icon: IconComponent
  }) => (
    <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
            <IconComponent className="w-3.5 h-3.5 text-[#1E56E3] shrink-0" />
            <span>{label}</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>
        </div>
        {imageUri && (
          <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
            Ready
          </span>
        )}
      </div>

      {imageUri ? (
        <div className="space-y-2">
          <div className="relative h-32 rounded-xl overflow-hidden bg-slate-900 border border-emerald-200">
            <img src={imageUri} alt={label} className="w-full h-full object-contain" />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClear}
              className="min-h-[36px] px-3 py-1 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              Remove
            </button>
            <button
              type="button"
              onClick={() => setCameraTarget(target)}
              className="min-h-[36px] px-3 py-1 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Replace Photo</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setCameraTarget(target)}
            className="min-h-[44px] px-3 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-95"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Take Photo</span>
          </button>
          <label className="min-h-[44px] px-3 rounded-xl bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-95">
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Image</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) handleImageSelected(target, file);
              }}
            />
          </label>
        </div>
      )}
    </div>
  );

  const modalNode = (
    <div
      className="fixed inset-0 z-[130] bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kyc-modal-title"
    >
      <div
        className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-slate-200/80 shadow-2xl flex flex-col max-h-[92dvh] overflow-hidden transition-transform duration-200"
        style={{ transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#1E56E3] text-white flex items-center justify-center shadow-sm shadow-blue-600/20 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="kyc-modal-title" className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight truncate">
                {step === 0
                  ? 'KYC Verification & Data Disclosure'
                  : step === 6
                  ? 'Final Review & Confirm Submission'
                  : selectedTier === 'full'
                  ? 'Full KYC Verification (COD + Prepaid)'
                  : 'Instant KYC Verification (Prepaid Only)'}
              </h2>
              <p className="text-[11px] text-slate-500 font-medium truncate">
                {step === 0
                  ? 'Choose your verification tier · DPDP Act compliant'
                  : step === 6
                  ? 'Verify your extracted details and review photos before submitting'
                  : selectedTier === 'full'
                  ? 'Business & bank review · Max 10-12 hrs Admin approval'
                  : 'PAN + Aadhaar + Live Selfie · Completes in ~60s'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (resultData && onVerified) {
                if (pushedHistoryRef.current && typeof window !== 'undefined') {
                  pushedHistoryRef.current = false;
                  window.history.back();
                }
                onVerified(resultData);
              } else {
                handleCloseModal();
              }
            }}
            aria-label="Close verification modal"
            className="min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 flex items-center justify-center transition cursor-pointer active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Multi-Step Progress Bar */}
        {step >= 1 && step <= 4 && (
          <div className="px-5 py-3 bg-white border-b border-slate-100 shrink-0">
            <div className="flex items-center justify-between gap-2">
              {stepsMeta.map((s, idx) => {
                const isDone = step > s.id;
                const isActive = step === s.id;
                return (
                  <div key={s.id} className="flex items-center flex-1 last:flex-none">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 transition-colors ${
                          isDone
                            ? 'bg-emerald-600 text-white'
                            : isActive
                            ? 'bg-[#1E56E3] text-white ring-4 ring-blue-50'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                      </span>
                      <span
                        className={`text-[11px] font-bold truncate ${
                          isActive ? 'text-slate-900' : isDone ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {s.label}
                      </span>
                    </div>
                    {idx < stepsMeta.length - 1 && (
                      <div className={`h-0.5 flex-1 mx-2 rounded-full ${isDone ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto flex-1 min-h-0 space-y-5">
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          {/* STEP 0: PRE-VERIFICATION DISCLOSURE & TIER SELECTION */}
          {step === 0 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-slate-900">1. Choose Your KYC Tier</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Tier 1: Instant KYC */}
                  <button
                    type="button"
                    disabled={isInstantVerified}
                    onClick={() => {
                      if (!isInstantVerified) setSelectedTier('instant');
                    }}
                    className={`p-3.5 rounded-2xl border-2 text-left transition space-y-2 ${
                      isInstantVerified
                        ? 'border-emerald-200 bg-emerald-50/40 opacity-80 cursor-not-allowed'
                        : selectedTier === 'instant'
                        ? 'border-[#1E56E3] bg-blue-50/50 ring-2 ring-blue-500/15 cursor-pointer'
                        : 'border-slate-200 bg-white hover:border-slate-300 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900">1. Instant KYC</span>
                      {isInstantVerified ? (
                        <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          Completed ✓
                        </span>
                      ) : (
                        <span className="text-[10px] font-extrabold text-[#1E56E3] bg-blue-100/80 px-2 py-0.5 rounded-full">
                          ~60s
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-bold text-slate-700">Prepaid Orders Only</p>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      <strong>Required Docs:</strong> PAN Card (live photo), 12-digit Aadhaar + Front/Back photos, Live Selfie &amp; Pickup Address.
                    </p>
                  </button>

                  {/* Tier 2: Full KYC */}
                  <button
                    type="button"
                    onClick={() => setSelectedTier('full')}
                    className={`p-3.5 rounded-2xl border-2 text-left transition cursor-pointer space-y-2 ${
                      selectedTier === 'full'
                        ? 'border-[#1E56E3] bg-blue-50/50 ring-2 ring-blue-500/15'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900">2. Full KYC</span>
                      <span className="text-[10px] font-extrabold text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full">
                        Max 10-12 hrs
                      </span>
                    </div>
                    <p className="text-[11px] font-bold text-emerald-700">COD + Prepaid Unlocked</p>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      <strong>Required Docs:</strong> {isInstantVerified ? 'Instant KYC verified ✓ + ' : 'Instant KYC + '}PAN Card photo, Udyam / Trade Licence photo &amp; Bank Passbook / Cancelled Cheque.
                    </p>
                  </button>
                </div>
              </div>

              {/* DPDP Pre-Verification Data Disclosure */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2.5 text-[11px] text-slate-700">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                  <Lock className="w-3.5 h-3.5 text-[#1E56E3] shrink-0" />
                  <span>Data Privacy &amp; DPDP Disclosure</span>
                </div>

                <div className="space-y-2 leading-relaxed">
                  <div>
                    <span className="font-extrabold text-slate-900">What We Store: </span>
                    <span>
                      Masked PAN, Aadhaar last-4 digits &amp; cryptographic hashes only —{' '}
                      <strong className="text-slate-900">Raw unmasked Aadhaar photos are NEVER stored</strong>. Only if AI masking succeeds is a permanently masked Aadhaar (first 8 digits redacted) stored temporarily alongside PAN &amp; Live Selfie (plus Business/Bank docs for Full KYC) for Admin review and auto-deleted upon decision.
                    </span>
                  </div>
                  <div>
                    <span className="font-extrabold text-slate-900">How It Is Stored: </span>
                    <span>
                      Encrypted in transit over HTTPS, hashed &amp; masked in our database, and stored in private Admin-only Cloudflare R2 (never public URLs).
                    </span>
                  </div>
                  <div>
                    <span className="font-extrabold text-slate-900">Retention Period: </span>
                    <span>
                      Full KYC review photos are deleted immediately upon Admin Approve/Reject (within 10-12 hrs–30d). Your verification record is kept while your account is active or until DPDP deletion.
                    </span>
                  </div>
                  <div>
                    <span className="font-extrabold text-slate-900">Whom We Share With: </span>
                    <span>
                      Deepvue AI (PAN check), AI OCR (in-memory only), courier partners (pickup address), and SecureKaro Admins (Full KYC document review).
                    </span>
                  </div>
                </div>
              </div>

              {/* Explicit DPDP Consent Checkbox */}
              <label className="flex items-start gap-2.5 p-3 rounded-2xl border border-slate-200 bg-white cursor-pointer hover:border-slate-300 transition">
                <input
                  type="checkbox"
                  checked={dpdpConsent}
                  onChange={(e) => {
                    setDpdpConsent(e.target.checked);
                    if (error) setError('');
                  }}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#1E56E3] focus:ring-[#1E56E3] shrink-0 cursor-pointer"
                />
                <span className="text-[11px] font-semibold text-slate-800 leading-relaxed">
                  I consent to SecureKaro processing and verifying my KYC details as described above under the Digital Personal Data Protection (DPDP) Act.
                </span>
              </label>
            </div>
          )}

          {/* STEP 1: PAN CARD */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="kyc-pan-input" className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#1E56E3]" />
                    <span>PAN Card Number</span>
                  </label>
                  {isPanFormatValid && (
                    <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      Valid Format
                    </span>
                  )}
                </div>
                <input
                  id="kyc-pan-input"
                  type="text"
                  inputMode="text"
                  autoCapitalize="characters"
                  autoComplete="off"
                  maxLength={10}
                  placeholder="ABCDE1234F"
                  value={panNormalized}
                  onChange={(e) => {
                    setPanNumber(e.target.value);
                    if (panPrecheck) setPanPrecheck(null);
                    if (panImageDataUri) setPanImageDataUri('');
                  }}
                  className={`w-full px-4 py-3 rounded-xl border text-sm font-mono font-extrabold tracking-widest uppercase transition focus:outline-none focus:ring-2 ${
                    panFeedback.tone === 'valid'
                      ? 'bg-emerald-50/40 border-emerald-300 text-slate-900 focus:ring-emerald-500/25'
                      : panFeedback.tone === 'error'
                      ? 'bg-rose-50/40 border-rose-300 text-rose-900 focus:ring-rose-500/25'
                      : 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white focus:border-[#1E56E3] focus:ring-blue-500/20'
                  }`}
                />
                <p
                  className={`text-[11px] font-medium mt-1.5 ${
                    panFeedback.tone === 'valid'
                      ? 'text-emerald-700'
                      : panFeedback.tone === 'error'
                      ? 'text-rose-600'
                      : 'text-slate-500'
                  }`}
                >
                  {panFeedback.text}
                </p>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-slate-800">Live PAN Card Photo</label>

                {panChecking ? (
                  <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-5 flex items-center justify-center gap-3">
                    <RefreshCw className="w-5 h-5 text-[#1E56E3] animate-spin shrink-0" />
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">Checking PAN Card Clarity &amp; Match...</p>
                      <p className="text-[11px] text-slate-500">Verifying readability and PAN number match</p>
                    </div>
                  </div>
                ) : panImageDataUri && panPrecheck?.status === 'passed' ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-3.5 space-y-3">
                    <div className="relative aspect-16/10 rounded-xl overflow-hidden bg-slate-900">
                      <img src={panImageDataUri} alt="Captured PAN card" className="w-full h-full object-contain" />
                    </div>

                    <div className="rounded-xl bg-white border border-emerald-200/80 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>Verified PAN Details</span>
                        </span>
                        {panPrecheck.panRegistryVerified && (
                          <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
                            Income Tax / NSDL Verified
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5 text-xs border-t border-slate-100 pt-2">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-slate-500 font-medium">PAN Number</span>
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            {panPrecheck.extractedPanMasked || `${panNormalized.slice(0, 2)}XXXXXX${panNormalized.slice(-2)}`}
                          </span>
                        </div>
                        {(panPrecheck.registryFullName || panPrecheck.extractedName) && (
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-slate-500 font-medium shrink-0">Name on PAN</span>
                            <span className="font-bold text-slate-900 text-right truncate">
                              {panPrecheck.registryFullName || panPrecheck.extractedName}
                            </span>
                          </div>
                        )}
                        {panPrecheck.panRegistryVerified && (
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-slate-500 font-medium">NSDL / Income Tax</span>
                            <span className="font-bold text-emerald-700">Verified</span>
                          </div>
                        )}
                      </div>

                      <p className="text-[11px] font-semibold text-emerald-800 bg-emerald-50/70 border border-emerald-100 rounded-lg px-2.5 py-2 leading-relaxed">
                        Please confirm your PAN details above are correct, then click <strong>Continue to Aadhaar</strong> below.
                      </p>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={openPanCamera}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer active:scale-95 transition shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Retake PAN Photo</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {panPrecheck?.status === 'failed' && panPrecheck.instruction && (
                      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
                        <p className="font-extrabold">Retake Required</p>
                        <p className="text-[11px] leading-relaxed">{panPrecheck.instruction}</p>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={openPanCamera}
                      className="w-full min-h-[56px] p-4 rounded-2xl border-2 border-blue-200 bg-blue-50/50 hover:bg-blue-50 hover:border-blue-300 text-left transition flex items-center gap-3 cursor-pointer active:scale-[0.98]"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#1E56E3] text-white flex items-center justify-center shrink-0">
                        <Camera className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">
                          {panPrecheck?.status === 'failed' ? 'Retake Live PAN Photo' : 'Open Live Camera'}
                        </p>
                        <p className="text-[11px] text-slate-500">Guided ID card frame · live camera only</p>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: AADHAAR */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-3">
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Enter your 12-digit Aadhaar number and capture clear photos of both sides. Works with both <span className="font-semibold text-slate-800">small PVC/cut-out cards</span> and <span className="font-semibold text-slate-800">big Aadhaar letters</span> (switch to <span className="font-semibold">Big Letter / Full Page</span> inside the camera if needed).
                </p>
                <div>
                  <label htmlFor="kyc-aadhaar-num" className="block text-xs font-bold text-slate-800 mb-1">
                    12-Digit Aadhaar Number <span className="text-slate-400 font-normal">(Required · hashed, never stored raw)</span>
                  </label>
                    <input
                      id="kyc-aadhaar-num"
                      type="text"
                      inputMode="numeric"
                      maxLength={12}
                      placeholder="12 digits (e.g. 234567890123)"
                      value={aadhaarNumber}
                      onChange={(e) => {
                        setAadhaarNumber(e.target.value.replace(/\D/g, '').slice(0, 12));
                        if (aadhaarPrecheck?.mode === 'photo') setAadhaarPrecheck(null);
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold tracking-wider text-slate-900 focus:bg-white focus:border-[#1E56E3] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Front */}
                    <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-800">Front Side</span>
                        {aadhaarFrontDataUri && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                      </div>
                      {aadhaarFrontDataUri ? (
                        <>
                          <img src={aadhaarFrontDataUri} alt="Aadhaar front" className="w-full h-24 object-cover rounded-xl bg-slate-900" />
                          <button
                            type="button"
                            onClick={() => setCameraTarget('aadhaarFront')}
                            className="w-full min-h-[40px] rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                          >
                            Retake Front
                          </button>
                        </>
                      ) : (
                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={() => setCameraTarget('aadhaarFront')}
                            className="w-full min-h-[44px] rounded-xl bg-[#1E56E3] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
                          >
                            <Camera className="w-4 h-4" />
                            <span>Capture Front</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Back */}
                    <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-800">Back Side</span>
                        {aadhaarBackDataUri && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                      </div>
                      {aadhaarBackDataUri ? (
                        <>
                          <img src={aadhaarBackDataUri} alt="Aadhaar back" className="w-full h-24 object-cover rounded-xl bg-slate-900" />
                          <button
                            type="button"
                            onClick={() => setCameraTarget('aadhaarBack')}
                            className="w-full min-h-[40px] rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                          >
                            Retake Back
                          </button>
                        </>
                      ) : (
                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={() => setCameraTarget('aadhaarBack')}
                            className="w-full min-h-[44px] rounded-xl bg-[#1E56E3] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
                          >
                            <Camera className="w-4 h-4" />
                            <span>Capture Back</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {aadhaarChecking ? (
                    <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 flex items-center justify-center gap-3">
                      <RefreshCw className="w-5 h-5 text-[#1E56E3] animate-spin shrink-0" />
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">Verifying Aadhaar Card Photos...</p>
                        <p className="text-[11px] text-slate-500">Extracting and validating Aadhaar details</p>
                      </div>
                    </div>
                  ) : aadhaarFrontDataUri && aadhaarBackDataUri && aadhaarPrecheck?.status === 'passed' && aadhaarPrecheck?.mode === 'photo' ? (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-3.5 space-y-2.5">
                      {renderAadhaarDetailsCard()}
                    </div>
                  ) : aadhaarPrecheck?.status === 'failed' && aadhaarPrecheck?.mode === 'photo' && aadhaarPrecheck.instruction ? (
                    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
                      <p className="font-extrabold">Retake Required</p>
                      <p className="text-[11px] leading-relaxed">{aadhaarPrecheck.instruction}</p>
                    </div>
                  ) : aadhaarFrontDataUri && aadhaarBackDataUri ? (
                    <button
                      type="button"
                      onClick={() =>
                        runAadhaarPrecheck({
                          frontUri: aadhaarFrontDataUri,
                          backUri: aadhaarBackDataUri
                        })
                      }
                      className="w-full min-h-[44px] rounded-xl bg-blue-50 border border-blue-200 text-xs font-extrabold text-[#1E56E3] hover:bg-blue-100/70 transition cursor-pointer"
                    >
                      Verify Aadhaar Card Details
                    </button>
                  ) : null}
                </div>
              </div>
          )}

          {/* STEP 3: LIVE SELFIE & PICKUP ADDRESS */}
          {step === 3 && (
            <form id="kyc-step3-form" onSubmit={handleSubmitKyc} className="space-y-5">
              {/* Live Selfie */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#1E56E3]" />
                  <span>Live Selfie (Face Match)</span>
                </label>

                {selfieDataUri ? (
                  <div className="p-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={selfieDataUri}
                        alt="Live selfie preview"
                        className="w-14 h-14 rounded-2xl object-cover border-2 border-emerald-500 bg-slate-900"
                      />
                      <div>
                        <p className="text-xs font-extrabold text-emerald-900">Selfie Captured</p>
                        <p className="text-[11px] text-emerald-700">Ready for ID face match</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCameraTarget('selfie')}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer active:scale-95"
                    >
                      Retake
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCameraTarget('selfie')}
                    className="w-full min-h-[52px] p-3.5 rounded-2xl border-2 border-blue-200 bg-blue-50/50 hover:bg-blue-50 flex items-center gap-3 cursor-pointer active:scale-[0.98] transition"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#1E56E3] text-white flex items-center justify-center shrink-0">
                      <Camera className="w-4 h-4" />
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-extrabold text-slate-900">Take Live Selfie</p>
                      <p className="text-[10px] text-slate-500">Live front camera only</p>
                    </div>
                  </button>
                )}
              </div>

              {/* Pickup Address / Pincode Confirmation */}
              <div className="space-y-3 pt-1 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#1E56E3]" />
                    <span>Confirm Pickup Address &amp; Pincode</span>
                  </label>
                  {isPincodeValid && (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      6-Digit Pincode OK
                    </span>
                  )}
                </div>

                <div>
                  <input
                    type="text"
                    required
                    placeholder="Flat / Shop / Building, Street Address *"
                    value={pickupAddress.street}
                    onChange={(e) => setPickupAddress({ ...pickupAddress, street: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:border-[#1E56E3] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    placeholder="City *"
                    value={pickupAddress.city}
                    onChange={(e) => setPickupAddress({ ...pickupAddress, city: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:border-[#1E56E3] focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    placeholder="State *"
                    value={pickupAddress.state}
                    onChange={(e) => setPickupAddress({ ...pickupAddress, state: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:border-[#1E56E3] focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Pincode *"
                    value={pickupAddress.pincode}
                    onChange={(e) =>
                      setPickupAddress({
                        ...pickupAddress,
                        pincode: e.target.value.replace(/\D/g, '').slice(0, 6)
                      })
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:bg-white focus:border-[#1E56E3] focus:outline-none"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-2 text-[11px] text-slate-600">
                <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>Encrypted in transit. Raw Aadhaar numbers and ID images are never stored on our servers.</span>
              </div>
            </form>
          )}

          {/* STEP 4: Full KYC UPLOAD (PAN, UDYAM / TRADE LICENCE, BANK PASSBOOK / CHEQUE) */}
          {step === 4 && (
            <form id="kyc-step4-form" onSubmit={handleSubmitFullKyc} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200/80 flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#1E56E3] shrink-0 mt-0.5" />
                <div className="text-[11px] text-slate-700 leading-relaxed">
                  <p className="font-extrabold text-slate-900">Full KYC · Max 10-12 hrs Admin Review</p>
                  <p>
                    Upload clear photos of your original PAN card, business proof, and bank proof to unlock{' '}
                    <strong>Cash on Delivery (COD)</strong>. Photos are stored in private Admin-only R2 and deleted automatically after review.
                  </p>
                </div>
              </div>

              {renderDocUploadSlot({
                label: '1. PAN Card Photo',
                hint: 'Clear photo of your original PAN card (not a photocopy)',
                imageUri: panDocImage,
                target: 'fullPan',
                onClear: () => setPanDocImage(''),
                icon: CreditCard
              })}

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#1E56E3]" />
                    <span>2. Business Proof Type</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBusinessDocType('udyam')}
                    className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      businessDocType === 'udyam'
                        ? 'bg-blue-50 border-[#1E56E3] text-[#1E56E3]'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    Udyam Registration
                  </button>
                  <button
                    type="button"
                    onClick={() => setBusinessDocType('trade_licence')}
                    className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      businessDocType === 'trade_licence'
                        ? 'bg-blue-50 border-[#1E56E3] text-[#1E56E3]'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    Trade Licence
                  </button>
                </div>

                {renderDocUploadSlot({
                  label: businessDocType === 'udyam' ? 'Udyam Registration Photo' : 'Trade Licence Photo',
                  hint:
                    businessDocType === 'udyam'
                      ? 'Certificate showing Udyam number & enterprise name'
                      : 'Valid municipal Trade Licence / Shop & Establishment certificate',
                  imageUri: businessDocImage,
                  target: 'fullBusiness',
                  onClear: () => setBusinessDocImage(''),
                  icon: FileText
                })}
              </div>

              {renderDocUploadSlot({
                label: '3. Bank Passbook / Cancelled Cheque',
                hint: 'Front page of Bank Passbook or Cancelled Cheque showing name, account no. & IFSC',
                imageUri: bankDocImage,
                target: 'fullBank',
                onClear: () => setBankDocImage(''),
                icon: Landmark
              })}

              {/* COD Settlement Bank Details (Auto-saved on Full KYC Approval) */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
                <div>
                  <p className="text-xs font-extrabold text-slate-900">COD Settlement Bank Details (Auto-saved on Approval)</p>
                  <p className="text-[11px] text-slate-500">
                    Must match your Bank Passbook / Cancelled Cheque above. Later edits require Mobile/Email OTP verification.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    placeholder="Account Holder Name *"
                    value={fullBankHolder}
                    onChange={(e) => setFullBankHolder(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={20}
                    placeholder="Bank Account Number *"
                    value={fullBankAccount}
                    onChange={(e) => setFullBankAccount(e.target.value.replace(/\D/g, '').slice(0, 20))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  <input
                    type="text"
                    required
                    maxLength={11}
                    placeholder="IFSC Code (e.g. HDFC0001234) *"
                    value={fullBankIfsc}
                    onChange={(e) => setFullBankIfsc(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono font-bold uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  <input
                    type="text"
                    placeholder="Bank Name (Optional)"
                    value={fullBankName}
                    onChange={(e) => setFullBankName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              {/* 4. Live Face Selfie (strict live camera only) */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <UserCheck className="w-4 h-4 text-[#1E56E3] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">4. Live Face Selfie (Required)</p>
                      <p className="text-[11px] text-slate-500">
                        Live camera selfie so Admin can match your face with your PAN card
                      </p>
                    </div>
                  </div>
                  {fullSelfieImage && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                </div>

                {fullSelfieImage ? (
                  <div className="space-y-2">
                    <img
                      src={fullSelfieImage}
                      alt="Live face selfie preview"
                      className="w-full h-32 object-cover rounded-xl bg-slate-900 border border-slate-200"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setFullSelfieImage('')}
                        className="min-h-[36px] px-3 py-1 rounded-xl border border-slate-200 bg-white text-[11px] font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setCameraTarget('fullSelfie')}
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Retake Selfie</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCameraTarget('fullSelfie')}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-95"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Capture Live Selfie</span>
                  </button>
                )}
              </div>
            </form>
          )}

          {/* STEP 6: FINAL REVIEW & CONFIRM BEFORE SUBMIT */}
          {step === 6 && (() => {
            const isFullReview = reviewSourceStep === 4;
            const reviewPhotos = isFullReview
              ? [
                  { label: 'PAN Card', src: panDocImage },
                  { label: businessDocType === 'udyam' ? 'Udyam Registration' : 'Trade Licence', src: businessDocImage },
                  { label: 'Bank Proof', src: bankDocImage },
                  { label: 'Live Selfie', src: fullSelfieImage },
                  ...(maskedAadhaarDataUri ? [{ label: 'Masked Aadhaar (Last 4 Only)', src: maskedAadhaarDataUri, isMasked: true }] : [])
                ]
              : [
                  { label: 'PAN Card', src: panImageDataUri },
                  { label: 'Live Selfie', src: selfieDataUri },
                  ...(maskedAadhaarDataUri ? [{ label: 'Masked Aadhaar (Last 4 Only)', src: maskedAadhaarDataUri, isMasked: true }] : [])
                ];

            const extractedName =
              panPrecheck?.extractedName ||
              aadhaarPrecheck?.extractedName ||
              user?.kycVerifiedName ||
              user?.fullName ||
              '';
            const extractedFather = aadhaarPrecheck?.extractedFatherName || '';
            const extractedDob = aadhaarPrecheck?.extractedDob || '';
            const maskedPan =
              panPrecheck?.extractedPanMasked ||
              (panNormalized ? `${panNormalized.slice(0, 2)}******${panNormalized.slice(-2)}` : user?.kycPanMasked || '');
            const maskedAadhaarText =
              aadhaarPrecheck?.extractedAadhaarMasked ||
              (user?.kycAadhaarLast4 ? `XXXX-XXXX-${user.kycAadhaarLast4}` : '');
            const formattedAddress = [
              pickupAddress.street,
              pickupAddress.landmark,
              pickupAddress.city,
              pickupAddress.state,
              pickupAddress.pincode
            ]
              .filter(Boolean)
              .join(', ');

            return (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#1E56E3] shrink-0 mt-0.5" />
                  <p className="text-[11px] text-blue-950 leading-relaxed">
                    Please verify the extracted details and the exact review photos below before final submission.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    Extracted Document Details
                  </p>
                  {extractedName && (
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 font-medium">Full Name</span>
                      <span className="font-bold text-slate-900 text-right">{extractedName}</span>
                    </div>
                  )}
                  {extractedFather && (
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 font-medium">Father / Care-Of Name</span>
                      <span className="font-semibold text-slate-900 text-right">{extractedFather}</span>
                    </div>
                  )}
                  {extractedDob && (
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 font-medium">Date of Birth</span>
                      <span className="font-semibold text-slate-900">{extractedDob}</span>
                    </div>
                  )}
                  {maskedPan && (
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 font-medium">PAN</span>
                      <span className="font-mono font-bold text-slate-900">{maskedPan}</span>
                    </div>
                  )}
                  {maskedAadhaarText && (
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 font-medium">Aadhaar</span>
                      <span className="font-mono font-bold text-slate-900">{maskedAadhaarText}</span>
                    </div>
                  )}
                  {!isFullReview && formattedAddress && (
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 font-medium shrink-0">Pickup Address</span>
                      <span className="font-medium text-slate-800 text-right">{formattedAddress}</span>
                    </div>
                  )}
                  {isFullReview && (
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500 font-medium">Business Proof</span>
                      <span className="font-bold text-slate-900">
                        {businessDocType === 'udyam' ? 'Udyam Registration' : 'Trade Licence'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    Photos Sent for Admin Review ({reviewPhotos.length})
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {reviewPhotos.map((p) => (
                      <div key={p.label} className="p-2 rounded-2xl border border-slate-200 bg-white space-y-1.5">
                        <div className="h-24 rounded-xl bg-slate-50 overflow-hidden flex items-center justify-center">
                          <img src={p.src} alt={p.label} className="w-full h-full object-contain" />
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold text-slate-800 truncate">{p.label}</span>
                          {p.isMasked && (
                            <span className="text-[9px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full shrink-0">
                              Masked
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* STEP 5: RESULT & TWO-TIER STATUS */}
          {step === 5 &&
            ((activeResult) => {
              if (!activeResult) return null;
              const resultData = activeResult;
              const prepaidUnlocked =
              resultData.kycStatus === 'verified' ||
              resultData.kycTier === 'instant' ||
              resultData.kycTier === 'full';
            const fullStatus = resultData.kycFullStatus || 'none';
            const codUnlocked = resultData.kycTier === 'full' || fullStatus === 'approved';
            const codPending = fullStatus === 'pending_review';
            const codRejected = fullStatus === 'rejected';

            return (
              <div className="py-3 text-center space-y-4">
                <div
                  className={`w-16 h-16 rounded-3xl mx-auto flex items-center justify-center ${
                    codPending
                      ? 'bg-amber-100 text-amber-700'
                      : prepaidUnlocked || codUnlocked
                      ? 'bg-emerald-100 text-emerald-700'
                      : resultData.kycStatus === 'rejected' || codRejected
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {codPending ? (
                    <Clock className="w-8 h-8" />
                  ) : prepaidUnlocked || codUnlocked ? (
                    <CheckCircle2 className="w-8 h-8" />
                  ) : (
                    <AlertCircle className="w-8 h-8" />
                  )}
                </div>

                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-slate-900">
                    {codUnlocked
                      ? `Congratulations, ${resultData.kycVerifiedName || user?.fullName || 'Partner'}! Full KYC Approved`
                      : codPending
                      ? 'Full KYC Submitted · Max 10-12 hrs Review'
                      : codRejected
                      ? 'Full KYC Declined'
                      : resultData.kycStatus === 'verified'
                      ? `Congratulations, ${resultData.kycVerifiedName || user?.fullName || 'Partner'}! Instant KYC Verified`
                      : resultData.kycStatus === 'rejected'
                      ? 'Verification Declined'
                      : 'Submitted for Quick Review'}
                  </h3>
                  <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                    {codUnlocked
                      ? 'Both Prepaid and Cash on Delivery (COD) shipments are now unlocked for your account.'
                      : codPending
                      ? 'Prepaid shipments are active now. Our team is reviewing your PAN, business proof, and bank proof (Max 10-12 hrs) to unlock COD. Review photos are deleted automatically once reviewed.'
                      : codRejected
                      ? resultData.kycFullReviewReason || 'Please resubmit clear photos of your original documents.'
                      : resultData.kycStatus === 'verified'
                      ? 'Your PAN, Aadhaar, selfie, and pickup address matched successfully. Prepaid orders are now unlocked!'
                      : resultData.kycReviewReason || 'Our compliance team will review your submission shortly.'}
                  </p>
                </div>

                {resultData.kycStatus === 'verified' && !codUnlocked && !codPending && !codRejected && (
                  <div className="space-y-2.5 text-left">
                    <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-1.5">
                      <p className="text-xs font-extrabold text-emerald-900">What you can do now</p>
                      <ul className="text-[11px] text-emerald-800 space-y-1 list-disc list-inside leading-snug">
                        <li>Book <strong>Prepaid</strong> shipments immediately across 19,000+ Indian pincodes</li>
                        <li>Generate instant AWB &amp; shipping labels and track deliveries live</li>
                        <li>Use wallet recharges, cashback rewards, and standard payouts</li>
                      </ul>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200 space-y-1">
                      <p className="text-xs font-extrabold text-blue-950">Unlock Cash on Delivery (COD) &amp; More</p>
                      <p className="text-[11px] text-blue-900 leading-relaxed">
                        To get the benefit of <strong>Cash on Delivery (COD)</strong> orders, 24-hour COD settlements, and higher seller limits, please complete your <strong>Full KYC</strong> (Max 10-12 hrs review).
                      </p>
                    </div>
                  </div>
                )}

                {/* Payment Mode Unlock Breakdown */}
                <div className="grid grid-cols-2 gap-2.5 text-left">
                  <div
                    className={`p-3 rounded-2xl border ${
                      prepaidUnlocked ? 'bg-emerald-50/70 border-emerald-200' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Prepaid Orders</p>
                    <p
                      className={`text-xs font-extrabold mt-0.5 flex items-center gap-1 ${
                        prepaidUnlocked ? 'text-emerald-700' : 'text-slate-700'
                      }`}
                    >
                      {prepaidUnlocked ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      <span>{prepaidUnlocked ? 'Unlocked' : 'Locked'}</span>
                    </p>
                  </div>

                  <div
                    className={`p-3 rounded-2xl border ${
                      codUnlocked
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : codPending
                        ? 'bg-amber-50/80 border-amber-200'
                        : codRejected
                        ? 'bg-rose-50/70 border-rose-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Banknote className="w-3 h-3" />
                      <span>COD Orders</span>
                    </p>
                    <p
                      className={`text-xs font-extrabold mt-0.5 flex items-center gap-1 ${
                        codUnlocked
                          ? 'text-emerald-700'
                          : codPending
                          ? 'text-amber-800'
                          : codRejected
                          ? 'text-rose-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {codUnlocked ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Unlocked</span>
                        </>
                      ) : codPending ? (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          <span>Pending (24h)</span>
                        </>
                      ) : codRejected ? (
                        <>
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Declined</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Locked</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-2 text-xs">
                  {resultData.kycVerifiedName && (
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-medium">Verified Name</span>
                      <span className="font-bold text-slate-900">{resultData.kycVerifiedName}</span>
                    </div>
                  )}
                  {resultData.kycPanMasked && (
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-medium">PAN</span>
                      <span className="font-mono font-bold text-slate-900">{resultData.kycPanMasked}</span>
                    </div>
                  )}
                  {resultData.kycAadhaarLast4 && (
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-medium">Aadhaar</span>
                      <span className="font-mono font-bold text-slate-900">XXXX-XXXX-{resultData.kycAadhaarLast4}</span>
                    </div>
                  )}
                  {resultData.kycFullSubmittedAt && (
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-medium">Full KYC Submitted</span>
                      <span className="font-semibold text-slate-900">
                        {new Date(resultData.kycFullSubmittedAt).toLocaleString()}
                      </span>
                    </div>
                  )}
                  {resultData.kycQrSignatureVerified && (
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-medium">UIDAI QR Signature</span>
                      <span className="font-bold text-emerald-700">Cryptographically Verified</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })(
            resultData ||
              (isLockedInStatusView
                ? {
                    kycStatus: user?.kycStatus || (isFullApproved ? 'verified' : 'pending_review'),
                    kycTier: user?.kycTier || 'none',
                    kycReviewReason: user?.kycReviewReason || '',
                    kycFullStatus: user?.kycFullStatus || 'none',
                    kycFullSubmittedAt: user?.kycFullSubmittedAt || null,
                    kycFullReviewReason: user?.kycFullReviewReason || '',
                    kycVerifiedName: user?.kycVerifiedName || '',
                    kycPanMasked: user?.kycPanMasked || '',
                    kycAadhaarLast4: user?.kycAadhaarLast4 || ''
                  }
                : null)
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
          {step === 0 && (
            <>
              <button
                type="button"
                onClick={handleCloseModal}
                className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/70 transition cursor-pointer active:scale-95"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!dpdpConsent}
                onClick={handleBeginKyc}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-extrabold shadow-md shadow-blue-600/20 transition flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.97]"
              >
                <span>
                  {selectedTier === 'full'
                    ? isInstantVerified
                      ? 'Continue to Full KYC Docs'
                      : 'Begin Full KYC'
                    : 'Begin Instant KYC'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}

          {step === 1 && (
            <>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep(0);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1.5 transition cursor-pointer active:scale-95"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="button"
                disabled={panChecking}
                onClick={handleNextStep}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-extrabold shadow-md shadow-blue-600/20 transition flex items-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.97]"
              >
                <span>{panChecking ? 'Checking PAN...' : 'Continue to Aadhaar'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep(1);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1.5 transition cursor-pointer active:scale-95"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="button"
                disabled={aadhaarChecking}
                onClick={handleNextStep}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-extrabold shadow-md shadow-blue-600/20 transition flex items-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.97]"
              >
                <span>{aadhaarChecking ? 'Verifying Aadhaar...' : 'Continue to Selfie & Address'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}

          {step === 3 && (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setError('');
                  setStep(2);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 active:scale-95"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="submit"
                form="kyc-step3-form"
                disabled={submitting}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-md shadow-emerald-600/20 transition flex items-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.97]"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying Identity...</span>
                  </>
                ) : selectedTier === 'full' ? (
                  <>
                    <span>Verify &amp; Continue to Business Docs</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Submit &amp; Verify</span>
                  </>
                )}
              </button>
            </>
          )}

          {step === 4 && (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setError('');
                  setStep(isInstantVerified ? 0 : 3);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 active:scale-95"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="submit"
                form="kyc-step4-form"
                disabled={submitting}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-md shadow-emerald-600/20 transition flex items-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.97]"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Submitting for Review (Max 10-12 hrs)...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Submit Full KYC</span>
                  </>
                )}
              </button>
            </>
          )}

          {step === 6 && (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setError('');
                  setStep(reviewSourceStep);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 active:scale-95"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => (reviewSourceStep === 4 ? executeFullKycSubmit() : executeInstantKycSubmit())}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-md shadow-emerald-600/20 transition flex items-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.97]"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>{reviewSourceStep === 4 ? 'Confirm & Submit Full KYC' : 'Confirm & Submit Instant KYC'}</span>
                  </>
                )}
              </button>
            </>
          )}

          {step === 5 && (() => {
            const activeRes = resultData || {};
            const isInstantDoneOnly =
              (activeRes.kycStatus === 'verified' || user?.kycStatus === 'verified' || isInstantVerified) &&
              !isFullApproved &&
              !isFullPending &&
              activeRes.kycTier !== 'full' &&
              activeRes.kycFullStatus !== 'approved' &&
              activeRes.kycFullStatus !== 'pending_review';
            return (
              <div className="w-full flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (resultData && onVerified) {
                      if (pushedHistoryRef.current && typeof window !== 'undefined') {
                        pushedHistoryRef.current = false;
                        window.history.back();
                      }
                      onVerified(resultData);
                    } else {
                      handleCloseModal();
                    }
                  }}
                  className={`${isInstantDoneOnly ? 'flex-1' : 'w-full'} min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition cursor-pointer active:scale-[0.98]`}
                >
                  Done
                </button>
                {isInstantDoneOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setSelectedTier('full');
                      if (panImageDataUri && !panDocImage) {
                        setPanDocImage(panImageDataUri);
                      }
                      setStep(4);
                    }}
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-extrabold shadow-md shadow-blue-600/20 transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
                  >
                    <span>Complete Full KYC</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Camera Capture Sub-Modal */}
      <CameraCaptureModal
        isOpen={Boolean(cameraTarget)}
        onClose={() => setCameraTarget(null)}
        onCapture={(file) => {
          const target = cameraTarget;
          setCameraTarget(null);
          handleImageSelected(target, file);
        }}
        title={camConfig.title}
        subtitle={camConfig.subtitle}
        strictLiveOnly={!isDocSlotTarget(cameraTarget)}
        guideMode={cameraTarget === 'selfie' || cameraTarget === 'fullSelfie' ? 'selfie' : 'card'}
        defaultFacingMode={cameraTarget === 'selfie' || cameraTarget === 'fullSelfie' ? 'user' : 'environment'}
      />
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
