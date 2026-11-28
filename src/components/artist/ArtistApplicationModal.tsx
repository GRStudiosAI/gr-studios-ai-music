import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Sparkles, Send, CheckCircle2, ShieldAlert, Music, User, Globe, FileText } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { handleFirestoreError, OperationType } from '../../lib/firestore-errors';

interface ArtistApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ArtistApplicationModal: React.FC<ArtistApplicationModalProps> = ({ isOpen, onClose }) => {
  const { user, login } = useAuth();

  const [artistName, setArtistName] = useState('');
  const [artistBrand, setArtistBrand] = useState('');
  const [primaryGenre, setPrimaryGenre] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [biography, setBiography] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setErrorMessage('You must be signed in to submit an artist profile application.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const appId = `app_${user.uid}_${Date.now()}`;
      const appRef = doc(db, 'artist_applications', appId);

      await setDoc(appRef, {
        id: appId,
        userId: user.uid,
        userEmail: user.email || '',
        userDisplayName: user.displayName || '',
        artistName: artistName.trim(),
        artistBrand: artistBrand.trim().toUpperCase(),
        primaryGenre: primaryGenre.trim(),
        portfolioUrl: portfolioUrl.trim(),
        biography: biography.trim(),
        status: 'pending',
        submittedAt: serverTimestamp(),
      });

      setSubmittedSuccess(true);
      setArtistName('');
      setArtistBrand('');
      setPrimaryGenre('');
      setPortfolioUrl('');
      setBiography('');
    } catch (err: any) {
      console.error('Artist application submission failed:', err);
      try {
        handleFirestoreError(err, OperationType.WRITE, 'artist_applications');
      } catch (formattedErr: any) {
        setErrorMessage(formattedErr.message || 'Failed to submit application. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="relative w-full max-w-lg bg-slate-900 border border-white/10 rounded-2xl shadow-2xl p-4 sm:p-6 text-white font-sans max-h-[90vh] overflow-y-auto"
        >
          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>

          {/* Header */}
          <div className="flex items-center gap-2.5 mb-2">
            <div className="p-2 bg-gradient-to-r from-purple-500/20 to-cyan-500/20 border border-purple-500/30 rounded-xl text-cyan-400">
              <Sparkles size={20} />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black uppercase tracking-tight text-white">
                Apply for Artist Profile
              </h3>
              <p className="text-[11px] font-mono text-cyan-400">
                GR Studios AI Record Label &amp; Creator Network
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-300 mb-5 leading-relaxed">
            Submit your official recording artist credentials to apply for a verified artist profile and music catalog hub under GR Studios AI. Applications undergo manual administrative review before authorization.
          </p>

          {!user ? (
            <div className="p-5 bg-purple-950/40 border border-purple-500/30 rounded-xl text-center space-y-3">
              <ShieldAlert className="w-10 h-10 text-purple-400 mx-auto" />
              <h4 className="text-sm font-bold text-white">Authentication Required</h4>
              <p className="text-xs text-slate-300">
                Please sign in with your Google account to associate your artist application with your authenticated profile.
              </p>
              <button
                onClick={() => login()}
                className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 text-white font-bold uppercase text-xs rounded-xl transition-all shadow-lg cursor-pointer"
              >
                Sign In with Google
              </button>
            </div>
          ) : submittedSuccess ? (
            <div className="p-6 bg-emerald-950/40 border border-emerald-500/40 rounded-xl text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
              <h4 className="text-base font-bold text-white">Application Submitted!</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Your artist profile application has been safely transmitted and registered under <strong className="text-emerald-400">{user.email}</strong>.
              </p>
              <p className="text-[11px] font-mono text-slate-400 bg-slate-950/60 p-3 rounded-lg border border-white/5">
                Status: <span className="text-amber-400 font-bold uppercase">Pending Review</span> • Our review team will evaluate your application credentials.
              </p>
              <button
                onClick={() => {
                  setSubmittedSuccess(false);
                  onClose();
                }}
                className="w-full py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase rounded-xl transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMessage && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs font-mono">
                  {errorMessage}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Artist Full Name *
                  </label>
                  <div className="relative">
                    <User size={14} className="absolute left-3 top-2.5 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={artistName}
                      onChange={e => setArtistName(e.target.value)}
                      placeholder="e.g., Alex Mercer"
                      className="w-full bg-black/60 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-cyan-400 outline-none font-sans"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Artist Brand / Handle *
                  </label>
                  <div className="relative">
                    <Sparkles size={14} className="absolute left-3 top-2.5 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={artistBrand}
                      onChange={e => setArtistBrand(e.target.value)}
                      placeholder="e.g., AMERCER"
                      className="w-full bg-black/60 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-cyan-400 outline-none uppercase font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Primary Genre / Style *
                  </label>
                  <div className="relative">
                    <Music size={14} className="absolute left-3 top-2.5 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={primaryGenre}
                      onChange={e => setPrimaryGenre(e.target.value)}
                      placeholder="e.g., Cyber Rap, Cinematic, R&B"
                      className="w-full bg-black/60 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-cyan-400 outline-none font-sans"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    SoundCloud or Portfolio URL *
                  </label>
                  <div className="relative">
                    <Globe size={14} className="absolute left-3 top-2.5 text-slate-500" />
                    <input
                      type="url"
                      required
                      value={portfolioUrl}
                      onChange={e => setPortfolioUrl(e.target.value)}
                      placeholder="https://soundcloud.com/your-profile"
                      className="w-full bg-black/60 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-cyan-400 outline-none font-mono"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                  Artist Biography &amp; Music Background
                </label>
                <div className="relative">
                  <FileText size={14} className="absolute left-3 top-2.5 text-slate-500" />
                  <textarea
                    rows={3}
                    value={biography}
                    onChange={e => setBiography(e.target.value)}
                    placeholder="Describe your musical experience, vocal techniques, or production background..."
                    className="w-full bg-black/60 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-cyan-400 outline-none font-sans"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 font-mono text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Send size={13} />
                  {submitting ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
