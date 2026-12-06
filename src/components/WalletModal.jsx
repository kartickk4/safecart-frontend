import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  Wallet, 
  ShieldCheck, 
  IndianRupee, 
  Building, 
  CheckCircle2, 
  Edit, 
  Lock, 
  RefreshCw, 
  AlertTriangle,
  Gift,
  ArrowUpRight,
  CreditCard,
  QrCode,
  Sparkles,
  History,
  ArrowDownLeft,
  X,
  Copy,
  Check,
  Zap,
  Clock,
  Truck,
  Phone,
  Mail,
  Plus,
  AlertCircle
} from 'lucide-react';
import { validateUpi, validateBankAcc, sanitizeBankAcc, validateIfsc, sanitizeIfsc, validateAmount } from '../utils/validators';
import { profileAPI, authAPI, shipmentAPI, rewardAPI, walletAPI } from '../services/api';
import RechargeModal from './RechargeModal';
import { AnimatedBalance } from './AnimatedNumber';
import { ShipmentRowSkeleton } from './SkeletonLoader';


const getSnapshotKey = (u) => {
  const r = (u?.role === 'Supplier' || u?.activeRole === 'Supplier') ? 'Supplier' : 'Receiver';
  const uid = u?._id || u?.id || 'default';
  return `securekaro_wallet_snapshot_${r}_${uid}`;
};

const getStoredWalletSnapshot = (u) => {
  try {
    if (typeof window === 'undefined') return null;
    const raw = sessionStorage.getItem(getSnapshotKey(u));
    return raw ? JSON.parse(raw) : null;
  } catch (_e) {
    return null;
  }
};

const saveStoredWalletSnapshot = (u, partial) => {
  try {
    if (typeof window === 'undefined') return;
    const current = getStoredWalletSnapshot(u) || {};
    sessionStorage.setItem(getSnapshotKey(u), JSON.stringify({ ...current, ...partial }));
  } catch (_e) {}
};

export default function WalletModal({ user, onUpdateUser }) {
  const isSupplier = user?.role === 'Supplier' || user?.activeRole === 'Supplier';
  const isReceiver = !isSupplier;

  const hasPrefetchedBalance = isSupplier
    ? (user?.totalWalletBalance !== undefined && user?.totalWalletBalance !== null)
    : (user?.walletBalance !== undefined && user?.walletBalance !== null);

  const [isWalletLoading, setIsWalletLoading] = useState(false);
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [walletTransactions, setWalletTransactions] = useState([]);
  const [activeLedgerTab, setActiveLedgerTab] = useState('WALLET'); // 'WALLET' | 'REWARDS'

  const [shipments, setShipments] = useState([]);
  const [bankDetails, setBankDetails] = useState({
    accountHolderName: user?.bankDetails?.accountHolderName || user?.fullName || '',
    accountNumber: user?.bankDetails?.accountNumber || '',
    ifscCode: user?.bankDetails?.ifscCode || '',
    bankName: user?.bankDetails?.bankName || '',
    upiId: user?.bankDetails?.upiId || ''
  });
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copiedField, setCopiedField] = useState(null);

  // Cash Reward & Supplier 24h Confirmation Window State
  const initialBuyerBal = parseFloat(((Number(user?.walletBalance) || 0) + (Number(user?.cashbackBalance) || 0)).toFixed(2));
  const [cashbackBalance, setCashbackBalance] = useState(user?.cashbackBalance || 0);
  const [dailyCashback, setDailyCashback] = useState(user?.dailyCashback || null);
  const [securityReserve, setSecurityReserve] = useState(user?.securityReserve || 0);
  const [activeShipmentsCount, setActiveShipmentsCount] = useState(user?.activeShipmentsCount || 0);
  const [withdrawableBalance, setWithdrawableBalance] = useState(
    user?.withdrawableBalance !== undefined && user?.withdrawableBalance !== null && user?.withdrawableBalance > 0
      ? user.withdrawableBalance
      : (isSupplier ? (user?.cashbackBalance || null) : initialBuyerBal)
  );
  const [pendingConfirmationBalance, setPendingConfirmationBalance] = useState(user?.pendingConfirmationBalance || 0);
  const [totalWalletBalance, setTotalWalletBalance] = useState(
    user?.totalWalletBalance !== undefined && user?.totalWalletBalance !== null && user?.totalWalletBalance > 0
      ? user.totalWalletBalance
      : (isSupplier ? null : initialBuyerBal)
  );
  const [confirmationPipeline, setConfirmationPipeline] = useState([]);
  const [rewardHistory, setRewardHistory] = useState([]);
  const [historyFilter, setHistoryFilter] = useState('ALL'); // 'ALL' | 'EARNED' | 'WITHDRAWN'
  const [gatewayQuota, setGatewayQuota] = useState({
    currentMonthVolume: 0,
    threshold: 2000000,
    isOverThreshold: false,
    remainingBeforeFee: 2000000,
    feeRate: 0.02,
    monthName: new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' })
  });
  
  // Withdrawal Modal State
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawMethod, setWithdrawMethod] = useState('UPI'); // 'UPI' or 'BANK'
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawUpiId, setWithdrawUpiId] = useState(user?.bankDetails?.upiId || '');
  const [withdrawAccountHolder, setWithdrawAccountHolder] = useState(user?.bankDetails?.accountHolderName || user?.fullName || '');
  const [withdrawAccountNumber, setWithdrawAccountNumber] = useState(user?.bankDetails?.accountNumber || '');
  const [withdrawIfsc, setWithdrawIfsc] = useState(user?.bankDetails?.ifscCode || '');
  const [withdrawBankName, setWithdrawBankName] = useState(user?.bankDetails?.bankName || '');
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [withdrawError, setWithdrawError] = useState('');
  const [withdrawSuccess, setWithdrawSuccess] = useState('');
  const [useCustomDestination, setUseCustomDestination] = useState(false);

  // OTP Verification States
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpMethod, setOtpMethod] = useState('phone'); // 'phone' | 'email'
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpDebug, setOtpDebug] = useState('');
  const [timer, setTimer] = useState(30);

  // Track previous role so we know when a role switch happens
  const prevRoleRef = React.useRef(isSupplier ? 'Supplier' : 'Receiver');

  useEffect(() => {
    let isSubscribed = true;
    const currentRole = isSupplier ? 'Supplier' : 'Receiver';
    const didRoleChange = prevRoleRef.current !== currentRole;
    prevRoleRef.current = currentRole;

    // On role switch: immediately reset all balance state to what the user
    // prop already carries (the cached role snapshot). This eliminates the
    // 1-2s flash of stale previous-role balances.
    let syncTimer;
    if (didRoleChange && user) {
      const isSuppRole = currentRole === 'Supplier';
      const initialCashback = user.cashbackBalance !== undefined ? Number(user.cashbackBalance) : 0;
      const initialBuyerRoleBal = parseFloat(((Number(user.walletBalance) || 0) + initialCashback).toFixed(2));
      syncTimer = setTimeout(() => {
        setCashbackBalance(initialCashback);
        setWithdrawableBalance(isSuppRole ? (user.withdrawableBalance !== undefined ? Number(user.withdrawableBalance) : null) : initialBuyerRoleBal);
        setPendingConfirmationBalance(isSuppRole ? (user.pendingConfirmationBalance !== undefined ? Number(user.pendingConfirmationBalance) : 0) : 0);
        setTotalWalletBalance(isSuppRole ? (user.totalWalletBalance !== undefined ? Number(user.totalWalletBalance) : null) : initialBuyerRoleBal);
        setSecurityReserve(isSuppRole ? (Number(user.securityReserve) || 0) : 0);
        setActiveShipmentsCount(isSuppRole ? (Number(user.activeShipmentsCount) || 0) : 0);
        
        try {
          const cachedShipments = localStorage.getItem('securekaro_dashboard_shipments_' + currentRole);
          if (cachedShipments) {
            setShipments(JSON.parse(cachedShipments));
          } else {
            setShipments([]);
          }
        } catch (_) {
          setShipments([]);
        }
        setWalletTransactions([]);
        setConfirmationPipeline([]);
      }, 0);
    }

    const loadAllWalletData = async () => {
      try {
        await Promise.allSettled([
          fetchShipments(),
          fetchRewardWallet(),
          fetchWalletBalance(),
          fetchWalletTransactions(),
          isSupplier ? fetchGatewayQuota() : Promise.resolve()
        ]);
      } finally {
        if (isSubscribed) {
          setIsWalletLoading(false);
        }
      }
    };

    loadAllWalletData();

    return () => {
      isSubscribed = false;
      if (syncTimer) clearTimeout(syncTimer);
    };
  }, [user?._id, user?.role, isSupplier]);

  const fetchWalletTransactions = async () => {
    try {
      const res = await walletAPI.getTransactions({ limit: 50 });
      if (res.data && res.data.transactions) {
        setWalletTransactions(res.data.transactions);
      }
    } catch (e) {
      console.warn('Failed to fetch wallet transactions:', e);
    }
  };

  const fetchGatewayQuota = async () => {
    try {
      const res = await shipmentAPI.getGatewayFeeStatus();
      if (res.data) setGatewayQuota(res.data);
    } catch (_e) {}
  };

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      setBankDetails({
        accountHolderName: user?.bankDetails?.accountHolderName || user?.fullName || '',
        accountNumber: user?.bankDetails?.accountNumber || '',
        ifscCode: user?.bankDetails?.ifscCode || '',
        bankName: user?.bankDetails?.bankName || '',
        upiId: user?.bankDetails?.upiId || ''
      });
      // Sync all balance fields from user prop — this fires when the background
      // switchRole response arrives with the definitive synced user, making
      // numbers update instantly without waiting for fetchRewardWallet().
      if (isSupplier) {
        if (user.cashbackBalance !== undefined) {
          setCashbackBalance(Number(user.cashbackBalance));
        }
        if (user.withdrawableBalance !== undefined) {
          setWithdrawableBalance(Number(user.withdrawableBalance));
        }
        if (user.pendingConfirmationBalance !== undefined) {
          setPendingConfirmationBalance(Number(user.pendingConfirmationBalance));
        }
        if (user.totalWalletBalance !== undefined) {
          setTotalWalletBalance(Number(user.totalWalletBalance));
        }
      } else {
        const buyerTotal = parseFloat(((Number(user.walletBalance) || 0) + (Number(user.cashbackBalance) || 0)).toFixed(2));
        setCashbackBalance(Number(user.cashbackBalance || 0));
        setWithdrawableBalance(buyerTotal);
        setTotalWalletBalance(buyerTotal);
        setPendingConfirmationBalance(0);
        setSecurityReserve(0);
        setActiveShipmentsCount(0);
      }
      if (user.bankDetails?.upiId) {
        setWithdrawUpiId(user.bankDetails.upiId);
      }
      if (user.bankDetails?.accountHolderName) {
        setWithdrawAccountHolder(user.bankDetails.accountHolderName);
      }
      if (user.bankDetails?.accountNumber) {
        setWithdrawAccountNumber(user.bankDetails.accountNumber);
      }
      if (user.bankDetails?.ifscCode) {
        setWithdrawIfsc(user.bankDetails.ifscCode);
      }
      if (user.bankDetails?.bankName) {
        setWithdrawBankName(user.bankDetails.bankName);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [user]);

  const fetchShipments = async () => {
    try {
      const targetRole = isSupplier ? 'Supplier' : 'Receiver';
      const res = await shipmentAPI.getShipments(targetRole);
      if (Array.isArray(res.data)) {
        setShipments(res.data);
        try {
          localStorage.setItem('securekaro_dashboard_shipments_' + targetRole, JSON.stringify(res.data));
        } catch (_) {}
      }
    } catch (_e) {}
  };

  const fetchWalletBalance = async () => {
    try {
      const res = await walletAPI.getBalance();
      if (res.data) {
        if (isSupplier) {
          if (res.data.securityReserve !== undefined) {
            setSecurityReserve(Number(res.data.securityReserve));
          }
          if (res.data.activeShipmentsCount !== undefined) {
            setActiveShipmentsCount(Number(res.data.activeShipmentsCount));
          }
          if (res.data.withdrawableBalance !== undefined) {
            setWithdrawableBalance(Number(res.data.withdrawableBalance));
          }
          if (res.data.totalWalletBalance !== undefined) {
            setTotalWalletBalance(Number(res.data.totalWalletBalance));
          }
          if (res.data.cashbackBalance !== undefined) {
            setCashbackBalance(Number(res.data.cashbackBalance));
          }
          const nextDailyCashback = res.data.sellerWallet?.dailyCashback || res.data.dailyCashback || null;
          if (nextDailyCashback) {
            setDailyCashback(nextDailyCashback);
          }
          if (onUpdateUser && res.data.walletBalance !== undefined) {
            const syncedUser = {
              ...user,
              walletBalance: res.data.walletBalance,
              totalWalletBalance: res.data.totalWalletBalance,
              withdrawableBalance: res.data.withdrawableBalance,
              securityReserve: res.data.securityReserve,
              activeShipmentsCount: res.data.activeShipmentsCount,
              cashbackBalance: res.data.cashbackBalance,
              ...(nextDailyCashback ? { dailyCashback: nextDailyCashback } : {})
            };
            onUpdateUser(syncedUser);
            try {
              const cached = JSON.parse(localStorage.getItem('securekaro_user') || '{}');
              localStorage.setItem('securekaro_user', JSON.stringify({ ...cached, ...syncedUser }));
            } catch (_) {}
          }
        } else {
          // Buyer: strictly use buyerWallet numbers (walletBalance + cashback)
          const buyerBal = res.data.buyerWallet?.withdrawableBalance !== undefined
            ? Number(res.data.buyerWallet.withdrawableBalance)
            : parseFloat(((Number(res.data.walletBalance) || 0) + (Number(res.data.cashbackBalance) || 0)).toFixed(2));
          const buyerWalletBal = res.data.buyerWallet?.walletBalance !== undefined
            ? Number(res.data.buyerWallet.walletBalance)
            : (Number(res.data.walletBalance) || 0);
          const buyerCashback = res.data.buyerWallet?.cashbackBalance !== undefined
            ? Number(res.data.buyerWallet.cashbackBalance)
            : (Number(res.data.cashbackBalance) || 0);
          setSecurityReserve(0);
          setActiveShipmentsCount(0);
          setWithdrawableBalance(buyerBal);
          setTotalWalletBalance(buyerBal);
          setCashbackBalance(buyerCashback);
          if (onUpdateUser) {
            const syncedUser = {
              ...user,
              walletBalance: buyerWalletBal,
              totalWalletBalance: buyerBal,
              withdrawableBalance: buyerBal,
              securityReserve: 0,
              activeShipmentsCount: 0,
              cashbackBalance: buyerCashback
            };
            onUpdateUser(syncedUser);
            try {
              const cached = JSON.parse(localStorage.getItem('securekaro_user') || '{}');
              localStorage.setItem('securekaro_user', JSON.stringify({ ...cached, ...syncedUser }));
            } catch (_) {}
          }
        }
      }
    } catch (e) {
      console.warn('Failed to fetch wallet balance:', e);
    }
  };

  // Authoritative pipeline and rewards ledger history only;
  // Wallet balances are owned strictly by fetchWalletBalance to eliminate race conditions.
  const fetchRewardWallet = async () => {
    try {
      const res = await rewardAPI.getRewardWallet();
      if (res.data) {
        setPendingConfirmationBalance(res.data.pendingConfirmationBalance || 0);
        setConfirmationPipeline(res.data.confirmationPipeline || []);
        setRewardHistory(res.data.history || []);
      }
    } catch (_e) {}
  };

  const activePipelineItems = confirmationPipeline || [];

  const supplierDirectWallet = Math.max(0, Number(user?.walletBalance) || 0);

  // Authoritative balance from backend (no rogue client-side guesswork)
  const displayPendingConfirmation = Number(pendingConfirmationBalance) || 0;
  const buyerLiveBalance = parseFloat(((Number(user?.walletBalance) || 0) + (Number(cashbackBalance || user?.cashbackBalance) || 0)).toFixed(2));
  const displayWithdrawable = isSupplier
    ? (withdrawableBalance !== undefined && withdrawableBalance !== null
        ? Number(withdrawableBalance)
        : (user?.withdrawableBalance !== undefined && user?.withdrawableBalance !== null
            ? Number(user.withdrawableBalance)
            : Math.max(0, ((Number(cashbackBalance) || 0) + supplierDirectWallet) - (securityReserve || 0))))
    : (withdrawableBalance !== undefined && withdrawableBalance !== null && withdrawableBalance > 0
        ? Number(withdrawableBalance)
        : buyerLiveBalance);

  const displayUnwithdrawable = displayPendingConfirmation;
  const displayTotalWallet = isSupplier
    ? (totalWalletBalance !== undefined && totalWalletBalance !== null
        ? Number(totalWalletBalance)
        : (user?.totalWalletBalance !== undefined && user?.totalWalletBalance !== null
            ? Number(user.totalWalletBalance)
            : (displayWithdrawable + displayUnwithdrawable)))
    : displayWithdrawable;

  const activePipelineBalance = shipments
    .filter(s => s.status === 'Awaiting Payment' || s.status === 'Pending Pickup' || s.status === 'In Transit')
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  const totalReleasedPayouts = shipments
    .filter(s => s.status === 'Released')
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  const pendingReleaseAmount = shipments
    .filter(s => s.status === 'Delivered' || s.status === 'Out for Delivery')
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  useEffect(() => {
    let interval = null;
    if (showOtpModal && timer > 0) {
      interval = setInterval(() => setTimer(t => t - 1), 1000);
    } else if (timer === 0) {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [showOtpModal, timer]);

  const handleCopy = (text, fieldName) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleSendWalletOtp = async (methodToUse = otpMethod) => {
    setOtpInput('');
    setOtpError('');
    setTimer(30);

    try {
      if (methodToUse === 'phone') {
        const targetPhone = user?.phone || '';
        if (targetPhone) {
          await authAPI.sendOtp(targetPhone, isSupplier ? 'Supplier' : 'Receiver');
        }
      } else {
        const targetEmail = user?.email || '';
        if (targetEmail) {
          await authAPI.sendEmailOtp(targetEmail, isSupplier ? 'Supplier' : 'Receiver');
        }
      }
    } catch (e) {
      setOtpError(e.response?.data?.error || 'Failed to deliver OTP code.');
    }
  };

  const handleStartEditWithOtp = async () => {
    if (editing) {
      setEditing(false);
      return;
    }
    setShowOtpModal(true);
    const initialMethod = user?.phone ? 'phone' : 'email';
    setOtpMethod(initialMethod);
    await handleSendWalletOtp(initialMethod);
  };

  const handleResendOtp = async () => {
    await handleSendWalletOtp(otpMethod);
  };

  const handleVerifyOtp = async (otpOverride) => {
    const code = (otpOverride || otpInput || '').trim();
    if (!code || code.length < 6) {
      if (!otpOverride) setOtpError('Please enter a valid 6-digit OTP code.');
      return;
    }

    try {
      if (otpMethod === 'phone') {
        await authAPI.verifyOtp(user?.phone, code, isSupplier ? 'Supplier' : 'Receiver');
      } else {
        await authAPI.verifyEmailOtp(user?.email, code, isSupplier ? 'Supplier' : 'Receiver');
      }
      setOtpVerified(true);
      setEditing(true);
      setShowOtpModal(false);
    } catch (err) {
      setOtpError(err.response?.data?.error || 'Invalid or expired OTP code.');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await profileAPI.updateProfile({ bankDetails });
      alert('Bank account & payout details successfully saved!');
      if (onUpdateUser) onUpdateUser(res.data);
      setEditing(false);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update bank details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const savedUpi = (bankDetails?.upiId || user?.bankDetails?.upiId || '').trim();
  const hasSavedUpi = Boolean(savedUpi);
  const savedAcc = (bankDetails?.accountNumber || user?.bankDetails?.accountNumber || '').trim();
  const hasSavedBank = Boolean(savedAcc);
  const savedIfsc = (bankDetails?.ifscCode || user?.bankDetails?.ifscCode || '').trim();
  const savedHolder = (bankDetails?.accountHolderName || user?.bankDetails?.accountHolderName || user?.fullName || '').trim();
  const savedBankName = (bankDetails?.bankName || user?.bankDetails?.bankName || '').trim();

  const openWithdrawModal = () => {
    // If saved details exist, automatically select and populate the saved method
    if (hasSavedUpi) {
      setWithdrawMethod('UPI');
      setWithdrawUpiId(savedUpi);
    } else if (hasSavedBank) {
      setWithdrawMethod('BANK');
      setWithdrawAccountNumber(savedAcc);
      setWithdrawIfsc(savedIfsc);
      setWithdrawAccountHolder(savedHolder);
      setWithdrawBankName(savedBankName);
    } else {
      setWithdrawMethod('UPI');
    }

    if (savedUpi) setWithdrawUpiId(savedUpi);
    if (savedAcc) {
      setWithdrawAccountNumber(savedAcc);
      setWithdrawIfsc(savedIfsc);
      setWithdrawAccountHolder(savedHolder);
      setWithdrawBankName(savedBankName);
    }

    setUseCustomDestination(false);
    setWithdrawError('');
    setWithdrawSuccess('');
    setShowWithdrawModal(true);
  };

  const handleWithdrawSubmit = async (e) => {
    e.preventDefault();
    setWithdrawError('');
    setWithdrawSuccess('');

    const amtVal = validateAmount(withdrawAmount, { min: 1, balance: displayWithdrawable });
    if (!amtVal.isValid) {
      setWithdrawError(amtVal.error);
      return;
    }
    const amt = amtVal.value;

    const effectiveUpi = (withdrawUpiId || savedUpi || '').trim();
    if (withdrawMethod === 'UPI') {
      const upiVal = validateUpi(effectiveUpi);
      if (!upiVal.isValid) {
        setWithdrawError(`UPI Error: ${upiVal.error}`);
        return;
      }
    }

    const effectiveAcc = sanitizeBankAcc(withdrawAccountNumber || savedAcc || '');
    const effectiveIfsc = sanitizeIfsc(withdrawIfsc || savedIfsc || '');
    const effectiveHolder = (withdrawAccountHolder || savedHolder || user?.fullName || '').trim();
    const effectiveBankName = (withdrawBankName || savedBankName || '').trim();

    if (withdrawMethod === 'BANK') {
      if (!effectiveHolder || effectiveHolder.length < 2) {
        setWithdrawError('Please enter a valid Account Holder Name');
        return;
      }
      const accVal = validateBankAcc(effectiveAcc);
      if (!accVal.isValid) {
        setWithdrawError(`Bank Account Error: ${accVal.error}`);
        return;
      }
      const ifscVal = validateIfsc(effectiveIfsc);
      if (!ifscVal.isValid) {
        setWithdrawError(`IFSC Error: ${ifscVal.error}`);
        return;
      }
    }

    // ── Fee Preview ──────────────────────────────────────────────────────────
    // Buyer cashback: < ₹100 → ₹3 fee | Seller wallet: < ₹2,000 → ₹2 fee
    const buyerFee  = !isSupplier && amt < 100  ? 3 : 0;
    const sellerFee = isSupplier  && amt < 2000 ? 2 : 0;
    const fee = isSupplier ? sellerFee : buyerFee;
    const netTransfer = parseFloat((amt - fee).toFixed(2));
    // ─────────────────────────────────────────────────────────────────────────

    setWithdrawLoading(true);
    try {
      const payload = {
        amount: amt,
        upiId: withdrawMethod === 'UPI' ? effectiveUpi : undefined,
        accountHolderName: withdrawMethod === 'BANK' ? effectiveHolder : undefined,
        accountNumber: withdrawMethod === 'BANK' ? effectiveAcc : undefined,
        ifscCode: withdrawMethod === 'BANK' ? effectiveIfsc : undefined,
        bankName: withdrawMethod === 'BANK' ? effectiveBankName : undefined,
      };

      let res;
      if (isSupplier) {
        res = await walletAPI.withdrawSeller(payload);
      } else {
        res = await walletAPI.withdrawBuyer(payload);
      }

      // Update local balances
      if (isSupplier) {
        if (res.data.walletBalance !== undefined) {
          if (onUpdateUser) onUpdateUser({ ...user, walletBalance: res.data.walletBalance });
        }
      } else {
        const newCashback = res.data.cashbackBalance !== undefined ? res.data.cashbackBalance : (cashbackBalance - amt);
        const newWallet = res.data.walletBalance !== undefined ? res.data.walletBalance : (user?.walletBalance || 0);
        const newWithdrawable = res.data.withdrawableBalance !== undefined ? res.data.withdrawableBalance : (newCashback + newWallet);
        setCashbackBalance(newCashback);
        setWithdrawableBalance(newWithdrawable);
        if (onUpdateUser) {
          onUpdateUser({ 
            ...user, 
            cashbackBalance: newCashback,
            walletBalance: newWallet,
            withdrawableBalance: newWithdrawable
          });
        }
      }

      const methodLabel = withdrawMethod === 'UPI' ? `UPI (${effectiveUpi})` : `Bank Account ending in ${effectiveAcc.slice(-4)}`;
      const feeNote = fee > 0 ? ` (₹${fee} processing fee deducted)` : '';
      setWithdrawSuccess(res.data?.message || `✅ ₹${netTransfer.toFixed(2)} will be transferred to your ${methodLabel}${feeNote}`);
      setWithdrawAmount('');
      fetchRewardWallet();
      fetchWalletTransactions();

      setTimeout(() => {
        setShowWithdrawModal(false);
        setWithdrawSuccess('');
      }, 3000);
    } catch (err) {
      setWithdrawError(err.response?.data?.error || err.message || 'Withdrawal request failed');
    } finally {
      setWithdrawLoading(false);
    }
  };

  const [walletFilter, setWalletFilter] = useState('ALL'); // 'ALL' | 'CREDIT' | 'DEBIT'

  const filteredWalletTransactions = walletTransactions.filter(tx => {
    if (walletFilter === 'CREDIT') return tx.type === 'credit';
    if (walletFilter === 'DEBIT') return tx.type === 'debit';
    return true;
  });

  const filteredHistory = rewardHistory.filter(item => {
    if (historyFilter === 'EARNED') return item.type === 'CASHBACK_EARNED';
    if (historyFilter === 'WITHDRAWN') return item.type === 'WITHDRAWAL';
    return true;
  });

  return (
    <div className="p-3 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6 sm:space-y-8 select-none">
      {/* Clean Header */}
      <div className="mask-rise">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          {isSupplier ? 'Supplier Wallet & Payouts' : 'Buyer Order Wallet'}
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {isSupplier 
            ? 'Track cleared parcel payouts, active orders, and withdraw anytime to your UPI or Bank account!'
            : 'Track your purchases, monitor active order balances, and view your complete order spending history.'
          }
        </p>
      </div>

      {/* Balance Grid Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {isSupplier ? (
          <>
            {/* Supplier Card 1: Main Unified Wallet Card */}
            <div className="sm:col-span-2 lg:col-span-2 bg-gradient-to-br from-[#1E3A6E] via-[#1A459C] to-[#1E56E3] text-white p-4 sm:p-6 md:p-7 rounded-2xl sm:rounded-3xl shadow-xl shadow-blue-900/20 border border-blue-400/20 relative overflow-hidden flex flex-col justify-between group hover:shadow-2xl hover:shadow-blue-900/30 transition mask-rise mask-rise-delay-1">
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition pointer-events-none">
                <Wallet className="w-32 h-32 text-white" />
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/20">
                      <Wallet className="w-4 h-4 text-amber-300" />
                    </div>
                    <div>
                      <span className="text-xs font-black uppercase tracking-wider text-blue-100 block">
                        Wallet
                      </span>
                    </div>
                  </div>
                  <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Active Account</span>
                  </span>
                </div>

                <div className="mb-4">
                  <h2 className="text-3xl md:text-4xl font-black text-white tracking-tight flex items-baseline gap-1 font-mono">
                      <AnimatedBalance value={displayTotalWallet} decimals={2} showDecimalsSplit decimalClassName="text-sm font-normal text-blue-200" />
                    </h2>
                  <p className="text-xs text-blue-200 mt-1 font-medium">
                    Total balance across cleared payouts and ongoing pipeline
                  </p>
                </div>

                {/* Breakdown: Withdrawable, Security Reserve & Unwithdrawable */}
                <div className={`bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 grid grid-cols-1 ${isSupplier && securityReserve > 0 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-4`}>
                  {/* Withdrawable Amount */}
                  <div className="space-y-1 sm:border-r sm:border-white/15 sm:pr-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5 uppercase tracking-wide">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        <span>Withdrawable</span>
                      </span>
                    </div>
                    <div className="text-xl md:text-2xl font-black text-white font-mono tracking-tight">
                        <AnimatedBalance value={displayWithdrawable} decimals={0} />
                    </div>
                    <p className="text-[10px] text-blue-200/90 leading-tight">
                      Available now for instant UPI or Bank (IMPS) withdrawal
                    </p>
                  </div>

                  {/* Dynamic Security Reserve Buffer */}
                  {isSupplier && securityReserve > 0 && (
                    <div className="space-y-1 sm:border-r sm:border-white/15 sm:pr-4">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5 uppercase tracking-wide">
                          <ShieldCheck className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                          <span>Security Reserve</span>
                        </span>
                      </div>
                      <div className="text-xl md:text-2xl font-black text-white font-mono tracking-tight">
                          <AnimatedBalance value={securityReserve} decimals={0} />
                      </div>
                      <p className="text-[10px] text-blue-200/90 leading-tight">
                        {activeShipmentsCount} active parcel{activeShipmentsCount === 1 ? '' : 's'} (₹100/shipment, max ₹1,000)
                      </p>
                    </div>
                  )}

                  {/* Unwithdrawable Cashback Rewards */}
                  <div className="space-y-1 sm:pl-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5 uppercase tracking-wide">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>Cashback Earned</span>
                      </span>
                    </div>
                    <div className="text-xl md:text-2xl font-black text-white font-mono tracking-tight">
                        <AnimatedBalance value={displayUnwithdrawable} decimals={0} />
                    </div>
                    <p className="text-[10px] text-blue-200/90 leading-tight">
                      {isSupplier && dailyCashback
                        ? `Next order (#${dailyCashback.nextOrderNumber} today): ₹${dailyCashback.nextOrderCashback} • Floor ₹${dailyCashback.floorAmount ?? 3} (resets midnight IST)`
                        : `Bonus rewards earned (${activePipelineItems.length} reward${activePipelineItems.length === 1 ? '' : 's'})`}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-white/15 mt-4 flex items-center justify-between gap-3 flex-wrap">
                <span className="text-[11px] text-blue-200 font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-300" />
                  <span>100% Protected Delivery &amp; Payouts</span>
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRechargeModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition border border-white/20 backdrop-blur-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Recharge</span>
                  </button>

                  <button
                    type="button"
                    onClick={openWithdrawModal}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-blue-50 text-[#1E56E3] text-xs font-black transition shadow-md flex items-center gap-1 cursor-pointer"
                  >
                    <span>Withdraw</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Supplier Card 2: Money In Hold */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col justify-between hover:border-slate-300 transition mask-rise mask-rise-delay-2">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Money In Hold</span>
                  <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#1E56E3] flex items-center justify-center font-bold">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                </div>

                <h2 className="text-3xl font-black text-slate-900 tracking-tight">
                    <AnimatedBalance value={activePipelineBalance} decimals={0} />
                  </h2>
                <p className="text-[11px] text-slate-500 mt-1 font-medium">Held safely across {shipments.filter(s => s.status === 'Awaiting Payment' || s.status === 'Pending Pickup' || s.status === 'In Transit').length} in-delivery orders</p>
              </div>

              <div className="pt-4 border-t border-slate-100 mt-4 flex items-center gap-1.5 text-[11px] text-[#1E56E3] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>100% Protected Delivery Vault</span>
              </div>
            </div>

            {/* Supplier Card 3: Released Payouts */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col justify-between hover:border-slate-300 transition mask-rise mask-rise-delay-3">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Released Payouts</span>
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                    <IndianRupee className="w-4 h-4" />
                  </div>
                </div>

                <h2 className="text-3xl font-black text-slate-900 tracking-tight">
                    <AnimatedBalance value={totalReleasedPayouts} decimals={0} />
                  </h2>
                <p className="text-[11px] text-slate-500 mt-1 font-medium">
                  {shipments.filter(s => s.status === 'Released').length} payouts cleared to bank
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 mt-4 flex items-center gap-1.5 text-[11px] text-emerald-600 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Direct Bank Disbursal</span>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Receiver Card 1: Order Balance */}
            <div className="bg-gradient-to-br from-[#1E3A6E] via-[#1A459C] to-[#1E56E3] text-white p-6 rounded-3xl shadow-xl shadow-blue-900/20 border border-blue-400/20 relative overflow-hidden flex flex-col justify-between group hover:shadow-2xl hover:shadow-blue-900/30 transition mask-rise mask-rise-delay-1">
              <div className="absolute top-0 right-0 p-4 opacity-15 group-hover:opacity-25 transition">
                <ShieldCheck className="w-24 h-24 text-white" />
              </div>

              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[11px] font-black text-blue-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-blue-300" />
                    <span>Order Balance</span>
                  </span>
                  <span className="bg-white/15 text-white border border-white/20 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                    Protected
                  </span>
                </div>

                <h2 className="text-3xl font-black text-white tracking-tight flex items-baseline gap-1">
                    <AnimatedBalance value={displayWithdrawable} decimals={2} showDecimalsSplit decimalClassName="text-xs font-normal text-blue-300" />
                  </h2>
                <p className="text-[11px] text-blue-200 mt-1 font-medium">
                  Your delivery-protected purchase balance
                </p>
              </div>

              <div className="pt-5 flex items-center justify-between border-t border-white/15 mt-4">
                <span className="text-[10px] text-blue-300 font-bold">
                  SecureKaro Delivery Protection
                </span>
                <button
                  type="button"
                  onClick={openWithdrawModal}
                  className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-blue-50 text-[#1E56E3] text-xs font-black transition shadow-md flex items-center gap-1 cursor-pointer"
                >
                  <span>Withdraw</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Receiver Card 2: Active Order Funds */}
            <div className="bg-gradient-to-br from-[#1E56E3] to-[#1442B5] text-white p-6 rounded-3xl shadow-lg shadow-blue-500/20 border border-blue-400/30 relative overflow-hidden flex flex-col justify-between mask-rise mask-rise-delay-2">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[11px] font-black text-blue-200 uppercase tracking-wider">Active Orders</span>
                  <Wallet className="w-4 h-4 text-blue-200" />
                </div>

                <h2 className="text-3xl font-black text-white tracking-tight">
                    <AnimatedBalance value={activePipelineBalance} decimals={0} />
                  </h2>
                <p className="text-[11px] text-blue-100 mt-1 font-medium">Locked in {shipments.filter(s => s.status === 'Awaiting Payment' || s.status === 'Pending Pickup' || s.status === 'In Transit').length} active orders</p>
              </div>

              <div className="pt-4 border-t border-blue-400/30 mt-4 flex items-center gap-1.5 text-[11px] text-blue-100 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-200 shrink-0" />
                <span>100% Protected Delivery Vault</span>
              </div>
            </div>

            {/* Receiver Card 3: Total Purchased */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col justify-between hover:border-slate-300 transition mask-rise mask-rise-delay-3">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Total Purchased</span>
                  <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#1E56E3] flex items-center justify-center font-bold">
                    <IndianRupee className="w-4 h-4" />
                  </div>
                </div>

                <h2 className="text-3xl font-black text-slate-900 tracking-tight">
                    <AnimatedBalance value={totalReleasedPayouts} decimals={0} />
                  </h2>
                <p className="text-[11px] text-slate-500 mt-1 font-medium">
                  {shipments.filter(s => s.status === 'Released').length} completed order{shipments.filter(s => s.status === 'Released').length === 1 ? '' : 's'}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 mt-4 flex items-center gap-1.5 text-[11px] text-[#1E56E3] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Payment Released to Seller</span>
              </div>
            </div>

            {/* Receiver Card 4: Pending Release */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col justify-between hover:border-slate-300 transition mask-rise mask-rise-delay-4">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Pending Release</span>
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                </div>

                <h2 className="text-3xl font-black text-slate-900 tracking-tight">
                    <AnimatedBalance value={pendingReleaseAmount} decimals={0} />
                  </h2>
                <p className="text-[11px] text-slate-500 mt-1 font-medium">
                  {shipments.filter(s => s.status === 'Delivered' || s.status === 'Out for Delivery').length} awaiting delivery sign-off
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 mt-4 flex items-center gap-1.5 text-[11px] text-amber-600 font-semibold">
                <Lock className="w-3.5 h-3.5" />
                <span>Buyer Delivery Sign-Off</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* COURIER DUES WARNING (ONLY SHOWN IF BALANCE IS NEGATIVE) */}
      {isSupplier && (Number(user?.walletBalance) || 0) < 0 && (
        <div className="p-6 md:p-7 rounded-3xl border shadow-sm relative overflow-hidden transition bg-gradient-to-br from-rose-50/90 via-white to-rose-50/60 border-rose-300 shadow-rose-500/5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-bold shrink-0 shadow-md ${
                (Number(user?.walletBalance) || 0) < 0
                  ? 'bg-rose-600 text-white shadow-rose-600/30'
                  : 'bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-blue-600/25'
              }`}>
                <Wallet className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-black text-slate-900 tracking-tight">
                    Seller Shipping Wallet
                  </h3>
                  <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                    (Number(user?.walletBalance) || 0) < 0
                      ? 'bg-rose-100 text-rose-800 border-rose-300 animate-pulse'
                      : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  }`}>
                    {(Number(user?.walletBalance) || 0) < 0 ? '⚠ Courier Dues Active' : 'Active Balance'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 max-w-xl leading-relaxed">
                  {(Number(user?.walletBalance) || 0) < 0 ? (
                    <span className="text-rose-700 font-medium">
                      Your balance is negative due to previous courier freight or COD charges. <strong>Cash on Delivery (COD) and Offline Paid shipments are suspended</strong> until outstanding dues are cleared.
                    </span>
                  ) : (
                    <span>
                      Funds in this wallet are used for forward freight deductions, COD handling fees, and courier security. A healthy balance ensures instant AWB generation for COD &amp; Offline shipments.
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 shrink-0 bg-white/90 backdrop-blur-sm p-4 rounded-2xl border border-slate-200/80">
              <div className="text-right sm:text-left pr-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  Current Balance
                </span>
                <span className={`text-2xl font-black font-mono ${
                  (Number(user?.walletBalance) || 0) < 0 ? 'text-rose-600' : 'text-slate-900'
                }`}>
                  <AnimatedBalance value={Number(user?.walletBalance) || 0} decimals={2} />
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowRechargeModal(true)}
                className={`px-5 py-3 rounded-xl font-black text-xs shadow-md transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer shrink-0 ${
                  (Number(user?.walletBalance) || 0) < 0
                    ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/30'
                    : 'bg-[#1E56E3] hover:bg-[#1649CC] text-white shadow-blue-600/20'
                }`}
              >
                <Zap className="w-4 h-4 text-amber-300" />
                <span>
                  {(Number(user?.walletBalance) || 0) < 0 ? 'Clear Dues & Recharge' : 'Recharge Wallet'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}



      {/* Direct Payout Bank & UPI Account Details Card */}
      <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center font-bold">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-slate-900 text-base">Registered Payout Bank & UPI Account</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">Optional</span>
              </div>
              <p className="text-xs text-slate-500">Optional: Saved details auto-fill withdrawal destinations so you don't need to re-enter UPI or Bank details each time.</p>
            </div>
          </div>

          <button
            onClick={handleStartEditWithOtp}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700 transition flex items-center justify-center gap-1.5 self-start sm:self-auto"
          >
            {editing ? <Edit className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-[#1E56E3]" />}
            <span>{editing ? 'Cancel' : ((bankDetails.accountNumber || bankDetails.upiId) ? 'Edit Payout Details (OTP Required)' : '+ Add Payout Details')}</span>
          </button>
        </div>

        {!editing ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 relative group">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Account Holder</span>
              <span className="text-sm font-bold text-slate-900 block truncate">
                {bankDetails.accountHolderName || <span className="text-slate-400 font-semibold text-xs">Not Configured</span>}
              </span>
              {bankDetails.accountHolderName && (
                <button 
                  onClick={() => handleCopy(bankDetails.accountHolderName, 'holder')}
                  className="absolute top-3 right-3 text-slate-400 hover:text-slate-700 transition"
                >
                  {copiedField === 'holder' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 relative group">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Account Number</span>
              <span className="text-sm font-bold text-slate-900 block">
                {bankDetails.accountNumber ? `•••• •••• ${bankDetails.accountNumber.slice(-4)}` : <span className="text-slate-400 font-semibold text-xs">Not Configured</span>}
              </span>
              {bankDetails.accountNumber && (
                <button 
                  onClick={() => handleCopy(bankDetails.accountNumber, 'acc')}
                  className="absolute top-3 right-3 text-slate-400 hover:text-slate-700 transition"
                >
                  {copiedField === 'acc' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 relative group">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1">IFSC Code</span>
              <span className="text-sm font-bold text-slate-900 block">
                {bankDetails.ifscCode ? bankDetails.ifscCode : <span className="text-slate-400 font-semibold text-xs">Not Configured</span>}
              </span>
              {bankDetails.ifscCode && (
                <button 
                  onClick={() => handleCopy(bankDetails.ifscCode, 'ifsc')}
                  className="absolute top-3 right-3 text-slate-400 hover:text-slate-700 transition"
                >
                  {copiedField === 'ifsc' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 relative group">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Bank Name / UPI ID</span>
              <span className="text-sm font-bold text-slate-900 block truncate">
                {bankDetails.bankName ? bankDetails.bankName : (bankDetails.upiId ? 'UPI Direct Payout' : <span className="text-slate-400 font-semibold text-xs">Not Configured</span>)}
              </span>
              {bankDetails.upiId ? (
                <span className="text-xs font-bold text-emerald-600 block mt-0.5">{bankDetails.upiId}</span>
              ) : (
                <span className="text-[11px] text-slate-400 block mt-0.5">UPI ID Not Set</span>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Account Holder Name (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Account Holder Name"
                value={bankDetails.accountHolderName}
                onChange={(e) => setBankDetails({ ...bankDetails, accountHolderName: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Account Number (Optional)</label>
              <input
                type="text"
                placeholder="e.g. 987654321098"
                value={bankDetails.accountNumber}
                onChange={(e) => setBankDetails({ ...bankDetails, accountNumber: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">IFSC Code (Optional)</label>
              <input
                type="text"
                placeholder="e.g. HDFC0001234"
                value={bankDetails.ifscCode}
                onChange={(e) => setBankDetails({ ...bankDetails, ifscCode: e.target.value.toUpperCase() })}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-blue-500 uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">UPI ID (Optional)</label>
              <input
                type="text"
                placeholder="e.g. user@okaxis or 9876543210@paytm"
                value={bankDetails.upiId}
                onChange={(e) => setBankDetails({ ...bankDetails, upiId: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-2 pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="py-2.5 px-6 bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold rounded-xl shadow-md transition"
              >
                {loading ? 'Saving...' : 'Save Payout Details'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* REWARD & WALLET TRANSACTIONS HISTORY */}
      <div className="bg-white p-3.5 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm space-y-4 sm:space-y-6">
        {/* Dual Ledger Tab Switcher for Buyers (Suppliers use unified Wallet History) */}
        {!isSupplier && (
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setActiveLedgerTab('WALLET')}
              className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer shrink-0 whitespace-nowrap ${
                activeLedgerTab === 'WALLET'
                  ? 'bg-[#1E56E3] text-white shadow-md shadow-blue-500/25'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Wallet History ({walletTransactions.length})</span>
            </button>
            <button
              onClick={() => setActiveLedgerTab('REWARDS')}
              className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 cursor-pointer shrink-0 whitespace-nowrap ${
                activeLedgerTab === 'REWARDS'
                  ? 'bg-[#1E56E3] text-white shadow-md shadow-blue-500/25'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <Gift className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Cashback & Rewards ({rewardHistory.length})</span>
            </button>
          </div>
        )}

        {/* 1. WALLET TRANSACTIONS LEDGER VIEW */}
        {activeLedgerTab === 'WALLET' || isSupplier ? (
          <div className="space-y-3 sm:space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                  Wallet History
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-500 hidden sm:block">
                  {isSupplier
                    ? 'Real-time record of all top-ups, courier freight deductions, and COD balance settlements.'
                    : 'Real-time record of all top-ups, refunds, order releases, and UPI withdrawals.'}
                </p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
                {/* Filter Pills */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl sm:rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setWalletFilter('ALL')}
                    className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                      walletFilter === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    All ({walletTransactions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setWalletFilter('CREDIT')}
                    className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                      walletFilter === 'CREDIT' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Added (+₹)
                  </button>
                  <button
                    type="button"
                    onClick={() => setWalletFilter('DEBIT')}
                    className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                      walletFilter === 'DEBIT' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Deducted (-₹)
                  </button>
                </div>

                {isSupplier && (
                  <button
                    type="button"
                    onClick={() => setShowRechargeModal(true)}
                    className="px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1E56E3] font-black text-[11px] sm:text-xs border border-blue-200 flex items-center gap-1.5 cursor-pointer transition shrink-0 whitespace-nowrap"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>+ Recharge</span>
                  </button>
                )}
              </div>
            </div>

            {isWalletLoading ? (
              <div className="space-y-3 py-2">
                <ShipmentRowSkeleton />
                <ShipmentRowSkeleton />
                <ShipmentRowSkeleton />
              </div>
            ) : filteredWalletTransactions.length === 0 ? (
              <div className="py-12 text-center space-y-3 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center mx-auto">
                  <Wallet className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">No transactions match this filter</p>
                  <p className="text-xs text-slate-400 mt-1">
                    {isSupplier ? 'Top up your wallet, receive refunds, or withdraw funds to view automatic ledger entries.' : 'Receive refunds, cashback, or withdraw funds to view automatic ledger entries.'}
                  </p>
                </div>
                {isSupplier ? (
                  <button
                    type="button"
                    onClick={() => setShowRechargeModal(true)}
                    className="px-4 py-2 rounded-xl bg-[#1E56E3] text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Recharge Now</span>
                  </button>
                ) : (Number(user?.walletBalance) || 0) > 0 ? (
                  <button
                    type="button"
                    onClick={openWithdrawModal}
                    className="px-4 py-2 rounded-xl bg-[#1E56E3] text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>Withdraw Funds</span>
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredWalletTransactions.map((tx) => {
                  const desc = tx.description || '';
                  const isCredit = tx.type === 'credit';
                  
                  // Extract shipment ID if present
                  const shipmentMatch = desc.match(/(SPL-[A-Z0-9]+-[A-Z0-9]+)/i);
                  const shipmentId = shipmentMatch ? shipmentMatch[1] : null;

                  // Extract fee breakdown if present, e.g. "(Delivery: ₹44.94 + COD Handling: ₹40)"
                  const breakdownMatch = desc.match(/\((.*?)\)/);
                  const breakdown = breakdownMatch ? breakdownMatch[1] : null;

                  let title = isCredit ? 'Wallet Credit' : 'Wallet Debit';
                  const lowerDesc = desc.toLowerCase();
                  const lowerSource = (tx.source || '').toLowerCase();

                  if (lowerDesc.includes('cod upfront') || lowerSource.includes('cod_fee')) {
                    title = 'COD Booking Fee';
                  } else if (lowerDesc.includes('refund') || lowerSource.includes('refund')) {
                    title = 'Cancellation Refund';
                  } else if (lowerDesc.includes('prepaid courier') || lowerDesc.includes('courier freight') || lowerSource.includes('freight')) {
                    title = 'Courier Delivery Fee';
                  } else if (lowerDesc.includes('cashback') || lowerSource.includes('cashback')) {
                    title = 'Booking Cashback';
                  } else if (lowerDesc.includes('recharge') || lowerDesc.includes('top-up') || lowerSource.includes('recharge')) {
                    title = 'Wallet Top-up';
                  } else if (lowerDesc.includes('withdraw') || lowerSource.includes('withdraw')) {
                    title = 'Bank Withdrawal';
                  } else if (desc) {
                    title = desc.replace(/\(.*?\)/g, '').replace(/for shipment\s+SPL-[A-Z0-9-]+/i, '').replace(/courier & upfront charges/i, '').trim() || (isCredit ? 'Credit' : 'Debit');
                  }

                  const txDate = new Date(tx.createdAt);
                  const formattedDate = txDate.toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  });
                  const formattedTime = txDate.toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true
                  });

                  return (
                    <div key={tx._id} className="py-3 sm:py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 px-2 sm:px-3 rounded-xl transition border-b border-slate-100/80 last:border-b-0">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                          isCredit
                            ? 'bg-emerald-50 text-emerald-600 border-emerald-100/80'
                            : 'bg-rose-50 text-rose-600 border-rose-100/80'
                        }`}>
                          {isCredit ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-slate-800 text-xs sm:text-sm leading-tight">
                              {title}
                            </span>
                            {shipmentId && (
                              <span className="font-mono text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200/90 px-2 py-0.5 rounded-md shadow-2xs">
                                {shipmentId}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 mt-0.5 flex-wrap">
                            <span>{formattedDate}, {formattedTime}</span>
                            {tx.gatewayPaymentId && (
                              <span className="text-slate-400">
                                • Ref: <span className="font-mono text-slate-500">{tx.gatewayPaymentId.slice(-8)}</span>
                              </span>
                            )}
                            <span className="text-slate-500 font-medium">
                              • Bal: ₹{Number(tx.balanceAfter || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            {breakdown && (
                              <span className="text-slate-400 hidden lg:inline">
                                • {breakdown}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 pl-2">
                        <span className={`font-bold font-mono text-xs sm:text-sm md:text-base block whitespace-nowrap ${
                          isCredit ? 'text-emerald-600' : 'text-rose-600'
                        }`}>
                          {isCredit ? '+' : '-'}₹{Number(tx.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        {tx.status && tx.status.toLowerCase() !== 'success' && (
                          <span className="inline-block text-[9px] font-bold uppercase text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded mt-0.5">
                            {tx.status}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* 2. REWARD / ORDER TRANSACTIONS VIEW */
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    Orders & Payout History
                  </h3>
                  <p className="text-xs text-slate-500">
                    History of all order receipts, buyer rewards, and withdrawals.
                  </p>
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-2xl self-start sm:self-auto">
                <button
                  onClick={() => setHistoryFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                    historyFilter === 'ALL' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  All ({rewardHistory.length})
                </button>
                <button
                  onClick={() => setHistoryFilter('EARNED')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                    historyFilter === 'EARNED' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {isSupplier ? 'Earned (+₹)' : 'Credited (+₹)'}
                </button>
                <button
                  onClick={() => setHistoryFilter('WITHDRAWN')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                    historyFilter === 'WITHDRAWN' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {isSupplier ? 'Withdrawn (-₹)' : 'Released (-₹)'}
                </button>
              </div>
            </div>

            {isWalletLoading ? (
              <div className="space-y-3 py-2">
                <ShipmentRowSkeleton />
                <ShipmentRowSkeleton />
                <ShipmentRowSkeleton />
              </div>
            ) : filteredHistory.length === 0 ? (
              <div className="py-12 text-center space-y-3 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <Gift className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">No transactions match this filter.</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Completed deliveries and payouts will appear here once orders are fulfilled.
                  </p>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredHistory.map((item) => {
                  const isCashback = item.type === 'CASHBACK_EARNED';
                  const itemDate = new Date(item.createdAt);
                  const formattedDate = itemDate.toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  });
                  const formattedTime = itemDate.toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true
                  });

                  return (
                    <div key={item._id} className="py-3 sm:py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 px-2 sm:px-3 rounded-xl transition border-b border-slate-100/80 last:border-b-0">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                          isCashback 
                            ? 'bg-emerald-50 text-emerald-600 border-emerald-100/80' 
                            : 'bg-rose-50 text-rose-600 border-rose-100/80'
                        }`}>
                          {isCashback ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-slate-800 text-xs sm:text-sm leading-tight">
                              {item.description || (isCashback ? 'Cashback Reward' : 'Payout Transfer')}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${
                              isCashback 
                                ? 'bg-emerald-50 text-emerald-700' 
                                : 'bg-blue-50 text-blue-700'
                            }`}>
                              {isCashback ? 'Credited' : `Disbursed (${item.payoutMethod || 'UPI'})`}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            <span>{formattedDate}, {formattedTime}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 pl-2">
                        <span className={`font-bold font-mono text-xs sm:text-sm md:text-base block whitespace-nowrap ${
                          isCashback ? 'text-emerald-600' : 'text-rose-600'
                        }`}>
                          {isCashback ? '+' : '-'}₹{Number(item.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        {item.status && item.status.toLowerCase() !== 'success' && (
                          <span className="inline-block text-[9px] font-bold uppercase text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded mt-0.5">
                            {item.status}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* WITHDRAW CASH REWARD / YIELD MODAL */}
      {showWithdrawModal && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 select-none animate-in fade-in duration-200"
          onClick={() => setShowWithdrawModal(false)}
        >
          <div 
            className="bg-white rounded-t-[28px] sm:rounded-3xl max-w-lg w-full max-h-[92dvh] sm:max-h-[88vh] flex flex-col border border-slate-100 shadow-2xl animate-in slide-in-from-bottom-6 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200 relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 md:p-6 pb-4 border-b border-slate-100 relative shrink-0 flex items-start justify-between gap-3 bg-white">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold shadow-md shadow-blue-500/25 shrink-0">
                  <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-slate-900 text-base sm:text-lg tracking-tight">
                      {isSupplier ? 'Withdraw Payout Balance' : 'Withdraw Wallet Balance'}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                      Instant 24×7
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">
                    {isSupplier 
                      ? 'Transfer cleared seller payouts directly to UPI or Bank' 
                      : 'Transfer your cleared balance directly to UPI or Bank'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowWithdrawModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form id="withdraw-form" onSubmit={handleWithdrawSubmit} className="p-5 md:p-6 overflow-y-auto flex-1 space-y-4">
              {withdrawSuccess && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs font-extrabold flex items-center gap-2.5 animate-in fade-in duration-200 shadow-xs">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>{withdrawSuccess}</span>
                </div>
              )}

              {withdrawError && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2.5 animate-in fade-in duration-200 shadow-xs">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                  <span>{withdrawError}</span>
                </div>
              )}

              {/* Premium Hero Balance Card */}
              <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-950 text-white p-5 rounded-2xl border border-white/10 shadow-xl shadow-indigo-950/30 relative overflow-hidden space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    <span>Available Withdrawable Balance</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setWithdrawAmount(displayWithdrawable.toString())}
                    className="px-3 py-1 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 text-white font-extrabold text-[11px] transition shadow-xs border border-white/20 backdrop-blur-md cursor-pointer"
                  >
                    Withdraw All
                  </button>
                </div>
                
                <div className="text-3xl md:text-4xl font-black text-white font-mono tracking-tight flex items-baseline gap-1">
                  <span className="text-2xl text-indigo-300 font-sans font-bold">₹</span>
                  <span>{Number(displayWithdrawable).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-indigo-200/80 font-medium">
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Instant Disbursal (IMPS / UPI)</span>
                  </span>
                  {isSupplier && securityReserve > 0 && (
                    <span className="text-[10px] text-amber-300/90 font-semibold">
                      ₹{securityReserve.toLocaleString('en-IN')} reserve held
                    </span>
                  )}
                </div>
              </div>

              {/* Pending Balance Notice */}
              {isSupplier && displayPendingConfirmation > 0 && (
                <div className="p-3.5 rounded-2xl bg-teal-50/90 border border-teal-200/80 text-teal-950 text-xs font-semibold flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>
                    <strong>₹{displayPendingConfirmation.toLocaleString('en-IN')}</strong> is in 24h post-delivery clearance and unlocks automatically once the window closes.
                  </span>
                </div>
              )}

              {/* Destination Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">Select Withdrawal Destination</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setWithdrawMethod('UPI');
                      setUseCustomDestination(false);
                      if (hasSavedUpi) setWithdrawUpiId(savedUpi);
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                      withdrawMethod === 'UPI'
                        ? 'border-blue-600 bg-blue-50/80 text-blue-950 ring-2 ring-blue-500/20 shadow-xs'
                        : 'border-slate-200/90 bg-white hover:bg-slate-50 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                        withdrawMethod === 'UPI' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600'
                      }`}>
                        <QrCode className="w-4 h-4" />
                      </div>
                      {hasSavedUpi && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold border border-emerald-200">
                          Saved ✓
                        </span>
                      )}
                    </div>
                    <div className="font-extrabold text-xs text-slate-900">Instant UPI ID</div>
                    <div className="text-[10px] text-slate-500 mt-0.5 font-medium">GPay, PhonePe, Paytm</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWithdrawMethod('BANK');
                      setUseCustomDestination(false);
                      if (hasSavedBank) {
                        setWithdrawAccountNumber(savedAcc);
                        setWithdrawIfsc(savedIfsc);
                        setWithdrawAccountHolder(savedHolder);
                        setWithdrawBankName(savedBankName);
                      }
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative ${
                      withdrawMethod === 'BANK'
                        ? 'border-blue-600 bg-blue-50/80 text-blue-950 ring-2 ring-blue-500/20 shadow-xs'
                        : 'border-slate-200/90 bg-white hover:bg-slate-50 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                        withdrawMethod === 'BANK' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600'
                      }`}>
                        <Building className="w-4 h-4" />
                      </div>
                      {hasSavedBank && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold border border-emerald-200">
                          Saved ✓
                        </span>
                      )}
                    </div>
                    <div className="font-extrabold text-xs text-slate-900">Bank Transfer</div>
                    <div className="text-[10px] text-slate-500 mt-0.5 font-medium">24×7 Direct IMPS</div>
                  </button>
                </div>
              </div>

              {/* Amount Input */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">Enter Amount</label>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-slate-400">Available:</span>
                    <button
                      type="button"
                      onClick={() => setWithdrawAmount(displayWithdrawable.toString())}
                      className="font-extrabold text-emerald-600 hover:text-emerald-700 font-mono cursor-pointer"
                    >
                      ₹{Number(displayWithdrawable).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </button>
                  </div>
                </div>

                <div className="relative flex items-center">
                  <span className="absolute left-4 text-xl font-black text-slate-400 select-none pointer-events-none">₹</span>
                  <input
                    type="number"
                    min="1"
                    max={displayWithdrawable}
                    step="any"
                    required
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder="0.00"
                    className={`w-full pl-9 pr-20 py-3.5 border rounded-2xl text-xl font-black text-slate-900 font-mono transition outline-none ${
                      withdrawAmount && validateAmount(withdrawAmount, { min: 1, balance: displayWithdrawable }).isValid
                        ? 'bg-emerald-50/20 border-emerald-300 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10'
                        : withdrawAmount && !validateAmount(withdrawAmount, { min: 1, balance: displayWithdrawable }).isValid
                        ? 'bg-rose-50/30 border-rose-300 focus:bg-white focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10'
                        : 'bg-slate-50/80 border-slate-200 focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setWithdrawAmount(displayWithdrawable.toString())}
                    className="absolute right-3 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1E56E3] font-black text-xs transition cursor-pointer"
                  >
                    MAX
                  </button>
                </div>

                {/* Quick amount chips */}
                <div className="flex items-center gap-1.5 flex-wrap mt-2">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mr-1">Quick:</span>
                  {[50, 100, 200, 500, 1000].filter(amt => amt <= displayWithdrawable).map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setWithdrawAmount(amt.toString())}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-mono font-bold transition cursor-pointer"
                    >
                      ₹{amt}
                    </button>
                  ))}
                  {displayWithdrawable > 0 && (
                    <button
                      type="button"
                      onClick={() => setWithdrawAmount(displayWithdrawable.toString())}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1E56E3] border border-blue-200/80 text-[11px] font-mono font-bold transition cursor-pointer"
                    >
                      All (₹{Math.floor(displayWithdrawable)})
                    </button>
                  )}
                </div>

                {withdrawAmount && !validateAmount(withdrawAmount, { min: 1, balance: displayWithdrawable }).isValid && (
                  <p className="text-[11px] text-rose-600 font-bold mt-1.5 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{validateAmount(withdrawAmount, { min: 1, balance: displayWithdrawable }).error}</span>
                  </p>
                )}

                {isSupplier && securityReserve > 0 && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50/80 border border-amber-200/70 text-amber-900 text-[11px] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="leading-snug">
                      <strong>₹{securityReserve.toLocaleString('en-IN')}</strong> security reserve retained for {activeShipmentsCount} active parcel{activeShipmentsCount === 1 ? '' : 's'} (₹100/shipment, max ₹1,000).
                    </span>
                  </div>
                )}
              </div>

              {/* Dynamic Destination Form */}
              {withdrawMethod === 'UPI' ? (
                hasSavedUpi && !useCustomDestination ? (
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50/80 via-teal-50/40 to-blue-50/60 border border-emerald-200/80 shadow-xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        <span>Registered UPI ID (Auto-Filled)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setUseCustomDestination(true)}
                        className="text-[11px] font-bold text-[#1E56E3] hover:underline cursor-pointer"
                      >
                        Change UPI
                      </button>
                    </div>

                    <div className="flex items-center justify-between bg-white p-3.5 rounded-xl border border-emerald-100 shadow-2xs">
                      <div className="min-w-0 pr-2">
                        <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider">UPI VPA</span>
                        <span className="text-sm font-black font-mono text-slate-900 block mt-0.5 truncate">{withdrawUpiId || savedUpi}</span>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Verified
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Instant disbursal directly to your verified UPI ID via PhonePe / IMPS gateway.</span>
                    </p>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-slate-700">UPI VPA / ID</label>
                      {hasSavedUpi && (
                        <button
                          type="button"
                          onClick={() => {
                            setWithdrawUpiId(savedUpi);
                            setUseCustomDestination(false);
                          }}
                          className="text-[11px] font-bold text-[#1E56E3] hover:underline cursor-pointer"
                        >
                          ← Use Saved UPI ({savedUpi})
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="e.g. yourname@okaxis or 9876543210@paytm"
                      value={withdrawUpiId}
                      onChange={(e) => setWithdrawUpiId(e.target.value.trim())}
                      className={`w-full px-4 py-3 border rounded-xl text-xs font-mono font-bold text-slate-900 transition outline-none ${
                        withdrawUpiId && validateUpi(withdrawUpiId).isValid
                          ? 'bg-emerald-50/20 border-emerald-300 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10'
                          : withdrawUpiId && !validateUpi(withdrawUpiId).isValid
                          ? 'bg-rose-50/30 border-rose-300 focus:bg-white focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10'
                          : 'bg-slate-50/80 border-slate-200 focus:bg-white focus:border-[#1E56E3] focus:ring-4 focus:ring-blue-500/10'
                      }`}
                    />
                    {withdrawUpiId && (
                      <div className="mt-1 flex items-center justify-between text-[10px] font-mono">
                        {validateUpi(withdrawUpiId).isValid ? (
                          <span className="text-emerald-600 font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Valid UPI Address ✓</span>
                          </span>
                        ) : (
                          <span className="text-rose-500 font-semibold flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            <span>{validateUpi(withdrawUpiId).error}</span>
                          </span>
                        )}
                      </div>
                    )}
                    {/* Quick UPI Handle suggestions */}
                    <div className="flex gap-2 mt-2">
                      {['@okaxis', '@okicici', '@paytm', '@ybl', '@ibl'].map(handle => (
                        <button
                          key={handle}
                          type="button"
                          onClick={() => {
                            const base = withdrawUpiId.split('@')[0] || 'user';
                            setWithdrawUpiId(`${base}${handle}`);
                          }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-blue-50 hover:text-[#1E56E3] hover:border-blue-200 border border-slate-200/60 rounded-lg text-[10px] font-mono font-bold text-slate-600 transition cursor-pointer"
                        >
                          {handle}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5 font-medium">Instant 24/7 payout to Google Pay, PhonePe, Paytm, or BHIM.</p>
                  </div>
                )
              ) : (
                hasSavedBank && !useCustomDestination ? (
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50/80 via-teal-50/40 to-blue-50/60 border border-emerald-200/90 shadow-xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        <span>Registered Bank Account (Auto-Filled)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setUseCustomDestination(true)}
                        className="text-[11px] font-bold text-[#1E56E3] hover:underline cursor-pointer"
                      >
                        Change Bank
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 bg-white p-3.5 rounded-xl border border-emerald-100 shadow-2xs">
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider">Account Holder</span>
                        <span className="text-xs font-black text-slate-900 truncate block mt-0.5">{withdrawAccountHolder || savedHolder}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider">Bank Name</span>
                        <span className="text-xs font-black text-slate-900 truncate block mt-0.5">{withdrawBankName || savedBankName || 'Registered Bank'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider">Account Number</span>
                        <span className="text-xs font-black font-mono text-slate-900 block mt-0.5">
                          {(withdrawAccountNumber || savedAcc) ? `•••• •••• ${(withdrawAccountNumber || savedAcc).slice(-4)}` : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider">IFSC Code</span>
                        <span className="text-xs font-black font-mono text-slate-900 block mt-0.5">{withdrawIfsc || savedIfsc}</span>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Instant 24/7 direct IMPS disbursal to your registered bank account.</span>
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">Bank Transfer Details</span>
                      {hasSavedBank && (
                        <button
                          type="button"
                          onClick={() => {
                            setWithdrawAccountNumber(savedAcc);
                            setWithdrawIfsc(savedIfsc);
                            setWithdrawAccountHolder(savedHolder);
                            setWithdrawBankName(savedBankName);
                            setUseCustomDestination(false);
                          }}
                          className="text-[11px] font-bold text-[#1E56E3] hover:underline cursor-pointer"
                        >
                          ← Use Saved Bank
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Account Holder Name *</label>
                      <input
                        type="text"
                        required
                        value={withdrawAccountHolder}
                        onChange={(e) => setWithdrawAccountHolder(e.target.value)}
                        placeholder="e.g. Rahul Sharma"
                        className="w-full px-3.5 py-2.5 bg-slate-50/80 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-[#1E56E3] focus:ring-4 focus:ring-blue-500/10 outline-none transition"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Bank Name</label>
                        <input
                          type="text"
                          value={withdrawBankName}
                          onChange={(e) => setWithdrawBankName(e.target.value)}
                          placeholder="e.g. HDFC Bank"
                          className="w-full px-3.5 py-2.5 bg-slate-50/80 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-[#1E56E3] focus:ring-4 focus:ring-blue-500/10 outline-none transition"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Account Number *</label>
                        <input
                          type="text"
                          required
                          value={withdrawAccountNumber}
                          onChange={(e) => setWithdrawAccountNumber(sanitizeBankAcc(e.target.value))}
                          placeholder="e.g. 50100234567890"
                          className="w-full px-3.5 py-2.5 bg-slate-50/80 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:bg-white focus:border-[#1E56E3] focus:ring-4 focus:ring-blue-500/10 outline-none transition"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-bold text-slate-600">IFSC Code *</label>
                        {withdrawIfsc && (
                          <span className={`text-[10px] font-mono font-bold flex items-center gap-1 ${
                            validateIfsc(withdrawIfsc).isValid ? 'text-emerald-600' : 'text-slate-400'
                          }`}>
                            {validateIfsc(withdrawIfsc).isValid ? (
                              <>
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Valid IFSC ✓</span>
                              </>
                            ) : (
                              <span>{sanitizeIfsc(withdrawIfsc).length}/11</span>
                            )}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        required
                        maxLength={11}
                        value={withdrawIfsc}
                        onChange={(e) => setWithdrawIfsc(sanitizeIfsc(e.target.value))}
                        placeholder="e.g. HDFC0001234"
                        className={`w-full px-3.5 py-2.5 border rounded-xl text-xs font-mono font-bold text-slate-900 transition outline-none uppercase ${
                          withdrawIfsc && validateIfsc(withdrawIfsc).isValid
                            ? 'bg-emerald-50/20 border-emerald-300 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10'
                            : withdrawIfsc && sanitizeIfsc(withdrawIfsc).length === 11 && !validateIfsc(withdrawIfsc).isValid
                            ? 'bg-rose-50/30 border-rose-300 focus:bg-white focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10'
                            : 'bg-slate-50/80 border-slate-200 focus:bg-white focus:border-[#1E56E3] focus:ring-4 focus:ring-blue-500/10'
                        }`}
                      />
                    </div>
                  </div>
                )
              )}

              {/* Clean Receipt Breakdown */}
              {withdrawAmount && Number(withdrawAmount) > 0 && (() => {
                const amt = Number(withdrawAmount);
                const fee = isSupplier ? (amt < 2000 ? 2 : 0) : (amt < 100 ? 3 : 0);
                const net = parseFloat(Math.max(0, amt - fee).toFixed(2));
                return (
                  <div className="p-3.5 rounded-2xl bg-slate-50/90 border border-slate-200/90 space-y-2 text-xs">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Withdrawal Requested</span>
                      <span className="font-mono font-bold text-slate-900">₹{amt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Processing Gateway Fee</span>
                      <span className={fee > 0 ? "font-mono font-bold text-amber-700" : "font-mono font-bold text-emerald-600"}>
                        {fee > 0 ? `− ₹${fee.toFixed(2)}` : 'FREE (₹0.00)'}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm font-black">
                      <span className="text-slate-900">Net Disbursal to Account</span>
                      <span className="font-mono text-emerald-600 text-base">₹{net.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  </div>
                );
              })()}
            </form>

            {/* Pinned Sticky Footer */}
            <div className="p-4 md:p-5 bg-slate-50/90 border-t border-slate-100 flex flex-col gap-2.5 shrink-0">
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowWithdrawModal(false)}
                  className="w-1/3 py-3 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold text-xs hover:bg-slate-100 active:scale-95 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="withdraw-form"
                  disabled={withdrawLoading || displayWithdrawable <= 0 || !withdrawAmount || Number(withdrawAmount) <= 0 || !validateAmount(withdrawAmount, { min: 1, balance: displayWithdrawable }).isValid}
                  className="w-2/3 py-3.5 px-4 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs shadow-sm shadow-blue-600/20 active:scale-[0.98] transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {withdrawLoading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Zap className="w-4 h-4 fill-white" />
                      <span>
                        {withdrawAmount && Number(withdrawAmount) > 0 
                          ? `Confirm & Withdraw ₹${Number(withdrawAmount).toLocaleString('en-IN')}`
                          : 'Confirm Withdrawal'}
                      </span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>256-Bit Bank-Grade Encryption • Instant Gateway Disbursal</span>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* OTP SECURITY VERIFICATION MODAL */}
      {showOtpModal && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[110] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 select-none animate-in fade-in duration-200"
          onClick={() => setShowOtpModal(false)}
        >
          <div 
            className="bg-white p-6 sm:p-8 rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto border border-slate-100 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center mx-auto font-bold shadow-sm">
              <Lock className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-black text-slate-900 text-lg">OTP Security Verification</h3>
              <p className="text-xs text-slate-500">
                To edit your payout bank details, verify your identity via Mobile SMS or Email OTP.
              </p>
            </div>

            {/* CHANNEL TOGGLE TABS */}
            <div className="bg-slate-100 p-1 rounded-2xl flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setOtpMethod('phone');
                  handleSendWalletOtp('phone');
                }}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  otpMethod === 'phone'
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
                  setOtpMethod('email');
                  handleSendWalletOtp('email');
                }}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  otpMethod === 'email'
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
              <span className="font-bold text-slate-800">
                {otpMethod === 'phone' ? (user?.phone || 'Your Phone Number') : (user?.email || 'Your Email Address')}
              </span>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700 text-center">Enter 6-Digit OTP Code</label>
              <input
                type="text"
                maxLength="6"
                value={otpInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setOtpInput(val);
                  setOtpError('');
                  if (val.length === 6) {
                    handleVerifyOtp(val);
                  }
                }}
                placeholder="------"
                className="w-full text-center text-2xl font-mono font-extrabold tracking-widest px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:bg-white"
              />
              {otpError && <p className="text-xs text-rose-600 font-bold text-center">{otpError}</p>}
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
              <span>Resend OTP in: <span className="font-mono font-bold text-slate-900">{timer > 0 ? `${timer}s` : '0s'}</span></span>
              <button
                type="button"
                disabled={timer > 0}
                onClick={handleResendOtp}
                className={`font-bold ${timer > 0 ? 'text-slate-300 cursor-not-allowed' : 'text-[#1E56E3] hover:underline cursor-pointer'}`}
              >
                Resend OTP
              </button>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowOtpModal(false)}
                className="flex-1 py-3 px-4 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleVerifyOtp}
                className="flex-1 py-3 px-4 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs shadow-md shadow-blue-500/20 transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Verify & Unlock</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Seller Wallet Recharge Modal */}
      <RechargeModal
        isOpen={showRechargeModal}
        onClose={() => setShowRechargeModal(false)}
        currentBalance={user?.walletBalance || 0}
        onSuccess={(newBalance) => {
          if (onUpdateUser) {
            onUpdateUser({ ...user, walletBalance: newBalance });
          }
          fetchWalletTransactions();
          fetchRewardWallet();
          setShowRechargeModal(false);
        }}
      />
    </div>
  );
}
