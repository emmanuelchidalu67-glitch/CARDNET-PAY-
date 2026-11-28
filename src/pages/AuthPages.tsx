import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  AtSign,
  Eye,
  EyeOff,
  Gift,
  Globe,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import { BrandLogo } from '../components/BrandLogo';
import { apiFetch } from '../lib/api';
import { auth, googleAuthProvider } from '../lib/firebase';
import type { AppView, UserProfile } from '../types';

function formatGoogleAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in popup was closed before completing. Please try again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Browser blocked the Google sign-in popup. Please allow popups or try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not authorized in Firebase Authentication yet. Add it to Firebase Authorized Domains or sign in with email and password.`;
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error during Google sign-in. Check your connection and try again.';
  }
  return err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.';
}

interface AuthPagesProps {
  mode: 'login' | 'register' | 'forgot-password' | 'init-admin';
  platformInitialized: boolean | null;
  requiresInitKey: boolean;
  initialReferralCode?: string;
  onNavigate: (view: AppView) => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
}

export function AuthPages({
  mode,
  platformInitialized,
  requiresInitKey,
  initialReferralCode = '',
  onNavigate,
  onAuthenticated,
}: AuthPagesProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Register & Init-Admin state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [fullName, setFullName] = useState('');
  const [fullNameEdited, setFullNameEdited] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+233');
  const [country, setCountry] = useState('Ghana');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [initKey, setInitKey] = useState('');

  // Forgot password state
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetIdent, setResetIdent] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  useEffect(() => {
    setError('');
    setNotice('');
  }, [mode]);

  useEffect(() => {
    if (!fullNameEdited) {
      setFullName(`${firstName} ${lastName}`.trim());
    }
  }, [firstName, lastName, fullNameEdited]);

  useEffect(() => {
    if (initialReferralCode) {
      setReferralCode(initialReferralCode);
    }
  }, [initialReferralCode]);

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier.trim(), password: loginPassword, rememberMe }),
      });
      onAuthenticated(res.token, res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!termsAccepted) {
      setError('You must accept the CARDNET PAY terms and conditions.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and confirmation do not match.');
      return;
    }
    setLoading(true);
    try {
      const endpoint = mode === 'init-admin' ? '/api/auth/init-admin' : '/api/auth/register';
      const res = await apiFetch<{ token: string; user: UserProfile }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          fullName: fullName.trim(),
          username: username.trim(),
          email: email.trim(),
          phone: phone.trim(),
          country,
          password,
          confirmPassword,
          referralCode: mode === 'register' ? referralCode.trim() : undefined,
          termsAccepted,
          initKey: mode === 'init-admin' ? initKey : undefined,
        }),
      });
      onAuthenticated(res.token, res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleAuth() {
    setError('');
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await result.user.getIdToken();
      const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/firebase-session', {
        method: 'POST',
        body: JSON.stringify({ idToken, referralCode: referralCode.trim() }),
      });
      onAuthenticated(res.token, res.user);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleAuthProvider);
          return;
        } catch (redirectErr: unknown) {
          setError(formatGoogleAuthError(redirectErr));
          return;
        }
      }
      setError(formatGoogleAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotRequest(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ emailOrUsername: resetIdent }),
      });
      setNotice(res.message);
      setResetStep('confirm');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to request password reset.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotConfirm(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          emailOrUsername: resetIdent,
          resetCode,
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      setNotice(res.message);
      setTimeout(() => onNavigate('login'), 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('showcase')}
            className="inline-flex min-h-[42px] items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#2459E9]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Home</span>
          </button>
          <BrandLogo size="sm" />
        </div>

        {platformInitialized === false && mode !== 'init-admin' && (
          <div className="mb-5 rounded-2xl border border-blue-200 bg-[#EEF3FE] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#2459E9]">Platform Setup Available</p>
                <p className="mt-0.5 text-xs text-slate-700">
                  No administrator exists yet. Initialize the first Admin account before public onboarding.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('init-admin')}
                className="min-h-[38px] rounded-xl bg-[#2459E9] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1B46C2] whitespace-nowrap"
              >
                Initialize Admin
              </button>
            </div>
          </div>
        )}

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {mode === 'login' && (
            <>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Sign in to CARDNET PAY
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Access your Ghana Cedi wallet, utilities, and BPC orders.
              </p>

              {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Email or Username
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="kwame@example.com or kwame_gh"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#2459E9] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Password</label>
                  <div className="relative mt-1.5">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 focus:border-[#2459E9] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center text-slate-500 hover:text-slate-700"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="inline-flex items-center gap-2 text-slate-600">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#2459E9]"
                    />
                    <span>Remember me</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => onNavigate('forgot-password')}
                    className="font-semibold text-[#2459E9] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#2459E9] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1B46C2] disabled:opacity-60 transition-colors"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Login</span>
                </button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs text-slate-400">or</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleAuth}
                className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                <span>Continue with Google</span>
              </button>

              <p className="mt-6 text-center text-sm text-slate-600">
                New to CARDNET PAY?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="font-semibold text-[#2459E9] hover:underline"
                >
                  Create account
                </button>
              </p>
            </>
          )}

          {(mode === 'register' || mode === 'init-admin') && (
            <>
              <div className="flex items-center gap-2">
                {mode === 'init-admin' && (
                  <ShieldCheck className="h-6 w-6 text-[#2459E9]" />
                )}
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  {mode === 'init-admin'
                    ? 'Initialize Platform Administrator'
                    : 'Create CARDNET PAY Account'}
                </h1>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {mode === 'init-admin'
                  ? 'One-time controlled setup: the first account becomes the platform administrator. All future public registrations become standard users.'
                  : 'Register in seconds with instant dashboard access and ₵1,000.00 welcome promotional credit.'}
              </p>

              {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3.5">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">First name</label>
                    <div className="relative mt-1">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Kwame"
                        className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm focus:border-[#2459E9] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Last name</label>
                    <div className="relative mt-1">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Mensah"
                        className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm focus:border-[#2459E9] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Full name</label>
                  <div className="relative mt-1">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => {
                        setFullNameEdited(true);
                        setFullName(e.target.value);
                      }}
                      placeholder="Kwame Mensah"
                      className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm focus:border-[#2459E9] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Username</label>
                    <div className="relative mt-1">
                      <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                        placeholder="kwame_gh"
                        className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm focus:border-[#2459E9] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Email address</label>
                    <div className="relative mt-1">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="kwame@example.com"
                        className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm focus:border-[#2459E9] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Phone number (+233 / Intl)
                    </label>
                    <div className="relative mt-1">
                      <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+233241234567 or 0241234567"
                        className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm font-mono focus:border-[#2459E9] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Country</label>
                    <div className="relative mt-1">
                      <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <select
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3.5 text-sm focus:border-[#2459E9] focus:outline-none"
                      >
                        <option value="Ghana">Ghana</option>
                        <option value="Nigeria">Nigeria</option>
                        <option value="Côte d'Ivoire">Côte d&apos;Ivoire</option>
                        <option value="Togo">Togo</option>
                        <option value="United Kingdom">United Kingdom</option>
                        <option value="United States">United States</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Password</label>
                    <div className="relative mt-1">
                      <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showRegisterPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min. 8 characters"
                        className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-10 text-sm focus:border-[#2459E9] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegisterPassword((v) => !v)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center text-slate-500 hover:text-slate-700"
                        aria-label={showRegisterPassword ? 'Hide password' : 'Show password'}
                      >
                        {showRegisterPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Confirm password
                    </label>
                    <div className="relative mt-1">
                      <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-10 text-sm focus:border-[#2459E9] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center text-slate-500 hover:text-slate-700"
                        aria-label={
                          showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                        }
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Referral code (optional)
                    </label>
                    <div className="relative mt-1">
                      <Gift className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        placeholder="Enter sponsor referral code"
                        className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm font-mono uppercase focus:border-[#2459E9] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {mode === 'init-admin' && requiresInitKey && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Administrator Initialization Key
                    </label>
                    <input
                      type="password"
                      required
                      value={initKey}
                      onChange={(e) => setInitKey(e.target.value)}
                      placeholder="Server-configured ADMIN_INIT_KEY"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
                    />
                  </div>
                )}

                <label className="flex items-start gap-2.5 pt-1 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2459E9]"
                  />
                  <span>
                    I agree to CARDNET PAY&apos;s Terms of Service, Wallet Ledger Rules, and understand that the ₵1,000.00 welcome promotional credit is non-withdrawable and excluded from utilities/BPC.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#2459E9] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1B46C2] disabled:opacity-60 transition-colors"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {mode === 'init-admin' ? 'Initialize Administrator Account' : 'Create Account'}
                  </span>
                </button>
              </form>

              {mode === 'register' && (
                <>
                  <div className="my-4 flex items-center gap-3">
                    <div className="h-px flex-1 bg-slate-200" />
                    <span className="text-xs text-slate-400">or</span>
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGoogleAuth}
                    className="flex min-h-[46px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                  >
                    Sign up with Google
                  </button>
                </>
              )}

              <p className="mt-5 text-center text-sm text-slate-600">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="font-semibold text-[#2459E9] hover:underline"
                >
                  Login
                </button>
              </p>
            </>
          )}

          {mode === 'forgot-password' && (
            <>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Reset Password
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Request a 30-minute reset verification code and set a new password.
              </p>

              {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}
              {notice && (
                <div className="mt-4 rounded-xl border border-blue-200 bg-[#EEF3FE] px-4 py-3 text-xs font-medium text-[#1B46C2]">
                  {notice}
                </div>
              )}

              {resetStep === 'request' ? (
                <form onSubmit={handleForgotRequest} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Registered Email or Username
                    </label>
                    <input
                      type="text"
                      required
                      value={resetIdent}
                      onChange={(e) => setResetIdent(e.target.value)}
                      placeholder="kwame@example.com or kwame_gh"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#2459E9] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1B46C2] disabled:opacity-60"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Request Reset Code</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleForgotConfirm} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Verification Reset Code
                    </label>
                    <input
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.toUpperCase())}
                      placeholder="8-character reset code"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm uppercase focus:border-[#2459E9] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">New Password</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2459E9] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#2459E9] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1B46C2] disabled:opacity-60"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Update Password</span>
                  </button>
                </form>
              )}

              <p className="mt-5 text-center text-sm text-slate-600">
                Remembered your password?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="font-semibold text-[#2459E9] hover:underline"
                >
                  Back to Login
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
