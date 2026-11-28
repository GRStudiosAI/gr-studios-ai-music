import React from 'react';
import { ArrowUp, ShieldCheck, Disc, Scale, Heart } from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';

export const ArtistFooterSection: React.FC = () => {
  const { profile } = useArtist();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const sections = [
    { label: 'Hero', href: '#hero-section' },
    { label: 'Artist Profile', href: '#artist-profile' },
    { label: 'Gallery', href: '#artist-gallery' },
    { label: 'About', href: '#about-zphris' },
    { label: 'Singles', href: '#singles-section' },
    { label: 'Styles', href: '#music-styles' },
    { label: 'ShadowPulse', href: '#shadowpulse-origin' },
    { label: 'Creative Works', href: '#creative-works' },
    { label: 'Legal & Rights', href: '#artist-legal' },
    { label: 'Announcements', href: '#artist-announcements' },
    { label: 'Official Links', href: '#official-links' },
    { label: 'Licensing', href: '#contact-licensing' },
  ];

  return (
    <section className="py-16 bg-black relative border-t border-white/10 text-xs text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        
        {/* Top Bar with Brand & Back to Top */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 pb-8 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm font-black text-white uppercase tracking-wider">
                {profile.label || 'GR STUDIOS AI'}
              </span>
              <span className="text-slate-600">//</span>
              <span className="text-sm font-black text-cyan-400 uppercase tracking-wider">
                {profile.artistBrand || 'ZPHRIS'}
              </span>
              <span className="text-xs text-slate-400">
                ({profile.artistName || 'Zephyris'})
              </span>
            </div>
            <p className="text-[11px] text-slate-500 font-mono">
              Official Music Artist Portal • Recording Artist Destination &amp; Rights Management
            </p>
          </div>

          <button
            onClick={scrollToTop}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white rounded-xl text-xs font-mono transition-colors flex items-center gap-2 cursor-pointer"
          >
            <ArrowUp size={14} /> Back to Top
          </button>
        </div>

        {/* Quick jump anchor menu */}
        <div className="space-y-2">
          <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 block">
            Portal Section Index
          </span>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-[11px] font-mono">
            {sections.map(s => (
              <a
                key={s.label}
                href={s.href}
                className="hover:text-cyan-400 transition-colors"
              >
                {s.label}
              </a>
            ))}
          </div>
        </div>

        {/* Ownership statement & legal notice */}
        <div className="p-6 bg-slate-900/40 border border-white/5 rounded-2xl space-y-3 font-mono text-[11px] text-slate-400">
          <p className="text-slate-300 leading-relaxed">
            All music recordings, master audio files, vocal tracks, throat bass stems, acapella arrangements, beatbox recordings, compositions, album artworks, brand marks, and digital media associated with <strong>ZPHRIS (Zephyris)</strong> are the exclusive intellectual property of <strong>GR Studios AI</strong> and <strong>Zephyris</strong>.
          </p>
          <p className="text-slate-500 text-[10px] leading-relaxed">
            Unauthorized copying, broadcast, synchronization, sampling, remixing, stream-ripping, reverse-engineering, or machine learning / AI model training without an executed license agreement is strictly prohibited by law.
          </p>
        </div>

        {/* Final signature */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-[10px] font-mono text-slate-600">
          <span>&copy; {new Date().getFullYear()} GR Studios AI. All Rights Reserved.</span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck size={12} className="text-cyan-400" /> Authorized Official Portal legal.grstudios.shop
          </span>
        </div>

      </div>
    </section>
  );
};
