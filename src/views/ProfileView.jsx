import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { User, Building, ShieldCheck, Mail, Phone, Save, CheckCircle2, RefreshCw, Truck, ShoppingBag, ArrowLeftRight, MapPin, Edit3, AlertCircle, AlertTriangle, Send, Trash2, LogOut, X, Download, Cookie, UserCheck, Clock, Lock, Banknote } from 'lucide-react';

import { profileAPI, authAPI } from '../services/api';
import KycVerificationModal from '../components/KycVerificationModal';

export default function ProfileView({ user, currentRole, onSwitchRole, onUpdateUser, onSignOut }) {
  const isSupplier = currentRole ? currentRole === 'Supplier' : (user?.role === 'Supplier' || user?.activeRole === 'Supplier');
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  
  // Email and Phone inline editing states
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState(user?.email || '');
  const [emailSaving, setEmailSaving] = useState(false);

  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [newPhone, setNewPhone] = useState(user?.phone || '');
  const [phoneSaving, setPhoneSaving] = useState(false);

  // Dual-OTP Phone Update Modal State (Old Phone OTP -> New Phone OTP)
  const [showPhoneChangeModal, setShowPhoneChangeModal] = useState(false);
  const [phoneChangeStep, setPhoneChangeStep] = useState(1); // 1 = old phone verify, 2 = new phone verify
  const [oldPhoneOtp, setOldPhoneOtp] = useState('');
  const [newPhoneInput, setNewPhoneInput] = useState('');
  const [newPhoneOtp, setNewPhoneOtp] = useState('');
  const [newPhoneOtpSent, setNewPhoneOtpSent] = useState(false);
  const [phoneChangeLoading, setPhoneChangeLoading] = useState(false);
  const [phoneChangeError, setPhoneChangeError] = useState('');
  const [phoneChangeSuccess, setPhoneChangeSuccess] = useState('');
  const [phoneResendTimer, setPhoneResendTimer] = useState(0);
  const [oldPhoneToken, setOldPhoneToken] = useState('');
  
  const [addressData, setAddressData] = useState({
    street: user?.pickupAddress?.street || user?.address || '',
    city: user?.pickupAddress?.city || user?.city || '',
    state: user?.pickupAddress?.state || user?.state || '',
    pincode: user?.pickupAddress?.pincode || user?.pincode || '',
    landmark: user?.pickupAddress?.landmark || ''
  });
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [addressSavedMsg, setAddressSavedMsg] = useState('');

  const [bankDetails, setBankDetails] = useState({
    accountHolderName: user?.bankDetails?.accountHolderName || user?.fullName || '',
    accountNumber: user?.bankDetails?.accountNumber || '',
    ifscCode: user?.bankDetails?.ifscCode || '',
    bankName: user?.bankDetails?.bankName || '',
    upiId: user?.bankDetails?.upiId || ''
  });

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [isError, setIsError] = useState(false);

  // ── Unified Security Verification for Bank Details & Phone Number ──
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [securityAction, setSecurityAction] = useState('bank'); // 'bank' | 'phone'
  const [securityMethod, setSecurityMethod] = useState('phone'); // 'phone' | 'email'
  const [targetPhone, setTargetPhone] = useState(phone || '');
  const [targetEmail, setTargetEmail] = useState(email || '');
  const [securityOtpInput, setSecurityOtpInput] = useState('');
  const [securityError, setSecurityError] = useState('');
  const [securitySuccess, setSecuritySuccess] = useState('');
  const [securityLoading, setSecurityLoading] = useState(false);
  const [securityDebugOtp, setSecurityDebugOtp] = useState('');
  const [securityTimer, setSecurityTimer] = useState(0);
  const [otpVerified, setOtpVerified] = useState(false);

  // ── DPDP Act 2023 Account Erasure, Access Export & Nominee State ──
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [exportLoading, setExportLoading] = useState(false);
  const [nominee, setNominee] = useState({
    name: user?.nominee?.name || '',
    relationship: user?.nominee?.relationship || '',
    phone: user?.nominee?.phone || '',
    email: user?.nominee?.email || ''
  });
  const [nomineeSaving, setNomineeSaving] = useState(false);
  const [nomineeStatus, setNomineeStatus] = useState('');

  // ── Two-Tier Identity & Address KYC Verification State ──
  const [showKycModal, setShowKycModal] = useState(false);
  const [kycModalInitialTier, setKycModalInitialTier] = useState(null);
  const [kycLoading, setKycLoading] = useState(false);
  const [kycInfo, setKycInfo] = useState({
    kycStatus: user?.kycStatus || 'unverified',
    kycTier: user?.kycTier || 'none',
    kycFullStatus: user?.kycFullStatus || 'none',
    kycFullSubmittedAt: user?.kycFullSubmittedAt || null,
    kycFullReviewedAt: user?.kycFullReviewedAt || null,
    kycFullReviewReason: user?.kycFullReviewReason || '',
    kycVerifiedName: user?.kycVerifiedName || '',
    kycPanMasked: user?.kycPanMasked || '',
    kycAadhaarLast4: user?.kycAadhaarLast4 || '',
    kycQrSignatureVerified: Boolean(user?.kycQrSignatureVerified),
    kycVerifiedAt: user?.kycVerifiedAt || null,
    kycReviewReason: user?.kycReviewReason || ''
  });

  useEffect(() => {
    let active = true;
    const loadKycStatus = async () => {
      setKycLoading(true);
      try {
        const res = await profileAPI.getKycStatus();
        if (active && res?.data) {
          setKycInfo((prev) => ({ ...prev, ...res.data }));
        }
      } catch (_) {
        // Non-blocking: fall back to user prop values
      } finally {
        if (active) setKycLoading(false);
      }
    };
    loadKycStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleExportData = async () => {
    setExportLoading(true);
    try {
      const res = await profileAPI.exportData();
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `securekaro-dpdp-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to export personal data.');
    } finally {
      setExportLoading(false);
    }
  };

  const handleSaveNominee = async () => {
    setNomineeSaving(true);
    setNomineeStatus('');
    try {
      const res = await profileAPI.updateProfile({ nominee });
      if (res.data && onUpdateUser) {
        onUpdateUser(res.data);
      }
      setNomineeStatus('Nominee saved.');
    } catch (err) {
      setNomineeStatus(err.response?.data?.error || 'Failed to save nominee.');
    } finally {
      setNomineeSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteLoading(true);
    setDeleteError('');
    try {
      const res = await profileAPI.deleteAccount(deleteReason);
      alert(res.data?.message || 'Your account and personal data have been erased under the DPDP Act, 2023.');
      localStorage.removeItem('securekaro_token');
      localStorage.removeItem('securekaro_user');
      window.location.href = '/';
    } catch (err) {
      setDeleteError(err.response?.data?.error || 'Failed to erase account. Please contact logistic@securekaro.in');
      setDeleteLoading(false);
    }
  };

  const isPhoneVerifiedState = Boolean(user?.isPhoneVerified && phone);

  useEffect(() => {
    let interval = null;
    if (securityTimer > 0) {
      interval = setInterval(() => {
        setSecurityTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [securityTimer]);

  const handleSendSecurityOtp = async (methodToUse, customPhone = null, customEmail = null) => {
    const activeMethod = methodToUse || securityMethod;
    const phoneToUse = customPhone || targetPhone || user?.phone || phone;
    const emailToUse = customEmail || targetEmail || user?.email || email;

    setSecurityLoading(true);
    setSecurityError('');
    setSecuritySuccess('');

    try {
      if (activeMethod === 'phone') {
        const normalized = (phoneToUse || '').toString().trim();
        if (!normalized || normalized.replace(/\D/g, '').length < 10) {
          setSecurityError('Please enter a valid 10-digit mobile number.');
          setSecurityLoading(false);
          return;
        }
        const res = await authAPI.sendOtp({ phone: normalized, role: isSupplier ? 'Supplier' : 'Receiver', purpose: 'verification' });
        setSecuritySuccess(res.data?.message || `Verification OTP sent via SMS to ${normalized}.`);
        if (res.data?.debugCode) {
          setSecurityDebugOtp(res.data.debugCode);
        } else {
          setSecurityDebugOtp('');
        }
      } else {
        const normalized = (emailToUse || '').toLowerCase().trim();
        if (!normalized || !normalized.includes('@')) {
          setSecurityError('Please enter a valid email address.');
          setSecurityLoading(false);
          return;
        }
        const res = await authAPI.sendEmailOtp(normalized, isSupplier ? 'Supplier' : 'Receiver');
        setSecuritySuccess(res.data?.message || `Verification OTP sent to ${normalized}.`);
        if (res.data?.debugCode) {
          setSecurityDebugOtp(res.data.debugCode);
        } else {
          setSecurityDebugOtp('');
        }
      }
      setSecurityTimer(30);
    } catch (err) {
      setSecurityError(err.response?.data?.error || err.response?.data?.message || 'Failed to send verification OTP.');
    } finally {
      setSecurityLoading(false);
    }
  };

  const openSecurityModal = (action, newPhoneValue = null) => {
    setSecurityAction(action);
    setSecurityOtpInput('');
    setSecurityError('');
    setSecuritySuccess('');
    setSecurityDebugOtp('');

    const phoneCandidate = (newPhoneValue || newPhone || user?.phone || phone || '').trim();
    const emailCandidate = (user?.email || email || '').trim();

    setTargetPhone(phoneCandidate);
    setTargetEmail(emailCandidate);

    const initialMethod = phoneCandidate ? 'phone' : 'email';
    setSecurityMethod(initialMethod);
    setShowSecurityModal(true);

    handleSendSecurityOtp(initialMethod, phoneCandidate, emailCandidate);
  };

  useEffect(() => {
    if (user) {
      const timer = setTimeout(() => {
        setFullName(user.fullName || '');
        setEmail(user.email || '');
        setPhone(user.phone || '');
        setNewEmail(user.email || '');
        setNewPhone(user.phone || '');
        setAddressData({
          street: user.pickupAddress?.street || user.address || '',
          city: user.pickupAddress?.city || user.city || '',
          state: user.pickupAddress?.state || user.state || '',
          pincode: user.pickupAddress?.pincode || user.pincode || '',
          landmark: user.pickupAddress?.landmark || ''
        });
        setBankDetails({
          accountHolderName: user.bankDetails?.accountHolderName || user.fullName || '',
          accountNumber: user.bankDetails?.accountNumber || '',
          ifscCode: user.bankDetails?.ifscCode || '',
          bankName: user.bankDetails?.bankName || '',
          upiId: user.bankDetails?.upiId || ''
        });
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [user]);

  const handleSaveEmail = async () => {
    const trimmed = newEmail.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setIsError(true);
      setMsg('Please provide a valid email address.');
      return;
    }
    setEmailSaving(true);
    setMsg('');
    setIsError(false);
    try {
      const res = await profileAPI.updateProfile({ email: trimmed });
      if (res.data?.accessToken) {
        localStorage.setItem('securekaro_token', res.data.accessToken);
      }
      setEmail(trimmed);
      setIsEditingEmail(false);
      setIsError(false);
      setMsg('Email address updated successfully!');
      if (onUpdateUser) onUpdateUser(res.data);
    } catch (err) {
      setIsError(true);
      setMsg(err.response?.data?.error || 'Failed to update email address.');
    } finally {
      setEmailSaving(false);
    }
  };

    const startPhoneResendTimer = () => {
    setPhoneResendTimer(60);
    const interval = setInterval(() => {
      setPhoneResendTimer((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const openPhoneChangeModal = () => {
    setPhoneChangeError('');
    setPhoneChangeSuccess('');
    setOldPhoneOtp('');
    setNewPhoneInput('');
    setNewPhoneOtp('');
    setNewPhoneOtpSent(false);

    const hasOld = Boolean((user?.phone || phone) && String(user?.phone || phone).trim().replace(/\D/g, '').length >= 10);
    if (hasOld) {
      setPhoneChangeStep(1);
      setShowPhoneChangeModal(true);
      sendOldPhoneOtp();
    } else {
      setPhoneChangeStep(2);
      setShowPhoneChangeModal(true);
    }
  };

  const sendOldPhoneOtp = async () => {
    setPhoneChangeLoading(true);
    setPhoneChangeError('');
    setPhoneChangeSuccess('');
    setOldPhoneOtp('');
    try {
      const currentNumber = user?.phone || phone;
      const res = await profileAPI.sendPhoneOtp(currentNumber, true);
      setPhoneChangeSuccess(res.data?.message || 'Verification OTP sent to your currently registered mobile.');
      startPhoneResendTimer();
    } catch (err) {
      setPhoneChangeError(err.response?.data?.error || 'Failed to send OTP to current mobile number.');
    } finally {
      setPhoneChangeLoading(false);
    }
  };

  const handleVerifyOldPhoneOtp = async (e, otpOverride) => {
    if (e && e.preventDefault) e.preventDefault();
    const code = (otpOverride || oldPhoneOtp || '').trim();
    if (!code || code.length < 6) {
      if (!otpOverride) setPhoneChangeError('Please enter the 6-digit OTP code sent to your current mobile.');
      return;
    }
    setPhoneChangeLoading(true);
    setPhoneChangeError('');
    try {
      const currentNumber = user?.phone || phone;
      const res = await profileAPI.verifyPhoneOtp(currentNumber, code, true);
      if (res.data?.oldPhoneToken) {
        setOldPhoneToken(res.data.oldPhoneToken);
      }
      setPhoneChangeSuccess('Current phone verified! Now enter your new mobile number.');
      setPhoneChangeStep(2);
      setPhoneResendTimer(0);
    } catch (err) {
      setPhoneChangeError(err.response?.data?.error || 'Invalid or expired OTP code for current mobile.');
    } finally {
      setPhoneChangeLoading(false);
    }
  };

  const handleSendNewPhoneOtp = async () => {
    const clean = newPhoneInput.trim().replace(/\D/g, '');
    if (clean.length < 10) {
      setPhoneChangeError('Please enter a valid 10-digit new mobile number.');
      return;
    }
    setPhoneChangeLoading(true);
    setPhoneChangeError('');
    setPhoneChangeSuccess('');
    setNewPhoneOtp('');
    try {
      const res = await profileAPI.sendPhoneOtp(newPhoneInput, false);
      setNewPhoneOtpSent(true);
      setPhoneChangeSuccess(res.data?.message || `Verification OTP sent to new mobile +91 ${clean}.`);
      startPhoneResendTimer();
    } catch (err) {
      setPhoneChangeError(err.response?.data?.error || 'Failed to send OTP to new mobile number.');
    } finally {
      setPhoneChangeLoading(false);
    }
  };

  const handleVerifyNewPhoneOtp = async (e, otpOverride) => {
    if (e && e.preventDefault) e.preventDefault();
    const code = (otpOverride || newPhoneOtp || '').trim();
    if (!code || code.length < 6) {
      if (!otpOverride) setPhoneChangeError('Please enter the 6-digit OTP sent to your new mobile number.');
      return;
    }
    setPhoneChangeLoading(true);
    setPhoneChangeError('');
    try {
      const res = await profileAPI.verifyPhoneOtp(newPhoneInput, code, false, oldPhoneToken);
      const updatedPhone = res.data?.phone || newPhoneInput;
      setPhone(updatedPhone);
      setNewPhone(updatedPhone);
      // isPhoneVerified is updated via onUpdateUser below
      if (onUpdateUser) {
        onUpdateUser(res.data?.user || { ...user, phone: updatedPhone, isPhoneVerified: true });
      }
      setShowPhoneChangeModal(false);
      setMsg('Mobile number verified and updated successfully!');
      setIsError(false);
    } catch (err) {
      setPhoneChangeError(err.response?.data?.error || 'Invalid or expired OTP for new mobile number.');
    } finally {
      setPhoneChangeLoading(false);
    }
  };

  const handleSavePhone = async () => {
    const trimmed = newPhone.trim();
    if (!trimmed || trimmed.replace(/\D/g, '').length < 10) {
      setIsError(true);
      setMsg('Please provide a valid 10-digit mobile number.');
      return;
    }
    setPhoneSaving(true);
    setMsg('');
    setIsError(false);
    try {
      const res = await profileAPI.updateProfile({ phone: trimmed });
      setPhone(trimmed);
      setIsEditingPhone(false);
      setIsError(false);
      setMsg('Mobile number updated successfully!');
      if (onUpdateUser) onUpdateUser(res.data);
    } catch (err) {
      console.error('Save phone error:', err);
      setIsError(true);
      setMsg(err.response?.data?.error || 'Failed to update phone number.');
    } finally {
      setPhoneSaving(false);
    }
  };

  const fetchLatestProfile = async () => {
    try {
      const res = await profileAPI.getProfile();
      if (res.data) {
        if (onUpdateUser) onUpdateUser(res.data);
      }
    } catch (err) {
      console.warn('Failed to load profile:', err);
    }
  };

  useEffect(() => {
    fetchLatestProfile();
  }, []);

  const existingBankExists = !!(user?.bankDetails?.accountNumber);

  const handleSaveAddressOnly = async (e) => {
    if (e) e.preventDefault();
    if (!addressData.street || !addressData.pincode) {
      setIsError(true);
      setMsg('Street / pickup address and 6-digit pincode are required.');
      return;
    }
    setLoading(true);
    setMsg('');
    setIsError(false);
    try {
      const res = await profileAPI.updateProfile({
        address: addressData.street,
        city: addressData.city,
        state: addressData.state,
        pincode: addressData.pincode,
        pickupAddress: addressData
      });
      if (onUpdateUser) onUpdateUser(res.data);
      setAddressSavedMsg('Pickup address successfully saved to your profile!');
      setIsEditingAddress(false);
      setTimeout(() => setAddressSavedMsg(''), 4000);
    } catch (err) {
      setIsError(true);
      setMsg(err.response?.data?.error || 'Failed to save address.');
    } finally {
      setLoading(false);
    }
  };

  const handleInitiateSave = async (e) => {
    if (e) e.preventDefault();
    setMsg('');
    setIsError(false);

    // If updating or adding bank details and not verified in this session yet:
    const hasBankNumber = Boolean(
      bankDetails.accountNumber && bankDetails.accountNumber.trim().length >= 4
    );

    const bankHasChanged = (
      (bankDetails.accountNumber || '').trim() !== (user?.bankDetails?.accountNumber || '').trim() ||
      (bankDetails.ifscCode || '').trim() !== (user?.bankDetails?.ifscCode || '').trim() ||
      (bankDetails.accountHolderName || '').trim() !== (user?.bankDetails?.accountHolderName || '').trim() ||
      (bankDetails.bankName || '').trim() !== (user?.bankDetails?.bankName || '').trim() ||
      (bankDetails.upiId || '').trim() !== (user?.bankDetails?.upiId || '').trim()
    );

    if ((hasBankNumber || bankHasChanged) && !otpVerified) {
      openSecurityModal('bank');
      return;
    }

    await executeSave();
  };

  const executeSave = async () => {
    setLoading(true);
    try {
      const res = await profileAPI.updateProfile({ 
        fullName, 
        email,
        phone,
        bankDetails,
        address: addressData.street,
        city: addressData.city,
        state: addressData.state,
        pincode: addressData.pincode,
        pickupAddress: addressData
      });
      if (res.data?.accessToken) {
        localStorage.setItem('securekaro_token', res.data.accessToken);
      }
      setMsg('Profile, Address, and Payout Bank Account details successfully saved!');
      if (onUpdateUser) onUpdateUser(res.data);
      setShowSecurityModal(false);
      setIsEditingAddress(false);
    } catch (err) {
      console.error('Profile update error:', err);
      setIsError(true);
      setMsg(err.response?.data?.error || 'Failed to update profile details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySecurityOtp = async (e, otpOverride) => {
    if (e && e.preventDefault) e.preventDefault();
    setSecurityError('');

    const trimmedOtp = (otpOverride || securityOtpInput || '').trim();
    if (!trimmedOtp || trimmedOtp.length < 6) {
      if (!otpOverride) setSecurityError('Please enter the 6-digit OTP code.');
      return;
    }

    setSecurityLoading(true);

    try {
      if (securityMethod === 'phone') {
        const normalized = (targetPhone || '').toString().trim();
        await authAPI.verifyOtp({ phone: normalized, code: trimmedOtp, role: isSupplier ? 'Supplier' : 'Receiver', purpose: 'verification' });
      } else {
        const normalized = (targetEmail || '').toLowerCase().trim();
        await authAPI.verifyEmailOtp(normalized, trimmedOtp, isSupplier ? 'Supplier' : 'Receiver');
      }

      // Verification passed!
      if (securityAction === 'bank') {
        setOtpVerified(true);
        setShowSecurityModal(false);
        await executeSave();
      } else if (securityAction === 'phone') {
        const phoneToSave = targetPhone.trim();
        const res = await profileAPI.updateProfile({ 
          phone: phoneToSave, 
          isPhoneVerified: true 
        });
        setPhone(phoneToSave);
        setNewPhone(phoneToSave);
        setIsEditingPhone(false);
        setShowSecurityModal(false);
        setMsg('Mobile number verified and updated successfully!');
        setIsError(false);
        if (onUpdateUser) onUpdateUser(res.data);
      }
    } catch (err) {
      setSecurityError(err.response?.data?.error || err.response?.data?.message || 'Invalid or expired OTP code.');
    } finally {
      setSecurityLoading(false);
    }
  };

  return (
    <div className="px-4 py-5 md:p-8 max-w-4xl mx-auto space-y-5 md:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <User className="w-5 h-5 md:w-6 md:h-6 text-[#1E56E3]" />
            Account & Payout Profile
          </h1>
          <p className="text-xs text-slate-500 mt-1">Manage your identity details and bank account for automated order payouts.</p>
        </div>
      </div>

      {msg && (
        <div className="p-4 rounded-2xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{msg}</span>
        </div>
      )}

      {/* Prominent Two-Tier Identity & Address KYC Verification Card */}
      {(() => {
        const prepaidUnlocked =
          kycInfo.kycStatus === 'verified' ||
          kycInfo.kycTier === 'instant' ||
          kycInfo.kycTier === 'full';
        const fullStatus = kycInfo.kycFullStatus || 'none';
        const codUnlocked = kycInfo.kycTier === 'full' || fullStatus === 'approved';
        const codPending = fullStatus === 'pending_review';
        const codRejected = fullStatus === 'rejected';

        return (
          <div
            className={`p-5 sm:p-6 rounded-2xl sm:rounded-3xl border shadow-sm transition-colors ${
              codUnlocked
                ? 'bg-emerald-50/40 border-emerald-200/90'
                : codPending || kycInfo.kycStatus === 'pending_review'
                ? 'bg-amber-50/40 border-amber-200/90'
                : prepaidUnlocked
                ? 'bg-emerald-50/30 border-emerald-200/80'
                : kycInfo.kycStatus === 'rejected' || codRejected
                ? 'bg-rose-50/40 border-rose-200/90'
                : 'bg-white border-slate-200/90'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                    codUnlocked || prepaidUnlocked
                      ? 'bg-emerald-600 text-white'
                      : kycInfo.kycStatus === 'rejected' || codRejected
                      ? 'bg-rose-600 text-white'
                      : kycInfo.kycStatus === 'pending_review' || codPending
                      ? 'bg-amber-500 text-white'
                      : 'bg-[#1E56E3] text-white'
                  }`}
                >
                  <ShieldCheck className="w-5 h-5" />
                </div>

                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-extrabold text-slate-900 tracking-tight">
                      Identity &amp; Address Verification
                    </h2>
                    {kycLoading ? (
                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                        Checking...
                      </span>
                    ) : codUnlocked ? (
                      <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Normal KYC · COD + Prepaid</span>
                      </span>
                    ) : prepaidUnlocked ? (
                      <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Instant KYC · Prepaid Only</span>
                      </span>
                    ) : kycInfo.kycStatus === 'rejected' ? (
                      <span className="text-[10px] font-extrabold text-rose-800 bg-rose-100 border border-rose-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        <span>Action Needed</span>
                      </span>
                    ) : kycInfo.kycStatus === 'pending_review' ? (
                      <span className="text-[10px] font-extrabold text-amber-800 bg-amber-100 border border-amber-200 px-2.5 py-0.5 rounded-full">
                        Pending Review
                      </span>
                    ) : (
                      <span className="text-[10px] font-extrabold text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                        Unverified
                      </span>
                    )}
                  </div>

                  {/* Two-tier payment unlock pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                        prepaidUnlocked
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {prepaidUnlocked ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      <span>Prepaid: {prepaidUnlocked ? 'Unlocked' : 'Locked'}</span>
                    </span>

                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                        codUnlocked
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : codPending
                          ? 'bg-amber-100 text-amber-900 border-amber-200'
                          : codRejected
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {codUnlocked ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : codPending ? (
                        <Clock className="w-3 h-3" />
                      ) : codRejected ? (
                        <AlertCircle className="w-3 h-3" />
                      ) : (
                        <Banknote className="w-3 h-3" />
                      )}
                      <span>
                        COD:{' '}
                        {codUnlocked
                          ? 'Approved'
                          : codPending
                          ? 'Pending 24h Review'
                          : codRejected
                          ? 'Declined'
                          : 'Locked (Requires Normal KYC)'}
                      </span>
                    </span>
                  </div>

                  {prepaidUnlocked ? (
                    <div className="space-y-1">
                      <p className="text-xs text-slate-700 font-medium">
                        Verified as <strong className="text-slate-900">{kycInfo.kycVerifiedName || fullName}</strong>
                        {kycInfo.kycPanMasked && (
                          <span className="font-mono text-slate-600"> · PAN {kycInfo.kycPanMasked}</span>
                        )}
                        {kycInfo.kycAadhaarLast4 && (
                          <span className="font-mono text-slate-600"> · Aadhaar XXXX-{kycInfo.kycAadhaarLast4}</span>
                        )}
                      </p>
                      {codPending && (
                        <p className="text-[11px] font-semibold text-amber-800">
                          Normal KYC documents submitted
                          {kycInfo.kycFullSubmittedAt
                            ? ` on ${new Date(kycInfo.kycFullSubmittedAt).toLocaleDateString()}`
                            : ''}
                          . Admin review takes up to 24 hours; review photos are deleted once approved or rejected.
                        </p>
                      )}
                      {codRejected && kycInfo.kycFullReviewReason && (
                        <p className="text-[11px] font-semibold text-rose-700">
                          COD Review Note: {kycInfo.kycFullReviewReason}
                        </p>
                      )}
                      {kycInfo.kycQrSignatureVerified && (
                        <p className="text-[11px] font-bold text-emerald-700">
                          ✓ UIDAI Secure QR cryptographic signature verified
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {kycInfo.kycReviewReason
                        ? kycInfo.kycReviewReason
                        : 'Verify Instant KYC (~60s) for Prepaid orders, or complete Normal KYC (24h review) to unlock both COD & Prepaid.'}
                    </p>
                  )}
                </div>
              </div>

              {!prepaidUnlocked ? (
                <button
                  type="button"
                  onClick={() => {
                    setKycModalInitialTier(null);
                    setShowKycModal(true);
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-extrabold shadow-md shadow-blue-600/20 transition flex items-center justify-center gap-2 shrink-0 cursor-pointer active:scale-[0.97]"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{kycInfo.kycStatus === 'rejected' ? 'Retry Verification' : 'Verify Identity'}</span>
                </button>
              ) : !codUnlocked ? (
                <button
                  type="button"
                  onClick={() => {
                    setKycModalInitialTier('full');
                    setShowKycModal(true);
                  }}
                  className={`min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 shrink-0 cursor-pointer active:scale-[0.97] ${
                    codPending
                      ? 'bg-amber-100 hover:bg-amber-200/80 text-amber-900 border border-amber-300'
                      : 'bg-[#1E56E3] hover:bg-[#1649CC] text-white shadow-md shadow-blue-600/20'
                  }`}
                >
                  {codPending ? <Clock className="w-4 h-4" /> : <Banknote className="w-4 h-4" />}
                  <span>
                    {codPending
                      ? 'View 24h Review Status'
                      : codRejected
                      ? 'Resubmit Normal KYC'
                      : 'Unlock COD (Normal KYC)'}
                  </span>
                </button>
              ) : null}
            </div>
          </div>
        );
      })()}

      <form onSubmit={handleInitiateSave} className="space-y-5 md:space-y-8">
        {/* Personal Details */}
        <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="font-bold text-slate-900 text-sm">Personal Identity Information</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Legal Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <label className="block text-xs font-semibold text-slate-700">Email Address</label>
                  {email && email.includes('-otp.in') && (
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                      Auto-Generated from Phone Sign-In
                    </span>
                  )}
                </div>
                {!isEditingEmail ? (
                  <button
                    type="button"
                    onClick={() => {
                      setNewEmail(email && email.includes('-otp.in') ? '' : email);
                      setIsEditingEmail(true);
                    }}
                    className="text-[11px] font-bold text-[#1E56E3] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{email && email.includes('-otp.in') ? 'Add Real Email' : 'Edit'}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={emailSaving}
                      onClick={handleSaveEmail}
                      className="text-[10px] font-extrabold text-white bg-blue-600 hover:bg-blue-700 px-2 py-0.5 rounded-md transition inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                    >
                      {emailSaving ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      disabled={emailSaving}
                      onClick={() => {
                        setNewEmail(email);
                        setIsEditingEmail(false);
                      }}
                      className="text-[10px] font-bold text-slate-500 hover:text-slate-800 transition cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
              {isEditingEmail ? (
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Enter new email address"
                  className="w-full px-4 py-2.5 bg-white border-2 border-blue-500 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              ) : (
                <input
                  type="email"
                  disabled
                  value={email}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium cursor-not-allowed"
                />
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <label className="block text-xs font-semibold text-slate-700">Phone Number</label>
                  {isPhoneVerifiedState ? (
                    <span className="text-[10px] font-extrabold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={openPhoneChangeModal}
                      className="text-[10px] font-extrabold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1 cursor-pointer transition"
                      title="Click to verify mobile number via OTP"
                    >
                      <AlertTriangle className="w-3 h-3 text-amber-600" />
                      <span>Unverified · Verify Now</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={openPhoneChangeModal}
                  className="text-[11px] font-bold text-[#1E56E3] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>{phone ? 'Change Number' : 'Add Phone'}</span>
                </button>
              </div>
              <input
                type="tel"
                disabled
                value={phone || 'No phone set'}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-bold cursor-not-allowed font-mono"
              />
            </div>

            <div className="md:col-span-2 space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-xs font-bold text-slate-800">Account Type & Active Portal Mode</label>
                  <p className="text-[11px] text-slate-500">You can seamlessly toggle between Supplier (Seller) and Receiver (Buyer) modes anytime.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {/* Supplier Role Card */}
                <div 
                  onClick={() => onSwitchRole && onSwitchRole('Supplier')}
                  className={`p-4 rounded-2xl border-2 transition cursor-pointer relative flex flex-col justify-between ${
                    isSupplier 
                      ? 'border-[#1E56E3] bg-blue-50/50 shadow-sm' 
                      : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-xl ${isSupplier ? 'bg-[#1E56E3] text-white' : 'bg-slate-100 text-slate-600'}`}>
                        <Truck className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-xs text-slate-900">Supplier / Merchant</h4>
                        <p className="text-[10px] text-slate-500">Seller & Dispatches</p>
                      </div>
                    </div>
                    {isSupplier ? (
                      <span className="bg-blue-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">Active Mode</span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onSwitchRole && onSwitchRole('Supplier'); }}
                        className="text-[10px] font-extrabold text-[#1E56E3] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-lg hover:bg-blue-100 transition flex items-center gap-1"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                        <span>Switch</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 font-medium leading-relaxed">
                    Create shipping orders, request courier dispatches, manage return requests, and disburse bank payouts.
                  </p>
                </div>

                {/* Receiver Role Card */}
                <div 
                  onClick={() => onSwitchRole && onSwitchRole('Receiver')}
                  className={`p-4 rounded-2xl border-2 transition cursor-pointer relative flex flex-col justify-between ${
                    !isSupplier 
                      ? 'border-emerald-500 bg-emerald-50/50 shadow-sm' 
                      : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-xl ${!isSupplier ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-xs text-slate-900">Buyer / Receiver</h4>
                        <p className="text-[10px] text-slate-500">Customer & Orders</p>
                      </div>
                    </div>
                    {!isSupplier ? (
                      <span className="bg-emerald-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">Active Mode</span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onSwitchRole && onSwitchRole('Receiver'); }}
                        className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg hover:bg-emerald-100 transition flex items-center gap-1"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                        <span>Switch</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 font-medium leading-relaxed">
                    Track parcel journeys in real-time, inspect parcels before delivery sign-off, enjoy verified delivery protection, and raise disputes.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Physical Address / Courier Pickup Hub */}
        <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1E56E3] flex items-center justify-center font-bold">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-sm">
                  {isSupplier ? 'Seller Pickup & Dispatch Address' : 'Default Delivery & Return Address'}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {isSupplier
                    ? 'Couriers (Delhivery, BlueDart, DTDC, India Post) will arrive at this address to pick up parcels.'
                    : 'Default address used for parcel deliveries and return inspections.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {(!addressData.street || !addressData.pincode) && (
                <span className="bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 shrink-0">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                  Address Missing
                </span>
              )}
            </div>
          </div>

          {addressSavedMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{addressSavedMsg}</span>
            </div>
          )}

          {/* Display Mode (when address exists and not editing) */}
          {!isEditingAddress && addressData.street ? (
            <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-50 to-blue-50/40 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-slate-900">{addressData.street}</span>
                  {addressData.landmark && (
                    <span className="text-[11px] text-slate-500 font-medium">(Near {addressData.landmark})</span>
                  )}
                </div>
                <div className="text-xs text-slate-600 font-medium">
                  {addressData.city && <span>{addressData.city}, </span>}
                  {addressData.state && <span>{addressData.state} </span>}
                  <strong className="text-slate-900 font-bold">· Pincode: {addressData.pincode}</strong>
                </div>
                <p className="text-[11px] text-blue-700 font-semibold pt-1">
                  ✓ Pre-filled automatically during new shipment bookings and courier pickup requests
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsEditingAddress(true)}
                className="shrink-0 px-4 py-2 bg-white hover:bg-slate-100 text-[#1E56E3] border border-blue-200 text-xs font-bold rounded-xl shadow-2xs transition flex items-center justify-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Change Pickup Address</span>
              </button>
            </div>
          ) : (
            /* Edit / Input Mode */
            <div className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isSupplier ? 'Flat / Unit, Building, Street / Warehouse Address' : 'Door / Flat No., Building, Street Address'} *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Shop 14, Ground Floor, MG Road Market / Plot 23 MIDC"
                  value={addressData.street}
                  onChange={(e) => setAddressData({ ...addressData, street: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City / District *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mumbai / Bengaluru"
                    value={addressData.city}
                    onChange={(e) => setAddressData({ ...addressData, city: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">State *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Maharashtra / Karnataka"
                    value={addressData.state}
                    onChange={(e) => setAddressData({ ...addressData, state: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">6-Digit Pincode *</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    placeholder="e.g. 400001"
                    value={addressData.pincode}
                    onChange={(e) => setAddressData({ ...addressData, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nearby Landmark (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Near HDFC Bank / Opposite City Mall"
                  value={addressData.landmark}
                  onChange={(e) => setAddressData({ ...addressData, landmark: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleSaveAddressOnly}
                  disabled={loading}
                  className="px-5 py-2.5 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition flex items-center gap-2"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Pickup Address</span>
                </button>
                {addressData.street && isEditingAddress && (
                  <button
                    type="button"
                    onClick={() => setIsEditingAddress(false)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Payout Bank Details */}
        <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1E56E3] flex items-center justify-center font-bold shrink-0">
                <Building className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-slate-900 text-sm">Payout Disbursal Bank Account & UPI</h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">Optional</span>
                </div>
                <p className="text-[11px] text-slate-500">Optional for both suppliers & receivers. Adding this auto-fills your withdrawal destination so you don't need to enter UPI or Bank details on every withdrawal.</p>
              </div>
            </div>

            <span className="bg-blue-50 text-[#1E56E3] border border-blue-200 text-[10px] font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto">
              <ShieldCheck className="w-3.5 h-3.5" />
              {otpVerified ? 'OTP Verified' : 'OTP Security Protected'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Account Holder Name (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Account Holder Name"
                value={bankDetails.accountHolderName}
                onChange={(e) => setBankDetails({ ...bankDetails, accountHolderName: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Account Number (Optional)</label>
              <input
                type="text"
                placeholder="e.g. 987654321098"
                value={bankDetails.accountNumber}
                onChange={(e) => setBankDetails({ ...bankDetails, accountNumber: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">IFSC / Swift Code (Optional)</label>
              <input
                type="text"
                placeholder="e.g. HDFC0001234"
                value={bankDetails.ifscCode}
                onChange={(e) => setBankDetails({ ...bankDetails, ifscCode: e.target.value.toUpperCase() })}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-blue-500 uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Name (Optional)</label>
              <input
                type="text"
                placeholder="e.g. HDFC Bank"
                value={bankDetails.bankName}
                onChange={(e) => setBankDetails({ ...bankDetails, bankName: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Default UPI ID (Optional)</label>
              <input
                type="text"
                placeholder="e.g. user@okaxis or 9876543210@paytm"
                value={bankDetails.upiId}
                onChange={(e) => setBankDetails({ ...bankDetails, upiId: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">Adding UPI or Bank details is optional. If provided, they auto-fill your withdrawals so you never have to re-enter them every time.</span>
            </div>
          </div>

          <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100">
            <p className="text-[11px] text-slate-500 font-medium">
              🔒 Updating bank details requires identity verification via Mobile OTP or Email OTP.
            </p>
            <button
              type="button"
              onClick={handleInitiateSave}
              disabled={loading}
              className="shrink-0 px-4 py-2 bg-blue-50 hover:bg-blue-100 text-[#1E56E3] border border-blue-200 font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verify & Save Bank Account</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleInitiateSave}
          disabled={loading}
          className="w-full py-3.5 px-6 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/20 transition flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>Save Profile & Payout Settings</span>
        </button>

        {/* ── DPDP ACT, 2023 DATA PROTECTION & PRIVACY RIGHTS CARD ── */}
        <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm">
                Digital Personal Data Protection &amp; Privacy Rights
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Compliant with the Digital Personal Data Protection Act, 2023 (DPDP Act) &amp; IT Act, 2000
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 leading-relaxed font-medium">
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70 space-y-1">
              <span className="font-bold text-slate-900 block text-[11px] uppercase tracking-wide">Data Fiduciary Details</span>
              <p className="text-[11.5px]">M/s SecureKaro (SecureKaro Logistics)</p>
              <p className="text-[11px] text-slate-500">Commercial Shipping Entity | Kolkata, India</p>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70 space-y-1">
              <span className="font-bold text-slate-900 block text-[11px] uppercase tracking-wide">Nodal Grievance Lead</span>
              <p className="font-mono text-[#1E56E3] font-bold text-[11.5px]">logistic@securekaro.in</p>
              <p className="text-[11px] text-slate-500">Turnaround: 24–48 business hours</p>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Under Chapter III of the DPDP Act 2023, you have statutory rights to access your data, rectify incomplete information, nominate a proxy, or request permanent erasure of your personal data.
          </p>

          {/* Right to Nominate (Section 14) */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-900 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#1E56E3]" />
                <span>Authorized Nominee (DPDP Section 14)</span>
              </span>
              {nomineeStatus && (
                <span className="text-[10.5px] font-semibold text-emerald-700">{nomineeStatus}</span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                placeholder="Nominee Full Name"
                value={nominee.name}
                onChange={(e) => setNominee((prev) => ({ ...prev, name: e.target.value }))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-[#1E56E3]"
              />
              <input
                type="text"
                placeholder="Relationship"
                value={nominee.relationship}
                onChange={(e) => setNominee((prev) => ({ ...prev, relationship: e.target.value }))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-[#1E56E3]"
              />
              <input
                type="text"
                placeholder="Nominee Phone"
                value={nominee.phone}
                onChange={(e) => setNominee((prev) => ({ ...prev, phone: e.target.value }))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-[#1E56E3]"
              />
              <button
                type="button"
                disabled={nomineeSaving}
                onClick={handleSaveNominee}
                className="px-3 py-1.5 rounded-lg bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
              >
                {nomineeSaving ? 'Saving...' : 'Save Nominee'}
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exportLoading}
                onClick={handleExportData}
                className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1E56E3] text-xs font-bold border border-blue-200 transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exportLoading ? 'Preparing...' : 'Download My Data (JSON)'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('sk-open-cookie-consent'))}
                className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Cookie className="w-3.5 h-3.5" />
                <span>Manage Cookie / Consent</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setDeleteError('');
                setShowDeleteModal(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 transition flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Request Account &amp; Data Erasure</span>
            </button>
          </div>
        </div>

        {/* ── ACCOUNT SESSION / SIGN OUT CARD ── */}
        {onSignOut && (
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-extrabold text-slate-900 text-sm">Account Session</h4>
                <p className="text-xs text-slate-500 font-medium">
                  Signed in as <span className="font-semibold text-slate-700">{user?.fullName || user?.phone || user?.email || 'User'}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs border border-rose-200/80 transition flex items-center justify-center gap-2 cursor-pointer active:scale-95 shadow-xs"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out / Log Out</span>
            </button>
          </div>
        )}
      </form>

      {/* ── DPDP ACT ACCOUNT & DATA ERASURE MODAL ── */}
      {showDeleteModal && createPortal(
        <div className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white p-6 sm:p-8 rounded-3xl max-w-md w-full border border-slate-100 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200 my-auto">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto font-bold shadow-sm">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-extrabold text-slate-900 text-lg">
                Permanently Erase Account &amp; Data
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Under Section 12(3) of the Digital Personal Data Protection Act, 2023, this will permanently anonymize your name, phone, address, and bank details.
              </p>
            </div>

            <div className="bg-amber-50 p-3.5 rounded-xl border border-amber-200 text-amber-900 text-xs font-medium space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Prerequisites for Account Deletion:</span>
              </p>
              <ul className="list-disc pl-4 text-[11px] space-y-0.5 text-amber-800">
                <li>No active courier shipments currently in transit.</li>
                <li>All settled wallet funds must be withdrawn.</li>
              </ul>
            </div>

            {deleteError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold text-center border border-rose-200">
                {deleteError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reason for leaving <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <textarea
                rows="2"
                placeholder="Let us know why you are closing your account..."
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:bg-white"
              />
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-3 px-4 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={handleDeleteAccount}
                className="flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-600/20 transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {deleteLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>Erase My Data</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── UNIFIED SECURITY VERIFICATION MODAL ── */}
      {/* ── DUAL-OTP PHONE NUMBER CHANGE MODAL ── */}
      {showPhoneChangeModal && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto select-none"
          onClick={() => setShowPhoneChangeModal(false)}
        >
          <div 
            className="bg-white p-6 sm:p-8 rounded-3xl max-w-md w-full border border-slate-100 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200 relative my-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Close Button */}
            <button
              type="button"
              onClick={() => setShowPhoneChangeModal(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition cursor-pointer"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center mx-auto font-bold shadow-sm">
              <Phone className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[10px] font-black uppercase tracking-wider mb-1">
                {phoneChangeStep === 1 ? 'Step 1 of 2 · Verify Old Number' : 'Step 2 of 2 · Verify New Number'}
              </div>
              <h3 className="font-extrabold text-slate-900 text-lg">
                {phoneChangeStep === 1 ? 'Verify Current Phone Number' : 'Enter & Verify New Mobile Number'}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {phoneChangeStep === 1
                  ? `For your security, enter the 6-digit OTP code sent to your registered mobile number (${phone ? '+91 ••••••' + phone.slice(-4) : 'registered mobile'}).`
                  : 'Enter your new 10-digit mobile number and verify via OTP code to commit the change to your profile.'}
              </p>
            </div>

            {/* Error / Success Alerts */}
            {phoneChangeError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold text-center border border-rose-200 flex items-center justify-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{phoneChangeError}</span>
              </div>
            )}
            {phoneChangeSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold text-center border border-emerald-200 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{phoneChangeSuccess}</span>
              </div>
            )}

            {/* STEP 1: VERIFY OLD PHONE */}
            {phoneChangeStep === 1 && (
              <form onSubmit={handleVerifyOldPhoneOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 text-center mb-1">
                    Enter 6-Digit OTP Sent to Current Number
                  </label>
                  <input
                    type="text"
                    required
                    maxLength="6"
                    placeholder="------"
                    value={oldPhoneOtp}
                    onChange={(e) => {
                      setPhoneChangeError('');
                      const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setOldPhoneOtp(val);
                      if (val.length === 6 && !phoneChangeLoading) {
                        handleVerifyOldPhoneOtp(null, val);
                      }
                    }}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-2xl font-mono font-black text-slate-900 tracking-widest focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
                  <span>
                    Didn't get code?{' '}
                    {phoneResendTimer > 0 && (
                      <span className="font-mono font-bold text-slate-700">({phoneResendTimer}s)</span>
                    )}
                  </span>
                  <button
                    type="button"
                    disabled={phoneResendTimer > 0 || phoneChangeLoading}
                    onClick={sendOldPhoneOtp}
                    className={`font-bold transition cursor-pointer ${
                      phoneResendTimer > 0 || phoneChangeLoading
                        ? 'text-slate-300 cursor-not-allowed'
                        : 'text-[#1E56E3] hover:underline'
                    }`}
                  >
                    Resend Code
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={phoneChangeLoading || oldPhoneOtp.length < 4}
                  className="w-full py-3 px-4 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs shadow-md shadow-blue-500/20 transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {phoneChangeLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>Verify Current Phone & Continue →</span>
                </button>
              </form>
            )}

            {/* STEP 2: ENTER & VERIFY NEW PHONE */}
            {phoneChangeStep === 2 && (
              <form onSubmit={handleVerifyNewPhoneOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    New Mobile Number (10 Digits) *
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 font-mono">+91</span>
                      <input
                        type="tel"
                        value={newPhoneInput}
                        onChange={(e) => setNewPhoneInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="9876543210"
                        maxLength="10"
                        disabled={newPhoneOtpSent}
                        className="w-full pl-12 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono disabled:opacity-75"
                      />
                    </div>
                    {!newPhoneOtpSent ? (
                      <button
                        type="button"
                        onClick={handleSendNewPhoneOtp}
                        disabled={phoneChangeLoading || newPhoneInput.length < 10}
                        className="py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {phoneChangeLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        <span>Send OTP</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setNewPhoneOtpSent(false); setNewPhoneOtp(''); }}
                        className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl transition cursor-pointer shrink-0"
                      >
                        Change
                      </button>
                    )}
                  </div>
                </div>

                {newPhoneOtpSent && (
                  <div className="space-y-4 pt-1 animate-in fade-in duration-200">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 text-center mb-1">
                        Enter 6-Digit OTP Sent to +91 {newPhoneInput}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength="6"
                        placeholder="------"
                        value={newPhoneOtp}
                        onChange={(e) => {
                          setPhoneChangeError('');
                          const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                          setNewPhoneOtp(val);
                          if (val.length === 6 && !phoneChangeLoading) {
                            handleVerifyNewPhoneOtp(null, val);
                          }
                        }}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-2xl font-mono font-black text-slate-900 tracking-widest focus:ring-2 focus:ring-blue-500 focus:bg-white"
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
                      <span>
                        Didn't get code?{' '}
                        {phoneResendTimer > 0 && (
                          <span className="font-mono font-bold text-slate-700">({phoneResendTimer}s)</span>
                        )}
                      </span>
                      <button
                        type="button"
                        disabled={phoneResendTimer > 0 || phoneChangeLoading}
                        onClick={handleSendNewPhoneOtp}
                        className={`font-bold transition cursor-pointer ${
                          phoneResendTimer > 0 || phoneChangeLoading
                            ? 'text-slate-300 cursor-not-allowed'
                            : 'text-[#1E56E3] hover:underline'
                        }`}
                      >
                        Resend OTP
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={phoneChangeLoading || newPhoneOtp.length < 4}
                      className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md shadow-emerald-500/20 transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      {phoneChangeLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      <span>Verify & Update Mobile Number</span>
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>,
        document.body
      )}

      {showSecurityModal && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto select-none"
          onClick={() => setShowSecurityModal(false)}
        >
          <div 
            className="bg-white p-6 sm:p-8 rounded-3xl max-w-md w-full border border-slate-100 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200 relative my-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Close Button */}
            <button
              type="button"
              onClick={() => setShowSecurityModal(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition cursor-pointer"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center mx-auto font-bold shadow-sm">
              <ShieldCheck className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-extrabold text-slate-900 text-lg">
                {securityAction === 'bank' ? 'Bank Account Security Verification' : 'Phone Number Security Verification'}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {securityAction === 'bank'
                  ? 'To update your registered payout bank details, verify your identity via Mobile SMS or Email OTP.'
                  : `To update your mobile number to ${targetPhone}, verify your identity first.`}
              </p>
            </div>

            {/* CHANNEL TOGGLE TABS */}
            <div className="bg-slate-100 p-1 rounded-2xl flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setSecurityMethod('phone');
                  setSecurityOtpInput('');
                  setSecurityError('');
                  handleSendSecurityOtp('phone');
                }}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  securityMethod === 'phone'
                    ? 'bg-white text-[#1E56E3] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Mobile SMS</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSecurityMethod('email');
                  setSecurityOtpInput('');
                  setSecurityError('');
                  handleSendSecurityOtp('email');
                }}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  securityMethod === 'email'
                    ? 'bg-white text-[#1E56E3] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email Address</span>
              </button>
            </div>

            {/* Target Display */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">Sending OTP code to:</span>
              <span className="font-mono font-bold text-slate-800">
                {securityMethod === 'phone' ? (targetPhone || user?.phone || 'Mobile') : (targetEmail || user?.email || 'Email')}
              </span>
            </div>


            {/* Error / Success Alerts */}
            {securityError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold text-center border border-rose-200">
                {securityError}
              </div>
            )}
            {securitySuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold text-center border border-emerald-200">
                {securitySuccess}
              </div>
            )}

            {/* OTP Form */}
            <form onSubmit={handleVerifySecurityOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 text-center mb-1">
                  Enter 6-Digit OTP Code
                </label>
                <input
                  type="text"
                  required
                  maxLength="6"
                  placeholder="------"
                  value={securityOtpInput}
                  onChange={(e) => {
                    setSecurityError('');
                    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setSecurityOtpInput(val);
                    if (val.length === 6 && !securityLoading) {
                      handleVerifySecurityOtp(null, val);
                    }
                  }}
                  className="w-full text-center text-2xl font-mono font-extrabold tracking-widest px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:bg-white"
                />
              </div>

              {/* Resend Timer / Button */}
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
                <span>
                  Resend code in:{' '}
                  <span className="font-mono font-bold text-slate-900">
                    {securityTimer > 0 ? `${securityTimer}s` : '0s'}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={securityTimer > 0 || securityLoading}
                  onClick={() => {
                    setSecurityOtpInput('');
                    handleSendSecurityOtp();
                  }}
                  className={`font-bold ${
                    securityTimer > 0 ? 'text-slate-300 cursor-not-allowed' : 'text-[#1E56E3] hover:underline cursor-pointer'
                  }`}
                >
                  Resend OTP
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSecurityModal(false)}
                  className="flex-1 py-3 px-4 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={securityLoading || securityOtpInput.length < 4}
                  className="flex-1 py-3 px-4 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs shadow-md shadow-blue-500/20 transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {securityLoading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>
                    {securityAction === 'bank' ? 'Verify & Save Bank' : 'Verify & Update Phone'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {showKycModal && (
        <KycVerificationModal
          isOpen={showKycModal}
          onClose={() => setShowKycModal(false)}
          user={user}
          initialAddress={addressData}
          initialTier={kycModalInitialTier}
          onVerified={(data) => {
            setKycInfo((prev) => ({ ...prev, ...data }));
            if (data?.pickupAddress) {
              setAddressData((prev) => ({ ...prev, ...data.pickupAddress }));
            }
            if (onUpdateUser && data) {
              onUpdateUser({
                ...user,
                kycStatus: data.kycStatus || user?.kycStatus,
                kycTier: data.kycTier || user?.kycTier,
                kycFullStatus: data.kycFullStatus || user?.kycFullStatus,
                kycFullSubmittedAt: data.kycFullSubmittedAt || user?.kycFullSubmittedAt,
                kycFullReviewedAt: data.kycFullReviewedAt || user?.kycFullReviewedAt,
                kycFullReviewReason: data.kycFullReviewReason ?? user?.kycFullReviewReason ?? '',
                kycVerifiedName: data.kycVerifiedName || user?.kycVerifiedName,
                kycPanMasked: data.kycPanMasked || user?.kycPanMasked,
                kycAadhaarLast4: data.kycAadhaarLast4 || user?.kycAadhaarLast4,
                kycQrSignatureVerified: Boolean(data.kycQrSignatureVerified),
                kycVerifiedAt: data.kycVerifiedAt || user?.kycVerifiedAt,
                kycReviewReason: data.kycReviewReason || ''
              });
            }
          }}
        />
      )}
    </div>
  );
}
