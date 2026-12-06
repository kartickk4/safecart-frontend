import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Lock, ShieldCheck } from 'lucide-react';

const SLOT_PITCH_PX = 52; // 44px card width + 8px gap

/**
 * FanDeckOtpInput
 *
 * Accessible, GPU-accelerated OTP input inspired by fan_deck_otp.
 * When all `length` digits are filled (or `status === 'verifying'`),
 * the digit boxes fan out and stack into a single centered card with
 * a spinning neon/blue border loader. On `status === 'error'`, the
 * stacked card turns red, shakes, clears the digits, and fans back
 * open with focus on box 0.
 */
export default function FanDeckOtpInput({
  length = 6,
  value = '',
  onChange,
  onComplete,
  status = 'idle',
  obscureText = false,
  disabled = false,
  autoFocus = true,
  errorMessage = '',
}) {
  const groupId = useId();
  const errorId = `${groupId}-error`;
  const inputRefs = useRef([]);
  const lastCompletedRef = useRef('');
  const prevStatusRef = useRef(status);

  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [errorShaking, setErrorShaking] = useState(false);

  const sanitizedValue = useMemo(
    () => String(value || '').replace(/\D/g, '').slice(0, length),
    [value, length]
  );

  const digits = useMemo(() => {
    const arr = Array.from({ length }, (_, idx) => sanitizedValue[idx] || '');
    return arr;
  }, [sanitizedValue, length]);

  const isFilled = sanitizedValue.length === length;
  const isStacked =
    errorShaking ||
    status === 'verifying' ||
    status === 'success' ||
    (isFilled && status !== 'error');

  // Auto-focus box 0 on mount when enabled
  useEffect(() => {
    if (!autoFocus || disabled || isStacked) return;
    const timer = setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 30);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus]);

  // Reset completion guard when value drops below full length
  useEffect(() => {
    if (sanitizedValue.length < length) {
      lastCompletedRef.current = '';
    }
  }, [sanitizedValue.length, length]);

  // Handle transition into 'error': red shake -> clear digits -> fan back open -> focus box 0
  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = status;

    if (status === 'error' && prev !== 'error') {
      lastCompletedRef.current = '';
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      const startTimer = setTimeout(() => {
        setErrorShaking(true);
        onChange?.('');
      }, 0);

      const reopenTimer = setTimeout(() => {
        setErrorShaking(false);
        if (!disabled) {
          requestAnimationFrame(() => {
            inputRefs.current[0]?.focus();
          });
        }
      }, prefersReducedMotion ? 120 : 440);

      return () => {
        clearTimeout(startTimer);
        clearTimeout(reopenTimer);
      };
    }
    return undefined;
  }, [status, disabled, onChange]);

  const commitValue = (nextRaw) => {
    const next = nextRaw.replace(/\D/g, '').slice(0, length);
    onChange?.(next);
    if (next.length === length && next !== lastCompletedRef.current) {
      lastCompletedRef.current = next;
      onComplete?.(next);
    }
    return next;
  };

  const focusBox = (idx) => {
    const clamped = Math.max(0, Math.min(length - 1, idx));
    inputRefs.current[clamped]?.focus();
  };

  const handleChange = (idx, e) => {
    if (disabled || status === 'verifying' || status === 'success') return;
    const raw = e.target.value.replace(/\D/g, '');
    if (!raw) return;

    // Support SMS autofill or multi-character input
    if (raw.length > 1) {
      const nextArr = [...digits];
      const startAt = raw.length >= length ? 0 : idx;
      for (let offset = 0; offset < raw.length && startAt + offset < length; offset += 1) {
        nextArr[startAt + offset] = raw[offset];
      }
      const next = commitValue(nextArr.join(''));
      if (next.length < length) {
        focusBox(Math.min(startAt + raw.length, length - 1));
      }
      return;
    }

    const nextArr = [...digits];
    nextArr[idx] = raw;
    const next = commitValue(nextArr.join(''));

    if (idx < length - 1 && next.length < length) {
      focusBox(idx + 1);
    }
  };

  const handleKeyDown = (idx, e) => {
    if (disabled || status === 'verifying' || status === 'success') return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      const nextArr = [...digits];
      if (nextArr[idx]) {
        nextArr[idx] = '';
        commitValue(nextArr.join(''));
      } else if (idx > 0) {
        nextArr[idx - 1] = '';
        commitValue(nextArr.join(''));
        focusBox(idx - 1);
      }
      return;
    }

    if (e.key === 'Delete') {
      e.preventDefault();
      if (digits[idx]) {
        const nextArr = [...digits];
        nextArr[idx] = '';
        commitValue(nextArr.join(''));
      }
      return;
    }

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusBox(idx - 1);
      return;
    }

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusBox(idx + 1);
    }
  };

  const handlePaste = (idx, e) => {
    if (disabled || status === 'verifying' || status === 'success') return;
    e.preventDefault();
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '');
    if (!pasted) return;

    const nextArr = [...digits];
    const startAt = pasted.length >= length ? 0 : idx;
    for (let offset = 0; offset < pasted.length && startAt + offset < length; offset += 1) {
      nextArr[startAt + offset] = pasted[offset];
    }
    const next = commitValue(nextArr.join(''));
    if (next.length < length) {
      focusBox(Math.min(startAt + pasted.length, length - 1));
    }
  };

  const handleStackedCardClick = () => {
    if (disabled || status === 'verifying' || status === 'success') return;
    if (isFilled) {
      // Allow editing the last digit if parent hasn't locked into verifying
      const nextArr = [...digits];
      nextArr[length - 1] = '';
      commitValue(nextArr.join(''));
      requestAnimationFrame(() => focusBox(length - 1));
    }
  };

  const centerIndex = (length - 1) / 2;

  return (
    <div className="w-full flex flex-col items-center">
      <div
        role="group"
        aria-label="One-time verification code"
        aria-describedby={errorMessage ? errorId : undefined}
        className="relative flex items-center justify-center gap-2 py-2 select-none"
      >
        {digits.map((digit, idx) => {
          const offsetSlots = centerIndex - idx;
          const fanAngle = (idx - centerIndex) * 2.4;
          const fanArcY = Math.abs(idx - centerIndex) * 1.1;
          const isBoxFocused = focusedIndex === idx && !isStacked;

          const cardTransform = isStacked
            ? `translate3d(${offsetSlots * SLOT_PITCH_PX}px, ${fanArcY}px, 0) rotate(${fanAngle}deg) scale(0.94)`
            : 'translate3d(0, 0, 0) rotate(0deg) scale(1)';

          return (
            <div
              key={idx}
              style={{
                transform: cardTransform,
                opacity: isStacked ? 0.35 : 1,
                zIndex: isStacked ? length - Math.abs(Math.round(offsetSlots)) : 1,
              }}
              className={`fan-deck-card-transition relative w-11 h-14 rounded-xl border bg-white shadow-sm ${
                status === 'error' && !isStacked
                  ? 'border-rose-400 ring-2 ring-rose-500/15'
                  : isBoxFocused
                    ? 'border-[#1E56E3] ring-2 ring-[#1E56E3]/20 shadow-md'
                    : digit
                      ? 'border-slate-300 bg-slate-50/60'
                      : 'border-slate-200 hover:border-slate-300'
              } ${disabled ? 'opacity-55 cursor-not-allowed bg-slate-100' : ''}`}
            >
              <input
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type={obscureText ? 'password' : 'text'}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                maxLength={length}
                value={digit}
                disabled={disabled || status === 'verifying' || status === 'success'}
                tabIndex={isStacked ? -1 : 0}
                aria-label={`Digit ${idx + 1} of ${length}`}
                aria-invalid={status === 'error' || Boolean(errorMessage)}
                onChange={(e) => handleChange(idx, e)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                onPaste={(e) => handlePaste(idx, e)}
                onFocus={(e) => {
                  setFocusedIndex(idx);
                  e.target.select();
                }}
                onBlur={() => setFocusedIndex((prev) => (prev === idx ? -1 : prev))}
                className="w-full h-full bg-transparent text-center text-xl font-bold text-slate-900 tabular-nums caret-[#1E56E3] focus:outline-none rounded-xl disabled:cursor-not-allowed"
              />
            </div>
          );
        })}

        {/* Centered Stacked Deck Card */}
        <div
          aria-hidden={!isStacked}
          onClick={handleStackedCardClick}
          className={`fan-deck-card-transition absolute inset-0 flex items-center justify-center ${
            isStacked ? 'opacity-100 scale-100 pointer-events-auto' : 'opacity-0 scale-95 pointer-events-none'
          }`}
        >
          <div
            className={`relative w-14 h-16 rounded-2xl p-[2.5px] overflow-hidden shadow-lg ${
              errorShaking ? 'fan-deck-error-shake' : ''
            } ${
              status === 'error' || errorShaking
                ? 'bg-rose-500 shadow-rose-500/25'
                : status === 'success'
                  ? 'bg-emerald-500 shadow-emerald-500/25'
                  : status === 'verifying'
                    ? 'shadow-blue-500/30'
                    : 'bg-[#1E56E3] shadow-blue-500/20 cursor-pointer'
            }`}
          >
            {/* Spinning Neon/Blue Conic Border Loader */}
            {status === 'verifying' && !errorShaking && (
              <div
                aria-hidden="true"
                className="fan-deck-neon-spinner absolute -inset-[100%] bg-[conic-gradient(from_0deg,transparent_0deg,transparent_190deg,#38BDF8_255deg,#1E56E3_315deg,#60A5FA_360deg)]"
              />
            )}

            {/* Inner Card Surface */}
            <div
              className={`relative z-10 w-full h-full rounded-[13.5px] flex flex-col items-center justify-center gap-0.5 ${
                status === 'error' || errorShaking
                  ? 'bg-rose-50 text-rose-600'
                  : status === 'success'
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-white text-[#1E56E3]'
              }`}
            >
              {status === 'success' ? (
                <Check className="w-6 h-6 stroke-[2.5]" />
              ) : status === 'error' || errorShaking ? (
                <Lock className="w-5 h-5 stroke-[2.2]" />
              ) : (
                <ShieldCheck className="w-5 h-5 stroke-[2.2]" />
              )}
              <span className="text-[9px] font-bold uppercase tracking-wider leading-none">
                {status === 'verifying'
                  ? 'Check'
                  : status === 'success'
                    ? 'Done'
                    : status === 'error' || errorShaking
                      ? 'Retry'
                      : `${length}●`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Screen-reader live status */}
      <span className="sr-only" aria-live="polite">
        {status === 'verifying'
          ? 'Verifying one-time code'
          : status === 'success'
            ? 'One-time code verified'
            : ''}
      </span>

      {/* Error message */}
      {errorMessage ? (
        <p
          id={errorId}
          role="alert"
          className="mt-1.5 text-xs font-medium text-rose-600 text-center"
        >
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
