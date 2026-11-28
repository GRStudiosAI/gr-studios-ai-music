import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, Share, PlusSquare, Monitor, CheckCircle2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface PWAInstallButtonProps {
  variant?: 'nav' | 'full' | 'compact';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'nav',
  className = ''
}) => {
  const { isInstallable, isInstalled, isStandalone, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  // If app is already installed or launched as standalone PWA, hide install trigger
  if (isInstalled || isStandalone) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const result = await install();
      if (!result) {
        setShowGuideModal(true);
      }
    } else {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      {variant === 'nav' && (
        <button
          type="button"
          onClick={handleInstallClick}
          className={`relative px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:border-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.2)] transition-all cursor-pointer flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${className}`}
          title="Install GR Studios AI App"
          aria-label="Install GR Studios AI App"
        >
          <Download size={16} className="text-cyan-400 shrink-0" />
          <span className="hidden sm:inline">Install App</span>
          <span className="sm:hidden text-[10px]">App</span>
        </button>
      )}

      {variant === 'compact' && (
        <button
          type="button"
          onClick={handleInstallClick}
          className={`relative p-2.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 hover:border-cyan-400 transition-all cursor-pointer flex items-center justify-center ${className}`}
          title="Install App"
          aria-label="Install App"
        >
          <Download size={18} className="text-cyan-400" />
        </button>
      )}

      {variant === 'full' && (
        <button
          type="button"
          onClick={handleInstallClick}
          className={`w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(34,211,238,0.3)] transition-all flex items-center justify-center gap-2.5 cursor-pointer ${className}`}
        >
          <Download size={18} className="text-slate-950 shrink-0" />
          <span>Install GR Studios AI Web App</span>
        </button>
      )}

      {/* Guided PWA Installation Modal for iOS Safari / Manual Installation */}
      <AnimatePresence>
        {showGuideModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-md bg-slate-950 border border-white/20 rounded-3xl p-6 shadow-2xl relative text-left font-sans overflow-hidden"
            >
              {/* Modal Background Glow */}
              <div className="absolute -top-20 -right-20 w-40 h-40 bg-cyan-500/20 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

              <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shrink-0">
                    <Download size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-wider text-white">Install GR Studios AI</h3>
                    <p className="text-[10px] font-mono text-slate-400">Add to Home Screen / Desktop</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowGuideModal(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-xl bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {isIOS ? (
                <div className="space-y-4 text-xs text-slate-300">
                  <p className="text-slate-300 leading-relaxed">
                    Install GR Studios AI on your iPhone or iPad for an app-like fullscreen experience:
                  </p>
                  <div className="space-y-2.5 bg-slate-900/80 p-4 rounded-2xl border border-white/10">
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-lg bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400 font-mono font-bold text-xs shrink-0">
                        1
                      </div>
                      <p className="leading-snug pt-0.5">
                        Tap the <strong className="text-cyan-300 flex-inline items-center gap-1"><Share size={12} className="inline mx-0.5" /> Share</strong> button in Safari toolbar.
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-lg bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400 font-mono font-bold text-xs shrink-0">
                        2
                      </div>
                      <p className="leading-snug pt-0.5">
                        Scroll down and tap <strong className="text-cyan-300 flex-inline items-center gap-1"><PlusSquare size={12} className="inline mx-0.5" /> Add to Home Screen</strong>.
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-lg bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400 font-mono font-bold text-xs shrink-0">
                        3
                      </div>
                      <p className="leading-snug pt-0.5">
                        Tap <strong className="text-white">Add</strong> in the top right to launch GR Studios AI directly from your home screen.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 text-xs text-slate-300">
                  <p className="text-slate-300 leading-relaxed">
                    Install GR Studios AI on your device for standalone window access, faster loading, and offline playback:
                  </p>
                  <div className="space-y-2.5 bg-slate-900/80 p-4 rounded-2xl border border-white/10">
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-lg bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300 font-mono font-bold text-xs shrink-0">
                        <Monitor size={14} />
                      </div>
                      <p className="leading-snug pt-0.5">
                        Look for the <strong className="text-purple-300">Install App</strong> icon in your browser address bar (Chrome, Edge, or Brave).
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-lg bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300 font-mono font-bold text-xs shrink-0">
                        <CheckCircle2 size={14} />
                      </div>
                      <p className="leading-snug pt-0.5">
                        Click <strong className="text-white">Install</strong> to create a dedicated app shortcut on your Desktop / App Launcher.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
                >
                  Got It
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
