import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Sliders, 
  Mic, 
  Users, 
  Cpu, 
  Flame, 
  Heart, 
  Guitar, 
  Film, 
  Radio, 
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import { MUSIC_STYLES_DATA } from '../../data/initialArtistData';

export const MusicStylesSection: React.FC = () => {
  const [activeStyleId, setActiveStyleId] = useState(MUSIC_STYLES_DATA[0].id);

  const activeStyle = MUSIC_STYLES_DATA.find(s => s.id === activeStyleId) || MUSIC_STYLES_DATA[0];

  return (
    <section id="music-styles" className="py-8 sm:py-12 lg:py-16 bg-slate-950 relative border-b border-white/5">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="max-w-3xl mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 bg-cyan-500/10 border border-cyan-500/30 rounded-full text-cyan-300 text-[10px] sm:text-xs font-mono uppercase tracking-widest mb-2 sm:mb-3">
            <Sliders size={13} />
            Sonic Palette & Disciplines
          </div>
          <h2 className="text-xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight uppercase">
            Music Styles & Genres
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 sm:mt-2">
            The ZPHRIS catalog integrates diverse musical architectures, from organic human vocal acoustic mechanics to futuristic AI-assisted soundscapes.
          </p>
        </div>

        {/* Styles Interactive Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          {MUSIC_STYLES_DATA.map((style) => {
            const isSelected = style.id === activeStyleId;
            return (
              <button
                key={style.id}
                onClick={() => setActiveStyleId(style.id)}
                className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-purple-950/40 border-purple-500/60 shadow-lg shadow-purple-500/10'
                    : 'bg-slate-900/40 border-white/5 hover:border-white/20 hover:bg-slate-900/60'
                }`}
              >
                <div>
                  <span className={`text-[9px] font-mono uppercase px-2 py-0.5 rounded border inline-block mb-2 ${
                    isSelected
                      ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                      : 'bg-white/5 text-slate-400 border-white/10'
                  }`}>
                    {style.badge}
                  </span>
                  <h4 className="text-base font-bold text-white tracking-tight mb-2">
                    {style.title}
                  </h4>
                  <p className="text-xs text-slate-400 line-clamp-2">
                    {style.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/5 mt-3 flex items-center justify-between text-[10px] font-mono">
                  <span className={isSelected ? 'text-cyan-400' : 'text-slate-500'}>
                    {style.techniques.length} Key Techniques
                  </span>
                  <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]' : 'bg-slate-700'}`} />
                </div>
              </button>
            );
          })}
        </div>

        {/* Deep Dive Panel for Selected Style */}
        <div className="bg-gradient-to-r from-purple-950/30 via-slate-900/50 to-cyan-950/30 border border-white/10 rounded-3xl p-6 sm:p-10 backdrop-blur-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono rounded">
                  STYLE SPOTLIGHT
                </span>
                <span className="text-xs font-mono text-purple-300">
                  {activeStyle.badge}
                </span>
              </div>

              <h3 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight">
                {activeStyle.title}
              </h3>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {activeStyle.description}
              </p>

              <div className="pt-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 block mb-2">
                  Technical Characteristics & Execution
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeStyle.techniques.map((tech) => (
                    <div key={tech} className="p-3 bg-black/40 border border-white/5 rounded-xl flex items-center gap-2 text-xs text-slate-200">
                      <CheckCircle2 size={13} className="text-cyan-400 shrink-0" />
                      <span>{tech}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 p-6 bg-black/50 border border-white/10 rounded-2xl space-y-4 text-xs font-mono">
              <span className="text-[10px] uppercase tracking-widest text-purple-400 block font-bold">
                Integration in ZPHRIS Catalog
              </span>
              <p className="text-slate-300 leading-relaxed">
                Tracks utilizing <strong>{activeStyle.title}</strong> are cataloged under GR Studios AI with specific master metadata tags for sync licensing classification and audio fidelity analysis.
              </p>
              <div className="border-t border-white/10 pt-3 space-y-2 text-[11px] text-slate-400">
                <div className="flex justify-between">
                  <span>Acoustic Balance:</span>
                  <span className="text-white">Studio Grade</span>
                </div>
                <div className="flex justify-between">
                  <span>Stems Available:</span>
                  <span className="text-cyan-400">Yes (Upon License)</span>
                </div>
                <div className="flex justify-between">
                  <span>Primary Instrument:</span>
                  <span className="text-purple-300">Vocal Anatomy / Hybrid Synth</span>
                </div>
              </div>
            </div>

          </div>
        </div>

      </div>
    </section>
  );
};
