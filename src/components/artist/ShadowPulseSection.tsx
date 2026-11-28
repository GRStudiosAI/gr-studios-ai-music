import React from 'react';
import { motion } from 'motion/react';
import { 
  Zap, 
  Activity, 
  ShieldAlert, 
  Radio, 
  Volume2, 
  Sparkles, 
  Fingerprint, 
  Lock,
  ArrowRight
} from 'lucide-react';
import { SHADOWPULSE_INFO } from '../../data/initialArtistData';
import { NeutralArtworkPlaceholder } from '../music/NeutralArtworkPlaceholder';

export const ShadowPulseSection: React.FC = () => {
  return (
    <section id="shadowpulse-origin" className="py-8 sm:py-12 lg:py-16 bg-black relative border-b border-white/5 overflow-hidden">
      
      {/* Background visual accents */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-purple-900/15 rounded-full blur-[150px]" />
        <div className="absolute inset-0 cyber-grid opacity-[0.04]" />
      </div>

      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="max-w-3xl mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 bg-gradient-to-r from-purple-500/20 to-cyan-500/20 border border-purple-500/40 rounded-full text-purple-300 text-[10px] sm:text-xs font-mono uppercase tracking-widest mb-2 sm:mb-3">
            <Zap size={13} className="text-cyan-400" />
            Proprietary Sonic Innovation
          </div>
          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight uppercase">
            ShadowPulse
          </h2>
          <p className="text-sm sm:text-lg font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-400 to-cyan-400 mt-1">
            {SHADOWPULSE_INFO.family}
          </p>
          <p className="text-xs sm:text-sm text-slate-400 mt-2 font-serif italic">
            "{SHADOWPULSE_INFO.tagline}"
          </p>
        </div>

        {/* Narrative & Artwork Banner */}
        <div className="bg-slate-900/40 border border-purple-500/30 rounded-3xl p-6 sm:p-10 backdrop-blur-xl mb-12 shadow-[0_0_50px_rgba(168,85,247,0.1)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            <div className="lg:col-span-7 space-y-5">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-400 font-bold block">
                Origin & Creative Genesis
              </span>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                {SHADOWPULSE_INFO.origin}
              </p>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed border-t border-white/5 pt-3">
                {SHADOWPULSE_INFO.description}
              </p>

              <div className="pt-2 flex flex-wrap gap-3">
                <span className="px-3 py-1 bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-mono rounded-lg">
                  Sub-Bass Throats
                </span>
                <span className="px-3 py-1 bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono rounded-lg">
                  Acoustic Lip Rolls
                </span>
                <span className="px-3 py-1 bg-pink-500/10 border border-pink-500/30 text-pink-300 text-xs font-mono rounded-lg">
                  Cyber Darkwave
                </span>
                <span className="px-3 py-1 bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 text-xs font-mono rounded-lg">
                  Cinematic Suspense
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 relative group overflow-hidden rounded-2xl aspect-square bg-black border border-white/10 flex items-center justify-center">
              <NeutralArtworkPlaceholder iconSize={64} />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4">
                <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-400 block mb-1">
                  GENRE ARCHITECTURE
                </span>
                <h4 className="text-xl font-black text-white uppercase tracking-tight">
                  ShadowPulse Sound Identity
                </h4>
                <p className="text-xs text-slate-300 font-mono">
                  ZPHRIS × GR Studios AI
                </p>
              </div>
            </div>

          </div>
        </div>

        {/* 4 Pillars Grid */}
        <div className="mb-12">
          <span className="text-xs font-mono uppercase tracking-widest text-slate-400 block mb-6">
            Core Foundations of ShadowPulse
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SHADOWPULSE_INFO.pillars.map((pillar) => (
              <div
                key={pillar.title}
                className="p-5 bg-slate-900/30 border border-white/5 hover:border-purple-500/30 rounded-2xl transition-all space-y-2.5"
              >
                <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
                  <Activity size={16} />
                </div>
                <h5 className="text-sm font-bold text-white tracking-tight">
                  {pillar.title}
                </h5>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {pillar.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Sub-Variants Matrix */}
        <div className="p-6 sm:p-8 bg-slate-950/80 border border-white/10 rounded-2xl space-y-4">
          <span className="text-xs font-mono uppercase tracking-widest text-cyan-400 block font-bold">
            ShadowPulse Sub-Variants & Tempo Classifications
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SHADOWPULSE_INFO.subVariants.map((sub) => (
              <div key={sub.name} className="p-4 bg-black/60 border border-white/5 rounded-xl space-y-1">
                <span className="text-[10px] font-mono text-purple-400 block font-bold">{sub.tempo}</span>
                <h6 className="text-sm font-bold text-white">{sub.name}</h6>
                <p className="text-[11px] text-slate-400 leading-relaxed mt-1">{sub.character}</p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
};
