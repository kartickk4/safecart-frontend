import { AnimatedBalance } from './AnimatedNumber';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  ArrowLeft, 
  ChevronDown, 
  ChevronUp, 
  ChevronRight, 
  Wallet, 
  CreditCard, 
  Zap, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  ShieldCheck,
  Check,
  Plus
} from 'lucide-react';
import { walletAPI } from '../services/api';
import { openCashfreeCheckout } from '../utils/cashfree';
import { useModalBackButton } from '../hooks/useModalBackButton';

/**
 * PaymentCheckoutModal
 * Matches the official "Make Payment" checkout screen with Cashfree PG gateway integration.
 * Triggered whenever the user finalizes the courier rate and needs to pay shipping charges.
 */
export default function PaymentCheckoutModal({
  isOpen,
  onClose,
  routeFrom = 'Origin',
  routeTo = 'Destination',
  amount = 0,
  walletBalance = 0,
  breakdown = null,
  courierName = 'Courier Partner',
  paymentMode = 'prepaid',
  isDeductFromSettlement = false,
  parcelWeight = 0.5,
  onPaymentSuccess,
  onUpdateUser,
  user
}) {
  useModalBackButton(isOpen, onClose, 'payment_checkout');
  const [liveWalletBalance, setLiveWalletBalance] = useState(null);
  const rawPayableAmount = parseFloat((Number(amount) || 0).toFixed(2));
  const isServerWelcomeEligible = user?.welcomeOffer?.eligible === true && !isDeductFromSettlement && rawPayableAmount > 0;
  const welcomeDiscount = isServerWelcomeEligible ? Math.min(Number(user?.welcomeOffer?.amount || 50), rawPayableAmount) : 0;
  const payableAmount = Math.max(0, parseFloat((rawPayableAmount - welcomeDiscount).toFixed(2)));
  const hasPropWallet = walletBalance !== undefined && walletBalance !== null && Number.isFinite(Number(walletBalance));
  const propWallet = hasPropWallet ? parseFloat(Number(walletBalance).toFixed(2)) : 0;
  const userWalletFallback = parseFloat((Number(user?.walletBalance ?? user?.totalWalletBalance ?? 0) || 0).toFixed(2));
  const currentWallet = liveWalletBalance !== null
    ? liveWalletBalance
    : (hasPropWallet ? propWallet : userWalletFallback);
  const hasSufficientWallet = payableAmount <= 0 || (currentWallet > 0 && currentWallet >= payableAmount);
  const isRawWalletInsufficient = currentWallet < rawPayableAmount && rawPayableAmount > 0;
  const shortfall = Math.max(0, parseFloat((payableAmount - currentWallet).toFixed(2)));
  const rechargeAmount = Math.max(200, shortfall > 0 ? shortfall : payableAmount);

  const [selectedMethod, setSelectedMethod] = useState(isDeductFromSettlement || hasSufficientWallet ? 'WALLET' : 'UPI');
  const [showReview, setShowReview] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [processingNote, setProcessingNote] = useState('');

  // Always fetch authoritative live wallet balance when checkout opens
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    walletAPI.getBalance()
      .then((res) => {
        if (!active || !res?.data) return;
        const serverBal = parseFloat(
          (Number(res.data.walletBalance ?? res.data.totalWalletBalance ?? 0) || 0).toFixed(2)
        );
        setLiveWalletBalance(serverBal);
        if (onUpdateUser && user && Number(user.walletBalance) !== serverBal) {
          onUpdateUser({ ...user, walletBalance: serverBal });
        }
      })
      .catch(() => {
        // Keep prop/user fallback if request fails
      });
    return () => { active = false; };
  }, [isOpen]);

  // Auto-select WALLET once live balance loads or when payable amount is ₹0.00
  useEffect(() => {
    if (!isOpen) return;
    if (isDeductFromSettlement || hasSufficientWallet) {
      setSelectedMethod('WALLET');
    }
  }, [isOpen, isDeductFromSettlement, hasSufficientWallet]);

  if (!isOpen) return null;

  // Format short codes for origin/destination if available (e.g., KDH ➔ BLH or 700001 ➔ 560001)
  const formatRouteLabel = (label) => {
    if (!label) return 'Hub';
    const clean = label.toString().trim();
    if (clean.length > 10) return clean.slice(0, 10).toUpperCase();
    return clean.toUpperCase();
  };

  const handlePay = async () => {
    setError('');

    // Case 0: COD Deduct from Settlement (₹0 upfront)
    if (isDeductFromSettlement) {
      setLoading(true);
      setProcessingNote('Booking shipment (shipping fees deducted from COD settlement)...');
      try {
        if (onPaymentSuccess) {
          await onPaymentSuccess({
            paidVia: 'DEDUCT_FROM_COD',
            amount: 0,
            paidUpfront: false
          });
        }
        onClose();
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Failed to book shipment.');
      } finally {
        setLoading(false);
        setProcessingNote('');
      }
      return;
    }

    // Case 1: Pay using sufficient Seller Wallet balance directly
    if (selectedMethod === 'WALLET') {
      if (!hasSufficientWallet) {
        // Fallback: switch to UPI Cashfree payment
        setSelectedMethod('UPI');
        return;
      }
      setLoading(true);
      setProcessingNote('Deducting shipping charge from your Seller Wallet...');
      try {
        if (onPaymentSuccess) {
          await onPaymentSuccess({
            paidVia: 'WALLET',
            amount: payableAmount,
            paidUpfront: true
          });
        }
        onClose();
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Failed to complete wallet payment.');
      } finally {
        setLoading(false);
        setProcessingNote('');
      }
      return;
    }

    // Case 2 & 3: Pay via UPI or Other Methods (Cashfree Payment Gateway)
    setLoading(true);
    setProcessingNote('Connecting to Cashfree Payment Gateway...');

    try {
      const paymentModeKey = selectedMethod === 'UPI' ? 'upi' : 'card';

      // 1. Create order on Cashfree gateway
      const orderRes = await walletAPI.createRechargeOrder({
        amount: rechargeAmount,
        paymentMethod: paymentModeKey,
        gatewayFee: 0,
        totalPayable: rechargeAmount
      });

      const orderData = orderRes.data;
      if (!orderData?.paymentSessionId) {
        throw new Error('Cashfree payment session could not be created. Please verify Cashfree API keys in backend settings.');
      }

      // 2. Open official Cashfree Checkout modal
      setProcessingNote('Opening Cashfree Checkout...');
      const cfResult = await openCashfreeCheckout({
        paymentSessionId: orderData.paymentSessionId,
        environment: orderData.cashfreeEnv || 'production'
      });

      if (cfResult?.error) {
        throw new Error(cfResult.error.message || 'Payment was cancelled or failed.');
      }

      // 3. Server-side verification with Cashfree PG
      setProcessingNote('Verifying payment with Cashfree...');
      const verifyRes = await walletAPI.verifyPayment({
        orderId: orderData.orderId,
        paymentId: cfResult?.paymentDetails?.paymentId || orderData.orderId,
        amount: rechargeAmount,
        fee: 0,
        totalPaid: rechargeAmount,
        gateway: 'cashfree',
        paymentMode: selectedMethod
      });

      if (verifyRes.data && verifyRes.data.success) {
        const updatedBal = Number(verifyRes.data.walletBalance);
        if (onUpdateUser && user) {
          onUpdateUser({ ...user, walletBalance: updatedBal });
        }

        setProcessingNote('Booking courier shipment with assigned AWB...');
        if (onPaymentSuccess) {
          await onPaymentSuccess({
            paidVia: 'CASHFREE_' + selectedMethod,
            amount: payableAmount,
            paidUpfront: true,
            txnId: verifyRes.data.transaction?.gatewayPaymentId || orderData.orderId,
            newWalletBalance: updatedBal
          });
        }
        onClose();
      } else {
        throw new Error(verifyRes.data?.error || 'Cashfree payment could not be verified.');
      }
    } catch (err) {
      console.error('Cashfree Checkout Error:', err);
      setError(err.response?.data?.error || err.response?.data?.message || err.message || 'Payment was cancelled or failed.');
    } finally {
      setLoading(false);
      setProcessingNote('');
    }
  };

  const modalContent = (
    <div className="fixed inset-0 z-[150] flex flex-col bg-slate-900/50 backdrop-blur-sm sm:items-center sm:justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div 
        className="w-full max-w-[440px] bg-white sm:rounded-2xl shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col h-[100dvh] sm:h-auto sm:max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean White Header matching Add Gems style */}
        <div className="bg-white px-5 py-4 border-b border-slate-100 flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-600 flex items-center justify-center transition cursor-pointer active:scale-95 shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 text-[#0B7A66] flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 truncate">
                {isDeductFromSettlement || (paymentMode === 'prepaid' && hasSufficientWallet)
                  ? 'Review Charges & Book'
                  : 'Complete Payment'}
              </h1>
              <span className="text-[11px] font-semibold bg-[#0B7A66] text-white px-2 py-0.5 rounded-full shrink-0">
                {paymentMode === 'cod' ? 'COD' : 'Prepaid'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {formatRouteLabel(routeFrom)} ➔ {formatRouteLabel(routeTo)} • {parcelWeight || 0.5} kg
            </p>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 bg-slate-50/40">
          {/* Summary of Charges Card */}
          <div className="bg-white rounded-xl p-4 border border-slate-200/90 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Summary of Charges
              </span>
              <button
                type="button"
                onClick={() => setShowReview(!showReview)}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{showReview ? 'Hide' : 'Details'}</span>
                {showReview ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {showReview && (
              <div className="pt-2 border-t border-slate-100 text-xs space-y-2 text-slate-600">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Courier Partner</span>
                  <span className="font-semibold text-slate-800">{courierName}</span>
                </div>
                {breakdown?.freight !== undefined && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Base Freight Charge</span>
                    <span className="tabular-nums font-medium text-slate-800">₹{Number(breakdown.freight).toFixed(2)}</span>
                  </div>
                )}
                {breakdown?.codFee !== undefined && Number(breakdown.codFee) > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">COD Collection Fee</span>
                    <span className="tabular-nums font-medium text-slate-800">₹{Number(breakdown.codFee).toFixed(2)}</span>
                  </div>
                )}
              </div>
            )}

            {isServerWelcomeEligible && welcomeDiscount > 0 && (
              <div className="flex justify-between items-center text-xs bg-emerald-50/80 text-emerald-800 px-3 py-1.5 rounded-lg border border-emerald-200/70">
                <span className="font-semibold">🎁 Welcome Offer (First 100 Users)</span>
                <span className="font-bold tabular-nums">-₹{welcomeDiscount.toFixed(2)}</span>
              </div>
            )}

            <div className="pt-2.5 border-t border-dashed border-slate-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">
                {isDeductFromSettlement ? 'Amount to Pay Now' : 'Total Shipping Fee'}
              </span>
              <span className="text-base font-bold text-slate-900 tabular-nums">
                {isDeductFromSettlement ? '₹0.00' : `₹${payableAmount.toFixed(2)}`}
              </span>
            </div>

            {isDeductFromSettlement && (
              <div className="flex justify-between items-center text-xs bg-emerald-50/80 text-emerald-800 px-3 py-1.5 rounded-lg border border-emerald-200/70">
                <span className="font-medium">Deducted from COD on delivery</span>
                <span className="font-semibold tabular-nums">₹{payableAmount.toFixed(2)}</span>
              </div>
            )}
          </div>

          {/* Payment Methods Container */}
          <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
            {/* OPTION 1: Seller Wallet */}
            <div 
              onClick={() => setSelectedMethod('WALLET')}
              className={`p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer transition ${
                selectedMethod === 'WALLET' ? 'bg-emerald-50/30' : 'hover:bg-slate-50/70'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-[#0B7A66] flex items-center justify-center shrink-0 border border-emerald-100">
                  <Wallet className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-500">
                    SecureKaro Wallet Balance
                  </div>
                  <div className="text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                    <AnimatedBalance value={currentWallet} decimals={2} />
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                {isDeductFromSettlement ? (
                  <span className="text-[11px] font-semibold text-[#0B7A66] bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    ₹0 Upfront ✓
                  </span>
                ) : !hasSufficientWallet ? (
                  <div>
                    <span className="text-[11px] font-semibold text-rose-600 block">
                      Insufficient Balance
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedMethod('UPI');
                      }}
                      className="text-xs font-semibold text-[#0B7A66] hover:underline flex items-center gap-0.5 justify-end mt-0.5 cursor-pointer"
                    >
                      <span>+ Add Money</span>
                    </button>
                    {isServerWelcomeEligible && (
                      <span className="mt-1 inline-block text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        First 100 Users: Add balance &amp; get ₹50 OFF!
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-end gap-1">
                    {isRawWalletInsufficient && isServerWelcomeEligible && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        First 100 Users: ₹50 OFF Applied!
                      </span>
                    )}
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      selectedMethod === 'WALLET' ? 'border-[#0B7A66] bg-[#0B7A66] text-white' : 'border-slate-300'
                    }`}>
                      {selectedMethod === 'WALLET' && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {!isDeductFromSettlement && (
              <>
                <div className="border-t border-dashed border-slate-200"></div>

                {/* OPTION 2: UPI (GPay, Paytm, BHIM) */}
                <div 
                  onClick={() => setSelectedMethod('UPI')}
                  className={`p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer transition ${
                    selectedMethod === 'UPI' ? 'bg-emerald-50/30' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center font-bold text-xs shrink-0 border border-purple-200/80">
                      <span>UPI</span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                        <span>UPI</span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        Google Pay, Paytm, BHIM, Cred &amp; UPI QR
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      selectedMethod === 'UPI' ? 'border-[#0B7A66] bg-[#0B7A66] text-white' : 'border-slate-300'
                    }`}>
                      {selectedMethod === 'UPI' && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </div>

                <div className="border-t border-dashed border-slate-200"></div>

                {/* OPTION 3: Other Payment Methods */}
                <div 
                  onClick={() => setSelectedMethod('OTHER')}
                  className={`p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer transition ${
                    selectedMethod === 'OTHER' ? 'bg-emerald-50/30' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 border border-slate-200">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-slate-800">
                        Other Payment Methods
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        Credit / Debit Cards, Net Banking via Cashfree
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      selectedMethod === 'OTHER' ? 'border-[#0B7A66] bg-[#0B7A66] text-white' : 'border-slate-300'
                    }`}>
                      {selectedMethod === 'OTHER' && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2 animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Trust Banner */}
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0B7A66] shrink-0" />
            <span>100% Secure Checkout powered by Cashfree</span>
          </div>
        </div>

        {/* Sticky Bottom Action Button */}
        <div className="p-4 sm:px-5 sm:py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] bg-white border-t border-slate-100 shrink-0 space-y-2">
          {processingNote && (
            <p className="text-center text-xs font-medium text-[#0B7A66] animate-pulse">
              {processingNote}
            </p>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handlePay}
            className="w-full py-3 sm:py-3.5 px-5 rounded-xl bg-[#0B7A66] hover:bg-[#096453] active:scale-[0.99] text-white font-semibold text-sm shadow-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>{isDeductFromSettlement || (paymentMode === 'prepaid' && hasSufficientWallet) ? 'Booking Shipment...' : 'Processing Payment...'}</span>
              </>
            ) : isDeductFromSettlement ? (
              <span>Book Shipment (Deduct from COD)</span>
            ) : selectedMethod === 'WALLET' ? (
              hasSufficientWallet ? (
                payableAmount <= 0 ? (
                  <span>Book Shipment (₹0.00 — Offer Applied)</span>
                ) : paymentMode === 'prepaid' ? (
                  <span>Book Shipment (₹{payableAmount.toFixed(2)} from Wallet)</span>
                ) : (
                  <span>Pay ₹{payableAmount.toFixed(2)} from Wallet &amp; Book</span>
                )
              ) : (
                <span>{rechargeAmount > payableAmount ? `Add ₹${rechargeAmount.toFixed(2)} & Book via Cashfree` : `Pay ₹${payableAmount.toFixed(2)} with Cashfree`}</span>
              )
            ) : selectedMethod === 'UPI' ? (
              <span>{!hasSufficientWallet && rechargeAmount > payableAmount ? `Add ₹${rechargeAmount.toFixed(2)} & Book via UPI (Cashfree)` : `Pay ₹${payableAmount.toFixed(2)} via UPI (Cashfree)`}</span>
            ) : (
              <span>Pay Using Other Methods</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
