import { createPortal } from 'react-dom';
import { Clock, Tag, ArrowRight, RefreshCw, X } from 'lucide-react';

/**
 * Shown when a buyer taps "Replacement" before proceeding,
 * letting them know replacement takes longer (new item is shipped only after
 * the seller receives the returned parcel) and suggesting Partial Return / Discount
 * to save time.
 */
export default function ReplacementTimeNotice({
  isOpen,
  onSwitchToPartial,
  onContinueReplacement,
  onClose
}) {
  if (!isOpen) return null;

  const content = (
    <div
      className="fixed inset-0 z-[180] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4 animate-in fade-in duration-150"
      onClick={onClose || onContinueReplacement}
      role="dialog"
      aria-modal="true"
      aria-labelledby="replacement-time-notice-title"
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6 bg-gradient-to-br from-amber-50 via-white to-white border-b border-amber-100/80 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 id="replacement-time-notice-title" className="text-base font-black text-slate-900 leading-snug">
                Replacement Takes Longer
              </h3>
              <p className="text-xs font-medium text-amber-800/90 mt-0.5">
                Quick tip before you proceed
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose || onContinueReplacement}
            aria-label="Close notice"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            A <strong className="text-slate-900">replacement</strong> takes more time to complete because the new product is dispatched only <strong className="text-slate-900">after the seller receives and inspects the returned item</strong>.
          </p>

          <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
              <Tag className="w-4 h-4" />
            </div>
            <div className="text-xs text-emerald-950 leading-relaxed">
              <strong className="block font-extrabold">Save Time with Partial Return (Discount)</strong>
              Keep the product you already have, request a partial discount from the seller, and skip the long return &amp; re-delivery wait.
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onSwitchToPartial}
              className="btn-press w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Tag className="w-4 h-4" />
              <span>Check Partial Return &amp; Save Time</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onContinueReplacement}
              className="btn-press w-full py-2.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Continue with Replacement</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
