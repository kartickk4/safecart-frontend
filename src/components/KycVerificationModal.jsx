import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldCheck, X, Camera, QrCode, CheckCircle2, AlertCircle,
  ArrowRight, ArrowLeft, RefreshCw, CreditCard, UserCheck,
  MapPin, Lock, Sparkles, RotateCcw
} from 'lucide-react';
import { profileAPI } from '../services/api';
import CameraCaptureModal from './CameraCaptureModal';
import QrScannerModal from './QrScannerModal';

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

export default function KycVerificationModal({
  isOpen,
  onClose,
  user,
  initialAddress,
  onVerified
}) {
  const [step, setStep] = useState(1); // 1: PAN, 2: Aadhaar, 3: Selfie & Address, 4: Result

  // Step 1: PAN
  const [panNumber, setPanNumber] = useState('');
  const [panImageDataUri, setPanImageDataUri] = useState('');
  const [panPrecheck, setPanPrecheck] = useState(null);
  const [panChecking, setPanChecking] = useState(false);

  // Step 2: Aadhaar ('qr' | 'photo')
  const [aadhaarMode, setAadhaarMode] = useState('qr');
  const [aadhaarQrRaw, setAadhaarQrRaw] = useState('');
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [aadhaarFrontDataUri, setAadhaarFrontDataUri] = useState('');
  const [aadhaarBackDataUri, setAadhaarBackDataUri] = useState('');
  const [aadhaarPrecheck, setAadhaarPrecheck] = useState(null);
  const [aadhaarChecking, setAadhaarChecking] = useState(false);

  // Step 3: Selfie & Pickup Address
  const [selfieDataUri, setSelfieDataUri] = useState('');
  const [pickupAddress, setPickupAddress] = useState(() => ({
    street: initialAddress?.street || user?.pickupAddress?.street || user?.address || '',
    city: initialAddress?.city || user?.pickupAddress?.city || user?.city || '',
    state: initialAddress?.state || user?.pickupAddress?.state || user?.state || '',
    pincode: initialAddress?.pincode || user?.pickupAddress?.pincode || user?.pincode || '',
    landmark: initialAddress?.landmark || user?.pickupAddress?.landmark || ''
  }));

  // Sub-modals & UI states
  const [cameraTarget, setCameraTarget] = useState(null); // null | 'pan' | 'aadhaarFront' | 'aadhaarBack' | 'selfie'
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resultData, setResultData] = useState(null);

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

  const runAadhaarPrecheck = async ({ mode, qrRaw, frontUri, backUri, numOverride }) => {
    setError('');
    setAadhaarChecking(true);
    setAadhaarPrecheck(null);
    try {
      const cleanedAadhaar = (numOverride !== undefined ? numOverride : aadhaarNumber)
        .replace(/\D/g, '')
        .slice(0, 12);
      const payload =
        mode === 'qr'
          ? {
              aadhaarQrRaw: qrRaw,
              ...(cleanedAadhaar.length === 12 ? { aadhaarNumber: cleanedAadhaar } : {})
            }
          : {
              ...(cleanedAadhaar.length === 12 ? { aadhaarNumber: cleanedAadhaar } : {}),
              aadhaarFrontImage: frontUri,
              aadhaarBackImage: backUri
            };

      const res = await profileAPI.precheckAadhaar(payload);
      const data = res?.data || {};
      if (data.success && data.readable) {
        setAadhaarPrecheck({
          status: 'passed',
          mode,
          qrSignatureVerified: Boolean(data.qrSignatureVerified),
          extractedAadhaarMasked: data.extractedAadhaarMasked || '',
          extractedName: data.extractedName || '',
          extractedDob: data.extractedDob || '',
          extractedGender: data.extractedGender || '',
          extractedAddress: data.extractedAddress || '',
          instruction: data.instruction || ''
        });
        return true;
      }

      const instruction =
        data.instruction ||
        (mode === 'qr'
          ? 'Could not verify Aadhaar Secure QR code. Please re-scan clearly or use Card Photos.'
          : 'Aadhaar card photos could not be verified. Please retake clear, glare-free front and back photos.');
      if (mode === 'qr') setAadhaarQrRaw('');
      setAadhaarPrecheck({ status: 'failed', mode, instruction });
      setError(instruction);
      return false;
    } catch (err) {
      const instruction =
        err.response?.data?.instruction ||
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        (mode === 'qr'
          ? 'Could not verify Aadhaar Secure QR code. Please re-scan or use Card Photos.'
          : 'Could not verify Aadhaar card photos. Please retake in clear lighting.');
      if (mode === 'qr') setAadhaarQrRaw('');
      setAadhaarPrecheck({ status: 'failed', mode, instruction });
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
        setAadhaarPrecheck(null);
        if (aadhaarBackDataUri) {
          await runAadhaarPrecheck({
            mode: 'photo',
            frontUri: dataUri,
            backUri: aadhaarBackDataUri
          });
        }
      } else if (target === 'aadhaarBack') {
        setAadhaarBackDataUri(dataUri);
        setAadhaarPrecheck(null);
        if (aadhaarFrontDataUri) {
          await runAadhaarPrecheck({
            mode: 'photo',
            frontUri: aadhaarFrontDataUri,
            backUri: dataUri
          });
        }
      } else if (target === 'selfie') setSelfieDataUri(dataUri);
    } catch (err) {
      setPanChecking(false);
      setAadhaarChecking(false);
      setError(err.message || 'Could not process image. Please try again.');
    }
  };

  const handleQrSuccess = async (parsed) => {
    const raw = (parsed?.rawText || parsed?.token || '').trim();
    if (!raw || raw.length < 20) {
      setError('Scanned QR does not look like an Aadhaar Secure QR code. Please scan the large QR on your e-Aadhaar or PVC card, or use Card Photos.');
      return;
    }
    setError('');
    setAadhaarQrRaw(raw);
    await runAadhaarPrecheck({ mode: 'qr', qrRaw: raw });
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
      if (aadhaarMode === 'qr') {
        if (!aadhaarQrRaw) {
          setError('Please scan your Aadhaar Secure QR code, or switch to Card Photos for older cards.');
          return;
        }
        if (aadhaarPrecheck?.status !== 'passed' || aadhaarPrecheck?.mode !== 'qr') {
          const ok = await runAadhaarPrecheck({ mode: 'qr', qrRaw: aadhaarQrRaw });
          if (!ok) return;
        }
      } else {
        if (!aadhaarFrontDataUri || !aadhaarBackDataUri) {
          setError('Please capture both front and back photos of your Aadhaar card.');
          return;
        }
        if (aadhaarPrecheck?.status !== 'passed' || aadhaarPrecheck?.mode !== 'photo') {
          if (!aadhaarPrecheck || aadhaarPrecheck.mode !== 'photo') {
            const ok = await runAadhaarPrecheck({
              mode: 'photo',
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
      }
      setStep(3);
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

    setSubmitting(true);
    try {
      const cleanedAadhaar = aadhaarNumber.replace(/\D/g, '').slice(0, 12);
      const payload = {
        panNumber: panNormalized,
        panImage: panImageDataUri,
        ...(aadhaarMode === 'qr'
          ? { aadhaarQrRaw }
          : {
              ...(cleanedAadhaar.length === 12 ? { aadhaarNumber: cleanedAadhaar } : {}),
              aadhaarFrontImage: aadhaarFrontDataUri,
              aadhaarBackImage: aadhaarBackDataUri
            }),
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
      setStep(4);
      if (onVerified) {
        onVerified(data);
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

  const getCameraConfig = () => {
    switch (cameraTarget) {
      case 'pan':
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
          {aadhaarPrecheck.qrSignatureVerified
            ? 'QR Signature Verified'
            : aadhaarPrecheck.mode === 'qr'
            ? 'QR Decoded'
            : 'Card OCR Verified'}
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

  const stepsMeta = [
    { id: 1, label: 'PAN Card' },
    { id: 2, label: 'Aadhaar' },
    { id: 3, label: 'Selfie & Address' }
  ];

  const modalNode = (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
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
                Instant Identity Verification
              </h2>
              <p className="text-[11px] text-slate-500 font-medium truncate">
                PAN + Aadhaar + Live Selfie · Completes in ~60s
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification modal"
            className="min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 flex items-center justify-center transition cursor-pointer active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3-Step Progress Bar */}
        {step <= 3 && (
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
                        {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : s.id}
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
                        <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
                          {panPrecheck.panRegistryVerified ? 'Income Tax / NSDL Verified' : 'OCR Matched'}
                        </span>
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
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setAadhaarMode('qr');
                    setError('');
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    aadhaarMode === 'qr'
                      ? 'bg-white text-[#1E56E3] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>Secure QR (Instant)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAadhaarMode('photo');
                    setError('');
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    aadhaarMode === 'photo'
                      ? 'bg-white text-[#1E56E3] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Camera className="w-4 h-4" />
                  <span>Card Photos</span>
                </button>
              </div>

              {aadhaarMode === 'qr' ? (
                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200/80 space-y-1.5">
                    <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#1E56E3]" />
                      <span>UIDAI Cryptographic Verification</span>
                    </p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      Scan the Secure QR code on your e-Aadhaar PDF or PVC card. We verify UIDAI&apos;s RSA signature directly without storing your 12-digit Aadhaar number.
                    </p>
                  </div>

                  {aadhaarChecking ? (
                    <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-5 flex items-center justify-center gap-3">
                      <RefreshCw className="w-5 h-5 text-[#1E56E3] animate-spin shrink-0" />
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">Verifying Aadhaar Secure QR...</p>
                        <p className="text-[11px] text-slate-500">Checking UIDAI cryptographic signature &amp; decoding details</p>
                      </div>
                    </div>
                  ) : aadhaarQrRaw && aadhaarPrecheck?.status === 'passed' && aadhaarPrecheck?.mode === 'qr' ? (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-3.5 space-y-3">
                      {renderAadhaarDetailsCard()}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setShowQrScanner(true)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer active:scale-95 transition shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Re-scan QR</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {aadhaarPrecheck?.status === 'failed' && aadhaarPrecheck?.mode === 'qr' && aadhaarPrecheck.instruction && (
                        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
                          <p className="font-extrabold">Re-scan Required</p>
                          <p className="text-[11px] leading-relaxed">{aadhaarPrecheck.instruction}</p>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowQrScanner(true)}
                        className="w-full min-h-[120px] p-5 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/40 hover:bg-blue-50 hover:border-[#1E56E3] transition flex flex-col items-center justify-center gap-2.5 cursor-pointer active:scale-[0.99]"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-[#1E56E3] text-white flex items-center justify-center shadow-sm shadow-blue-600/20">
                          <QrCode className="w-6 h-6" />
                        </div>
                        <div className="text-center">
                          <p className="text-xs font-extrabold text-slate-900">
                            {aadhaarPrecheck?.status === 'failed' && aadhaarPrecheck?.mode === 'qr'
                              ? 'Re-scan Aadhaar Secure QR Code'
                              : 'Scan Aadhaar Secure QR Code'}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">Snap a photo of the QR or upload e-Aadhaar QR image</p>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    For older Aadhaar cards without Secure QR, capture clear photos of both sides.
                  </p>
                  <div>
                    <label htmlFor="kyc-aadhaar-num" className="block text-xs font-bold text-slate-800 mb-1">
                      12-Digit Aadhaar Number <span className="text-slate-400 font-normal">(Optional · hashed, never stored raw)</span>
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
                          mode: 'photo',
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
              )}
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

          {/* STEP 4: RESULT */}
          {step === 4 && resultData && (
            <div className="py-4 text-center space-y-4">
              <div
                className={`w-16 h-16 rounded-3xl mx-auto flex items-center justify-center ${
                  resultData.kycStatus === 'verified'
                    ? 'bg-emerald-100 text-emerald-700'
                    : resultData.kycStatus === 'rejected'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-amber-100 text-amber-700'
                }`}
              >
                {resultData.kycStatus === 'verified' ? (
                  <CheckCircle2 className="w-8 h-8" />
                ) : (
                  <AlertCircle className="w-8 h-8" />
                )}
              </div>

              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-slate-900">
                  {resultData.kycStatus === 'verified'
                    ? 'Identity & Address Verified'
                    : resultData.kycStatus === 'rejected'
                    ? 'Verification Declined'
                    : 'Submitted for Quick Review'}
                </h3>
                <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                  {resultData.kycStatus === 'verified'
                    ? 'Your PAN, Aadhaar, selfie, and pickup address are verified. Full payouts and courier dispatches are unlocked.'
                    : resultData.kycReviewReason || 'Our compliance team will review your submission shortly.'}
                </p>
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
                {resultData.kycQrSignatureVerified && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">UIDAI QR Signature</span>
                    <span className="font-bold text-emerald-700">Cryptographically Verified</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
          {step === 1 && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/70 transition cursor-pointer active:scale-95"
              >
                Cancel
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
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition cursor-pointer active:scale-[0.98]"
            >
              Done
            </button>
          )}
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
        strictLiveOnly={true}
        guideMode={cameraTarget === 'selfie' ? 'selfie' : 'card'}
        defaultFacingMode={cameraTarget === 'selfie' ? 'user' : 'environment'}
      />

      {/* Aadhaar Secure QR Scanner Sub-Modal */}
      <QrScannerModal
        isOpen={showQrScanner}
        onClose={() => setShowQrScanner(false)}
        onScanSuccess={handleQrSuccess}
        mode="kyc"
      />
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
