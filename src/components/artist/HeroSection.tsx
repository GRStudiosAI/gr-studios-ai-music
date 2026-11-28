import React from 'react';
import { motion } from 'motion/react';
import { 
  ShieldCheck, 
  Disc, 
  Sparkles, 
  ArrowRight, 
  Volume2, 
  Radio, 
  Scale, 
  Mail, 
  Sliders,
  Play,
  Music
} from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';
import { useBranding } from '../../contexts/BrandingContext';

import { isVideoRecord } from '../../lib/catalogUtils';

interface HeroSectionProps {
  onOpenPlayer?: (trackId?: string) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenPlayer }) => {
  const { profile, featuredImage, catalog } = useArtist();
  const { branding } = useBranding();

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const featuredTrack = catalog.find(t => t.published !== false && !isVideoRecord(t)) || catalog[0];

  return (
    <section id="hero-section" className="relative min-h-0 flex items-center pt-14 pb-6 sm:pt-20 sm:pb-12 lg:pt-24 lg:pb-16 overflow-hidden border-b border-white/5">
      {/* Ambient background glow & grid */}
      <div className="absolute inset-0 pointer-events-none">
        <div 
          className="absolute -top-40 right-1/4 w-[600px] h-[600px] rounded-full blur-[140px] opacity-25"
          style={{ backgroundColor: 'rgba(168, 85, 247, 0.4)' }}
        />
        <div 
          className="absolute -bottom-20 left-10 w-[500px] h-[500px] rounded-full blur-[130px] opacity-20"
          style={{ backgroundColor: 'rgba(6, 182, 212, 0.4)' }}
        />
        <div className="absolute inset-0 cyber-grid opacity-[0.03]" />
      </div>

      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 w-full relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          
          {/* Left Column: Branding, Title, Artist Identity */}
          <motion.div 
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-7 space-y-3.5 sm:space-y-5"
          >
            {/* Top Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 bg-purple-500/15 border border-purple-500/40 text-purple-300 text-[10px] sm:text-xs font-black uppercase tracking-widest rounded-full flex items-center gap-1.5 shadow-[0_0_15px_rgba(168,85,247,0.2)]">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
                {profile.label || 'GR STUDIOS AI'}
              </span>
              <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-[10px] sm:text-xs font-mono uppercase tracking-widest rounded-full">
                OFFICIAL RECORD LABEL & ENTERTAINMENT BRAND
              </span>
            </div>

            {/* Main Headings */}
            <div>
              <p className="text-[10px] sm:text-xs font-mono uppercase tracking-[0.2em] text-cyan-400 mb-1 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                Official Music Artist &amp; Rights Portal
              </p>
              
              <h1 className="text-2xl sm:text-4xl lg:text-6xl font-black text-white tracking-tighter uppercase leading-[0.95]">
                {profile.label || 'GR STUDIOS AI'}
              </h1>
              
              <div className="mt-2.5 pt-2.5 sm:mt-4 sm:pt-4 border-t border-white/10 flex items-baseline gap-2.5 flex-wrap">
                <span className="text-2xl sm:text-4xl lg:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-400 to-cyan-400 tracking-tight">
                  {profile.artistBrand || 'ZPHRIS'}
                </span>
                <span className="text-xs sm:text-base font-semibold text-slate-300">
                  / {profile.artistName || 'Zephyris'}
                </span>
                <span className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider rounded">
                  Official Recording Artist
                </span>
              </div>
            </div>

            {/* Official Supporting Text */}
            <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-3.5 sm:p-5 backdrop-blur-md space-y-2 sm:space-y-3">
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                <strong className="text-white font-semibold">GR Studios AI</strong> is an independent record label and entertainment brand responsible for original music, artists, creative works, digital media, intellectual property, licensing, and related entertainment projects.
              </p>
              <p className="text-slate-400 text-xs sm:text-sm leading-relaxed border-t border-white/5 pt-2.5">
                <strong className="text-cyan-300 font-semibold">{profile.artistBrand || 'ZPHRIS'}</strong> is the official artist identity and abbreviated brand form associated with <strong className="text-white">{profile.artistName || 'Zephyris'}</strong> and the music released through GR Studios AI.
              </p>
            </div>

            {/* Smooth-scroll Navigation Buttons */}
            <div className="pt-2">
              <p className="text-[10px] uppercase font-mono tracking-widest text-slate-500 mb-2.5">
                Portal Direct Access
              </p>
              <div className="flex flex-wrap gap-2 sm:gap-3">
                <button
                  onClick={() => scrollTo('artist-profile')}
                  className="px-4 py-2.5 bg-white text-black font-black uppercase tracking-wider text-[11px] rounded-lg hover:bg-cyan-400 transition-all shadow-md hover:shadow-cyan-400/25 flex items-center gap-1.5 cursor-pointer"
                >
                  Explore ZPHRIS <ArrowRight size={13} />
                </button>
                <button
                  onClick={() => scrollTo('music-styles')}
                  className="px-4 py-2.5 bg-white/5 border border-white/10 text-slate-300 font-bold uppercase tracking-wider text-[11px] rounded-lg hover:bg-white/10 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Sliders size={13} /> Music Styles
                </button>
                <button
                  onClick={() => scrollTo('artist-legal')}
                  className="px-4 py-2.5 bg-white/5 border border-white/10 text-slate-300 font-bold uppercase tracking-wider text-[11px] rounded-lg hover:bg-white/10 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Scale size={13} /> Legal & Rights
                </button>
                <button
                  onClick={() => scrollTo('contact-licensing')}
                  className="px-4 py-2.5 bg-cyan-500/10 border border-cyan-500/40 text-cyan-300 font-bold uppercase tracking-wider text-[11px] rounded-lg hover:bg-cyan-500 hover:text-black transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Mail size={13} /> Contact / Licensing
                </button>
              </div>
            </div>

            {/* Quick Status Bar */}
            <div className="pt-2 flex flex-wrap items-center gap-6 text-[11px] text-slate-400 font-mono">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-400 shadow-[0_0_8px_#4ade80]" />
                <span>Status: {profile.status || 'Active Recording'}</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck size={14} className="text-cyan-400" />
                <span>Verified Official Rights Holder</span>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Featured Artist Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.15 }}
            className="lg:col-span-5"
          >
            <div className="relative group">
              {/* Outer Neon Glow */}
              <div className="absolute -inset-1 bg-gradient-to-r from-purple-600 via-pink-600 to-cyan-500 rounded-3xl blur-xl opacity-35 group-hover:opacity-60 transition duration-700" />
              
              <div className="relative bg-slate-950/90 border border-white/15 rounded-3xl overflow-hidden backdrop-blur-2xl shadow-2xl">
                
                {/* Header ribbon */}
                <div className="p-4 bg-slate-900/80 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
                    <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                    <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
                    <span className="text-[10px] font-mono text-slate-400 ml-2">GR-ID // ZPHRIS-OFFICIAL</span>
                  </div>
                  <span className="text-[9px] font-mono px-2 py-0.5 bg-purple-500/20 text-purple-300 rounded border border-purple-500/30">
                    FEATURED ARTIST
                  </span>
                </div>

                {/* Artist Image Display */}
                <div className="relative aspect-square overflow-hidden bg-black/60">
                  {featuredImage?.url || profile.photoUrl ? (
                    <img
                      src={featuredImage?.url || profile.photoUrl}
                      alt={featuredImage?.altText || 'ZPHRIS official recording artist portrait'}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-800 flex items-center justify-center">
                      <Music size={64} className="text-slate-600" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent opacity-90" />
                  
                  {/* Floating Identity Overlay on Image */}
                  <div className="absolute bottom-4 left-4 right-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-black/70 backdrop-blur-md text-[10px] font-mono text-cyan-400 border border-cyan-500/30 rounded">
                        OFFICIAL IDENTITY
                      </span>
                      <span className="px-2 py-0.5 bg-black/70 backdrop-blur-md text-[10px] font-mono text-purple-300 border border-purple-500/30 rounded">
                        ZEPHYRIS
                      </span>
                    </div>
                    <h3 className="text-3xl font-black text-white tracking-tight uppercase leading-none drop-shadow-md">
                      {profile.artistBrand || 'ZPHRIS'}
                    </h3>
                    <p className="text-[11px] text-slate-300 line-clamp-2">
                      {featuredImage?.caption || 'Official Recording Artist & Digital Creator under GR Studios AI.'}
                    </p>
                  </div>
                </div>

                {/* Card Meta & Relationship Footer */}
                <div className="p-5 space-y-4 bg-slate-900/60">
                  <div className="grid grid-cols-2 gap-3 text-[11px] font-mono">
                    <div className="bg-black/40 border border-white/5 rounded-xl p-3">
                      <span className="text-slate-500 block text-[9px] uppercase tracking-wider mb-0.5">Label</span>
                      <span className="text-white font-bold">{profile.label || 'GR Studios AI'}</span>
                    </div>
                    <div className="bg-black/40 border border-white/5 rounded-xl p-3">
                      <span className="text-slate-500 block text-[9px] uppercase tracking-wider mb-0.5">Full Name</span>
                      <span className="text-cyan-400 font-bold">{profile.artistName || 'Zephyris'}</span>
                    </div>
                    <div className="bg-black/40 border border-white/5 rounded-xl p-3">
                      <span className="text-slate-500 block text-[9px] uppercase tracking-wider mb-0.5">Discipline</span>
                      <span className="text-purple-300 font-bold">Vocal / Producer</span>
                    </div>
                    <div className="bg-black/40 border border-white/5 rounded-xl p-3">
                      <span className="text-slate-500 block text-[9px] uppercase tracking-wider mb-0.5">Catalog Genre</span>
                      <span className="text-emerald-400 font-bold">ShadowPulse / Multi</span>
                    </div>
                  </div>

                  {/* Featured Release Preview Banner */}
                  {featuredTrack && (
                    <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl flex items-center justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-purple-500/20 flex items-center justify-center shrink-0 border border-purple-500/40 text-purple-300">
                          <Volume2 size={16} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[9px] font-mono text-purple-300 uppercase tracking-widest">Flagship Audio</p>
                          <p className="text-xs font-bold text-white truncate">{featuredTrack.songTitle}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => scrollTo('music-catalog')}
                        className="px-3 py-1.5 bg-white text-black font-black uppercase text-[10px] rounded hover:bg-cyan-400 transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
                      >
                        <Play size={10} fill="currentColor" /> Listen
                      </button>
                    </div>
                  )}
                </div>

              </div>
            </div>
          </motion.div>

        </div>
      </div>
    </section>
  );
};
