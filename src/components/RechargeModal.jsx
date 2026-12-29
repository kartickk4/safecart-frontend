import { AnimatedBalance } from './AnimatedNumber';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Wallet, 
  CreditCard, 
  QrCode, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  ArrowRight, 
  Sparkles, 
  Lock,
  RefreshCw,
  Building2,
  Check,
  Zap,
  Info
} from 'lucide-react';
import { walletAPI } from '../services/api';
import { openCashfreeCheckout } from '../utils/cashfree';
import { validateAmount } from '../utils/validators';
import { useModalBackButton } from '../hooks/useModalBackButton';

const MIN_RECHARGE_AMOUNT = 200;

export default function RechargeModal({ isOpen, onClose, currentBalance = 0, initialAmount = null, onSuccess }) {
  useModalBackButton(isOpen, onClose, 'recharge');
  const currentNum = Number(currentBalance) || 0;
  const isNegative = currentNum < 0;
  const absDue = Math.abs(currentNum);

  // Suggested amounts
  const defaultAmount = initialAmount && Number(initialAmount) > 0 
    ? Math.max(MIN_RECHARGE_AMOUNT, Math.ceil(Number(initialAmount))) 
    : (isNegative ? Math.max(MIN_RECHARGE_AMOUNT, Math.ceil(absDue + 200)) : 500);
  const [amount, setAmount] = useState(defaultAmount.toString());
  const [paymentMode, setPaymentMode] = useState('UPI'); // 'UPI' | 'CARD' | 'NETBANKING'
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successData, setSuccessData] = useState(null);

  if (!isOpen) return null;

  const numAmount = parseFloat(amount) || 0;

  // Fee calculation: 1.9% for Card or Net Banking, 0% for UPI
  const isCardOrNetBanking = paymentMode === 'CARD' || paymentMode === 'NETBANKING';
  const feeRate = isCardOrNetBanking ? 0.019 : 0;
  const gatewayFee = isCardOrNetBanking ? parseFloat(((numAmount * 1.9) / 100).toFixed(2)) : 0;
  const totalPayable = parseFloat((numAmount + gatewayFee).toFixed(2));
  const projectedBalance = currentNum + numAmount;

  const handlePresetSelect = (val) => {
    setAmount(val.toString());
    setError('');
  };

  const handlePay = async (e) => {
    e.preventDefault();
    setError('');

    if (numAmount < MIN_RECHARGE_AMOUNT) {
      setError(`Minimum recharge amount is ₹${MIN_RECHARGE_AMOUNT}.`);
      return;
    }
    if (numAmount > 100000) {
      setError('Maximum single recharge is ₹1,00,000.');
      return;
    }

    setLoading(true);

    try {
      // 1. Create recharge order with fee breakdown
      const orderRes = await walletAPI.createRechargeOrder({
        amount: numAmount,
        paymentMethod: paymentMode.toLowerCase(),
        gatewayFee,
        totalPayable
      });

      const orderData = orderRes.data;
      if (!orderData?.paymentSessionId) {
        setError('Cashfree payment session could not be created. Please verify Cashfree API keys in backend settings.');
        return;
      }

      // 2. Open official Cashfree Checkout modal
      const cfResult = await openCashfreeCheckout({
        paymentSessionId: orderData.paymentSessionId,
        environment: orderData.cashfreeEnv || 'production'
      });

      if (cfResult?.error) {
        setError(cfResult.error.message || 'Payment was cancelled or failed.');
        return;
      }

      // 3. Server-side verification with Cashfree PG
      const verifyRes = await walletAPI.verifyPayment({
        orderId: orderData.orderId,
        paymentId: cfResult?.paymentDetails?.paymentId || orderData.orderId,
        amount: numAmount,
        fee: gatewayFee,
        totalPaid: totalPayable,
        gateway: 'cashfree',
        paymentMode: paymentMode
      });

      if (verifyRes.data && verifyRes.data.success) {
        setSuccessData({
          amount: numAmount,
          gatewayFee,
          totalPaid: totalPayable,
          paymentMode,
          newBalance: verifyRes.data.walletBalance,
          transactionId: verifyRes.data.transaction?.gatewayPaymentId || orderData.orderId,
          date: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
        });

        if (onSuccess) {
          onSuccess(verifyRes.data.walletBalance, numAmount);
        }
      } else {
        setError(verifyRes.data?.error || 'Payment verification failed. Please try again.');
      }
    } catch (err) {
      console.error('Recharge Error:', err);
      const exactError =
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        'Failed to process payment. Please check your connection.';
      setError(exactError);
    } finally {
      setLoading(false);
    }
  };

  return typeof document !== 'undefined' ? createPortal(
    <div 
      className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-200 select-none"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[30px] max-w-md w-full overflow-hidden shadow-[0_24px_70px_-16px_rgba(15,23,42,0.45)] ring-1 ring-slate-900/10 max-h-[92vh] flex flex-col animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — shrink-0 prevents vertical squishing/clipping */}
        <div className="shrink-0 bg-gradient-to-br from-[#0F172A] via-[#13224A] to-[#1E56E3] text-white p-5 relative overflow-hidden">
          <div className="pointer-events-none absolute -top-12 -right-12 w-40 h-40 rounded-full bg-sky-400/20 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 -left-10 w-32 h-32 rounded-full bg-emerald-400/15 blur-2xl" />

          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-[18px] bg-white p-1 shadow-lg shadow-slate-950/30 ring-2 ring-white/25 shrink-0 flex items-center justify-center overflow-hidden">
                <img
                  src="/logo.jpg"
                  alt="SecureKaro"
                  className="w-full h-full object-cover rounded-[13px]"
                />
              </div>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Instant Credit
                </span>
                <h3 className="text-[19px] font-extrabold tracking-tight text-white leading-tight mt-1">
                  Recharge Seller Wallet
                </h3>
                <p className="text-[11.5px] text-blue-100/80 mt-0.5 leading-snug">
                  SecureKaro • COD &amp; Prepaid shipping balance
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="w-9 h-9 -mr-1 -mt-0.5 flex items-center justify-center text-slate-200 hover:text-white rounded-full bg-white/10 hover:bg-white/20 transition-[transform,background-color] duration-150 active:scale-90 shrink-0 cursor-pointer"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>

          {/* Current Balance Ribbon */}
          <div className={`relative mt-4 px-4 py-3 rounded-[20px] border flex items-center justify-between backdrop-blur-md ${
            isNegative
              ? 'bg-rose-500/20 border-rose-400/40 text-rose-100'
              : 'bg-white/12 border-white/20 text-slate-100'
          }`}>
            <div className="flex items-center gap-2 text-xs">
              {isNegative ? (
                <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              )}
              <span className="font-semibold text-white/90">
                {isNegative ? 'Outstanding Dues' : 'Active Balance'}
              </span>
            </div>
            <span className={`text-base font-black tracking-tight tabular-nums ${isNegative ? 'text-rose-200' : 'text-emerald-300'}`}>
              <AnimatedBalance value={currentNum} decimals={2} />
            </span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="min-h-0 flex-1 p-5 overflow-y-auto overscroll-contain bg-[#F7F9FC] space-y-4">
          {successData ? (
            /* Professional Receipt / Success State */
            <div className="text-center py-4 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner ring-8 ring-emerald-50">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div>
                <h4 className="text-2xl font-black text-slate-900 tracking-tight">Recharge Successful!</h4>
                <p className="text-xs text-slate-500 mt-1">
                  ₹{successData.amount.toFixed(2)} has been credited instantly to your seller shipping wallet balance.
                </p>
              </div>

              {/* Receipt Summary Card */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/90 text-left space-y-2.5 text-xs shadow-xs">
                <div className="flex justify-between items-center text-slate-600">
                  <span>Credited to Wallet</span>
                  <span className="font-extrabold text-slate-900 text-sm">₹{successData.amount.toFixed(2)}</span>
                </div>
                {successData.gatewayFee > 0 && (
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Payment Gateway Fee (1.9%)</span>
                    <span className="font-bold text-amber-700">₹{successData.gatewayFee.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-slate-600">
                  <span>Total Amount Paid</span>
                  <span className="font-black text-blue-700 text-sm">₹{successData.totalPaid.toFixed(2)}</span>
                </div>
                <div className="border-t border-slate-200/80 pt-2 flex justify-between items-center text-slate-600">
                  <span>New Active Balance</span>
                  <span className="font-black text-emerald-600 text-base">₹{successData.newBalance.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-slate-500 pt-1 text-[11px]">
                  <span>Payment Reference</span>
                  <span className="font-mono text-slate-800 font-medium">{successData.transactionId}</span>
                </div>
                <div className="flex justify-between items-center text-slate-500 text-[11px]">
                  <span>Status</span>
                  <span className="font-bold text-emerald-600 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Settled Instantly
                  </span>
                </div>
              </div>

              {isNegative && successData.newBalance >= 0 && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 text-xs font-semibold text-left">
                  🎉 Courier dues cleared! COD and Offline shipment bookings are now fully unlocked.
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="w-full py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-sm shadow-md transition cursor-pointer"
              >
                Done &amp; Continue
              </button>
            </div>
          ) : (
            /* Recharge Form */
            <form onSubmit={handlePay} className="space-y-5">
              {/* If Negative: Dues Clearing Presets */}
              {isNegative && (
                <div className="bg-amber-50/80 border border-amber-200/90 rounded-2xl p-3.5">
                  <div className="text-xs font-black text-amber-900 mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Quick Recovery Recommendations:</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handlePresetSelect(Math.ceil(absDue))}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition text-left flex flex-col ${
                        numAmount === Math.ceil(absDue)
                          ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                          : 'bg-white text-slate-800 border-amber-300 hover:bg-amber-100/50'
                      }`}
                    >
                      <span>Clear Exact Dues</span>
                      <span className="text-sm font-black mt-0.5">₹{Math.ceil(absDue)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePresetSelect(Math.ceil(absDue + 500))}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition text-left flex flex-col ${
                        numAmount === Math.ceil(absDue + 500)
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-white text-blue-900 border-blue-300 hover:bg-blue-50'
                      }`}
                    >
                      <span className="flex items-center justify-between">
                        <span>Clear + ₹500 Topup</span>
                        <span className="text-[9px] bg-blue-100 text-blue-800 px-1 rounded font-black">Best</span>
                      </span>
                      <span className="text-sm font-black mt-0.5">₹{Math.ceil(absDue + 500)}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Amount Card (One UI surface) */}
              <div className="bg-white rounded-[24px] p-4 border border-slate-200/75 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.08)]">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Recharge Amount
                  </label>
                  {amount && (
                    <span className={`text-[11px] font-semibold inline-flex items-center gap-1 ${
                      validateAmount(amount, { min: MIN_RECHARGE_AMOUNT, max: 100000 }).isValid ? 'text-emerald-600' : 'text-rose-500'
                    }`}>
                      {validateAmount(amount, { min: MIN_RECHARGE_AMOUNT, max: 100000 }).isValid ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Ready</span>
                        </>
                      ) : (
                        <span>{validateAmount(amount, { min: MIN_RECHARGE_AMOUNT, max: 100000 }).error}</span>
                      )}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-extrabold text-xl">
                    ₹
                  </span>
                  <input
                    type="number"
                    min={MIN_RECHARGE_AMOUNT}
                    max="100000"
                    step="1"
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      setError('');
                    }}
                    placeholder="Min ₹200"
                    className={`w-full pl-9 pr-4 py-3 rounded-[18px] bg-[#F4F7FC] border font-black text-2xl text-slate-900 tabular-nums outline-none transition-[border-color,box-shadow,background-color] duration-200 ${
                      amount && !validateAmount(amount, { min: MIN_RECHARGE_AMOUNT, max: 100000 }).isValid
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15 bg-rose-50/30'
                        : 'border-slate-200/80 focus:bg-white focus:border-[#1E56E3] focus:ring-4 focus:ring-[#1E56E3]/15'
                    }`}
                  />
                </div>

                {/* Standard Preset Pill Buttons */}
                <div className="grid grid-cols-4 gap-2 mt-3">
                  {[200, 500, 1000, 2000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handlePresetSelect(preset)}
                      className={`py-2 rounded-full text-xs font-bold tabular-nums transition-[transform,background-color,color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.94] cursor-pointer ${
                        numAmount === preset
                          ? 'bg-[#1E56E3] text-white shadow-sm shadow-[#1E56E3]/30 border border-[#1E56E3]'
                          : 'bg-[#F4F7FC] text-slate-700 border border-slate-200/70 hover:bg-slate-100'
                      }`}
                    >
                      +₹{preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment Mode Selector (Unified One UI Squircle Cards) */}
              <div className="bg-white rounded-[24px] p-4 border border-slate-200/75 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.08)] space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Payment Method
                  </label>
                  <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                    paymentMode === 'UPI'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}>
                    {paymentMode === 'UPI' ? 'Zero fee' : '1.9% fee'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'UPI', label: 'UPI Instant', badge: '0% Fee', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80', Icon: QrCode },
                    { id: 'CARD', label: 'Debit / Card', badge: '+1.9%', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200/80', Icon: CreditCard },
                    { id: 'NETBANKING', label: 'Net Banking', badge: '+1.9%', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200/80', Icon: Building2 }
                  ].map(({ id, label, badge, badgeClass, Icon }) => {
                    const active = paymentMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPaymentMode(id)}
                        className={`p-3 rounded-[20px] border text-center flex flex-col items-center gap-1.5 cursor-pointer transition-[transform,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.95] ${
                          active
                            ? 'border-[#1E56E3] bg-[#1E56E3]/[0.06] text-[#0F172A] shadow-sm shadow-[#1E56E3]/15 ring-1 ring-[#1E56E3]/25'
                            : 'border-slate-200/80 bg-[#F7F9FC] hover:bg-slate-100/70 text-slate-600'
                        }`}
                      >
                        <div className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-colors duration-200 ${
                          active ? 'bg-[#1E56E3] text-white shadow-sm shadow-[#1E56E3]/30' : 'bg-white text-slate-600 border border-slate-200/70'
                        }`}>
                          <Icon className="w-4.5 h-4.5" />
                        </div>
                        <span className="text-[11.5px] font-bold leading-tight">{label}</span>
                        <span className={`text-[9.5px] font-bold border px-2 py-0.5 rounded-full leading-none ${badgeClass}`}>
                          {badge}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Contextual inline note (clean, no fake bank chips) */}
                {paymentMode === 'UPI' ? (
                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="font-medium truncate">GPay • Paytm • BHIM • CRED • Amazon</span>
                    <span className="shrink-0 font-bold text-emerald-600 inline-flex items-center gap-1">
                      <Zap className="w-3 h-3" /> Instant
                    </span>
                  </div>
                ) : (
                  <div className="bg-amber-50/75 px-3 py-2.5 rounded-[16px] border border-amber-200/70 flex items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2 text-[11px] text-amber-900 min-w-0">
                      <Info className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span className="font-medium leading-snug">
                        {paymentMode === 'CARD' ? 'Card' : 'Net Banking'} adds <strong>+₹{gatewayFee.toFixed(2)}</strong> (1.9% fee).
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPaymentMode('UPI')}
                      className="shrink-0 px-2.5 py-1 rounded-full bg-white border border-amber-300/80 text-[10.5px] font-bold text-[#1E56E3] hover:bg-blue-50 transition-[transform,background-color] duration-150 active:scale-95 cursor-pointer"
                    >
                      Use UPI
                    </button>
                  </div>
                )}
              </div>

              {/* Institutional Summary Breakdown Card */}
              <div className="bg-white rounded-[24px] p-4 border border-slate-200/75 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.08)] space-y-2.5 text-xs">
                <div className="flex justify-between items-center text-slate-600">
                  <span className="font-medium">Wallet Credit</span>
                  <span className="font-bold text-slate-900 text-sm tabular-nums">₹{numAmount.toFixed(2)}</span>
                </div>

                <div className="flex justify-between items-center text-slate-600">
                  <span className="font-medium flex items-center gap-1.5">
                    Gateway Fee
                    {isCardOrNetBanking && (
                      <span className="text-[10px] text-amber-700 font-bold bg-amber-50 border border-amber-200/70 px-1.5 py-0.5 rounded-full leading-none">
                        1.9%
                      </span>
                    )}
                  </span>
                  {isCardOrNetBanking ? (
                    <span className="font-bold text-amber-700 tabular-nums">
                      +₹{gatewayFee.toFixed(2)}
                    </span>
                  ) : (
                    <span className="font-bold text-emerald-600 inline-flex items-center gap-1 tabular-nums">
                      ₹0.00 <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                <div className="flex justify-between items-center text-slate-600">
                  <span className="font-medium">Projected Balance</span>
                  <span className={`font-bold text-xs tabular-nums ${projectedBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    ₹{projectedBalance.toFixed(2)}
                  </span>
                </div>

                <div className="border-t border-slate-100 pt-2.5 flex justify-between items-center">
                  <div>
                    <span className="font-extrabold text-sm text-slate-900 block">Total Payable</span>
                    <span className="text-[10.5px] text-slate-500 font-medium">
                      {isCardOrNetBanking ? 'Includes 1.9% surcharge' : 'Zero surcharge via UPI'}
                    </span>
                  </div>
                  <span className="text-[#1E56E3] font-black text-xl tabular-nums">
                    ₹{totalPayable.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{error}</span>
                </div>
              )}

              {/* Pay Button */}
              <button
                type="submit"
                disabled={loading || numAmount < MIN_RECHARGE_AMOUNT}
                className="w-full min-h-[52px] py-3.5 rounded-[20px] bg-gradient-to-r from-[#1E56E3] to-[#2563EB] hover:from-[#1746BE] hover:to-[#1E56E3] text-white font-bold text-sm shadow-lg shadow-[#1E56E3]/25 transition-[transform,box-shadow,background-color,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.97] cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Processing Secure Payment...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-blue-200" />
                    <span>
                      Pay ₹{totalPayable.toFixed(2)} &amp; Recharge Instantly
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {/* Trust & Compliance Footer */}
              <div className="flex items-center justify-center gap-4 text-[10px] text-slate-400 font-medium pt-1">
                <div className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>256-Bit SSL Encrypted</span>
                </div>
                <span>•</span>
                <div className="flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-blue-500" />
                  <span>RBI-Compliant Gateway</span>
                </div>
                <span>•</span>
                <div className="flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  <span>Instant Credit</span>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  ) : null;
}
