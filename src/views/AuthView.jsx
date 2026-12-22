import React, { useState, useEffect } from 'react';
import { ShieldCheck, RefreshCw, Eye, EyeOff, Lock, CheckCircle2, ArrowRight, UserCheck, ShoppingBag, Store, Package, X, Sparkles, ChevronRight, Truck, AlertCircle, Gift, Tag, Zap, Scale, MessageSquare, Menu } from 'lucide-react';
import { authAPI, profileAPI, clearApiCache } from '../services/api';
import PhoneInput from '../components/PhoneInput';
import FanDeckOtpInput from '../components/FanDeckOtpInput';
import { validateEmail, validatePincode, sanitizePincode } from '../utils/validators';
import PublicLandingSections from '../components/PublicLandingSections';
const LegalComplianceView = React.lazy(() => import('./LegalComplianceView'));
import { auth, RecaptchaVerifier, googleProvider, signInWithPopup, GoogleAuthProvider } from '../firebase';


export default function AuthView({ initialMode = 'login', onModeChange, onAuthSuccess, onOpenPublicTrack }) {
  const [isSignUp, setIsSignUp] = useState(() => {
    if (initialMode === 'register') return true;
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname.toLowerCase();
    return path.includes('register') || path.includes('signup');
  });

  useEffect(() => {
    if (initialMode === 'register' && !isSignUp) {
      const timer = setTimeout(() => setIsSignUp(true), 0);
      return () => clearTimeout(timer);
    } else if (initialMode === 'login' && isSignUp) {
      const timer = setTimeout(() => setIsSignUp(false), 0);
      return () => clearTimeout(timer);
    }
  }, [initialMode]);
  // Role is determined AFTER signup via the Role Identification Modal
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [roleModalStep, setRoleModalStep] = useState(1); // 1: who are you? 2: platform type? 3: pickup address?
  const [pendingUser, setPendingUser] = useState(null); // user object waiting for role assignment
  const [pendingIsNew, setPendingIsNew] = useState(false);
  const [selectedRoleType, setSelectedRoleType] = useState('Supplier'); // 'Supplier' | 'Receiver'
  const [selectedPlatform, setSelectedPlatform] = useState(''); // 'independent' | 'ecommerce'
  const [sellerAddress, setSellerAddress] = useState({
    street: '',
    city: '',
    state: '',
    pincode: '',
    landmark: ''
  });
  const [sellerAddressError, setSellerAddressError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showLegalModal, setShowLegalModal] = useState(null); // null | 'contact' | 'terms' | 'refunds' | 'services'
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeNav, setActiveNav] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
      setIsScrolled(y > 20);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(1, Math.max(0, y / maxScroll)));

      const sections = ['rate-calculator', 'pricing', 'how-it-works'];
      let current = '';
      for (const id of sections) {
        const el = document.getElementById(id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 160 && rect.bottom >= 160) {
            current = id;
            break;
          }
        }
      }
      setActiveNav(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [honeypot, setHoneypot] = useState('');
  // Read referral code from URL ?ref=SK-XXXXX automatically
  const [referralCode, setReferralCode] = useState(() => {
    try { return new URLSearchParams(window.location.search).get('ref') || ''; } catch { return ''; }
  });

  // Post-Verification Referral Code Prompt Modal state
  const [showReferralModal, setShowReferralModal] = useState(false);
  const [referralModalCode, setReferralModalCode] = useState('');
  const [referralLoading, setReferralLoading] = useState(false);
  const [referralError, setReferralError] = useState('');
  const [referralSuccess, setReferralSuccess] = useState('');
  const [userToOnboard, setUserToOnboard] = useState(null);

  // Forgot password modal state
  // DPDP Act, 2023 Explicit Statutory Consent (Defaults strictly to false — never automated)
  const [agreedToDpdpConsent, setAgreedToDpdpConsent] = useState(false);

  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetStep, setResetStep] = useState(1); // 1: Send OTP, 2: Enter OTP & New Password, 3: Success
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetMsg, setResetMsg] = useState('');
  const [resetErr, setResetErr] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  useEffect(() => {
    if (showForgotModal) {
      const timer = setTimeout(() => {
        setResetLoading(false);
        setResetErr('');
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [showForgotModal]);

  // Sign Up 2FA OTP state
  const [showSignUpOtpModal, setShowSignUpOtpModal] = useState(false);
  const [signUpOtp, setSignUpOtp] = useState('');
  const [signUpOtpErr, setSignUpOtpErr] = useState('');
  const [signUpOtpLoading, setSignUpOtpLoading] = useState(false);
  const [signUpDebugOtp, setSignUpDebugOtp] = useState('');
  const [signUpResendTimer, setSignUpResendTimer] = useState(0);
  const [signUpResending, setSignUpResending] = useState(false);
  const [signUpResendMsg, setSignUpResendMsg] = useState('');

  // First-Time Google Sign Up Profile completion & SMS OTP modal state
  const [showGoogleFirstTimeModal, setShowGoogleFirstTimeModal] = useState(false);
  const [googleStep, setGoogleStep] = useState(1); // 1: Enter Name & Phone, 2: Enter SMS OTP
  const [googleProfileData, setGoogleProfileData] = useState({ fullName: '', phone: '' });
  const [googleOtpCode, setGoogleOtpCode] = useState('');
  const [googleDebugOtp, setGoogleDebugOtp] = useState('');
  const [googleProfileErr, setGoogleProfileErr] = useState('');
  const [googleProfileLoading, setGoogleProfileLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleLoadingMsg, setGoogleLoadingMsg] = useState('');
  const [googleResendTimer, setGoogleResendTimer] = useState(0);
  const [googleResending, setGoogleResending] = useState(false);
  const [googleResendMsg, setGoogleResendMsg] = useState('');

  useEffect(() => {
    let interval = null;
    if (signUpResendTimer > 0) {
      interval = setInterval(() => {
        setSignUpResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [signUpResendTimer]);

  useEffect(() => {
    let interval = null;
    if (googleResendTimer > 0) {
      interval = setInterval(() => {
        setGoogleResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [googleResendTimer]);

  const handleResendSignUpOtp = async () => {
    if (signUpResendTimer > 0 || signUpResending) return;
    setSignUpResending(true);
    setSignUpOtpErr('');
    setSignUpResendMsg('');
    try {
      const formattedPhone = phone.startsWith('+') ? phone : `+91${phone.replace(/\D/g, '')}`;
      const otpRes = await authAPI.sendOtp({ phone: formattedPhone, email, role: selectedRoleType || 'Supplier' });
      if (otpRes.data?.debugCode) {
        setSignUpDebugOtp(otpRes.data.debugCode);
      }
      setSignUpResendTimer(30);
      setSignUpResendMsg('A new 6-digit verification code has been sent via SMS!');
    } catch (err) {
      setSignUpOtpErr(err.response?.data?.error || 'Failed to resend OTP. Please try again.');
    } finally {
      setSignUpResending(false);
    }
  };

  const handleResendGooglePhoneOtp = async () => {
    if (googleResendTimer > 0 || googleResending) return;
    setGoogleResending(true);
    setGoogleProfileErr('');
    setGoogleResendMsg('');
    try {
      const tenDigit = getValidatedTenDigitPhone(googleProfileData.phone);
      if (!tenDigit) {
        setGoogleProfileErr('Phone number must be exactly 10 digits.');
        return;
      }
      const formattedPhone = `+91${tenDigit}`;
      const otpRes = await authAPI.sendOtp({ phone: formattedPhone });
      if (otpRes.data?.debugCode) {
        setGoogleDebugOtp(otpRes.data.debugCode);
      }
      setGoogleResendTimer(30);
      setGoogleResendMsg('A new 6-digit verification code has been sent via SMS!');
    } catch (bkErr) {
      setGoogleProfileErr(bkErr.response?.data?.error || 'Failed to resend SMS verification code.');
    } finally {
      setGoogleResending(false);
    }
  };

  const handleSendResetOtp = async (e) => {
    e.preventDefault();
    const input = (forgotEmail || '').trim();
    if (!input) return;
    setResetErr('');
    setResetMsg('');
    setResetLoading(true);

    const safetyTimer = setTimeout(() => {
      setResetLoading(false);
    }, 12000);

    try {
      const isEmail = input.includes('@');
      const cleanPhone = input.replace(/\D/g, '').slice(-10);
      const activeRole = selectedRoleType || localStorage.getItem('securekaro_active_role') || 'Supplier';
      const payload = isEmail
        ? { email: input.toLowerCase(), role: activeRole }
        : { phone: cleanPhone, role: activeRole };

      const res = await authAPI.forgotPassword(payload);
      setResetMsg(res.data?.message || `Password reset verification code sent to ${input}`);
      if (res.data?.debugCode) {
        setSignUpDebugOtp(res.data.debugCode);
      }
      setResetStep(2);
    } catch (err) {
      setResetErr(err.response?.data?.error || 'Failed to send password reset code. Please verify email or mobile number.');
    } finally {
      clearTimeout(safetyTimer);
      setResetLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setResetErr('Passwords do not match. Please re-enter.');
      return;
    }
    if (newPassword.length < 6) {
      setResetErr('Password must be at least 6 characters.');
      return;
    }

    setResetErr('');
    setResetMsg('');
    setResetLoading(true);

    try {
      const input = (forgotEmail || '').trim();
      const isEmail = input.includes('@');
      const cleanPhone = input.replace(/\D/g, '').slice(-10);
      const activeRole = selectedRoleType || localStorage.getItem('securekaro_active_role') || 'Supplier';
      const payload = isEmail
        ? { email: input.toLowerCase(), code: resetOtp, newPassword, role: activeRole }
        : { phone: cleanPhone, code: resetOtp, newPassword, role: activeRole };

      await authAPI.resetPassword(payload);
      setResetStep(3);
    } catch (err) {
      setResetErr(err.response?.data?.error || 'Invalid or expired OTP verification code.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (isSignUp && !agreedToDpdpConsent) {
      setError('DPDP Act Consent Required: Please tick the 18+ & Privacy consent checkbox below before creating an account with Google.');
      return;
    }
    setError('');
    setGoogleLoading(true);
    setGoogleLoadingMsg('Connecting with Google...');
    let googleUser;
    let oAuthIdToken = '';
    let wakeTimer = null;

    try {
      try {
        const result = await signInWithPopup(auth, googleProvider);
        googleUser = result.user;
        try {
          const credential = GoogleAuthProvider.credentialFromResult(result);
          if (credential?.idToken) {
            oAuthIdToken = credential.idToken;
          }
        } catch (_) { }
      } catch (fbErr) {
        console.warn('Firebase Popup error:', fbErr);
        if (fbErr.code === 'auth/popup-closed-by-user' || fbErr.code === 'auth/cancelled-popup-request') {
          // User intentionally closed or cancelled popup - do not treat as error
          setGoogleLoading(false);
          setGoogleLoadingMsg('');
          return;
        }
        if (fbErr.code === 'auth/popup-blocked') {
          setError('Google Sign-In popup was blocked by your browser. Please allow popups for this site and try again.');
          setGoogleLoading(false);
          setGoogleLoadingMsg('');
          return;
        }
        if (fbErr.code === 'auth/unauthorized-domain') {
          setError('Domain unauthorized in Firebase. Please add this domain to Firebase Console > Authentication > Settings > Authorized Domains.');
          setGoogleLoading(false);
          setGoogleLoadingMsg('');
          return;
        }
        if (window.location.hostname === 'localhost' && (fbErr.code === 'auth/configuration-not-found' || fbErr.code === 'auth/api-key-not-valid' || fbErr.code === 'auth/network-request-failed')) {
          console.warn('Local dev fallback: using demo Google user');
          googleUser = {
            email: email || 'google.user@example.com',
            displayName: fullName || 'Rahul Sharma',
            photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
            uid: 'google-user-' + new Date().getTime()
          };
        } else {
          throw new Error(fbErr.message || 'Google sign-in popup failed. Please try again.', { cause: fbErr });
        }
      }

      if (!googleUser || !googleUser.email) {
        throw new Error('No email found from Google account.');
      }

      setGoogleLoadingMsg('Connecting to SecureKaro server...');
      wakeTimer = setTimeout(() => {
        setGoogleLoadingMsg('Waking up secure server, please wait a moment...');
      }, 3500);

      let firebaseToken = '';
      if (typeof googleUser.getIdToken === 'function') {
        try {
          firebaseToken = await googleUser.getIdToken();
        } catch (tokenErr) {
          console.warn('Could not fetch idToken from googleUser:', tokenErr);
        }
      }

      // Send Google OAuth token if available, or Firebase ID token
      const idToken = oAuthIdToken || firebaseToken;

      const authPayload = {
        idToken,
        googleOAuthIdToken: oAuthIdToken || undefined,
        firebaseIdToken: firebaseToken || undefined,
        email: googleUser.email,
        fullName: googleUser.displayName || googleUser.email.split('@')[0],
        avatarUrl: googleUser.photoURL || '',
        googleId: googleUser.uid,
        isSignUp: Boolean(isSignUp),
        referralCode: referralCode || undefined,
        agreedToDpdpConsent: Boolean(agreedToDpdpConsent),
        is18Plus: Boolean(agreedToDpdpConsent),
        termsAndPrivacyConsent: Boolean(agreedToDpdpConsent),
        logisticsProcessingConsent: Boolean(agreedToDpdpConsent)
      };

      // Auto-retry once if server was sleeping (Render cold-start)
      let res;
      try {
        res = await authAPI.googleAuth(authPayload);
      } catch (firstErr) {
        if (firstErr.code === 'ECONNABORTED' || firstErr.code === 'ERR_NETWORK' || !firstErr.response) {
          console.warn('Backend waking up, retrying Google auth...', firstErr.message);
          setGoogleLoadingMsg('Server is starting up, finalizing sign-in...');
          await new Promise((r) => setTimeout(r, 1500));
          res = await authAPI.googleAuth(authPayload);
        } else {
          throw firstErr;
        }
      }

      if (wakeTimer) clearTimeout(wakeTimer);

      const { accessToken, user, isNewUser, requiresPhoneVerification } = res.data;
      if (accessToken) {
        localStorage.setItem('securekaro_token', accessToken);
      }
      user.activeRole = user.role || 'User';
      setPendingUser(user);

      setGoogleLoading(false);
      setGoogleLoadingMsg('');

      const needsPhoneVerification = Boolean(
        requiresPhoneVerification ||
        user?.requiresPhoneVerification ||
        !user?.phone ||
        user?.isPhoneVerified !== true
      );

      // If user is newly created or missing verified phone number, prompt for SMS OTP Phone Verification
      if (needsPhoneVerification) {
        setGoogleProfileData({
          fullName: user.fullName || googleUser.displayName || googleUser.email.split('@')[0],
          phone: user.phone || ''
        });
        setGoogleStep(1);
        setGoogleProfileErr('');
        setShowGoogleFirstTimeModal(true);
      } else if (isNewUser || !user.role || user.role === 'User') {
        triggerRoleModal(user, isNewUser);
      } else {
        onAuthSuccess(user, isNewUser);
      }
    } catch (err) {
      console.error('Google Sign-In Error:', err);
      if (err.response?.data?.requiresDpdpConsent && isSignUp) {
        setIsSignUp(true);
      }
      setError(err.response?.data?.error || err.message || 'Google Sign-In failed. Please try again.');
    } finally {
      if (wakeTimer) clearTimeout(wakeTimer);
      setGoogleLoading(false);
      setGoogleLoadingMsg('');
    }
  };

  const getValidatedTenDigitPhone = (phoneInput) => {
    if (!phoneInput) return null;
    let digits = phoneInput.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) {
      digits = digits.slice(2);
    }
    if (digits.length === 10) {
      return digits;
    }
    return null;
  };

  const handleSendGooglePhoneOtp = async (e) => {
    e.preventDefault();
    if (googleProfileLoading) return;
    setGoogleProfileErr('');

    if (!googleProfileData.fullName) {
      setGoogleProfileErr('Please enter your Full Name.');
      return;
    }

    const tenDigit = getValidatedTenDigitPhone(googleProfileData.phone);
    if (!tenDigit) {
      setGoogleProfileErr('Phone number must be exactly 10 digits.');
      return;
    }

    const formattedPhone = `+91${tenDigit}`;
    setGoogleProfileLoading(true);

    try {
      // Dispatch SMS OTP code directly via Backend Service (Fast2SMS)
      window.googleConfirmationResult = null;
      try {
        const otpRes = await authAPI.sendOtp({ phone: formattedPhone });
        if (otpRes.data?.debugCode) {
          setGoogleDebugOtp(otpRes.data.debugCode);
        }
        setGoogleOtpCode('');
        setGoogleResendTimer(30);
        setGoogleResendMsg('');
        setGoogleStep(2);
      } catch (bkErr) {
        if (bkErr.response?.status === 429 && bkErr.response?.data?.retryAfterSec) {
          // OTP was already dispatched moments ago — move directly to OTP entry so user can enter the SMS they received
          setGoogleResendTimer(Math.min(60, Number(bkErr.response.data.retryAfterSec) || 30));
          setGoogleResendMsg('An OTP was already sent to this number. Enter the 6-digit code from your SMS.');
          setGoogleStep(2);
        } else {
          setGoogleProfileErr(bkErr.response?.data?.error || 'Failed to dispatch SMS verification code. Please check phone number.');
        }
      }
    } catch (err) {
      setGoogleProfileErr(err.message || 'Failed to send SMS verification code.');
    } finally {
      setGoogleProfileLoading(false);
    }
  };

  const handleVerifyGooglePhoneOtp = async (e, otpOverride) => {
    if (e && e.preventDefault) e.preventDefault();
    setGoogleProfileErr('');

    const code = (otpOverride || googleOtpCode || '').trim();
    if (!code || code.length < 6) {
      if (!otpOverride) setGoogleProfileErr('Please enter the 6-digit SMS verification code.');
      return;
    }

    const tenDigit = getValidatedTenDigitPhone(googleProfileData.phone);
    if (!tenDigit) {
      setGoogleProfileErr('Phone number must be exactly 10 digits.');
      return;
    }

    const formattedPhone = `+91${tenDigit}`;
    setGoogleProfileLoading(true);

    try {
      // 1. Verify SMS OTP Code
      let verifyUser = null;
      if (window.googleConfirmationResult) {
        try {
          await window.googleConfirmationResult.confirm(code);
        } catch (_fbErr) {
          setGoogleProfileErr('Invalid or expired SMS verification code.');
          setGoogleProfileLoading(false);
          return;
        }
      } else {
        try {
          const verifyRes = await authAPI.verifyOtp({ phone: formattedPhone, code, purpose: 'verification' });
          if (verifyRes.data?.accessToken) {
            localStorage.setItem('securekaro_token', verifyRes.data.accessToken);
          }
          verifyUser = verifyRes.data?.user || null;
        } catch (vErr) {

          setGoogleProfileErr(vErr.response?.data?.error || 'Invalid or expired SMS verification code.');
          setGoogleProfileLoading(false);
          return;

        }
      }

      // 2. OTP Verification passed! Now save user details & verified phone number to MongoDB
      const res = await profileAPI.updateProfile({
        fullName: googleProfileData.fullName,
        phone: formattedPhone,
        isPhoneVerified: true
      });

      if (res.data?.accessToken) {
        localStorage.setItem('securekaro_token', res.data.accessToken);
      }

      const updatedUser = {
        ...(verifyUser || {}),
        ...(res.data || {}),
        isPhoneVerified: true,
        requiresPhoneVerification: false
      };
      updatedUser.activeRole = updatedUser.role || 'User';

      setShowGoogleFirstTimeModal(false);
      // New Google user — prompt referral code after phone OTP verification
      promptReferralOrAdvance(updatedUser, true);
    } catch (err) {
      setGoogleProfileErr(err.response?.data?.error || 'Failed to save profile to MongoDB. Please try again.');
    } finally {
      setGoogleProfileLoading(false);
    }
  };

  const handleCancelGooglePhoneVerification = async () => {
    setShowGoogleFirstTimeModal(false);
    setGoogleStep(1);
    setGoogleOtpCode('');
    setGoogleProfileErr('');
    setGoogleResendMsg('');
    setGoogleDebugOtp('');
    setPendingUser(null);
    try {
      await authAPI.logout();
    } catch (_) { }
    localStorage.removeItem('securekaro_token');
    localStorage.removeItem('securekaro_user');
    clearApiCache();
    setError('Phone verification is required to complete Google signup. Please sign in again and verify your mobile number.');
  };

  const setupRecaptcha = () => {
    try {
      if (!window.recaptchaVerifier) {
        window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
          'size': 'invisible',
          'callback': () => { },
          'expired-callback': () => {
            try {
              if (window.recaptchaVerifier) {
                window.recaptchaVerifier.clear();
              }
            } catch (_e) { }
            window.recaptchaVerifier = null;
          }
        });
      }
    } catch (e) {
      console.warn('Recaptcha reuse notice:', e);
    }
  };


  const handleVerifySignUpOtp = async (e, otpOverride) => {
    if (e && e.preventDefault) e.preventDefault();
    const code = (otpOverride || signUpOtp || '').trim();
    if (!code || code.length < 6) return;
    setSignUpOtpErr('');
    setSignUpOtpLoading(true);

    try {
      const formattedPhone = phone.startsWith('+') ? phone : `+91${phone.replace(/\D/g, '')}`;
      let otpVerifyData = null;

      // 1. Verify SMS OTP via Firebase or Backend API
      if (window.confirmationResult) {
        try {
          await window.confirmationResult.confirm(code);
        } catch (_fbErr) {
          setSignUpOtpErr('Invalid verification code entered or code expired.');
          setSignUpOtpLoading(false);
          return;
        }
      }

      // 2. Always verify OTP with backend (it creates the user and returns token)
      try {
        const activeSignupRole = selectedRoleType || localStorage.getItem('securekaro_active_role') || 'Supplier';
        const verifyRes = await authAPI.verifyOtp({ 
          phone: formattedPhone, 
          code, 
          role: activeSignupRole,
          fullName,
          email,
          password,
          referralCode: referralCode || undefined,
          agreedToDpdpConsent: Boolean(agreedToDpdpConsent),
          is18Plus: Boolean(agreedToDpdpConsent),
          termsAndPrivacyConsent: Boolean(agreedToDpdpConsent),
          logisticsProcessingConsent: Boolean(agreedToDpdpConsent)
        });
        otpVerifyData = verifyRes.data;
      } catch (vErr) {
        setSignUpOtpErr(vErr.response?.data?.error || 'Invalid or expired OTP code.');
        setSignUpOtpLoading(false);
        return;
      }

      // 3. Use the token from verifyOtp (user already created by backend)
      //    Then update profile with fullName, email, and password
      if (otpVerifyData?.accessToken) {
        localStorage.setItem('securekaro_token', otpVerifyData.accessToken);

        // Update the user profile if needed and sync any fresh token
        try {
          const profRes = await profileAPI.updateProfile({ fullName, email });
          if (profRes.data?.accessToken) {
            localStorage.setItem('securekaro_token', profRes.data.accessToken);
          }
        } catch (profileErr) {
          console.warn('Profile update after OTP signup:', profileErr.message);
        }

        // Try signup to set password — if user already exists, just proceed
        try {
          await authAPI.signup({
            email,
            password,
            phone: formattedPhone,
            fullName,
            referralCode: referralCode || undefined,
            agreedToDpdpConsent: Boolean(agreedToDpdpConsent),
            is18Plus: Boolean(agreedToDpdpConsent),
            termsAndPrivacyConsent: Boolean(agreedToDpdpConsent),
            logisticsProcessingConsent: Boolean(agreedToDpdpConsent)
          });
        } catch (_) {
          // User already exists (created by verifyOtp) — this is expected, ignore
        }

        const activeSignupRole = selectedRoleType || localStorage.getItem('securekaro_active_role') || 'Supplier';
        const registeredUser = {
          ...(otpVerifyData.user || {}),
          fullName: fullName || otpVerifyData.user?.fullName,
          email: email || otpVerifyData.user?.email,
          activeRole: activeSignupRole,
          role: activeSignupRole
        };
        localStorage.setItem('securekaro_active_role', activeSignupRole);
        setShowSignUpOtpModal(false);
        // Account created & OTP verified — ask if user has a referral code
        promptReferralOrAdvance(registeredUser, true);
      } else {
        // Fallback: call signup directly (Firebase path or debug path)
        const res = await authAPI.signup({
          email,
          password,
          phone: formattedPhone,
          fullName,
          referralCode: referralCode || undefined,
          agreedToDpdpConsent: Boolean(agreedToDpdpConsent),
          is18Plus: Boolean(agreedToDpdpConsent),
          termsAndPrivacyConsent: Boolean(agreedToDpdpConsent),
          logisticsProcessingConsent: Boolean(agreedToDpdpConsent)
        });
        const registeredUser = res.data?.user || res.data;
        const token = res.data?.accessToken;
        if (token) {
          localStorage.setItem('securekaro_token', token);
        }
        registeredUser.activeRole = 'User';
        setShowSignUpOtpModal(false);
        // Account created & OTP verified — ask if user has a referral code
        promptReferralOrAdvance(registeredUser, true);
      }
    } catch (err) {
      setSignUpOtpErr(err.response?.data?.error || 'Verification or Registration failed. Please try again.');
    } finally {
      setSignUpOtpLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isSignUp) {
        if (!fullName || !phone || !email || !password) {
          setError('Please fill in all required fields.');
          setLoading(false);
          return;
        }
        if (!agreedToDpdpConsent) {
          setError('DPDP Act Consent Required: Please tick the consent checkbox below to create an account.');
          setLoading(false);
          return;
        }
        // Dispatch OTP code directly via Backend Service (Fast2SMS)
        const formattedPhone = phone.startsWith('+') ? phone : `+91${phone.replace(/\D/g, '')}`;
        window.confirmationResult = null;
        try {
          const otpRes = await authAPI.sendOtp({ phone: formattedPhone, email, role: selectedRoleType || 'Supplier', _hp_field: honeypot });
          if (otpRes.data?.debugCode) {
            setSignUpDebugOtp(otpRes.data.debugCode);
          }
          setSignUpOtp('');
          setSignUpResendTimer(30);
          setSignUpResendMsg('');
          setShowSignUpOtpModal(true);
          setLoading(false);
        } catch (bkErr) {
          setError(bkErr.response?.data?.error || 'Failed to dispatch OTP code. Please check your phone number.');
          setLoading(false);
        }
        return;

      } else {
        const targetRole = localStorage.getItem('securekaro_active_role') || 'Supplier';
        const res = await authAPI.login({ email, password, role: targetRole, _hp_field: honeypot });
        const { accessToken, user } = res.data;
        user.activeRole = targetRole;
        localStorage.setItem('securekaro_token', accessToken);
        localStorage.setItem('securekaro_active_role', targetRole);
        onAuthSuccess(user);
      }
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Authentication failed. Please check your credentials and try again.';
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  // Referral Code Prompt handler — asked after account creation and OTP verification
  const promptReferralOrAdvance = (user, isNew) => {
    // If user already has a referrer linked, or is not new, proceed directly to role modal
    if (!isNew || user?.referredBy) {
      triggerRoleModal(user, isNew);
      return;
    }
    setUserToOnboard(user);
    setReferralModalCode(referralCode || '');
    setReferralError('');
    setReferralSuccess('');
    setShowReferralModal(true);
  };

  const handleApplyReferralModal = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!referralModalCode || !referralModalCode.trim()) {
      setReferralError('Please enter a referral code or click Skip.');
      return;
    }

    setReferralLoading(true);
    setReferralError('');
    setReferralSuccess('');

    try {
      const res = await profileAPI.applyReferralCode(referralModalCode.trim().toUpperCase());
      const updatedUser = {
        ...(userToOnboard || {}),
        referredBy: res.data?.user?.referredBy || true
      };
      setReferralSuccess(res.data?.message || `Referral code ${referralModalCode.toUpperCase()} applied!`);
      setTimeout(() => {
        setShowReferralModal(false);
        triggerRoleModal(updatedUser, true);
      }, 1000);
    } catch (err) {
      setReferralError(err.response?.data?.error || 'Invalid referral code. Please check and try again, or click Skip.');
    } finally {
      setReferralLoading(false);
    }
  };

  const handleSkipReferralModal = () => {
    setShowReferralModal(false);
    triggerRoleModal(userToOnboard, true);
  };

  // Role Identification Modal trigger
  const triggerRoleModal = (user, isNew) => {
    setPendingUser(user);
    setPendingIsNew(isNew || false);
    setSelectedRoleType('');
    setSelectedPlatform('');
    setSellerAddress({
      street: user?.pickupAddress?.street || user?.address || '',
      city: user?.pickupAddress?.city || user?.city || '',
      state: user?.pickupAddress?.state || user?.state || '',
      pincode: user?.pickupAddress?.pincode || user?.pincode || '',
      landmark: user?.pickupAddress?.landmark || ''
    });
    setSellerAddressError('');
    setRoleModalStep(1);
    setShowRoleModal(true);
  };

  const handleRoleConfirm = async (overridePlatform, customAddress) => {
    if (!selectedRoleType) return;
    const finalRole = selectedRoleType; // 'Supplier' or 'Receiver'
    const platformType = overridePlatform || selectedPlatform || 'independent';

    const addrPayload = customAddress !== undefined ? customAddress : (finalRole === 'Supplier' && sellerAddress.street ? {
      address: sellerAddress.street,
      city: sellerAddress.city,
      state: sellerAddress.state,
      pincode: sellerAddress.pincode,
      pickupAddress: sellerAddress
    } : {});

    try {
      await profileAPI.updateProfile({ role: finalRole, platformType, ...addrPayload });
    } catch (e) {
      console.warn('Role/address update notice:', e.message);
    }
    const updatedUser = {
      ...pendingUser,
      role: finalRole,
      activeRole: finalRole,
      platformType,
      ...addrPayload
    };
    setShowRoleModal(false);
    onAuthSuccess(updatedUser, pendingIsNew);
  };

  return (
    <div className="w-full sk-hero-mesh min-h-screen">
      {/* Full-Width Architectural Top Navigation Bar */}
      <header
        className={`sticky top-0 z-40 w-full transition-[background-color,border-color,box-shadow] duration-250 ease-out border-b ${
          isScrolled
            ? 'bg-white/92 backdrop-blur-xl border-slate-200/85 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.22)]'
            : 'bg-[#F4F7FC]/75 backdrop-blur-md border-slate-200/40'
        }`}
      >
        <nav
          aria-label="Primary navigation"
          className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-[1fr_auto] lg:grid-cols-[1fr_auto_1fr] items-center gap-3 transition-[padding] duration-250 ease-out ${
            isScrolled ? 'py-2.5' : 'py-3.5'
          }`}
        >
          {/* Left: Crisp Brand Lockup */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              setMobileNavOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 min-w-0 justify-self-start group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 rounded-xl"
          >
            <img
              src="/logo.jpg"
              alt="SecureKaro Logistics"
              className="w-9 h-9 rounded-xl object-cover border border-slate-200/90 bg-white shadow-xs transition-transform duration-200 group-hover:scale-105"
            />
            <div className="leading-none min-w-0">
              <div className="font-black text-slate-900 text-[15px] tracking-tight truncate">
                SecureKaro
              </div>
              <div className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-[#1E56E3] mt-0.5">
                Logistics
              </div>
            </div>
          </a>

          {/* Center: Mathematically Centered Pill Navigation Dock */}
          <div className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-slate-900/[0.045] border border-slate-200/70">
            {[
              { id: 'rate-calculator', label: 'Live Rates', href: '#rate-calculator' },
              { id: 'pricing', label: 'Pricing', href: '#pricing' },
              { id: 'how-it-works', label: 'How It Works', href: '#how-it-works' }
            ].map((item) => {
              const isActive = activeNav === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => setActiveNav(item.id)}
                  className={`press-spring px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-[background-color,color,box-shadow] duration-200 ${
                    isActive
                      ? 'bg-white text-[#1E56E3] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/65'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            <button
              type="button"
              onClick={onOpenPublicTrack}
              className="press-spring inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap text-slate-700 hover:text-[#1E56E3] hover:bg-white/80 transition-[background-color,color] duration-200 cursor-pointer"
            >
              <Truck className="w-3.5 h-3.5 text-[#1E56E3]" />
              <span>Track Order</span>
            </button>
          </div>

          {/* Right: Balanced Action Cluster */}
          <div className="flex items-center gap-2 justify-self-end shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsSignUp(false);
                setError('');
                setMobileNavOpen(false);
                onModeChange?.('login');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="press-spring hidden sm:inline-flex px-4 py-2 rounded-full text-xs font-bold text-slate-700 hover:text-slate-900 hover:bg-slate-900/[0.05] transition-colors duration-150 cursor-pointer"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(true);
                setError('');
                setMobileNavOpen(false);
                onModeChange?.('register');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="sk-cta-sheen btn-press inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-full bg-gradient-to-r from-[#1E56E3] to-[#1240B8] hover:from-[#1848C4] hover:to-[#0F359A] text-white text-xs font-extrabold shadow-md shadow-blue-600/20 cursor-pointer whitespace-nowrap"
            >
              <span>Start Free</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
              className="press-spring lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full bg-white border border-slate-200/90 text-slate-700 hover:text-[#1E56E3] shadow-2xs cursor-pointer transition-colors"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </nav>

        {/* Smooth GPU Mobile Navigation Drawer */}
        <div className="sk-accordion lg:hidden" data-open={mobileNavOpen ? 'true' : 'false'}>
          <div className="sk-accordion-inner">
            <div className="px-4 pb-4 pt-2 border-t border-slate-200/60 bg-white/95 backdrop-blur-xl space-y-1.5">
              {[
                { id: 'rate-calculator', label: 'Live Rates', href: '#rate-calculator' },
                { id: 'pricing', label: 'Pricing', href: '#pricing' },
                { id: 'how-it-works', label: 'How It Works', href: '#how-it-works' }
              ].map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => {
                    setActiveNav(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`block px-4 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                    activeNav === item.id
                      ? 'bg-blue-50 text-[#1E56E3]'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onOpenPublicTrack?.();
                }}
                className="w-full text-left flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Truck className="w-4 h-4 text-[#1E56E3]" />
                <span>Track Order</span>
              </button>
              <div className="pt-2 flex items-center gap-2 sm:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp(false);
                    setError('');
                    setMobileNavOpen(false);
                    onModeChange?.('login');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-extrabold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  Log in
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* GPU Scroll-Progress Hairline */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-transparent overflow-hidden"
        >
          <div
            className="h-full origin-left bg-gradient-to-r from-[#1E56E3] via-[#0EA5E9] to-emerald-500 transition-transform duration-75 ease-out"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </div>
      </header>

      {/* Unified Seamless Hero Grid (Left Value Prop + Right Elevated Auth Card) */}
      <div className="relative overflow-hidden">
        {/* Ambient drifting depth orbs (GPU transform only) */}
        <div aria-hidden="true" className="sk-orb-a pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-blue-500/15 blur-3xl" />
        <div aria-hidden="true" className="sk-orb-b pointer-events-none absolute top-20 -right-24 w-[28rem] h-[28rem] rounded-full bg-emerald-400/15 blur-3xl" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 sm:pt-10 sm:pb-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* LEFT HERO COLUMN */}
        <div className="hidden lg:flex lg:col-span-7 flex-col gap-6 pr-4">
          <div className="sk-hero-enter inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/90 border border-slate-200/90 shadow-2xs text-xs font-bold text-slate-700 self-start">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>B2C Courier Booking &amp; Delivery Protection</span>
          </div>

          <div className="space-y-4">
            <h1 className="sk-hero-enter sk-hero-delay-1 text-4xl xl:text-[52px] font-black tracking-tight leading-[1.08] text-slate-900">
              Ship smarter from <span className="text-[#1E56E3]">₹31 / 500 gm.</span>
            </h1>
            <p className="sk-hero-enter sk-hero-delay-2 text-base xl:text-[17px] text-slate-600 leading-relaxed max-w-xl">
              Compare live rates across <strong className="text-slate-900">Delhivery, Shadowfax, NimbusPost &amp; Shiprocket</strong>, recover failed deliveries automatically via WhatsApp NDR, and track every order in one clean dashboard.
            </p>
          </div>

          <div className="sk-hero-enter sk-hero-delay-3 flex items-center gap-3">
            <a
              href="#rate-calculator"
              className="btn-press inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-sm font-extrabold shadow-md shadow-blue-500/20"
            >
              <span>Calculate Live Rates</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="#pricing"
              className="btn-press inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-800 text-sm font-bold shadow-2xs"
            >
              <span>View Pricing</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </a>
          </div>

          {/* Key Metric Strip */}
          <div className="sk-hero-enter sk-hero-delay-4 grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/80 max-w-lg">
            <div>
              <div className="text-2xl xl:text-3xl font-black text-slate-900 tracking-tight tabular-nums">29,000+</div>
              <div className="text-xs font-semibold text-slate-500 mt-0.5">Indian pincodes</div>
            </div>
            <div>
              <div className="text-2xl xl:text-3xl font-black text-[#1E56E3] tracking-tight tabular-nums">4+</div>
              <div className="text-xs font-semibold text-slate-500 mt-0.5">Courier networks</div>
            </div>
            <div>
              <div className="text-2xl xl:text-3xl font-black text-emerald-600 tracking-tight tabular-nums">₹0</div>
              <div className="text-xs font-semibold text-slate-500 mt-0.5">Monthly fee</div>
            </div>
          </div>

          {/* Compact Feature Pills */}
          <div className="sk-hero-enter sk-hero-delay-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200/80 shadow-2xs">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span>Smart WhatsApp NDR</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200/80 shadow-2xs">
              <ShieldCheck className="w-3.5 h-3.5 text-[#1E56E3]" />
              <span>RTO Risk Predictor</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200/80 shadow-2xs">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>₹5 Off Every Rate</span>
            </span>
          </div>
          {/* Animated Live Route Preview Strip (gives hero immediate kinetic identity) */}
          <div className="sk-hero-enter sk-hero-delay-4 sk-float-slow rounded-2xl bg-white/85 backdrop-blur-md border border-slate-200/90 shadow-[0_14px_34px_-18px_rgba(15,31,75,0.2)] p-4 max-w-lg">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-2">
              <span className="inline-flex items-center gap-1.5 text-slate-900">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Origin Hub</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#1E56E3] border border-blue-200/80 font-extrabold">
                Lowest Rate Auto-Picked
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-900">
                <span>Buyer Doorstep</span>
                <span className="w-2 h-2 rounded-full bg-[#1E56E3]" />
              </span>
            </div>
            <svg viewBox="0 0 420 44" className="w-full h-11 overflow-visible" aria-hidden="true">
              <path d="M 16 34 Q 210 -6 404 34" fill="none" stroke="#CBD5E1" strokeWidth="2" />
              <path
                d="M 16 34 Q 210 -6 404 34"
                fill="none"
                stroke="#1E56E3"
                strokeWidth="2.5"
                strokeDasharray="8 8"
                strokeLinecap="round"
                className="sk-route-dot"
              />
              <circle cx="16" cy="34" r="5" fill="#10B981" />
              <circle cx="404" cy="34" r="5" fill="#1E56E3" />
            </svg>
            <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 px-2.5 py-1.5">
                <span className="text-slate-400 font-semibold block">Surface</span>
                <span className="font-black text-slate-900 tabular-nums">From ₹31</span>
              </div>
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-2.5 py-1.5">
                <span className="text-emerald-700 font-semibold block">WhatsApp NDR</span>
                <span className="font-black text-emerald-800">1-Click Save</span>
              </div>
              <div className="rounded-xl bg-blue-50/70 border border-blue-200/70 px-2.5 py-1.5">
                <span className="text-[#1E56E3] font-semibold block">RTO Shield</span>
                <span className="font-black text-[#1E56E3]">Live Risk AI</span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT ELEVATED AUTH CARD */}
        <div className="lg:col-span-5 flex items-center justify-center w-full">
          <div className="sk-hero-enter sk-hero-delay-2 sk-card-accent w-full max-w-md bg-white/95 backdrop-blur-sm rounded-[1.75rem] border border-slate-200/90 shadow-[0_28px_70px_-24px_rgba(15,31,75,0.28)] overflow-hidden">
            {/* Crisp Branded Card Header Band */}
            <div className="bg-gradient-to-r from-[#0F1F4B] via-[#17399D] to-[#1E56E3] px-5 sm:px-7 py-4 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/logo.jpg"
                  alt="SecureKaro Logistics"
                  className="w-8 h-8 rounded-xl object-cover bg-white border border-white/30 shrink-0"
                />
                <div className="min-w-0">
                  <span className="block text-sm font-black tracking-tight truncate">
                    {isSignUp ? 'Create Seller Account' : 'Seller Login'}
                  </span>
                  <span className="block text-[10.5px] text-blue-200 font-medium truncate">
                    From ₹31 / 500 gm · ₹0 monthly fee
                  </span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold text-white shrink-0">
                <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                <span>SSL</span>
              </span>
            </div>

            <div className="p-5 sm:p-7 space-y-5">

          {/* Mobile Hero Headline (compact above auth form) */}
          <div className="lg:hidden pb-3 border-b border-slate-100 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200/80 text-[10.5px] font-extrabold text-[#1E56E3]">
                <Truck className="w-3 h-3" />
                <span>From ₹31 / 500 gm</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-extrabold">
                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                <span>SSL Secured</span>
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight text-slate-900">
              Ship smarter across India.
            </h1>
            <a href="#rate-calculator" className="inline-flex items-center gap-1 text-xs font-bold text-[#1E56E3]">
              <span>Try live rate calculator below</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Full-Width Sliding Segmented Tab Switcher */}
          <div className="relative bg-slate-100/90 p-1 rounded-2xl grid grid-cols-2 text-sm font-medium text-slate-600 w-full border border-slate-200/70">
            <span
              aria-hidden="true"
              className="sk-seg-thumb absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-xl bg-white shadow-sm ring-1 ring-slate-200/60"
              style={{ transform: isSignUp ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)' }}
            />
            <button
              type="button"
              onClick={() => {
                setIsSignUp(false);
                setError('');
                onModeChange?.('login');
              }}
              className={`relative z-10 px-4 py-2.5 rounded-xl transition-colors text-center text-xs font-extrabold cursor-pointer ${!isSignUp ? 'text-[#1E56E3]' : 'hover:text-slate-900'}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(true);
                setError('');
                onModeChange?.('register');
              }}
              className={`relative z-10 px-4 py-2.5 rounded-xl transition-colors text-center text-xs font-extrabold cursor-pointer ${isSignUp ? 'text-[#1E56E3]' : 'hover:text-slate-900'}`}
            >
              Create Account
            </button>
          </div>

          {/* Heading (cross-transitions cleanly on Sign In ↔ Create Account) */}
          <div key={isSignUp ? 'heading-signup' : 'heading-login'} className="sk-panel-swap">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
              {isSignUp ? 'Start shipping in 60 seconds' : 'Welcome back'}
            </h2>
            <p className="text-slate-500 text-xs sm:text-[13px] mt-1">
              {isSignUp
                ? 'Free seller account · Compare live courier rates from ₹31 / 500 gm.'
                : 'Sign in to manage orders, live rates & WhatsApp NDR recovery.'}
            </p>
          </div>

          {/* Alert Error Message */}
          {error && (
            <div className="sk-panel-swap p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0"></span>
              <span>{error}</span>
            </div>
          )}

          {/* Redesigned Animated Form */}
          <form
            key={isSignUp ? 'form-signup' : 'form-login'}
            onSubmit={handleSubmit}
            className="space-y-3.5"
          >
            <input
              type="text"
              name="_hp_field"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', opacity: 0, pointerEvents: 'none' }}
            />

            {isSignUp ? (
              <>
                {/* Compact 2-column Full Name + Email row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sk-field-in sk-field-d1">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">Full Name</label>
                    <div className="relative">
                      <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        placeholder="Rahul Sharma"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 bg-[#F4F7FC] border border-slate-200/90 rounded-2xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-500/12 focus:border-[#1E56E3] focus:bg-white transition"
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold uppercase tracking-wide text-slate-600">Email</label>
                      {email && validateEmail(email).isValid && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                    </div>
                    <input
                      type="email"
                      required
                      placeholder="you@brand.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value.trim())}
                      className={`w-full px-3.5 py-2.5 bg-[#F4F7FC] border rounded-2xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:bg-white transition ${
                        email && validateEmail(email).isValid
                          ? 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/12'
                          : 'border-slate-200/90 focus:border-[#1E56E3] focus:ring-blue-500/12'
                      }`}
                    />
                  </div>
                </div>

                <div className="sk-field-in sk-field-d2">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">Mobile Number</label>
                  <PhoneInput
                    required
                    value={phone}
                    onChange={(val) => setPhone(val)}
                  />
                </div>
              </>
            ) : (
              <div className="sk-field-in sk-field-d1">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    Email or Mobile Number
                  </label>
                  {email && (
                    <span className={`text-[10px] font-mono font-bold flex items-center gap-1 ${
                      validateEmail(email).isValid || email.replace(/\D/g, '').length >= 10
                        ? 'text-emerald-600'
                        : 'text-slate-400'
                    }`}>
                      {validateEmail(email).isValid ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Valid Email</span>
                        </>
                      ) : email.replace(/\D/g, '').length >= 10 ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Valid Mobile</span>
                        </>
                      ) : null}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    placeholder="you@brand.com or 10-digit mobile"
                    value={email}
                    onChange={(e) => setEmail(e.target.value.trim())}
                    className={`w-full pl-10 pr-3.5 py-2.5 bg-[#F4F7FC] border rounded-2xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:bg-white transition ${
                      email && (validateEmail(email).isValid || email.replace(/\D/g, '').length >= 10)
                        ? 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/12'
                        : 'border-slate-200/90 focus:border-[#1E56E3] focus:ring-blue-500/12'
                    }`}
                  />
                </div>
              </div>
            )}

            <div className={isSignUp ? 'sk-field-in sk-field-d3' : 'sk-field-in sk-field-d2'}>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Password</label>
                {isSignUp && password && (
                  <span className={`text-[10px] font-mono font-bold ${password.length >= 6 ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {password.length >= 6 ? 'Strong ✓' : `${password.length}/6 chars`}
                  </span>
                )}
                {!isSignUp && (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      setResetErr('');
                      setResetMsg('');
                      setResetLoading(false);
                      setResetStep(1);
                      setShowForgotModal(true);
                    }}
                    className="text-xs text-[#1E56E3] font-bold hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 bg-[#F4F7FC] border border-slate-200/90 rounded-2xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-500/12 focus:border-[#1E56E3] focus:bg-white transition"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 min-w-[28px] min-h-[28px] flex items-center justify-center text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isSignUp && (
              <div className="sk-field-in sk-field-d4">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    Referral Code <span className="text-slate-400 font-normal normal-case">(Optional)</span>
                  </label>
                  {referralCode && (
                    <span className="text-[10.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Applied
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Tag className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="e.g. SK-7L7RR"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                    className="w-full pl-10 pr-3.5 py-2.5 bg-[#F4F7FC] border border-slate-200/90 rounded-2xl text-sm font-mono uppercase text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-500/12 focus:border-[#1E56E3] focus:bg-white transition"
                  />
                </div>
              </div>
            )}

            {!isSignUp && (
              <div className="flex items-center gap-2 pt-0.5 sk-field-in sk-field-d3">
                <input
                  type="checkbox"
                  id="remember"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500"
                />
                <label htmlFor="remember" className="text-xs text-slate-600 font-medium cursor-pointer">Keep me signed in for 30 days</label>
              </div>
            )}

            {/* DPDP Act, 2023 Explicit Statutory Consent (Single Non-Automated Checkbox) */}
            {isSignUp && (
              <div className="sk-field-in sk-field-d5">
                <label className="flex items-start gap-2.5 p-2.5 bg-[#F4F7FC] border border-slate-200/85 rounded-2xl cursor-pointer select-none transition hover:bg-slate-100/80">
                  <input
                    type="checkbox"
                    checked={agreedToDpdpConsent}
                    onChange={(e) => {
                      setAgreedToDpdpConsent(e.target.checked);
                      if (error) setError('');
                    }}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#1E56E3] focus:ring-blue-500 cursor-pointer shrink-0 transition"
                  />
                  <span className="text-[10.5px] text-slate-600 leading-snug">
                    I am <strong>18+</strong> and consent to processing my contact, delivery &amp; payment details for courier logistics under the{' '}
                    <button
                      type="button"
                      onClick={() => setShowLegalModal('terms')}
                      className="text-[#1E56E3] font-bold underline hover:text-blue-800 cursor-pointer"
                    >
                      Terms
                    </button>{' '}
                    &amp;{' '}
                    <button
                      type="button"
                      onClick={() => setShowLegalModal('privacy')}
                      className="text-[#1E56E3] font-bold underline hover:text-blue-800 cursor-pointer"
                    >
                      Privacy Policy
                    </button>{' '}
                    (<strong>DPDP Act, 2023</strong>).
                  </span>
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || (isSignUp && !agreedToDpdpConsent)}
              className="sk-cta-sheen btn-press w-full py-3.5 px-4 bg-gradient-to-r from-[#1E56E3] to-[#1240B8] hover:from-[#1649CC] hover:to-[#0E3399] text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-blue-600/25 transition flex items-center justify-center gap-2 disabled:opacity-50 mt-2 cursor-pointer"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <span>{isSignUp ? 'Create Free Account' : 'Sign In to Dashboard'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-slate-200"></div>
              <span className="flex-shrink mx-3 text-xs text-slate-600 font-normal">or</span>
              <div className="flex-grow border-t border-slate-200"></div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading || googleLoading}
              className="w-full py-3 px-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-medium text-xs rounded-xl shadow-2xs transition flex items-center justify-center gap-2.5 disabled:opacity-75 cursor-pointer"
            >
              {googleLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin shrink-0"></div>
                  <span className="text-xs text-blue-700 font-semibold">{googleLoadingMsg || 'Connecting with Google...'}</span>
                </div>
              ) : (
                <>
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>


          </form>

          {/* Trust & Regulatory Guarantee Bar */}
          <div className="pt-2 flex items-center justify-center gap-4 text-[10px] font-semibold text-slate-500 text-center">
            <span className="flex items-center gap-1">
              <Lock className="w-3 h-3 text-slate-400" />
              <span>256-Bit SSL</span>
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-600" />
              <span>RBI Regulated Trustee</span>
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#1E56E3]" />
              <span>Instant UPI</span>
            </span>
          </div>

          {/* PhonePe Merchant Compliance Active Policy Links */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-2 text-[11px] font-bold text-slate-500">
            <a
              href="/contact"
              onClick={(e) => { e.preventDefault(); setShowLegalModal('contact'); }}
              className="hover:text-[#1E56E3] hover:underline transition cursor-pointer"
            >
              Contact Us
            </a>
            <span>•</span>
            <a
              href="/terms"
              onClick={(e) => { e.preventDefault(); setShowLegalModal('terms'); }}
              className="hover:text-[#1E56E3] hover:underline transition cursor-pointer"
            >
              Terms & Conditions
            </a>
            <span>•</span>
            <a
              href="/privacy"
              onClick={(e) => { e.preventDefault(); setShowLegalModal('privacy'); }}
              className="hover:text-[#1E56E3] hover:underline transition cursor-pointer"
            >
              Privacy Policy
            </a>
            <span>•</span>
            <a
              href="/shipping"
              onClick={(e) => { e.preventDefault(); setShowLegalModal('shipping'); }}
              className="hover:text-[#1E56E3] hover:underline transition cursor-pointer"
            >
              Shipping & Delivery
            </a>
            <span>•</span>
            <a
              href="/refunds"
              onClick={(e) => { e.preventDefault(); setShowLegalModal('refunds'); }}
              className="hover:text-[#1E56E3] hover:underline transition cursor-pointer"
            >
              Refunds & Cancellations
            </a>
            <span>•</span>
            <a
              href="/pricing"
              onClick={(e) => { e.preventDefault(); setShowLegalModal('services'); }}
              className="hover:text-[#1E56E3] hover:underline transition cursor-pointer"
            >
              Products & Pricing (INR ₹)
            </a>
          </div>
          </div>
        </div>
      </div>
      </div>


      {/* FORGOT PASSWORD 2FA RESET MODAL */}
      {showForgotModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-6 relative">
            <button
              onClick={() => {
                setShowForgotModal(false);
                setResetLoading(false);
                setResetErr('');
                setResetMsg('');
              }}
              className="absolute right-5 top-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold text-sm flex items-center justify-center"
            >
              ✕
            </button>

            {/* STEP 1: Enter Email / Phone */}
            {resetStep === 1 && (
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center font-bold">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">Reset Your Password</h3>
                  <p className="text-xs text-slate-500 mt-1">Enter your registered email address or mobile number to receive a 6-digit security OTP verification code.</p>
                </div>

                {resetErr && (
                  <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">{resetErr}</div>
                )}

                <form onSubmit={handleSendResetOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address or Mobile Number</label>
                    <input
                      type="text"
                      required
                      placeholder="you@company.com or 10-digit mobile"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full py-3 px-4 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition flex items-center justify-center gap-2"
                  >
                    {resetLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <span>Send OTP Verification Code</span>}
                  </button>
                </form>
              </div>
            )}

            {/* STEP 2: Enter OTP & New Password */}
            {resetStep === 2 && (
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">Enter Security Code</h3>
                  <p className="text-xs text-slate-500 mt-1">Enter the 6-digit OTP code sent to <span className="font-bold text-slate-800">{forgotEmail}</span>.</p>
                </div>

                {resetErr && (
                  <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">{resetErr}</div>
                )}

                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">6-Digit OTP Code</label>
                    <FanDeckOtpInput
                      length={6}
                      value={resetOtp}
                      onChange={(val) => {
                        setResetOtp(val);
                        if (val) setResetErr('');
                      }}
                      status={resetLoading ? 'verifying' : resetErr && !resetErr.startsWith('Password') ? 'error' : 'idle'}
                      disabled={resetLoading}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">New Secure Password</label>
                    <input
                      type="password"
                      required
                      placeholder="••••••••"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
                    <input
                      type="password"
                      required
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full py-3 px-4 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition flex items-center justify-center gap-2"
                  >
                    {resetLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <span>Update Password & Unlock Account</span>}
                  </button>
                </form>
              </div>
            )}

            {/* STEP 3: Success */}
            {resetStep === 3 && (
              <div className="text-center space-y-4 py-2">
                <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <div>
                  <h3 className="text-2xl font-black text-slate-900">Password Reset Successful!</h3>
                  <p className="text-xs text-slate-500 mt-1">Your password has been updated. You can now sign in with your new password.</p>
                </div>
                <button
                  onClick={() => { setShowForgotModal(false); setPassword(newPassword || 'mySecurePassword123'); }}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-500/20 transition font-bold"
                >
                  Proceed to Sign In
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SIGN UP 2FA MOBILE OTP VERIFICATION MODAL */}
      {showSignUpOtpModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200 select-none">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-6 relative">
            <button
              onClick={() => setShowSignUpOtpModal(false)}
              className="absolute right-5 top-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold text-sm flex items-center justify-center"
            >
              ✕
            </button>

            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center font-bold">
              <ShieldCheck className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-xl font-extrabold text-slate-900">Verify Your Mobile Number</h3>
              <p className="text-xs text-slate-500 mt-1">
                Enter the 6-digit verification code sent via SMS to <span className="font-mono font-bold text-slate-900">{phone}</span> to complete your account registration.
              </p>
            </div>



            {signUpOtpErr && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">{signUpOtpErr}</div>
            )}

            <form onSubmit={handleVerifySignUpOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 text-center">6-Digit SMS Security Code</label>
                <FanDeckOtpInput
                  length={6}
                  value={signUpOtp}
                  onChange={(val) => {
                    setSignUpOtp(val);
                    if (val) setSignUpOtpErr('');
                  }}
                  onComplete={(val) => {
                    if (!signUpOtpLoading) {
                      handleVerifySignUpOtp(null, val);
                    }
                  }}
                  status={signUpOtpLoading ? 'verifying' : signUpOtpErr ? 'error' : 'idle'}
                  disabled={signUpOtpLoading}
                />
              </div>

              {/* Resend OTP Bar */}
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
                <span>
                  Didn't receive the SMS?{' '}
                  {signUpResendTimer > 0 && (
                    <span className="font-mono font-bold text-slate-700">({signUpResendTimer}s)</span>
                  )}
                </span>
                <button
                  type="button"
                  disabled={signUpResendTimer > 0 || signUpResending}
                  onClick={handleResendSignUpOtp}
                  className={`font-bold transition flex items-center gap-1.5 cursor-pointer ${signUpResendTimer > 0 || signUpResending
                    ? 'text-slate-300 cursor-not-allowed'
                    : 'text-[#1E56E3] hover:underline'
                    }`}
                >
                  {signUpResending ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <span>Resend OTP</span>
                  )}
                </button>
              </div>

              {signUpResendMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold text-center border border-emerald-200">
                  {signUpResendMsg}
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowSignUpOtpModal(false);
                    setSignUpOtp('');
                    setSignUpOtpErr('');
                    setSignUpResendMsg('');
                  }}
                  className="flex-1 py-3.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  ← Back
                </button>
                <button
                  type="submit"
                  disabled={signUpOtpLoading}
                  className="flex-[2] py-3.5 px-4 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/25 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  {signUpOtpLoading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <span>Verify & Create Account</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* REFERRAL CODE PROMPT MODAL — Asked after account creation & OTP verification */}
      {showReferralModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200 select-none">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-6 relative overflow-hidden">
            {/* Top decorative gradient bar */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-400 via-orange-500 to-[#1E56E3]" />

            {/* Skip button */}
            <button
              onClick={handleSkipReferralModal}
              className="absolute right-5 top-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold text-sm flex items-center justify-center transition cursor-pointer"
              title="Skip"
            >
              ✕
            </button>

            {/* Header with Gift Icon */}
            <div className="flex items-center gap-3 pt-2">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center font-bold shadow-md shadow-amber-500/20">
                <Gift className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-black tracking-wider uppercase text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-full inline-block mb-1">
                  SecureKaro Logistics Ambassador Program
                </span>
                <h3 className="text-xl font-extrabold text-slate-900">Have a Referral Code?</h3>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              If a merchant friend or supplier invited you, enter their unique invite code (e.g. <span className="font-mono font-bold text-slate-900">SK-7L7RR</span>) to link your accounts. When your first order is safely delivered, they unlock ₹30 Cash Credit!
            </p>

            {referralModalCode && !referralError && (
              <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200/90 text-xs text-amber-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Detected from invite pass: <span className="font-mono font-black">{referralModalCode}</span></span>
              </div>
            )}

            {referralSuccess && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{referralSuccess}</span>
              </div>
            )}

            {referralError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{referralError}</span>
              </div>
            )}

            <form onSubmit={handleApplyReferralModal} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Unique Referral Code</label>
                <div className="relative">
                  <input
                    type="text"
                    maxLength="12"
                    placeholder="e.g. SK-7L7RR"
                    value={referralModalCode}
                    onChange={(e) => {
                      setReferralModalCode(e.target.value.toUpperCase());
                      setReferralError('');
                    }}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-lg font-mono font-black text-slate-900 tracking-wider uppercase focus:ring-2 focus:ring-amber-500 focus:bg-white transition"
                    autoFocus
                  />
                  <Tag className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="submit"
                  disabled={referralLoading}
                  className="w-full py-3.5 px-4 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-orange-500/20 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {referralLoading ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <span>Apply Code &amp; Continue</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleSkipReferralModal}
                  disabled={referralLoading}
                  className="w-full py-2.5 px-4 bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-700 font-semibold text-xs rounded-xl transition flex items-center justify-center cursor-pointer"
                >
                  I don't have a code — Skip this step
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ROLE IDENTIFICATION MODAL — shown after OTP verification for new users */}
      {showRoleModal && (
        <div className="fixed inset-0 bg-blue-950/25 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl p-8 max-w-lg w-full shadow-2xl border border-slate-100 space-y-6 relative overflow-hidden">
            {/* Decorative gradient top bar */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#1E56E3] via-blue-400 to-indigo-500 rounded-t-3xl" />

            {/* Header */}
            <div className="flex items-center gap-3 pt-2">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-900">One last step!</h3>
                <p className="text-xs text-slate-500">Help us personalise your SecureKaro experience</p>
              </div>
            </div>

            {/* Step indicator */}
            <div className="flex items-center gap-2">
              <div className={`h-1.5 flex-1 rounded-full transition-all ${roleModalStep >= 1 ? 'bg-[#1E56E3]' : 'bg-slate-200'}`} />
              <div className={`h-1.5 flex-1 rounded-full transition-all ${roleModalStep >= 2 ? 'bg-[#1E56E3]' : 'bg-slate-200'}`} />
              {selectedRoleType === 'Supplier' && (
                <div className={`h-1.5 flex-1 rounded-full transition-all ${roleModalStep >= 3 ? 'bg-[#1E56E3]' : 'bg-slate-200'}`} />
              )}
            </div>

            {/* STEP 1: Who are you? */}
            {roleModalStep === 1 && (
              <div className="space-y-5">
                <div>
                  <p className="text-sm font-bold text-slate-800 mb-3">Who are you on SecureKaro?</p>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedRoleType('Supplier')}
                      className={`p-5 rounded-2xl border-2 text-left transition-all duration-200 flex flex-col gap-3 ${selectedRoleType === 'Supplier'
                        ? 'border-[#1E56E3] bg-blue-50 shadow-md shadow-blue-100'
                        : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-slate-100'
                        }`}
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${selectedRoleType === 'Supplier' ? 'bg-[#1E56E3] text-white' : 'bg-slate-200 text-slate-500'
                        }`}>
                        <ShoppingBag className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-slate-900">Seller / Supplier</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">I dispatch goods and want payment protection</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedRoleType('Receiver')}
                      className={`p-5 rounded-2xl border-2 text-left transition-all duration-200 flex flex-col gap-3 ${selectedRoleType === 'Receiver'
                        ? 'border-[#1E56E3] bg-blue-50 shadow-md shadow-blue-100'
                        : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-slate-100'
                        }`}
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${selectedRoleType === 'Receiver' ? 'bg-[#1E56E3] text-white' : 'bg-slate-200 text-slate-500'
                        }`}>
                        <UserCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-slate-900">Buyer / Receiver</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">I receive goods and track delivery status</p>
                      </div>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!selectedRoleType}
                  onClick={() => {
                    if (selectedRoleType === 'Receiver') {
                      // Receivers skip platform question — go directly to dashboard
                      handleRoleConfirm('independent', {});
                    } else {
                      setRoleModalStep(2);
                    }
                  }}
                  className="w-full py-3.5 px-4 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-sm rounded-xl shadow-lg shadow-blue-500/25 transition flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span>Continue</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* STEP 2: Platform type (only for Suppliers) */}
            {roleModalStep === 2 && (
              <div className="space-y-5">
                <div>
                  <p className="text-sm font-bold text-slate-800 mb-1">How do you sell?</p>
                  <p className="text-xs text-slate-500 mb-4">This helps us tailor tools and features for your workflow.</p>
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setSelectedPlatform('independent')}
                      className={`w-full p-4 rounded-2xl border-2 text-left transition-all duration-200 flex items-center gap-4 ${selectedPlatform === 'independent'
                        ? 'border-[#1E56E3] bg-blue-50 shadow-md shadow-blue-100'
                        : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                        }`}
                    >
                      <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${selectedPlatform === 'independent' ? 'bg-[#1E56E3] text-white' : 'bg-slate-200 text-slate-500'
                        }`}>
                        <Store className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <p className="font-bold text-sm text-slate-900">Independent Seller</p>
                        <p className="text-[11px] text-slate-500">I run my own store, D2C brand, or personal business</p>
                      </div>
                      {selectedPlatform === 'independent' && <CheckCircle2 className="w-5 h-5 text-[#1E56E3] shrink-0" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedPlatform('ecommerce')}
                      className={`w-full p-4 rounded-2xl border-2 text-left transition-all duration-200 flex items-center gap-4 ${selectedPlatform === 'ecommerce'
                        ? 'border-[#1E56E3] bg-blue-50 shadow-md shadow-blue-100'
                        : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                        }`}
                    >
                      <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${selectedPlatform === 'ecommerce' ? 'bg-[#1E56E3] text-white' : 'bg-slate-200 text-slate-500'
                        }`}>
                        <Package className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <p className="font-bold text-sm text-slate-900">E-Commerce Platform Seller</p>
                        <p className="text-[11px] text-slate-500">I sell on Amazon, Flipkart, Meesho, Shopify, etc.</p>
                      </div>
                      {selectedPlatform === 'ecommerce' && <CheckCircle2 className="w-5 h-5 text-[#1E56E3] shrink-0" />}
                    </button>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setRoleModalStep(1)}
                    className="py-3 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm rounded-xl transition"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={!selectedPlatform}
                    onClick={() => setRoleModalStep(3)}
                    className="flex-1 py-3.5 px-4 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-sm rounded-xl shadow-lg shadow-blue-500/25 transition flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>Set Pickup Address</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Seller Courier Pickup Address */}
            {roleModalStep === 3 && (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="p-1.5 rounded-lg bg-blue-50 text-[#1E56E3]">
                      <Truck className="w-4 h-4" />
                    </div>
                    <p className="text-sm font-bold text-slate-800">Where should couriers pick up parcels?</p>
                  </div>
                  <p className="text-xs text-slate-500">
                    Logistics partners (Delhivery, BlueDart, DTDC, India Post) will dispatch pickup executives to this address when you create shipments.
                  </p>
                </div>

                {sellerAddressError && (
                  <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold border border-rose-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{sellerAddressError}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Shop / Flat / Warehouse / Street Address *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Shop 12, Ground Floor, MG Road Market / Plot 44 Industrial Area"
                      value={sellerAddress.street}
                      onChange={(e) => setSellerAddress({ ...sellerAddress, street: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">City / District *</label>
                      <input
                        type="text"
                        placeholder="e.g. Bengaluru / Mumbai"
                        value={sellerAddress.city}
                        onChange={(e) => setSellerAddress({ ...sellerAddress, city: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-500 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">State *</label>
                      <input
                        type="text"
                        placeholder="e.g. Karnataka / Maharashtra"
                        value={sellerAddress.state}
                        onChange={(e) => setSellerAddress({ ...sellerAddress, state: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-500 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-slate-700">6-Digit Pincode *</label>
                        {sellerAddress.pincode && (
                          <span className={`text-[10px] font-mono font-bold flex items-center gap-1 ${validatePincode(sellerAddress.pincode).isValid ? 'text-emerald-600' : 'text-slate-400'
                            }`}>
                            {validatePincode(sellerAddress.pincode).isValid ? (
                              <>
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Valid ✓</span>
                              </>
                            ) : (
                              <span>{sellerAddress.pincode.length}/6</span>
                            )}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        maxLength={6}
                        placeholder="e.g. 560001"
                        value={sellerAddress.pincode}
                        onChange={(e) => setSellerAddress({ ...sellerAddress, pincode: sanitizePincode(e.target.value) })}
                        className={`w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:bg-white transition ${sellerAddress.pincode && validatePincode(sellerAddress.pincode).isValid
                          ? 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/15'
                          : sellerAddress.pincode && sellerAddress.pincode.length === 6 && !validatePincode(sellerAddress.pincode).isValid
                            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15 bg-rose-50/40'
                            : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500'
                          }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Nearby Landmark (Optional)</label>
                      <input
                        type="text"
                        placeholder="e.g. Opp Metro Station"
                        value={sellerAddress.landmark}
                        onChange={(e) => setSellerAddress({ ...sellerAddress, landmark: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:ring-2 focus:ring-blue-500 focus:bg-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setRoleModalStep(2)}
                    className="py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!sellerAddress.street || !sellerAddress.pincode || sellerAddress.pincode.length !== 6) {
                        setSellerAddressError('Please enter your street address and a valid 6-digit pincode.');
                        return;
                      }
                      setSellerAddressError('');
                      handleRoleConfirm();
                    }}
                    className="flex-1 py-3 px-4 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/25 transition flex items-center justify-center gap-2"
                  >
                    <span>Save Pickup Address & Launch Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => handleRoleConfirm(undefined, {})}
                    className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 underline"
                  >
                    I'll add pickup address later from my profile
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PHONEPE MERCHANT LEGAL COMPLIANCE POPUP MODAL */}
      {showLegalModal && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-[#F7F9FC] rounded-3xl max-w-5xl w-full shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto relative my-8">
            <button
              onClick={() => setShowLegalModal(null)}
              className="absolute right-6 top-6 z-20 w-9 h-9 rounded-full bg-slate-900 text-white font-bold text-sm flex items-center justify-center shadow-lg hover:bg-slate-800 transition"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
            <React.Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Loading terms...</div>}><LegalComplianceView initialTab={showLegalModal} /></React.Suspense>
          </div>
        </div>
      )}

      {/* FIRST-TIME GOOGLE SIGN UP SMS PHONE VERIFICATION MODAL */}
      {showGoogleFirstTimeModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200 select-none">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-6 relative">
            <button
              type="button"
              onClick={handleCancelGooglePhoneVerification}
              className="absolute top-6 right-6 p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              title="Cancel and return to sign in"
              aria-label="Cancel phone verification"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center font-bold">
              <ShieldCheck className="w-6 h-6" />
            </div>

            {googleStep === 1 && (
              <>
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">Verify Mobile Number</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Complete your Google sign-up by verifying your mobile phone number with a 6-digit SMS OTP code.
                  </p>
                </div>

                {googleProfileErr && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {googleProfileErr}
                  </div>
                )}

                <form onSubmit={handleSendGooglePhoneOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="Rahul Sharma"
                      value={googleProfileData.fullName}
                      onChange={(e) => setGoogleProfileData({ ...googleProfileData, fullName: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                    <PhoneInput
                      required
                      value={googleProfileData.phone}
                      onChange={(val) => setGoogleProfileData({ ...googleProfileData, phone: val })}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={googleProfileLoading}
                    className="w-full py-3.5 px-4 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/25 transition flex items-center justify-center gap-2 mt-4 disabled:opacity-50"
                  >
                    {googleProfileLoading ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <span>Send SMS Verification Code</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              </>
            )}

            {googleStep === 2 && (
              <>
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">Enter 6-Digit Security Code</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Enter the 6-digit SMS verification code sent to <span className="font-mono font-bold text-slate-900">{googleProfileData.phone}</span>.
                  </p>
                </div>



                {googleProfileErr && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {googleProfileErr}
                  </div>
                )}

                <form onSubmit={handleVerifyGooglePhoneOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 text-center">6-Digit SMS Security Code</label>
                    <FanDeckOtpInput
                      length={6}
                      value={googleOtpCode}
                      onChange={(val) => {
                        setGoogleOtpCode(val);
                        if (val) setGoogleProfileErr('');
                      }}
                      onComplete={(val) => {
                        if (!googleProfileLoading) {
                          handleVerifyGooglePhoneOtp(null, val);
                        }
                      }}
                      status={googleProfileLoading ? 'verifying' : googleProfileErr ? 'error' : 'idle'}
                      disabled={googleProfileLoading}
                    />
                  </div>

                  {/* Resend Code */}
                  <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
                    <span>
                      Didn't get code?{' '}
                      {googleResendTimer > 0 && (
                        <span className="font-mono font-bold text-slate-700">({googleResendTimer}s)</span>
                      )}
                    </span>
                    <button
                      type="button"
                      disabled={googleResendTimer > 0 || googleResending}
                      onClick={handleResendGooglePhoneOtp}
                      className={`font-bold transition flex items-center gap-1 cursor-pointer ${googleResendTimer > 0 || googleResending
                        ? 'text-slate-300 cursor-not-allowed'
                        : 'text-[#1E56E3] hover:underline'
                        }`}
                    >
                      {googleResending ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Sending...</span>
                        </>
                      ) : (
                        <span>Resend OTP</span>
                      )}
                    </button>
                  </div>

                  {googleResendMsg && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold text-center border border-emerald-200">
                      {googleResendMsg}
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => { setGoogleStep(1); setGoogleProfileErr(''); setGoogleResendMsg(''); }}
                      className="py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={googleProfileLoading}
                      className="flex-1 py-3.5 px-4 bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/25 transition flex items-center justify-center gap-2 disabled:opacity-50 font-bold text-xs cursor-pointer"
                    >
                      {googleProfileLoading ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      ) : (
                        <>
                          <span>Verify</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </>
            )}

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={handleCancelGooglePhoneVerification}
                className="text-xs text-slate-500 hover:text-rose-600 font-semibold transition cursor-pointer"
              >
                ← Back to Sign In (Cancel Verification)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Merchant Compliance Legal Disclosures Modal */}
      {showLegalModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] shadow-2xl border border-slate-100 flex flex-col relative overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <span className="font-extrabold text-sm text-slate-800">Merchant Compliance &amp; Legal Policies</span>
              <button
                type="button"
                onClick={() => setShowLegalModal(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-sm flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <React.Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Loading terms...</div>}><LegalComplianceView initialTab={showLegalModal} /></React.Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Invisible reCAPTCHA container for Firebase Phone Auth */}
      <div id="recaptcha-container"></div>
      </div>

      {/* Public Pricing, Weight Estimator, Features & Corporate Footer (Seller Portal) */}
      {typeof window !== 'undefined' && window.location.hostname.toLowerCase() !== 'buyer.securekaro.in' && (
        <PublicLandingSections
          onScrollToAuth={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          onOpenLegal={(tab) => setShowLegalModal(tab)}
          onOpenTrack={onOpenPublicTrack}
        />
      )}
    </div>
  );
}
