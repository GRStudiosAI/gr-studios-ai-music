import React from 'react';
import { motion } from 'motion/react';
import { 
  Palette, 
  Layers, 
  FolderGit2, 
  FileCode, 
  ShieldCheck, 
  ExternalLink,
  Sparkles,
  Camera,
  Boxes
} from 'lucide-react';

export const CreativeWorksSection: React.FC = () => {
  const creativeCategories = [
    {
      title: 'Digital Cover Art & Visual Identities',
      desc: 'Obsidian audio geometry, futuristic cybernetic typography, and high-resolution album concepts designed for streaming platforms and physical prints.',
      icon: Palette,
      items: ['ShadowPulse Obsidian Cover Series', 'ZPHRIS Neon Portrait Artwork', 'Studio Acoustic Laboratory Banners'],
      color: 'purple',
    },
    {
      title: 'Acoustic Sound Libraries & Vocal Stems',
      desc: 'Exclusive, pristine 96kHz / 24-bit multi-stem recordings of human throat bass, beatbox clicks, rhythmic lips, and harmonic choir layers.',
      icon: Boxes,
      items: ['Throat Bass Resonance Stem Pack', 'Micro-Choral Harmonic Stacks', 'Vocal Percussion Transient Library'],
      color: 'cyan',
    },
    {
      title: 'Cinematic Scoring & Audio Concepts',
      desc: 'Full-spectrum orchestral-hybrid themes, trailer braams, suspense drones, and atmospheric sound design for motion pictures and games.',
      icon: Layers,
      items: ['Abyssal Orbit Motion Theme', 'Cyberpunk Dystopia Soundscapes', 'Atmospheric Suspense Cues'],
      color: 'pink',
    },
    {
      title: 'Digital Media & Intellectual Property',
      desc: 'Protected trademarks, visual identities, official branding assets, and proprietary music rights administered under GR Studios AI.',
      icon: ShieldCheck,
      items: ['ZPHRIS Official Brand Mark', 'ShadowPulse Proprietary Genre IP', 'Zephyris Master Catalog Rights'],
      color: 'emerald',
    },
  ];

  return (
    <section id="creative-works" className="py-8 sm:py-12 lg:py-16 bg-slate-950 relative border-b border-white/5">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="max-w-3xl mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 bg-pink-500/10 border border-pink-500/30 rounded-full text-pink-300 text-[10px] sm:text-xs font-mono uppercase tracking-widest mb-2 sm:mb-3">
            <Sparkles size={13} />
            Multi-Disciplinary Portfolio
          </div>
          <h2 className="text-xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight uppercase">
            Artist Creative Works & Digital Media
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 sm:mt-2">
            Beyond standard sound recordings, ZPHRIS and GR Studios AI engineer comprehensive visual, sound design, and digital media projects.
          </p>
        </div>

        {/* 4 Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {creativeCategories.map((category) => (
            <div
              key={category.title}
              className="bg-slate-900/40 border border-white/10 hover:border-white/20 rounded-2xl p-6 sm:p-8 backdrop-blur-xl transition-all space-y-4 group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition-transform">
                  <category.icon size={20} />
                </div>
                <h4 className="text-lg font-bold text-white group-hover:text-cyan-300 transition-colors">
                  {category.title}
                </h4>
              </div>

              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                {category.desc}
              </p>

              <div className="border-t border-white/5 pt-4 space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 block">
                  Featured Assets in Archive
                </span>
                <ul className="space-y-1.5">
                  {category.items.map((item) => (
                    <li key={item} className="text-xs font-mono text-slate-300 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-400 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};
