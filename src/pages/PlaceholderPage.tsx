import { motion } from 'motion/react';
import { Sparkles, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

interface PlaceholderPageProps {
  title: string;
  description: string;
}

export default function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center font-mono">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="space-y-8 max-w-lg"
      >
        <div className="w-20 h-20 bg-cyber-cyan/10 rounded-[2.5rem] flex items-center justify-center text-cyber-cyan mx-auto border border-cyber-cyan/20">
          <Sparkles size={40} className="animate-pulse" />
        </div>
        
        <div className="space-y-3">
          <h1 className="text-3xl font-black text-white uppercase tracking-tighter italic">{title}</h1>
          <div className="h-1 w-24 bg-gradient-to-r from-transparent via-cyber-cyan to-transparent mx-auto" />
          <p className="text-slate-400 text-xs uppercase tracking-widest leading-relaxed">
            {description}
          </p>
        </div>

        <div className="pt-8">
          <Link 
            to="/" 
            className="inline-flex items-center gap-2 px-8 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-[10px] font-bold text-white uppercase tracking-widest transition-all"
          >
            <ArrowLeft size={14} /> Back to Nexus
          </Link>
        </div>

        <div className="pt-12">
          <p className="text-[8px] text-slate-700 uppercase tracking-[0.4em] font-black">
            GR Studios AI // Module Deployment Pending
          </p>
        </div>
      </motion.div>
    </div>
  );
}
