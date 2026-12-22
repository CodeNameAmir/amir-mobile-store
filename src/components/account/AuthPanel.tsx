import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  AtSign,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { API_BASE_URL, authApi, type PasswordLoginResponse, type SendOtpResponse } from '../../lib/authApi';
import type { OtpPurpose } from '../../types/store';
import {
  generateUsernameSuggestions,
  getPasswordStrength,
  isValidEmail,
  isValidOtpCode,
  normalizeEmail,
  normalizeOtpCode,
  normalizeUsername,
  validateSignupForm,
  validateUsername,
} from '../../utils/authLogic';
import { formatDigits } from '../../utils/storeLogic';

type AuthTab = 'password-login' | 'otp-login' | 'signup' | 'reset-password';

interface OtpPendingState {
  identifier: string;
  displayTarget: string;
  purpose: OtpPurpose;
  twoFactorToken?: string;
  provider: 'resend' | 'sandbox-preview';
  previewCode?: string;
  warning?: string;
  cooldown: number;
}

export const AuthPanel: React.FC = () => {
  const { numeralMode, setAuthenticatedUser, loginDemoUser, showToast } = useStore();

  const [tab, setTab] = useState<AuthTab>('password-login');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [offerSignupEmail, setOfferSignupEmail] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const googlePopupRef = useRef<Window | null>(null);
  const googlePollRef = useRef<number | null>(null);
  const pendingGoogleCheckUntilRef = useRef<number>(0);
  const googleSessionCheckInFlightRef = useRef<boolean>(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Signup fields
  const [signupName, setSignupName] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [showSignupPw, setShowSignupPw] = useState(false);

  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    checkedNormalized: string;
    valid?: boolean;
    available?: boolean;
    error?: string;
    suggestions?: string[];
  }>({ checking: false, checkedNormalized: '' });

  // Reset password fields
  const [resetEmail, setResetEmail] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [showResetPw, setShowResetPw] = useState(false);

  // OTP & 2FA Verification state
  const [otpPending, setOtpPending] = useState<OtpPendingState | null>(null);
  const [otpCode, setOtpCode] = useState('');

  useEffect(() => {
    if (!otpPending || otpPending.cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpPending((prev) =>
        prev && prev.cooldown > 0 ? { ...prev, cooldown: prev.cooldown - 1 } : prev
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpPending?.cooldown, otpPending?.identifier]);

  useEffect(() => {
    if (tab !== 'signup') return;
    const normalized = normalizeUsername(signupUsername);
    if (!normalized) {
      setUsernameStatus({ checking: false, checkedNormalized: '' });
      return;
    }
    const clientCheck = validateUsername(normalized);
    if (!clientCheck.valid) {
      setUsernameStatus({
        checking: false,
        checkedNormalized: normalized,
        valid: false,
        available: false,
        error: clientCheck.error,
        suggestions: generateUsernameSuggestions(signupEmail || signupName || normalized),
      });
      return;
    }

    let active = true;
    setUsernameStatus((prev) => ({ ...prev, checking: true, checkedNormalized: normalized }));
    const timer = window.setTimeout(() => {
      authApi
        .checkUsernameAvailability(normalized, signupEmail || signupName)
        .then((res) => {
          if (!active) return;
          setUsernameStatus({
            checking: false,
            checkedNormalized: res.normalized,
            valid: res.valid,
            available: res.available,
            error: res.error,
            suggestions: res.suggestions,
          });
        })
        .catch(() => {
          if (!active) return;
          setUsernameStatus({ checking: false, checkedNormalized: normalized });
        });
    }, 320);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [signupEmail, signupName, signupUsername, tab]);

  const quickUsernameSuggestions = useMemo(() => {
    if (usernameStatus.suggestions && usernameStatus.suggestions.length > 0) {
      return usernameStatus.suggestions;
    }
    if (!signupName.trim() && !signupEmail.trim()) return [];
    return generateUsernameSuggestions(signupEmail || signupName);
  }, [signupEmail, signupName, usernameStatus.suggestions]);

  const stopGooglePolling = useCallback(() => {
    if (googlePollRef.current !== null) {
      window.clearInterval(googlePollRef.current);
      googlePollRef.current = null;
    }
  }, []);

  const completeGoogleLogin = useCallback(async (showMissingSessionError = true) => {
    if (googleSessionCheckInFlightRef.current) return false;
    googleSessionCheckInFlightRef.current = true;
    try {
      const res = await authApi.getMe();
      if (res.authenticated && res.user) {
        pendingGoogleCheckUntilRef.current = 0;
        stopGooglePolling();
        googlePopupRef.current = null;
        setGoogleLoading(false);
        loginDemoUser(res.user);
        return true;
      }
      if (showMissingSessionError) {
        setErrorMsg(
          'ورود با گوگل انجام شد اما نشست کاربری در مرورگر ذخیره نشد. لطفاً کوکی‌های مرورگر را بررسی کرده و دوباره تلاش کنید.'
        );
      }
      return false;
    } catch (err) {
      if (showMissingSessionError) {
        setErrorMsg(
          err instanceof Error ? err.message : 'خطا در دریافت اطلاعات حساب کاربری پس از ورود با گوگل.'
        );
      }
      return false;
    } finally {
      googleSessionCheckInFlightRef.current = false;
    }
  }, [loginDemoUser, stopGooglePolling]);

  useEffect(() => {
    const expectedOrigin = (() => {
      if (typeof window === 'undefined') return '';
      if (!API_BASE_URL) return window.location.origin;
      try {
        return new URL(API_BASE_URL, window.location.origin).origin;
      } catch {
        return window.location.origin;
      }
    })();

    const handleMessage = (event: MessageEvent) => {
      if (!expectedOrigin || event.origin !== expectedOrigin) return;
      if (!googlePopupRef.current || event.source !== googlePopupRef.current) return;

      const data = event.data as { type?: string; error?: string } | null;
      if (data?.type === 'GOOGLE_AUTH_SUCCESS') {
        pendingGoogleCheckUntilRef.current = 0;
        stopGooglePolling();
        googlePopupRef.current = null;
        setGoogleLoading(false);
        setErrorMsg(null);
        void completeGoogleLogin(true);
      } else if (data?.type === 'GOOGLE_AUTH_ERROR') {
        pendingGoogleCheckUntilRef.current = 0;
        stopGooglePolling();
        googlePopupRef.current = null;
        setGoogleLoading(false);
        setErrorMsg(
          typeof data.error === 'string' && data.error.trim()
            ? data.error
            : 'ورود با حساب گوگل ناموفق بود.'
        );
      }
    };

    const handleReturnFocus = () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() > pendingGoogleCheckUntilRef.current) return;
      void completeGoogleLogin(false);
    };

    window.addEventListener('message', handleMessage);
    window.addEventListener('focus', handleReturnFocus);
    document.addEventListener('visibilitychange', handleReturnFocus);
    return () => {
      window.removeEventListener('message', handleMessage);
      window.removeEventListener('focus', handleReturnFocus);
      document.removeEventListener('visibilitychange', handleReturnFocus);
      stopGooglePolling();
    };
  }, [completeGoogleLogin, stopGooglePolling]);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setOfferSignupEmail(null);
    setGoogleLoading(true);
    try {
      const { url } = await authApi.getGoogleAuthUrl();
      const popup = window.open(
        url,
        'amir_google_oauth',
        'width=520,height=660,scrollbars=yes,resizable=yes'
      );
      if (!popup) {
        setGoogleLoading(false);
        setErrorMsg(
          'پنجره بازشو (Popup) توسط مرورگر مسدود شد. لطفاً اجازه باز شدن پنجره را فعال کرده و دوباره تلاش کنید.'
        );
        return;
      }

      googlePopupRef.current = popup;
      pendingGoogleCheckUntilRef.current = Date.now() + 3 * 60 * 1000;
      stopGooglePolling();
      let ticks = 0;
      googlePollRef.current = window.setInterval(async () => {
        ticks += 1;
        if (popup.closed) {
          stopGooglePolling();
          googlePopupRef.current = null;
          setGoogleLoading(false);
          await completeGoogleLogin(false);
          return;
        }
        if (ticks % 4 === 0) {
          const ok = await completeGoogleLogin(false);
          if (ok) {
            try {
              popup.close();
            } catch {
              // Ignore cross-origin close restrictions
            }
          }
        }
      }, 500);
    } catch (err) {
      pendingGoogleCheckUntilRef.current = 0;
      setGoogleLoading(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'امکان شروع ورود با حساب گوگل وجود ندارد.'
      );
    }
  };

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setErrorMsg(null);
    setOfferSignupEmail(null);
    setFieldErrors({});
    setOtpPending(null);
    setOtpCode('');
  };

  const applyOtpResponse = (
    identifier: string,
    displayTarget: string,
    purpose: OtpPurpose,
    res: SendOtpResponse | PasswordLoginResponse,
    twoFactorToken?: string
  ) => {
    setOtpPending({
      identifier,
      displayTarget,
      purpose,
      twoFactorToken,
      provider: res.provider || 'resend',
      previewCode: res.previewCode,
      warning: res.warning,
      cooldown: res.cooldownSeconds || 60,
    });
    setOtpCode('');
    if (res.provider === 'resend') {
      showToast(
        purpose === 'login-2fa'
          ? 'کد تایید دومرحله‌ای به ایمیل شما ارسال شد.'
          : 'کد تایید ۶ رقمی به ایمیل شما ارسال شد.',
        'success'
      );
    } else {
      showToast('کد تایید موقت صادر شد.', 'info');
    }
  };

  const validateLoginIdentifier = (raw: string): { valid: boolean; value: string; isEmail: boolean; error?: string } => {
    const trimmed = raw.trim();
    if (!trimmed) {
      return { valid: false, value: '', isEmail: false, error: 'لطفاً ایمیل یا نام کاربری خود را وارد کنید.' };
    }
    if (trimmed.includes('@') && !trimmed.startsWith('@')) {
      const em = normalizeEmail(trimmed);
      if (!isValidEmail(em)) {
        return { valid: false, value: em, isEmail: true, error: 'آدرس ایمیل واردشده معتبر نیست.' };
      }
      return { valid: true, value: em, isEmail: true };
    }
    const unameCheck = validateUsername(trimmed);
    if (!unameCheck.valid) {
      return {
        valid: false,
        value: unameCheck.normalized,
        isEmail: false,
        error: unameCheck.error || 'نام کاربری یا ایمیل معتبر وارد کنید.',
      };
    }
    return { valid: true, value: unameCheck.normalized, isEmail: false };
  };

  const handleRequestOtpLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setOfferSignupEmail(null);
    const idCheck = validateLoginIdentifier(loginEmail);
    if (!idCheck.valid) {
      setFieldErrors({ loginEmail: idCheck.error || 'ایمیل یا نام کاربری معتبر وارد کنید.' });
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await authApi.sendOtp({
        ...(idCheck.isEmail ? { email: idCheck.value } : {}),
        identifier: idCheck.value,
        purpose: 'login',
      });
      applyOtpResponse(
        idCheck.value,
        res.maskedEmail || (idCheck.isEmail ? idCheck.value : `@${idCheck.value}`),
        'login',
        res
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در ارسال کد تایید.';
      setErrorMsg(message);
      if (idCheck.isEmail && message.includes('ثبت نشده است')) {
        setOfferSignupEmail(idCheck.value);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setOfferSignupEmail(null);
    const idCheck = validateLoginIdentifier(loginEmail);
    const nextErrors: Record<string, string> = {};
    if (!idCheck.valid) {
      nextErrors.loginEmail = idCheck.error || 'ایمیل یا نام کاربری معتبر وارد کنید.';
    }
    if (!loginPassword) {
      nextErrors.loginPassword = 'رمز عبور را وارد کنید.';
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await authApi.loginWithPassword({
        ...(idCheck.isEmail ? { email: idCheck.value } : {}),
        identifier: idCheck.value,
        password: loginPassword,
      });
      if (res.requires2FA && res.twoFactorToken) {
        applyOtpResponse(
          idCheck.value,
          res.maskedEmail || res.email || `@${idCheck.value}`,
          'login-2fa',
          res,
          res.twoFactorToken
        );
        return;
      }
      if (res.user) {
        setAuthenticatedUser(res.user);
        showToast(`خوش آمدید، ${res.user.fullName}`, 'success');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ورود به حساب کاربری.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setOfferSignupEmail(null);
    const normalizedUsername = normalizeUsername(signupUsername);
    const errors = validateSignupForm({
      fullName: signupName,
      username: normalizedUsername || undefined,
      email: signupEmail,
      phone: signupPhone,
      password: signupPassword,
      confirmPassword: signupConfirmPassword,
    });
    if (
      normalizedUsername &&
      usernameStatus.checkedNormalized === normalizedUsername &&
      usernameStatus.available === false
    ) {
      errors.username = usernameStatus.error || 'این نام کاربری قبلاً انتخاب شده است.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const email = normalizeEmail(signupEmail);
    setSubmitting(true);
    try {
      const res = await authApi.sendOtp({
        email,
        username: normalizedUsername || undefined,
        purpose: 'signup',
        fullName: signupName.trim(),
        phone: signupPhone.trim(),
        password: signupPassword,
      });
      applyOtpResponse(email, email, 'signup', res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارسال کد تایید ثبت‌نام.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setOfferSignupEmail(null);
    const idCheck = validateLoginIdentifier(resetEmail);
    if (!idCheck.valid) {
      setFieldErrors({ resetEmail: idCheck.error || 'ایمیل یا نام کاربری معتبر وارد کنید.' });
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await authApi.sendOtp({
        ...(idCheck.isEmail ? { email: idCheck.value } : {}),
        identifier: idCheck.value,
        purpose: 'reset-password',
      });
      applyOtpResponse(
        idCheck.value,
        res.maskedEmail || (idCheck.isEmail ? idCheck.value : `@${idCheck.value}`),
        'reset-password',
        res
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارسال کد بازیابی.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpPending) return;
    setErrorMsg(null);

    const normalized = normalizeOtpCode(otpCode);
    const nextErrors: Record<string, string> = {};
    if (!isValidOtpCode(normalized)) {
      nextErrors.otpCode = 'کد تایید باید دقیقاً ۶ رقم باشد.';
    }
    if (otpPending.purpose === 'reset-password') {
      const strength = getPasswordStrength(resetNewPassword);
      if (!strength.valid) {
        nextErrors.resetNewPassword = 'رمز عبور جدید باید حداقل ۸ کاراکتر و شامل حرف و عدد باشد.';
      }
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const res =
        otpPending.purpose === 'login-2fa' && otpPending.twoFactorToken
          ? await authApi.verifyTwoFactor({
              twoFactorToken: otpPending.twoFactorToken,
              code: normalized,
            })
          : await authApi.verifyOtp({
              ...(otpPending.identifier.includes('@') && !otpPending.identifier.startsWith('@')
                ? { email: otpPending.identifier }
                : {}),
              identifier: otpPending.identifier,
              purpose: otpPending.purpose,
              code: normalized,
              newPassword:
                otpPending.purpose === 'reset-password' ? resetNewPassword : undefined,
            });

      if (res.user) {
        setAuthenticatedUser(res.user);
        setOtpPending(null);
        showToast(
          otpPending.purpose === 'signup'
            ? `ثبت‌نام با موفقیت تکمیل شد؛ خوش آمدید ${res.user.fullName}`
            : otpPending.purpose === 'reset-password'
            ? 'رمز عبور تغییر یافت و وارد حساب کاربری شدید.'
            : `خوش آمدید، ${res.user.fullName}`,
          'success'
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'کد تایید نامعتبر است.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpPending || otpPending.cooldown > 0) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (otpPending.purpose === 'login-2fa' && otpPending.twoFactorToken) {
        const res = await authApi.resendTwoFactor({
          twoFactorToken: otpPending.twoFactorToken,
        });
        applyOtpResponse(
          otpPending.identifier,
          otpPending.displayTarget,
          'login-2fa',
          res,
          otpPending.twoFactorToken
        );
        return;
      }

      const normalizedUsername = normalizeUsername(signupUsername);
      const isEmailTarget =
        otpPending.identifier.includes('@') && !otpPending.identifier.startsWith('@');
      const res = await authApi.sendOtp({
        ...(isEmailTarget ? { email: otpPending.identifier } : {}),
        identifier: otpPending.identifier,
        purpose: otpPending.purpose,
        ...(otpPending.purpose === 'signup'
          ? {
              username: normalizedUsername || undefined,
              fullName: signupName.trim(),
              phone: signupPhone.trim(),
              password: signupPassword,
            }
          : {}),
      });
      applyOtpResponse(
        otpPending.identifier,
        res.maskedEmail || otpPending.displayTarget,
        otpPending.purpose,
        res
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'امکان ارسال مجدد وجود ندارد.');
    } finally {
      setSubmitting(false);
    }
  };

  const signupStrength = getPasswordStrength(signupPassword);
  const resetStrength = getPasswordStrength(resetNewPassword);

  return (
    <section className="max-w-[560px] mx-auto">
      <div className="bento-card overflow-hidden">
        {/* Clean Branded Header Strip */}
        <div className="px-6 sm:px-8 pt-6 pb-5 bg-[#F6F7F9] dark:bg-[#0E0E11] border-b border-[#E4E6EB] dark:border-[#27272A] flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-white dark:bg-[#18181B] border border-[#E4E6EB] dark:border-[#27272A] p-1 flex items-center justify-center shrink-0">
            <img
              src="/assets/logo-nobg-96.webp"
              alt="لوگوی فروشگاه موبایل امیر"
              width={40}
              height={40}
              decoding="async"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-[#111114] dark:text-[#F8F9FA]">
              حساب کاربری فروشگاه موبایل امیر
            </h1>
            <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] mt-1">
              ورود به پنل خریدار، پیگیری مرسوله‌ها و مدیریت آدرس‌های ارسال
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Mode Switch Tabs */}
          {!otpPending && (
            <div
              role="tablist"
              aria-label="روش احراز هویت"
              className="grid grid-cols-3 gap-1 p-1 bg-[#EBEDF1] dark:bg-[#18181B] border border-[#E4E6EB] dark:border-[#27272A] rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'password-login' || tab === 'reset-password'}
                onClick={() => switchTab('password-login')}
                className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === 'password-login' || tab === 'reset-password'
                    ? 'bg-white dark:bg-[#111114] text-[var(--accent)] dark:text-[var(--accent)] font-semibold border border-[#E4E6EB] dark:border-[#27272A]'
                    : 'text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                }`}
              >
                ورود با رمز عبور
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'otp-login'}
                onClick={() => switchTab('otp-login')}
                className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === 'otp-login'
                    ? 'bg-white dark:bg-[#111114] text-[var(--accent)] dark:text-[var(--accent)] font-semibold border border-[#E4E6EB] dark:border-[#27272A]'
                    : 'text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                }`}
              >
                ورود با کد ایمیل
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'signup'}
                onClick={() => switchTab('signup')}
                className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === 'signup'
                    ? 'bg-white dark:bg-[#111114] text-[var(--accent)] dark:text-[var(--accent)] font-semibold border border-[#E4E6EB] dark:border-[#27272A]'
                    : 'text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]'
                }`}
              >
                ثبت‌نام جدید
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#FEF3F2] dark:bg-[#2F1517] border border-[#FECDCA] dark:border-[#7A271A] text-xs font-medium text-[#B42318] dark:text-[#FDA29B] leading-6 space-y-2"
            >
              <p>{errorMsg}</p>
              {offerSignupEmail && (
                <button
                  type="button"
                  onClick={() => {
                    const emailToCopy = offerSignupEmail;
                    switchTab('signup');
                    setSignupEmail(emailToCopy);
                  }}
                  className="btn-tap min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#111114] border border-[#FECDCA] dark:border-[#7A271A] text-[var(--accent)] dark:text-[var(--accent)] hover:bg-[var(--accent-soft)] dark:hover:bg-[#062C22] transition-colors font-medium"
                >
                  <UserPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>ساخت حساب کاربری با همین ایمیل</span>
                </button>
              )}
            </div>
          )}

          {/* OTP / 2FA Verification Step */}
          {otpPending ? (
            <form onSubmit={handleVerifyOtp} className="space-y-5" noValidate>
              <div className="p-4 rounded-xl bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] dark:border-[color-mix(in_srgb,var(--accent)_35%,transparent)] space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {otpPending.purpose === 'login-2fa' && (
                      <ShieldCheck className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)] shrink-0" strokeWidth={1.5} />
                    )}
                    <span className="text-xs font-semibold text-[#111114] dark:text-[#F8F9FA]">
                      {otpPending.purpose === 'login-2fa'
                        ? 'تایید دومرحله‌ای (2FA): '
                        : 'تایید ایمیل: '}
                      <span dir="ltr" className="text-[var(--accent)] dark:text-[var(--accent)] font-mono">
                        {otpPending.displayTarget}
                      </span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpPending(null);
                      setErrorMsg(null);
                    }}
                    className="min-h-[36px] text-xs font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>بازگشت</span>
                  </button>
                </div>
                <p className="text-xs text-[#3F3F46] dark:text-[#B4B8C2] leading-6">
                  {otpPending.provider === 'resend'
                    ? otpPending.purpose === 'login-2fa'
                      ? 'رمز عبور شما تایید شد. کد ۶ رقمی تایید دومرحله‌ای به ایمیلتان ارسال شد؛ لطفاً صندوق ورودی یا پوشه Spam را بررسی کنید.'
                      : 'کد تایید ۶ رقمی به ایمیل شما ارسال شد. لطفاً صندوق ورودی یا پوشه Spam را بررسی کنید.'
                    : otpPending.warning}
                </p>
                {otpPending.provider === 'sandbox-preview' && otpPending.previewCode && (
                  <div className="mt-2 p-3 rounded-lg bg-white dark:bg-[#111114] border border-[#E4E6EB] dark:border-[#27272A] flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[#111114] dark:text-[#F8F9FA]">
                      کد آزمایشی:{' '}
                      <strong
                        dir="ltr"
                        data-testid="sandbox-otp-code"
                        className="font-mono text-base font-semibold text-[var(--accent)] dark:text-[var(--accent)]"
                      >
                        {otpPending.previewCode}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOtpCode(otpPending.previewCode || '')}
                      className="btn-tap min-h-[36px] px-3 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#253B63] text-[var(--accent)] dark:text-[var(--accent)] text-xs font-medium whitespace-nowrap transition-colors"
                    >
                      درج خودکار کد
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-otp-code" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                  کد تایید ۶ رقمی ارسال‌شده به ایمیل
                </label>
                <input
                  id="auth-otp-code"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  maxLength={6}
                  autoComplete="one-time-code"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  aria-invalid={fieldErrors.otpCode ? true : undefined}
                  aria-describedby={fieldErrors.otpCode ? 'auth-otp-code-err' : undefined}
                  placeholder="123456"
                  className="w-full h-12 px-4 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-center font-mono text-lg text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#6EE7B7]"
                />
                {fieldErrors.otpCode && (
                  <p id="auth-otp-code-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                    {fieldErrors.otpCode}
                  </p>
                )}
              </div>

              {otpPending.purpose === 'reset-password' && (
                <div className="space-y-1.5">
                  <label htmlFor="reset-new-pw" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    رمز عبور جدید (حداقل ۸ کاراکتر شامل حرف و عدد)
                  </label>
                  <div className="relative">
                    <input
                      id="reset-new-pw"
                      type={showResetPw ? 'text' : 'password'}
                      dir="ltr"
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      aria-invalid={fieldErrors.resetNewPassword ? true : undefined}
                      aria-describedby={fieldErrors.resetNewPassword ? 'reset-new-pw-err' : undefined}
                      placeholder="••••••••"
                      className="w-full h-11 px-3.5 pl-11 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#6EE7B7]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPw((v) => !v)}
                      aria-label={showResetPw ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                      className="w-9 h-9 flex items-center justify-center rounded-md absolute left-1.5 top-1/2 -translate-y-1/2 text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]"
                    >
                      {showResetPw ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
                    </button>
                  </div>
                  {resetNewPassword && (
                    <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2]">
                      قدرت رمز عبور:{' '}
                      <strong className="text-[var(--accent)] dark:text-[var(--accent)] font-semibold">{resetStrength.labelFa}</strong>
                    </p>
                  )}
                  {fieldErrors.resetNewPassword && (
                    <p id="reset-new-pw-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {fieldErrors.resetNewPassword}
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="verify-otp-submit"
                  className="btn-tap flex-1 h-11 px-5 rounded-lg bg-[#111114] hover:bg-[#27272A] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                  <span>
                    {submitting
                      ? 'در حال بررسی...'
                      : otpPending.purpose === 'signup'
                      ? 'تایید ایمیل و تکمیل ثبت‌نام'
                      : otpPending.purpose === 'reset-password'
                      ? 'تغییر رمز عبور و ورود'
                      : otpPending.purpose === 'login-2fa'
                      ? 'تایید کد و تکمیل ورود'
                      : 'تایید کد و ورود به حساب'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={submitting || otpPending.cooldown > 0}
                  className="btn-tap h-11 px-4 rounded-lg bg-[#EBEDF1] dark:bg-[#18181B] hover:bg-[#E2E5EB] dark:hover:bg-[#222226] disabled:opacity-60 text-[#111114] dark:text-[#F8F9FA] text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors tabular-nums"
                >
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>
                    {otpPending.cooldown > 0
                      ? `ارسال مجدد (${formatDigits(otpPending.cooldown, numeralMode)} ثانیه)`
                      : 'ارسال مجدد کد'}
                  </span>
                </button>
              </div>
            </form>
          ) : tab === 'password-login' ? (
            <form onSubmit={handlePasswordLogin} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="pw-login-email" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                  ایمیل یا نام کاربری
                </label>
                <div className="relative">
                  <input
                    id="pw-login-email"
                    type="text"
                    dir="ltr"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    aria-invalid={fieldErrors.loginEmail ? true : undefined}
                    aria-describedby={fieldErrors.loginEmail ? 'pw-login-email-err' : undefined}
                    placeholder="name@example.com / @username"
                    data-testid="pw-login-identifier"
                    className="w-full h-11 pr-3.5 pl-10 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#6EE7B7]"
                  />
                  <AtSign className="w-4 h-4 text-[#63666E] dark:text-[#8C919C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                </div>
                {fieldErrors.loginEmail && (
                  <p id="pw-login-email-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                    {fieldErrors.loginEmail}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="pw-login-password" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA]">
                    رمز عبور
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(loginEmail);
                      switchTab('reset-password');
                    }}
                    className="min-h-[32px] text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
                  >
                    فراموشی رمز عبور
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="pw-login-password"
                    type={showLoginPw ? 'text' : 'password'}
                    dir="ltr"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    aria-invalid={fieldErrors.loginPassword ? true : undefined}
                    aria-describedby={fieldErrors.loginPassword ? 'pw-login-pw-err' : undefined}
                    placeholder="••••••••"
                    className="w-full h-11 px-3.5 pl-11 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#6EE7B7]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPw((v) => !v)}
                    aria-label={showLoginPw ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                    className="w-9 h-9 flex items-center justify-center rounded-md absolute left-1.5 top-1/2 -translate-y-1/2 text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]"
                  >
                    {showLoginPw ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
                  </button>
                </div>
                {fieldErrors.loginPassword && (
                  <p id="pw-login-pw-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                    {fieldErrors.loginPassword}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                data-testid="login-password-submit"
                className="btn-tap w-full h-11 px-5 rounded-lg bg-[#111114] hover:bg-[#27272A] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Lock className="w-4 h-4" strokeWidth={1.5} />
                <span>{submitting ? 'در حال ورود...' : 'ورود به حساب کاربری'}</span>
              </button>
            </form>
          ) : tab === 'otp-login' ? (
            <form onSubmit={handleRequestOtpLogin} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="otp-login-email" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                  ایمیل یا نام کاربری ثبت‌شده
                </label>
                <div className="relative">
                  <input
                    id="otp-login-email"
                    type="text"
                    dir="ltr"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    aria-invalid={fieldErrors.loginEmail ? true : undefined}
                    aria-describedby={fieldErrors.loginEmail ? 'otp-login-email-err' : undefined}
                    placeholder="name@example.com / @username"
                    data-testid="otp-login-identifier"
                    className="w-full h-11 pr-3.5 pl-10 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#6EE7B7]"
                  />
                  <Mail className="w-4 h-4 text-[#63666E] dark:text-[#8C919C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                </div>
                {fieldErrors.loginEmail && (
                  <p id="otp-login-email-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                    {fieldErrors.loginEmail}
                  </p>
                )}
                <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2] leading-5">
                  کد ۶ رقمی یک‌بارمصرف به ایمیل حساب کاربری شما ارسال می‌شود.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                data-testid="send-otp-login-btn"
                className="btn-tap w-full h-11 px-5 rounded-lg bg-[#111114] hover:bg-[#27272A] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Mail className="w-4 h-4" strokeWidth={1.5} />
                <span>{submitting ? 'در حال ارسال کد...' : 'ارسال کد ورود به ایمیل'}</span>
              </button>
            </form>
          ) : tab === 'reset-password' ? (
            <form onSubmit={handleResetRequest} className="space-y-4" noValidate>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#111114] dark:text-[#F8F9FA]">بازیابی رمز عبور</h2>
                <button
                  type="button"
                  onClick={() => switchTab('password-login')}
                  className="min-h-[36px] text-xs font-medium text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
                >
                  بازگشت به ورود
                </button>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="reset-email-input" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                  ایمیل یا نام کاربری ثبت‌شده در حساب کاربری
                </label>
                <input
                  id="reset-email-input"
                  type="text"
                  dir="ltr"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  aria-invalid={fieldErrors.resetEmail ? true : undefined}
                  aria-describedby={fieldErrors.resetEmail ? 'reset-email-err' : undefined}
                  placeholder="name@example.com / @username"
                  data-testid="reset-identifier-input"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#6EE7B7]"
                />
                {fieldErrors.resetEmail && (
                  <p id="reset-email-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                    {fieldErrors.resetEmail}
                  </p>
                )}
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="btn-tap w-full h-11 px-5 rounded-lg bg-[#111114] hover:bg-[#27272A] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <KeyRound className="w-4 h-4" strokeWidth={1.5} />
                <span>{submitting ? 'در حال ارسال...' : 'ارسال کد بازیابی رمز عبور'}</span>
              </button>
            </form>
          ) : (
            /* Signup Form */
            <form onSubmit={handleSignupSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="signup-fullname" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    نام و نام خانوادگی
                  </label>
                  <input
                    id="signup-fullname"
                    type="text"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    aria-invalid={fieldErrors.fullName ? true : undefined}
                    aria-describedby={fieldErrors.fullName ? 'signup-fullname-err' : undefined}
                    placeholder="مثال: امیرحسین کریمی"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#6EE7B7]"
                  />
                  {fieldErrors.fullName && (
                    <p id="signup-fullname-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-phone" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    شماره موبایل (اختیاری)
                  </label>
                  <input
                    id="signup-phone"
                    type="tel"
                    dir="ltr"
                    value={signupPhone}
                    onChange={(e) => setSignupPhone(e.target.value)}
                    aria-invalid={fieldErrors.phone ? true : undefined}
                    aria-describedby={fieldErrors.phone ? 'signup-phone-err' : undefined}
                    placeholder="09123456789"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#6EE7B7]"
                  />
                  {fieldErrors.phone && (
                    <p id="signup-phone-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="signup-email" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                  آدرس ایمیل
                </label>
                <input
                  id="signup-email"
                  type="email"
                  dir="ltr"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  aria-invalid={fieldErrors.email ? true : undefined}
                  aria-describedby={fieldErrors.email ? 'signup-email-err' : undefined}
                  placeholder="name@example.com"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#6EE7B7]"
                />
                {fieldErrors.email && (
                  <p id="signup-email-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="signup-username" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    نام کاربری (اختیاری - با حروف انگلیسی)
                  </label>
                  {normalizeUsername(signupUsername) && (
                    <span
                      data-testid="signup-username-status"
                      className={`text-[11px] font-medium ${
                        usernameStatus.checking
                          ? 'text-[#3F3F46] dark:text-[#B4B8C2]'
                          : usernameStatus.available
                          ? 'text-[#067647] dark:text-[#6CE9A6]'
                          : 'text-[#B42318] dark:text-[#FDA29B]'
                      }`}
                    >
                      {usernameStatus.checking
                        ? 'در حال بررسی...'
                        : usernameStatus.available
                        ? 'قابل انتخاب است ✓'
                        : usernameStatus.error || 'قبلاً انتخاب شده'}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="signup-username"
                    type="text"
                    dir="ltr"
                    value={signupUsername}
                    onChange={(e) => setSignupUsername(e.target.value)}
                    aria-invalid={fieldErrors.username ? true : undefined}
                    aria-describedby={fieldErrors.username ? 'signup-username-err' : undefined}
                    placeholder="amir_mobile"
                    data-testid="signup-username-input"
                    className="w-full h-11 pr-3.5 pl-9 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] font-mono text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#6EE7B7]"
                  />
                  <AtSign className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                </div>
                {fieldErrors.username && (
                  <p id="signup-username-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                    {fieldErrors.username}
                  </p>
                )}
                {quickUsernameSuggestions.length > 0 && !usernameStatus.available && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2]">پیشنهادها:</span>
                    {quickUsernameSuggestions.slice(0, 3).map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        dir="ltr"
                        onClick={() => setSignupUsername(sug)}
                        className="min-h-[30px] px-2.5 py-0.5 rounded-lg bg-[var(--accent-soft)] dark:bg-[var(--accent-soft)] hover:bg-[#DCE7FA] dark:hover:bg-[#253B63] text-[var(--accent)] dark:text-[var(--accent)] font-mono text-[11px] font-medium transition-colors"
                      >
                        @{sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="signup-password" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    رمز عبور
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showSignupPw ? 'text' : 'password'}
                      dir="ltr"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      aria-invalid={fieldErrors.password ? true : undefined}
                      aria-describedby={fieldErrors.password ? 'signup-pw-err' : undefined}
                      placeholder="حداقل ۸ کاراکتر"
                      className="w-full h-11 px-3.5 pl-11 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#6EE7B7]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPw((v) => !v)}
                      aria-label={showSignupPw ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                      className="w-9 h-9 flex items-center justify-center rounded-md absolute left-1.5 top-1/2 -translate-y-1/2 text-[#3F3F46] dark:text-[#B4B8C2] hover:text-[#111114] dark:hover:text-[#F4F6FB]"
                    >
                      {showSignupPw ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
                    </button>
                  </div>
                  {signupPassword && (
                    <div className="space-y-1">
                      <div className="grid grid-cols-4 gap-1">
                        {[1, 2, 3, 4].map((step) => (
                          <span
                            key={step}
                            className={`h-1 rounded-full ${
                              signupStrength.score >= step
                                ? signupStrength.score >= 3
                                  ? 'bg-[#067647] dark:bg-[#6CE9A6]'
                                  : 'bg-[#EA580C] dark:bg-[#FBBF24]'
                                : 'bg-[#E2E5EB] dark:bg-[#222226]'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] text-[#3F3F46] dark:text-[#B4B8C2]">
                        قدرت رمز عبور: <strong className="font-semibold text-[#111114] dark:text-[#F8F9FA]">{signupStrength.labelFa}</strong>
                      </p>
                    </div>
                  )}
                  {fieldErrors.password && (
                    <p id="signup-pw-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-confirm-pw" className="text-xs font-medium text-[#111114] dark:text-[#F8F9FA] block">
                    تکرار رمز عبور
                  </label>
                  <input
                    id="signup-confirm-pw"
                    type={showSignupPw ? 'text' : 'password'}
                    dir="ltr"
                    value={signupConfirmPassword}
                    onChange={(e) => setSignupConfirmPassword(e.target.value)}
                    aria-invalid={fieldErrors.confirmPassword ? true : undefined}
                    aria-describedby={fieldErrors.confirmPassword ? 'signup-confirm-pw-err' : undefined}
                    placeholder="تکرار رمز عبور"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] border border-[#E4E6EB] dark:border-[#27272A] text-xs sm:text-sm text-left text-[#111114] dark:text-[#F8F9FA] placeholder:text-[#63666E] dark:placeholder:text-[#828FA6] focus:outline-none focus:border-[var(--accent)] dark:focus:border-[#6EE7B7]"
                  />
                  {fieldErrors.confirmPassword && (
                    <p id="signup-confirm-pw-err" role="alert" className="text-[11px] font-medium text-[#B42318] dark:text-[#FDA29B]">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                data-testid="signup-submit-btn"
                className="btn-tap w-full h-11 px-5 rounded-lg bg-[#111114] hover:bg-[#27272A] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <UserPlus className="w-4 h-4" strokeWidth={1.5} />
                <span>{submitting ? 'در حال ارسال کد تایید...' : 'ایجاد حساب و ارسال کد تایید'}</span>
              </button>
            </form>
          )}

          {/* Google OAuth Sign-In */}
          {!otpPending && tab !== 'reset-password' && (
            <div className="space-y-4">
              <div className="relative flex items-center gap-3">
                <span className="h-px flex-1 bg-[#E2E5EB] dark:bg-[#222226]" />
                <span className="text-[11px] font-medium text-[#63666E] dark:text-[#8C919C]">یا</span>
                <span className="h-px flex-1 bg-[#E2E5EB] dark:bg-[#222226]" />
              </div>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={submitting || googleLoading}
                data-testid="google-login-btn"
                className="btn-tap w-full h-11 px-5 rounded-lg bg-[#F6F7F9] dark:bg-[#0E0E11] hover:bg-[#EBEDF1] dark:hover:bg-[#151B28] disabled:opacity-60 border border-[#E4E6EB] dark:border-[#27272A] text-[#111114] dark:text-[#F8F9FA] text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors"
              >
                <svg
                  className="w-4 h-4 shrink-0"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.24-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
                  />
                </svg>
                <span>
                  {googleLoading
                    ? 'در حال اتصال به گوگل...'
                    : tab === 'signup'
                    ? 'ثبت‌نام سریع با حساب گوگل'
                    : 'ورود با حساب گوگل'}
                </span>
              </button>
            </div>
          )}

          {/* Subtle Footer Switch Link */}
          {!otpPending && (
            <div className="pt-4 border-t border-[#E4E6EB] dark:border-[#27272A] text-center text-xs text-[#3F3F46] dark:text-[#B4B8C2]">
              {tab === 'signup' ? (
                <span>
                  قبلاً ثبت‌نام کرده‌اید؟{' '}
                  <button
                    type="button"
                    onClick={() => switchTab('password-login')}
                    className="font-semibold text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
                  >
                    ورود به حساب کاربری
                  </button>
                </span>
              ) : (
                <span>
                  هنوز حساب کاربری ندارید؟{' '}
                  <button
                    type="button"
                    onClick={() => switchTab('signup')}
                    className="font-semibold text-[var(--accent)] dark:text-[var(--accent)] hover:underline"
                  >
                    ایجاد حساب جدید
                  </button>
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
