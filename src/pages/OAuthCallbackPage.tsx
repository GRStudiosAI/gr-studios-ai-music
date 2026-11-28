import { apiFetch } from "../../../packages/api-client/index.mjs";
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { GoogleAuthProvider, signInWithCredential, signInWithCustomToken } from 'firebase/auth';
import { auth } from '../lib/firebase';

export default function OAuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Share the one-time ticket exchange across React StrictMode effect replays.
  const exchange = React.useRef<Promise<any> | null>(null);
  useEffect(() => {
    let cancelled = false;

    async function finishAuth() {
      const errorParam = searchParams.get('error');
      if (errorParam) {
        navigate(`/sign-in?error=${encodeURIComponent(errorParam)}`, { replace: true });
        return;
      }

      try {
        if (!exchange.current) {
          exchange.current = apiFetch('/api/auth/google/session', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
          }).then(async res => {
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Authentication session could not be established.');
            return data;
          });
        }
        const data = await exchange.current;
        if (cancelled) return;

        if (data.customToken) {
          await signInWithCustomToken(auth, data.customToken);
        } else if (data.idToken) {
          const credential = GoogleAuthProvider.credential(data.idToken);
          await signInWithCredential(auth, credential);
        } else {
          throw new Error('Authentication response was missing user credentials.');
        }

        const dest = (data.returnTo && typeof data.returnTo === 'string' && data.returnTo.startsWith('/') && !data.returnTo.startsWith('//'))
          ? data.returnTo
          : '/';
        navigate(dest, { replace: true });
      } catch (err: any) {
        if (!cancelled) {
          console.error('[OAuth Callback] Authentication failed:', err);
          setErrorMessage(err.message || 'Google sign-in could not be completed.');
          setTimeout(() => {
            navigate(`/sign-in?error=${encodeURIComponent(err.message || 'auth_failed')}`, { replace: true });
          }, 1500);
        }
      }
    }

    finishAuth();

    return () => {
      cancelled = true;
    };
  }, [navigate, searchParams]);

  return (
    <main className="min-h-[75vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-950/90 p-8 shadow-2xl text-center">
        {errorMessage ? (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-500/10 text-red-400 mx-auto flex items-center justify-center text-xl font-bold">
              !
            </div>
            <h2 className="text-lg font-semibold text-white">Sign-In Notice</h2>
            <p className="text-sm text-red-300">{errorMessage}</p>
            <p className="text-xs text-slate-500">Redirecting to sign-in page...</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="w-10 h-10 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <h2 className="text-lg font-semibold text-white">Completing Google Sign-In...</h2>
            <p className="text-sm text-slate-400">Verifying credentials and restoring your session.</p>
          </div>
        )}
      </div>
    </main>
  );
}

