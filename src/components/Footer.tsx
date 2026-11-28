import { Link } from 'react-router-dom';
import { useBranding } from '../contexts/BrandingContext';
import Logo from './Logo';

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const { branding } = useBranding();

  return (
    <footer className="hidden xl:block relative bg-slate-950 border-t border-white/5 py-6 md:py-8 w-full overflow-hidden shrink-0">
      <div className="absolute inset-0 bg-gradient-to-b from-[var(--primary-color)]/5 to-transparent pointer-events-none" />
      
      <div className="max-w-7xl mx-auto px-4 relative z-10">
        <div className="flex flex-col items-center gap-5 mb-6">
          
          <div className="flex flex-col items-center shrink-0">
            <Link to="/" className="scale-90 md:scale-100 origin-center transition-transform">
              <Logo size="sm" />
            </Link>
            <p className="text-[10px] text-slate-400 font-mono mt-2 text-center">
              <strong className="text-white">GR Studios AI</strong> — Official Record Label & Entertainment Brand
              <span className="mx-2 text-slate-600">•</span>
              <strong className="text-cyan-400">ZPHRIS</strong> (<span className="text-slate-300">Zephyris</span>) — Official Recording Artist
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 max-w-3xl px-2">
             <Link to="/privacy" className="text-slate-400 hover:text-[var(--accent-color)] text-[10px] sm:text-xs uppercase tracking-wider transition-colors">Privacy</Link>
             <Link to="/terms" className="text-slate-400 hover:text-[var(--accent-color)] text-[10px] sm:text-xs uppercase tracking-wider transition-colors">Terms</Link>
             <Link to="/dmca" className="text-slate-400 hover:text-[var(--accent-color)] text-[10px] sm:text-xs uppercase tracking-wider transition-colors">DMCA</Link>
             <Link to="/refund" className="text-slate-400 hover:text-[var(--accent-color)] text-[10px] sm:text-xs uppercase tracking-wider transition-colors">Refund</Link>
             <Link to="/aup" className="text-slate-400 hover:text-[var(--accent-color)] text-[10px] sm:text-xs uppercase tracking-wider transition-colors">AUP</Link>
          </div>
          
        </div>

        <div className="pt-4 border-t border-white/5 flex justify-center items-center text-[9px] sm:text-[10px] text-slate-600 uppercase tracking-widest text-center">
          <div>
            &copy; {currentYear} {branding.siteName}. All Rights Reserved.
          </div>
        </div>
      </div>
    </footer>
  );
}
