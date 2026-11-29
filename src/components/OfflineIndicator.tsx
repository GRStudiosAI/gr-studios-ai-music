import React, { useEffect, useState } from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { WifiOff, Wifi } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [showRestored, setShowRestored] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      setWasOffline(true);
    } else if (wasOffline) {
      setShowRestored(true);
      const timer = setTimeout(() => {
        setShowRestored(false);
        setWasOffline(false);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, wasOffline]);

  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 50, scale: 0.9 }}
          className="fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 z-50 max-w-sm bg-slate-950/95 border border-amber-500/40 text-amber-300 p-3.5 rounded-2xl shadow-2xl backdrop-blur-xl flex items-center gap-3 text-xs font-mono"
        >
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-400">
            <WifiOff size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-amber-200 uppercase tracking-wider text-[11px]">Offline Mode Active</p>
            <p className="text-[10px] text-amber-300/80 truncate">Cached assets active. Connect to network for live features.</p>
          </div>
        </motion.div>
      )}

      {isOnline && showRestored && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 50, scale: 0.9 }}
          className="fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 z-50 max-w-sm bg-slate-950/95 border border-emerald-500/40 text-emerald-300 p-3.5 rounded-2xl shadow-2xl backdrop-blur-xl flex items-center gap-3 text-xs font-mono"
        >
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-400">
            <Wifi size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-emerald-200 uppercase tracking-wider text-[11px]">Connection Restored</p>
            <p className="text-[10px] text-emerald-300/80 truncate">Network services and live sync are back online.</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
