import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { encryptionService } from '../lib/encryption';
import { Shield, Key, Copy, Check, AlertTriangle, RefreshCw } from 'lucide-react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

export default function EncryptionSetupModal() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [mnemonic, setMnemonic] = useState('');
  const [copied, setCopying] = useState(false);
  const [step, setStep] = useState<'generate' | 'verify' | 'success'>('generate');
  const [inputMnemonic, setInputMnemonic] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;

    const checkKeys = async () => {
      const privateKey = encryptionService.getLocalPrivateKey(user.uid);
      const publicKey = encryptionService.getLocalPublicKey(user.uid);
      
      if (!privateKey || !publicKey) {
        // Check if user already has a public key in Firestore
        // if they do, they are on a new device and need to restore
        // if they don't, it's a new account setup
        const keyDoc = await getDoc(doc(db, 'user_public_keys', user.uid));
        if (keyDoc.exists()) {
          setStep('verify'); // Restore existing account
          setIsOpen(true);
        } else {
          // New account
          const newMnemonic = await encryptionService.generateMnemonic();
          setMnemonic(newMnemonic);
          setStep('generate');
          setIsOpen(true);
        }
      }
    };

    checkKeys();
  }, [user]);

  const handleCopy = () => {
    navigator.clipboard.writeText(mnemonic);
    setCopying(true);
    setTimeout(() => setCopying(false), 2000);
  };

  const handleCompleteSetup = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const keys = await encryptionService.generateKeys(mnemonic);
      encryptionService.setLocalPrivateKey(user.uid, keys.privateKey);
      encryptionService.setLocalPublicKey(user.uid, keys.publicKey);
      
      await setDoc(doc(db, 'user_public_keys', user.uid), {
        publicKey: keys.publicKey,
        updatedAt: serverTimestamp(),
      });
      
      setStep('success');
      setTimeout(() => setIsOpen(false), 3000);
    } catch (e) {
      console.error(e);
      setError('Setup failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async () => {
    if (!user || !inputMnemonic.trim()) return;
    setLoading(true);
    setError('');
    try {
      const keys = await encryptionService.generateKeys(inputMnemonic.trim());
      
      // Verify against Firestore
      const keyDoc = await getDoc(doc(db, 'user_public_keys', user.uid));
      if (keyDoc.exists() && keyDoc.data()?.publicKey !== keys.publicKey) {
        setError('Recovery phrase is correct but generates a different key than your registered identity. Did you use the right phrase?');
        return;
      }

      encryptionService.setLocalPrivateKey(user.uid, keys.privateKey);
      encryptionService.setLocalPublicKey(user.uid, keys.publicKey);
      
      if (!keyDoc.exists()) {
        await setDoc(doc(db, 'user_public_keys', user.uid), {
          publicKey: keys.publicKey,
          updatedAt: serverTimestamp(),
        });
      }

      setStep('success');
      setTimeout(() => setIsOpen(false), 2000);
    } catch (e: any) {
      setError(e.message || 'Invalid recovery phrase.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 backdrop-blur-md">
      <div className="bg-slate-900 border border-cyan-500/30 rounded-3xl w-full max-w-lg overflow-hidden shadow-[0_0_50px_rgba(34,211,238,0.2)]">
        
        <div className="p-8 text-center space-y-6">
          <div className="w-20 h-20 bg-cyan-500/10 rounded-[2.5rem] flex items-center justify-center text-cyan-400 mx-auto border border-cyan-500/20">
            <Shield size={40} className="animate-pulse" />
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-black text-white uppercase tracking-tight">
              {step === 'generate' ? 'Secure Your Messaging' : 
               step === 'verify' ? 'Restore Identity' : 'Identity Verified'}
            </h2>
            <p className="text-slate-400 text-xs font-mono uppercase tracking-widest leading-relaxed">
              {step === 'generate' ? 'End-to-End Encryption is now mandatory. Save your recovery phrase to access your messages on other devices.' : 
               step === 'verify' ? 'You have existing encrypted messages. Enter your 12-word recovery phrase to continue.' : 
               'Your cryptographic identity is now active.'}
            </p>
          </div>

          {step === 'generate' && (
            <div className="space-y-6">
              <div className="bg-slate-950 p-6 rounded-2xl border border-white/5 relative group">
                <p className="text-cyan-300 font-mono text-sm leading-relaxed tracking-wide select-all">
                  {mnemonic}
                </p>
                <button 
                  onClick={handleCopy}
                  className="absolute top-2 right-2 p-2 text-slate-500 hover:text-cyan-400 transition-colors"
                  title="Copy Phrase"
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                </button>
              </div>

              <div className="flex items-start gap-3 text-left bg-amber-500/5 p-4 rounded-xl border border-amber-500/20">
                <AlertTriangle size={24} className="text-amber-500 shrink-0" />
                <p className="text-[10px] text-amber-200/80 font-mono uppercase leading-relaxed">
                  IMPORTANT: If you lose this phrase, your messages cannot be recovered. GR Studios AI does not store your private keys.
                </p>
              </div>

              <button
                onClick={handleCompleteSetup}
                disabled={loading}
                className="w-full py-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black uppercase tracking-widest rounded-2xl transition-all shadow-[0_0_25px_rgba(34,211,238,0.4)] disabled:opacity-50"
              >
                {loading ? 'Initializing...' : 'I Have Saved My Phrase'}
              </button>
            </div>
          )}

          {step === 'verify' && (
            <div className="space-y-6 text-left">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-500 uppercase px-1">Recovery Phrase</label>
                <textarea
                  value={inputMnemonic}
                  onChange={(e) => setInputMnemonic(e.target.value)}
                  placeholder="enter your 12-word phrase here..."
                  className="w-full bg-slate-950 border border-white/10 rounded-2xl p-4 text-xs text-white placeholder-slate-700 focus:outline-none focus:border-cyan-500 h-24 resize-none"
                />
              </div>

              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-[10px] text-red-400 font-bold uppercase">
                  {error}
                </div>
              )}

              <button
                onClick={handleRestore}
                disabled={loading || !inputMnemonic.trim()}
                className="w-full py-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black uppercase tracking-widest rounded-2xl transition-all shadow-[0_0_25px_rgba(34,211,238,0.4)] disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? <RefreshCw size={18} className="animate-spin" /> : <Key size={18} />}
                {loading ? 'Restoring...' : 'Restore Messaging'}
              </button>
              
              <button 
                onClick={async () => {
                  if (window.confirm('WARNING: Resetting will permanently lock all previous encrypted messages. You will only be able to see new messages. Continue?')) {
                    const newMnemonic = await encryptionService.generateMnemonic();
                    setMnemonic(newMnemonic);
                    setStep('generate');
                  }
                }}
                className="w-full text-center text-slate-600 hover:text-slate-400 text-[10px] font-bold uppercase"
              >
                I lost my phrase (Reset Identity)
              </button>
            </div>
          )}

          {step === 'success' && (
            <div className="py-12 flex flex-col items-center gap-4">
              <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 border border-emerald-500/30">
                <Check size={32} />
              </div>
              <p className="text-emerald-400 font-bold uppercase tracking-widest text-sm">Secure Profile Active</p>
            </div>
          )}

        </div>
        
        <div className="p-4 bg-slate-950 border-t border-white/5 text-center">
          <p className="text-[8px] text-slate-600 uppercase tracking-[0.3em] font-black">
            GR Studios Secure Message Protocol v2.0
          </p>
        </div>
      </div>
    </div>
  );
}
