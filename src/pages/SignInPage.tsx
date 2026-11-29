import React, { FormEvent, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { sendPasswordResetEmail } from 'firebase/auth';
import { ArrowLeft, CheckCircle2, Chrome, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { auth } from '../lib/firebase';


function resolveOAuthError(error: string | null): string | null {
  if (!error) return null;
  switch (error) {
    case 'access_denied':
      return 'Google sign-in was cancelled.';
    case 'invalid_state':
      return 'The sign-in session expired or could not be verified. Please try again.';
    case 'missing_code':
      return 'Google did not return an authorization code. Please try again.';
    case 'token_exchange_failed':
      return 'Could not exchange authorization code with Google. Please try again.';
    case 'token_verification_failed':
      return 'Google credential could not be verified. Please try again.';
    case 'unverified_email':
      return 'Your Google email address is not verified. Please verify your Google account.';
    case 'auth_failed':
      return 'Authentication could not be completed. Please try again.';
    default:
      return decodeURIComponent(error);
  }
}

export default function SignInPage() {
  const { user, loading, login, signInWithEmail, registerWithEmail, authError, clearAuthError } = useAuth();
  const [searchParams] = useSearchParams();
  const oauthError = resolveOAuthError(searchParams.get('error'));
  const requestedReturn = searchParams.get('returnTo') || '/';
  const returnTo = requestedReturn.startsWith('/') && !requestedReturn.startsWith('//') && !requestedReturn.includes('\\') ? requestedReturn : '/';
  const [mode, setMode] = useState<'sign-in' | 'register'>('sign-in');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [registrationComplete, setRegistrationComplete] = useState(false);

  if (!loading && user && mode === 'sign-in' && !registrationComplete) return <Navigate to={returnTo} replace />;

  const switchMode = (nextMode: 'sign-in' | 'register') => {
    clearAuthError();
    setLocalError(null);
    setNotice(null);
    setRegistrationComplete(false);
    setMode(nextMode);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearAuthError();
    setLocalError(null);
    setNotice(null);

    if (mode === 'register' && password !== confirmPassword) {
      setLocalError('Your passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'register') {
        const verificationSent = await registerWithEmail(email, password, displayName);
        setRegistrationComplete(true);
        setNotice(
          verificationSent
            ? 'Your account is ready. We sent a verification link to your email.'
            : 'Your account is ready, but we could not send the verification email. You can request a new one from account settings.'
        );
      } else {
        await signInWithEmail(email, password);
      }
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    clearAuthError();
    setLocalError(null);
    setBusy(true);
    try {
      await login(returnTo);
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Google sign-in could not be started.');
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    clearAuthError();
    setLocalError(null);
    setNotice(null);
    if (!email.trim()) {
      setLocalError('Enter your email address first, then choose “Forgot password?”.');
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice('If an account uses that email, a password reset link has been sent.');
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Could not send a password reset email.');
    } finally {
      setBusy(false);
    }
  };

  const visibleError = localError || authError || oauthError;

  return (
    <main className="min-h-[75vh] flex items-center justify-center px-4 py-12">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-950/90 p-6 sm:p-8 shadow-2xl shadow-cyan-950/30">
        <Link to="/" className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-cyan-300 transition-colors">
          <ArrowLeft size={14} aria-hidden="true" /> Back to GR Studios AI
        </Link>

        <div className="mt-7 mb-6">
          <p className="text-xs font-mono uppercase tracking-[0.25em] text-cyan-400">GR Studios AI</p>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black text-white">
            {mode === 'sign-in' ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {mode === 'sign-in' ? 'Sign in to your account to continue.' : 'Register with your email and a password.'}
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-xl border border-white/10 bg-slate-900 p-1" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'sign-in'}
            onClick={() => switchMode('sign-in')}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${mode === 'sign-in' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'}`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => switchMode('register')}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${mode === 'register' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'}`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Display name</span>
              <span className="relative block">
                <UserRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                <input
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-900 py-3 pl-10 pr-3 text-sm text-white outline-none focus:border-cyan-400"
                  placeholder="Your name"
                />
              </span>
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">{mode==='sign-in'?'Email or reviewer username':'Email'}</span>
            <span className="relative block">
              <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type={mode==='sign-in'?'text':'email'}
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-900 py-3 pl-10 pr-3 text-sm text-white outline-none focus:border-cyan-400"
                placeholder="you@example.com"
              />
            </span>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Password</span>
            <span className="relative block">
              <LockKeyhole size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                minLength={6}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-900 py-3 pl-10 pr-3 text-sm text-white outline-none focus:border-cyan-400"
                placeholder="At least 6 characters"
              />
            </span>
          </label>

          {mode === 'register' && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Confirm password</span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={6}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-3 text-sm text-white outline-none focus:border-cyan-400"
                placeholder="Re-enter your password"
              />
            </label>
          )}

          {visibleError && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{visibleError}</p>}
          {notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300 flex gap-2"><CheckCircle2 size={17} className="shrink-0" />{notice}</p>}

          <button
            type="submit"
            disabled={busy || loading}
            className="w-full rounded-xl bg-cyan-500 px-4 py-3 text-sm font-black text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Please wait…' : mode === 'sign-in' ? 'Sign in with email' : 'Create account'}
          </button>

          {mode === 'sign-in' && (
            <button type="button" disabled={busy} onClick={handlePasswordReset} className="w-full text-center text-xs text-slate-400 hover:text-cyan-300 disabled:opacity-50">
              Forgot password?
            </button>
          )}
        </form>

        <div className="my-6 flex items-center gap-3 text-xs text-slate-500">
          <span className="h-px flex-1 bg-white/10" />
          <span>OR CONTINUE WITH</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>

        <button
          type="button"
          disabled={busy || loading}
          onClick={handleGoogleSignIn}
          className="w-full rounded-xl border border-white/15 bg-white px-4 py-3 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 flex items-center justify-center gap-3"
        >
          <Chrome size={18} aria-hidden="true" /> Continue with Google
        </button>
        <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-500">Google authentication opens a secure sign-in window.</p>
      </section>
    </main>
  );
}
