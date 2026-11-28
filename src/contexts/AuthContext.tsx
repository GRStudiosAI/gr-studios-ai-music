import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  isArtistPro: boolean;
  isArtistVip: boolean;
  isPaidSubscriber: boolean;
  downloadCredits: number;
  hasDownloadAccess: boolean;
  login: (returnTo?: string) => Promise<void> | void;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<boolean>;
  authError: string | null;
  clearAuthError: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DESIGNATED_ADMIN_EMAILS = ["batmanbeyond349@gmail.com"];

function getAuthErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  const messages: Record<string, string> = {
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/user-disabled': 'This account has been disabled. Contact support for help.',
    'auth/user-not-found': 'No account was found for that email.',
    'auth/wrong-password': 'The password is incorrect. Try again or reset your password.',
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/email-already-in-use': 'An account already exists for this email. Sign in instead.',
    'auth/weak-password': 'Choose a password with at least 6 characters.',
    'auth/too-many-requests': 'Too many attempts. Wait a bit and try again.',
    'auth/network-request-failed': 'Could not reach the sign-in service. Check your connection and try again.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled for this site.',
    'auth/unauthorized-domain': 'This site is not authorized for sign-in. Contact support.',
  };
  return messages[code] || (error instanceof Error ? error.message : 'Authentication failed. Please try again.');
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDbAdmin, setIsDbAdmin] = useState(false);
  const [entitlements, setEntitlements] = useState<{ uid: string; artist: boolean; vip: boolean; paid: boolean; credits: number; creditCustomer: boolean; downloadPlan: boolean } | null>(null);
  useEffect(() => {
    setEntitlements(null);
    if (!user) return;
    let profile: Record<string, any> = {};
    let subscription: Record<string, any> = {};
    let wallet: Record<string, any> = {};
    let live = true;
    const apply = () => {
      if (!live) return;
      const vip = subscription.artistVip?.status === 'active';
      const artist = vip || subscription.artistPro?.status === 'active';
      const paid = artist || subscription.download?.status === 'active';
      setEntitlements({ uid: user.uid, artist, vip, paid, credits:Number(wallet.balance||0),creditCustomer:Number(wallet.totalPurchasedCredits||0)>0,downloadPlan:subscription.download?.status==='active' });
    };
    const a = onSnapshot(doc(db, 'users', user.uid), d => { profile = d.data() || {}; apply(); });
    const b = onSnapshot(doc(db, 'user_subscriptions', user.uid), d => { subscription = d.data() || {}; apply(); });
    const c=onSnapshot(doc(db,'download_wallets',user.uid),d=>{wallet=d.data()||{};apply();});
    return () => { live = false; a(); b(); c(); };
  }, [user?.uid]);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    getRedirectResult(auth).catch((error) => {
      setAuthError(getAuthErrorMessage(error));
    });

    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setIsDbAdmin(false);
      setLoading(false);
      if (currentUser) {
        if (auth.currentUser?.uid !== currentUser.uid) return;
        const isDesignatedEmail = Boolean(
          currentUser.email &&
          DESIGNATED_ADMIN_EMAILS.includes(currentUser.email.toLowerCase().trim()) &&
          currentUser.emailVerified
        );

        if (isDesignatedEmail) {
          setIsDbAdmin(true);
          // Sync trusted admin identity record in Firestore /admins/{uid} using authenticated UID
          try {
            const adminDocRef = doc(db, 'admins', currentUser.uid);
            await setDoc(adminDocRef, {
              uid: currentUser.uid,
              email: currentUser.email,
              role: 'admin',
              updatedAt: serverTimestamp(),
            }, { merge: true });
          } catch (e) {
            console.warn('Admin record sync notice:', e);
          }
        } else {
          setIsDbAdmin(false);
        }
      } else {
        setIsDbAdmin(false);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const login = async (returnTo?: string) => {
    setAuthError(null);
    try {
      const dest = returnTo || (window.location.pathname + window.location.search);
      await signInWithPopup(auth, new GoogleAuthProvider());
      if (returnTo && dest.startsWith('/') && !dest.startsWith('//') && !dest.includes('\\')) window.location.assign(dest);
    } catch (error) {
      const message = getAuthErrorMessage(error);
      setAuthError(message);
      throw new Error(message);
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim().replace(/^@+/,'').toLowerCase()==='beta_test'?'beta_test@example.invalid':email.trim(), password);
    } catch (error) {
      const message = getAuthErrorMessage(error);
      setAuthError(message);
      throw new Error(message);
    }
  };

  const registerWithEmail = async (email: string, password: string, displayName: string) => {
    setAuthError(null);
    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (displayName.trim()) {
        try {
          await updateProfile(credential.user, { displayName: displayName.trim() });
        } catch (error) {
          console.warn('Account created, but display name could not be saved:', error);
        }
      }
      await setDoc(doc(db, 'users', credential.user.uid), {
        uid: credential.user.uid, email: credential.user.email,
        displayName: displayName.trim() || credential.user.email?.split('@')[0] || 'Member',
        username: credential.user.email?.split('@')[0] || '', updatedAt: serverTimestamp(),
      }, { merge: true });
      try {
        await sendEmailVerification(credential.user);
        return true;
      } catch (error) {
        console.warn('Account created, but verification email could not be sent:', error);
        return false;
      }
    } catch (error) {
      const message = getAuthErrorMessage(error);
      setAuthError(message);
      throw new Error(message);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const isEmailAdmin = Boolean(
    user?.email &&
    DESIGNATED_ADMIN_EMAILS.includes(user.email.toLowerCase().trim()) &&
    user.emailVerified
  );

  const isAdmin = isEmailAdmin || isDbAdmin;

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      isAdmin,
      isArtistVip: !isAdmin && (entitlements?.uid === user?.uid && entitlements?.vip === true),
      isArtistPro: isAdmin || (entitlements?.uid === user?.uid && entitlements?.artist === true),
      downloadCredits: entitlements?.uid===user?.uid ? entitlements?.credits||0 : 0,
      hasDownloadAccess: isAdmin || (entitlements?.uid===user?.uid && (entitlements?.downloadPlan===true || entitlements?.creditCustomer===true)),
      isPaidSubscriber: isAdmin || (entitlements?.uid === user?.uid && entitlements?.paid === true),
      login,
      signInWithEmail,
      registerWithEmail,
      authError,
      clearAuthError: () => setAuthError(null),
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
