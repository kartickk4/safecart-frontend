import { useEffect, useState } from 'react';
import { ShieldCheck, KeyRound, Eye, EyeOff, CheckCircle2, AlertCircle, RefreshCw, ArrowRight } from 'lucide-react';
import { profileAPI } from '../services/api';

export default function ConfirmPasswordChangeView({ token, onDone }) {
  const [validating, setValidating] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [tokenError, setTokenError] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    let active = true;
    const validate = async () => {
      if (!token) {
        if (active) {
          setValidating(false);
          setTokenValid(false);
          setTokenError('Missing password change confirmation token.');
        }
        return;
      }
      try {
        const res = await profileAPI.verifyPasswordChangeToken(token);
        if (active) {
          setTokenValid(Boolean(res.data?.valid));
          setMaskedEmail(res.data?.maskedEmail || '');
        }
      } catch (err) {
        if (active) {
          setTokenValid(false);
          setTokenError(err.response?.data?.error || 'This confirmation link is invalid or has expired.');
        }
      } finally {
        if (active) setValidating(false);
      }
    };
    validate();
    return () => { active = false; };
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!newPassword || newPassword.length < 6) {
      setSubmitError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSubmitError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await profileAPI.confirmPasswordChange({ token, newPassword });
      try {
        localStorage.removeItem('securekaro_token');
        localStorage.removeItem('securekaro_user');
      } catch {
        // ignore storage errors
      }
      setCompleted(true);
    } catch (err) {
      setSubmitError(err.response?.data?.error || 'Failed to update password. Please request a new confirmation link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8FAFF] via-white to-[#EEF4FF] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white border border-blue-100 shadow-2xl overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-[#1E56E3] via-amber-400 to-emerald-400" />
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#1E56E3]">
              <ShieldCheck className="w-4 h-4" />
              <span>SecureKaro Security</span>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1E56E3] border border-blue-200">
              Email Link Verified
            </span>
          </div>

          {validating ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
              <RefreshCw className="w-7 h-7 text-[#1E56E3] animate-spin" />
              <p className="text-xs font-bold text-slate-600">Verifying your confirmation link...</p>
            </div>
          ) : !tokenValid ? (
            <div className="space-y-4 text-center py-2">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-200">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-extrabold text-slate-900">Link Expired or Invalid</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{tokenError}</p>
              </div>
              <button
                type="button"
                onClick={onDone}
                className="w-full py-3 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold shadow-md transition inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Back to SecureKaro</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : completed ? (
            <div className="space-y-4 text-center py-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-extrabold text-slate-900">Password Updated Successfully</h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  All previous sessions have been signed out for your security. Sign in now with your new password.
                </p>
              </div>
              <button
                type="button"
                onClick={onDone}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Sign In with New Password</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#1E56E3] border border-blue-200/80 flex items-center justify-center mb-2">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-extrabold text-slate-900">Set Your New Password</h2>
                <p className="text-xs text-slate-500">
                  Confirmed for <span className="font-bold text-slate-700">{maskedEmail || 'your account'}</span>. This link can only be used once.
                </p>
              </div>

              {submitError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">New Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="w-full px-4 py-2.5 pr-10 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:border-[#1E56E3] focus:outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Confirm New Password</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:border-[#1E56E3] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] disabled:bg-slate-300 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>Confirm &amp; Update Password</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
