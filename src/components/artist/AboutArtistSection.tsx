import React from 'react';
import { motion } from 'motion/react';
import { 
  Sparkles, 
  Mic2, 
  Cpu, 
  Flame, 
  Compass, 
  Layers, 
  ShieldCheck, 
  Award,
  Globe2
} from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';

export const AboutArtistSection: React.FC = () => {
  const { profile } = useArtist();

  const hallmarks = [
    {
      title: 'Human Vocal Acoustic Core',
      desc: 'Mastery over acoustic vocal anatomy: polyphonic hums, rapid beatbox ciphers, throat bass resonance, and raw acoustic harmonies.',
      icon: Mic2,
      color: 'purple',
    },
    {
      title: 'AI-Assisted Innovation',
      desc: 'Pioneering hybrid workflows utilizing machine-assisted stem exploration and neural frequency sculpting without sacrificing human songwriting.',
      icon: Cpu,
      color: 'cyan',
    },
    {
      title: 'Multi-Genre Versatility',
      desc: 'Seamless navigation through rap, contemporary R&B, modern country, cinematic scoring, ambient soundscapes, and the signature ShadowPulse sound.',
      icon: Flame,
      color: 'amber',
    },
    {
      title: '100% Independent Ownership',
      desc: 'Every composition, master stem, audio recording, and visual asset is wholly owned and protected under GR Studios AI and Zephyris.',
      icon: ShieldCheck,
      color: 'emerald',
    },
  ];

  return (
    <section id="about-zphris" className="py-8 sm:py-12 lg:py-16 bg-slate-950 relative border-b border-white/5">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="max-w-3xl mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 bg-pink-500/10 border border-pink-500/30 rounded-full text-pink-300 text-[10px] sm:text-xs font-mono uppercase tracking-widest mb-2 sm:mb-3">
            <Sparkles size={13} />
            Biographical Dossier
          </div>
          <h2 className="text-xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight uppercase">
            About {profile.artistBrand || 'ZPHRIS'}
          </h2>
          <p className="text-xs sm:text-base text-slate-400 mt-1 sm:mt-2 font-mono">
            {profile.artistName || 'Zephyris'} • {profile.artistType || 'Independent Recording Artist / Digital Creator'}
          </p>
        </div>

        {/* Bio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-start">
          
          {/* Main Biography Text (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Primary Bio Box */}
            <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 sm:p-8 backdrop-blur-xl space-y-5">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-400 font-bold block">
                Official Artist Biography
              </span>

              {/* Render paragraphs cleanly */}
              <div className="space-y-4 text-slate-300 text-sm sm:text-base leading-relaxed">
                {(profile.biography || '').split('\n\n').map((paragraph, idx) => (
                  <p key={idx} className="leading-relaxed">
                    {paragraph}
                  </p>
                ))}
              </div>

              {profile.longDescription && (
                <div className="pt-4 border-t border-white/10 space-y-4 text-slate-400 text-xs sm:text-sm leading-relaxed">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-purple-400 font-bold block">
                    Extended Creative Context
                  </span>
                  {profile.longDescription.split('\n\n').map((paragraph, idx) => (
                    <p key={idx} className="leading-relaxed">
                      {paragraph}
                    </p>
                  ))}
                </div>
              )}
            </div>

            {/* Creative Philosophy Box */}
            <div className="p-6 bg-gradient-to-r from-purple-900/20 via-slate-900/40 to-cyan-900/20 border border-purple-500/20 rounded-2xl space-y-2">
              <span className="text-[10px] font-mono uppercase tracking-widest text-purple-300 font-bold flex items-center gap-2">
                <Compass size={13} /> Creative Philosophy
              </span>
              <p className="text-white text-sm sm:text-base italic font-serif leading-relaxed">
                "{profile.creativePhilosophy || 'Authentic human vocal mastery fused with cutting-edge digital and AI-assisted creative production to craft soundscapes beyond conventional genre limitations.'}"
              </p>
              <p className="text-[11px] font-mono text-slate-400 text-right pt-1">
                — {profile.artistName || 'Zephyris'} ({profile.artistBrand || 'ZPHRIS'})
              </p>
            </div>

          </div>

          {/* Pillars & Hallmarks (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 block mb-2">
              Artist Foundations & Pillars
            </span>

            {hallmarks.map((item, idx) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className="p-5 bg-slate-900/40 border border-white/5 hover:border-white/15 rounded-xl transition-all space-y-2 group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition-transform">
                    <item.icon size={16} />
                  </div>
                  <h4 className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors">
                    {item.title}
                  </h4>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed pl-11">
                  {item.desc}
                </p>
              </motion.div>
            ))}

            {/* Quick Stat Matrix */}
            <div className="mt-6 p-5 bg-black/60 border border-white/10 rounded-2xl grid grid-cols-2 gap-4 text-center font-mono text-xs">
              <div className="p-3 bg-white/5 rounded-xl">
                <span className="text-2xl font-black text-cyan-400 block mb-1">100%</span>
                <span className="text-[9px] uppercase tracking-wider text-slate-400">Independent Rights</span>
              </div>
              <div className="p-3 bg-white/5 rounded-xl">
                <span className="text-2xl font-black text-purple-400 block mb-1">8+</span>
                <span className="text-[9px] uppercase tracking-wider text-slate-400">Sonic Styles</span>
              </div>
            </div>

          </div>

        </div>

      </div>
    </section>
  );
};
