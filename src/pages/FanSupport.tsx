import { motion } from 'motion/react';
import { Heart, Lock, Shield } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function FanSupport() {
  const { isAdmin } = useAuth();

  if (isAdmin) {
    return (
      <div className="py-16 px-4 text-center">
        <h1 className="text-4xl font-black text-white italic uppercase tracking-wider mb-6">Fan Support (Founder Access)</h1>
        <p className="text-slate-400">Welcome, Founder. The development Fan Support experience is active.</p>
        {/* Fan Support development goes here */}
      </div>
    );
  }

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center pt-24">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full glass-panel p-10 border-white/10 rounded-2xl"
      >
        <div className="mx-auto w-16 h-16 bg-rose-500/10 rounded-full flex items-center justify-center mb-6 border border-rose-500/20">
          <Heart className="w-8 h-8 text-rose-500" />
        </div>
        <h1 className="text-2xl font-black text-white italic uppercase tracking-wider mb-3">Fan Support</h1>
        <p className="text-rose-500 font-bold uppercase text-xs tracking-[0.2em] mb-6">Coming Soon</p>
        <p className="text-slate-400 text-sm leading-relaxed mb-8">
          The GR Studios AI fan-support experience is currently under development. We are building a new way to connect fans with the artists they love.
        </p>
        <div className="flex items-center justify-center gap-2 text-slate-600 text-[10px] uppercase tracking-widest font-mono">
          <Lock className="w-3 h-3" />
          <span>Restricted Access</span>
        </div>
      </motion.div>
    </div>
  );
}
