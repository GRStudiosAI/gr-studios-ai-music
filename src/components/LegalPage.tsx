import { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Shield, Clock, FileText } from 'lucide-react';
import { useBranding } from '../contexts/BrandingContext';

interface LegalPageProps {
  title: string;
  lastUpdated: string;
  version: string;
  children: ReactNode;
  isWide?: boolean;
}

export default function LegalPage({ title, lastUpdated, version, children, isWide = false }: LegalPageProps) {
  const { branding } = useBranding();
  const { content } = branding;

  return (
    <div className={`relative pb-8 pt-4 lg:pb-16 lg:pt-8 mx-auto px-4 sm:px-6 lg:px-8 ${isWide ? 'w-full max-w-[1500px] md:px-8' : 'max-w-4xl'}`}>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full lg:w-[800px] h-[300px] lg:h-[500px] bg-purple-600/5 blur-[80px] lg:blur-[120px] rounded-full pointer-events-none -z-10" />
      
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 lg:mb-12"
      >
        <div className="flex flex-wrap items-center gap-2 lg:gap-3 mb-4 lg:mb-6">
          <span className="px-1.5 lg:px-2 py-0.5 bg-cyan-500/10 text-cyan-400 text-[8px] lg:text-[10px] font-bold tracking-tight border border-cyan-500/30 rounded uppercase">v{version}</span>
          <div className="flex items-center gap-1.5 lg:gap-2 px-2 lg:px-3 py-0.5 lg:py-1 bg-white/5 border border-white/10 rounded text-slate-500 text-[8px] lg:text-[9px] uppercase font-bold tracking-widest">
            <Clock className="w-2.5 h-2.5 lg:w-3 lg:h-3" /> Sync: {lastUpdated}
          </div>
        </div>

        <h1 className="text-xl sm:text-2xl md:text-4xl font-black text-white tracking-tight lg:tracking-tighter uppercase mb-3 lg:mb-4 italic">
          {title}
        </h1>
        <div className="h-0.5 w-16 lg:w-24 bg-gradient-to-r from-purple-500 to-cyan-400" />
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="max-w-full w-full prose prose-invert break-words prose-h1:text-xl lg:prose-h1:text-2xl prose-h2:text-lg lg:prose-h2:text-xl prose-p:text-xs lg:prose-p:text-sm prose-li:text-xs lg:prose-li:text-sm prose-headings:font-bold prose-headings:text-white prose-headings:tracking-wide prose-a:text-cyan-400"
      >
        <div className="w-full max-w-full overflow-x-hidden break-words bg-slate-950/60 border border-white/5 p-4 sm:p-6 md:p-12 rounded-xl lg:rounded-2xl backdrop-blur-3xl space-y-4 lg:space-y-8 text-slate-400 text-xs lg:text-sm leading-relaxed lg:leading-loose">
          {children}
        </div>
      </motion.div>
    </div>
  );
}
