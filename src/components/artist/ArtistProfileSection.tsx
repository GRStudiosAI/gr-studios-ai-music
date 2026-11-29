import React from 'react';
import { motion } from 'motion/react';
import { 
  User, 
  Tag, 
  Building2, 
  Sparkles, 
  ExternalLink, 
  CheckCircle2, 
  Globe, 
  MessageSquare, 
  Music, 
  ArrowDown, 
  ShieldCheck,
  Share2
} from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';

export const ArtistProfileSection: React.FC = () => {
  const { profile, featuredImage } = useArtist();

  return (
    <section id="artist-profile" className="py-4 sm:py-12 lg:py-16 bg-slate-950 relative border-b border-white/5 compact-mobile-section">
      <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-4 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 sm:px-3 sm:py-1 bg-purple-500/10 border border-purple-500/30 rounded-full text-purple-300 text-[9px] sm:text-xs font-mono uppercase tracking-widest mb-2">
            <User size={11} />
            Official Recording Artist Dossier
          </div>
          <h2 className="text-lg sm:text-3xl lg:text-4xl font-black text-white tracking-tight uppercase">
            {profile.artistBrand || 'ZPHRIS'}
          </h2>
          <p className="text-[10px] sm:text-base text-slate-400 mt-0.5 sm:mt-2 font-mono">
            Official Recording Artist / {profile.artistName || 'Zephyris'}
          </p>
        </div>

        {/* Profile Card & Relationship Hierarchy */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 sm:gap-6 lg:gap-8 items-start">
          
          {/* Main Dossier Card (7 cols) */}
          <div className="lg:col-span-7 bg-slate-900/50 border border-white/10 rounded-xl p-3 sm:p-6 backdrop-blur-xl space-y-3 sm:space-y-6 compact-mobile-card">
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-cyan-400 block mb-0.5">
                  Primary Artist Profile
                </span>
                <h3 className="text-lg sm:text-3xl font-black text-white tracking-tight">
                  {profile.artistBrand || 'ZPHRIS'}
                </h3>
                <p className="text-[10px] sm:text-sm text-slate-400">
                  Full Name: <span className="text-white font-medium">{profile.artistName || 'Zephyris'}</span>
                </p>
              </div>

              <div className="flex items-center gap-1">
                <span className="px-2 py-1 bg-green-500/10 border border-green-500/30 text-green-400 text-[9px] font-mono rounded-lg flex items-center gap-1">
                  <CheckCircle2 size={10} /> Verified
                </span>
                <span className="px-2 py-1 bg-purple-500/10 border border-purple-500/30 text-purple-300 text-[9px] font-mono rounded-lg">
                  GR Studios AI
                </span>
              </div>
            </div>

            {/* Spec Fields Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="p-2.5 bg-black/40 border border-white/5 rounded-lg">
                <span className="text-[9px] uppercase font-mono tracking-wider text-slate-500 block mb-0.5">
                  Artist Brand
                </span>
                <p className="text-xs font-bold text-white flex items-center gap-1">
                  <Tag size={12} className="text-purple-400" />
                  {profile.artistBrand || 'ZPHRIS'}
                </p>
              </div>

              <div className="p-2.5 bg-black/40 border border-white/5 rounded-lg">
                <span className="text-[9px] uppercase font-mono tracking-wider text-slate-500 block mb-0.5">
                  Artist Full Name
                </span>
                <p className="text-xs font-bold text-white flex items-center gap-1">
                  <User size={12} className="text-cyan-400" />
                  {profile.artistName || 'Zephyris'}
                </p>
              </div>

              <div className="p-2.5 bg-black/40 border border-white/5 rounded-lg">
                <span className="text-[9px] uppercase font-mono tracking-wider text-slate-500 block mb-0.5">
                  Record Label
                </span>
                <p className="text-xs font-bold text-white flex items-center gap-1">
                  <Building2 size={12} className="text-yellow-400" />
                  {profile.label || 'GR Studios AI'}
                </p>
              </div>

              <div className="p-2.5 bg-black/40 border border-white/5 rounded-lg">
                <span className="text-[9px] uppercase font-mono tracking-wider text-slate-500 block mb-0.5">
                  Classification
                </span>
                <p className="text-[10px] font-bold text-white flex items-center gap-1">
                  <Sparkles size={12} className="text-pink-400" />
                  {profile.artistType || 'Independent Recording Artist / Digital Creator'}
                </p>
              </div>
            </div>

            {/* Official Description */}
            <div className="p-3 bg-black/40 border border-white/5 rounded-lg space-y-1.5">
              <span className="text-[9px] uppercase font-mono tracking-wider text-cyan-400 font-bold block">
                Official Artist Identity Statement
              </span>
              <p className="text-slate-300 text-[10px] sm:text-sm leading-relaxed">
                {profile.shortDescription || 
                  'ZPHRIS is the official abbreviated artist and creative brand identity for Zephyris. The artist catalog includes original music across multiple genres, experimental styles, vocal-based production, AI-assisted creative production, beatbox, acapella, rap, R&B, country, cinematic music, and other original musical concepts.'
                }
              </p>
            </div>

            {/* Official Platforms Link Area */}
            <div>
              <span className="text-[9px] uppercase font-mono tracking-widest text-slate-500 block mb-2">
                Official Artist Platforms
              </span>
              <div className="flex flex-wrap gap-2">
                {profile.soundCloudUrl && (
                  <a
                    href={profile.soundCloudUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1.5 bg-white/5 hover:bg-orange-500/20 border border-white/10 hover:border-orange-500/40 text-slate-200 hover:text-orange-300 rounded-lg text-[10px] font-mono flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Music size={12} className="text-orange-400" />
                    SoundCloud Catalog
                  </a>
                )}

                {profile.discordUrl && (
                  <a
                    href={profile.discordUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1.5 bg-white/5 hover:bg-indigo-500/20 border border-white/10 hover:border-indigo-500/40 text-slate-200 hover:text-indigo-300 rounded-lg text-[10px] font-mono flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <MessageSquare size={12} className="text-indigo-400" />
                    Official Discord
                  </a>
                )}


              </div>
            </div>

          </div>

          {/* Relationship Flow & Label Card (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* The Hierarchy Diagram Card */}
            <div className="bg-gradient-to-b from-purple-950/40 via-slate-900/60 to-black/80 border border-purple-500/30 rounded-2xl p-6 sm:p-7 backdrop-blur-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-15">
                <ShieldCheck size={90} className="text-purple-400" />
              </div>

              <div className="relative z-10 space-y-5">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-purple-300 block mb-1">
                    Label & Artist Hierarchy
                  </span>
                  <h4 className="text-xl font-black text-white uppercase tracking-tight">
                    Official Structure
                  </h4>
                </div>

                {/* Flow steps */}
                <div className="space-y-3 font-mono text-xs">
                  
                  {/* Step 1 */}
                  <div className="p-3.5 bg-black/60 border border-white/10 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="text-[9px] uppercase tracking-widest text-slate-500 block">Root Entity</span>
                      <span className="text-sm font-black text-white">GR Studios AI</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 bg-purple-500/20 text-purple-300 rounded border border-purple-500/30">
                      Record Label & Entertainment Brand
                    </span>
                  </div>

                  <div className="flex justify-center text-purple-400 py-0.5">
                    <ArrowDown size={16} />
                  </div>

                  {/* Step 2 */}
                  <div className="p-3.5 bg-black/60 border border-white/10 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="text-[9px] uppercase tracking-widest text-slate-500 block">Artist Identity</span>
                      <span className="text-sm font-black text-cyan-400">ZPHRIS</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 bg-cyan-500/20 text-cyan-300 rounded border border-cyan-500/30">
                      Official Artist Identity / Brand Form
                    </span>
                  </div>

                  <div className="flex justify-center text-cyan-400 py-0.5">
                    <ArrowDown size={16} />
                  </div>

                  {/* Step 3 */}
                  <div className="p-3.5 bg-black/60 border border-white/10 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="text-[9px] uppercase tracking-widest text-slate-500 block">Creator / Composer</span>
                      <span className="text-sm font-black text-yellow-400">Zephyris</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 bg-yellow-500/20 text-yellow-300 rounded border border-yellow-500/30">
                      Recording Artist & Composer Name
                    </span>
                  </div>

                  <div className="flex justify-center text-yellow-400 py-0.5">
                    <ArrowDown size={16} />
                  </div>

                  {/* Step 4 */}
                  <div className="p-3.5 bg-black/60 border border-emerald-500/30 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="text-[9px] uppercase tracking-widest text-slate-500 block">Intellectual Property</span>
                      <span className="text-sm font-black text-emerald-400">Music Catalog & Creative Works</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded border border-emerald-500/30">
                      Protected Works
                    </span>
                  </div>

                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed border-t border-white/10 pt-4">
                  All rights, recordings, compositions, master stems, and brand marks are administered directly by <strong>GR Studios AI</strong> for <strong>ZPHRIS (Zephyris)</strong>.
                </p>
              </div>
            </div>



          </div>

        </div>

      </div>
    </section>
  );
};
