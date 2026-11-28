import React from 'react';
import { 
  Globe, 
  MessageSquare, 
  Music, 
  ShoppingCart, 
  PlaySquare, 
  Mail, 
  ExternalLink, 
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';

export const OfficialLinksSection: React.FC = () => {
  const { profile } = useArtist();

  const officialLinks = [
    {
      title: 'SoundCloud Music Stream',
      url: profile.soundCloudUrl || 'https://soundcloud.com',
      desc: 'Official master releases, audio demos, and experimental cuts.',
      badge: 'Music Catalog',
      icon: Music,
      color: 'orange',
    },
    {
      title: 'Official Discord Community',
      url: profile.discordUrl || 'https://discord.com/invite/qBxzxBXYgr',
      desc: 'Join the direct GR Studios AI and ZPHRIS community hub.',
      badge: 'Verified Server',
      icon: MessageSquare,
      color: 'indigo',
    },
    {
      title: 'GR Studios AI Main Portal',
      url: profile.website || 'https://legal.grstudios.shop/',
      desc: 'Central legal, rights management, and technical documentation portal.',
      badge: 'Main Portal',
      icon: Globe,
      color: 'cyan',
    },
    {
      title: 'GR Studios Shop',
      url: 'https://grstudios.shop/',
      desc: 'Official merchandise, physical products, and creator assets.',
      badge: 'Official Store',
      icon: ShoppingCart,
      color: 'emerald',
    },
    {
      title: 'Community Social Network',
      url: 'https://social.grstudios.shop/',
      desc: 'Official social feeds, developer updates, and community relays.',
      badge: 'Social Relay',
      icon: Globe,
      color: 'purple',
    },
    {
      title: 'Video Streaming Platform',
      url: 'https://stream.grstudios.shop/',
      desc: 'Live media streams, studio sessions, and visual broadcasts.',
      badge: 'Live Media',
      icon: PlaySquare,
      color: 'pink',
    },
  ];

  return (
    <section id="official-links" className="py-8 sm:py-12 lg:py-16 bg-slate-950 relative border-b border-white/5">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="max-w-3xl mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 bg-cyan-500/10 border border-cyan-500/30 rounded-full text-cyan-300 text-[10px] sm:text-xs font-mono uppercase tracking-widest mb-2 sm:mb-3">
            <Globe size={13} />
            Verified Channels
          </div>
          <h2 className="text-xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight uppercase">
            Official Links & Portals
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 sm:mt-2">
            Verified official external channels and ecosystem web destinations for GR Studios AI and ZPHRIS (Zephyris).
          </p>
        </div>

        {/* Links Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {officialLinks.map((link) => (
            <a
              key={link.title}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-slate-900/40 hover:bg-slate-900/80 border border-white/10 hover:border-cyan-500/40 rounded-2xl p-6 backdrop-blur-xl transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition-transform">
                    <link.icon size={20} />
                  </div>
                  <span className="text-[9px] font-mono px-2 py-0.5 bg-white/5 text-slate-400 rounded uppercase">
                    {link.badge}
                  </span>
                </div>

                <h4 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors mb-2">
                  {link.title}
                </h4>

                <p className="text-xs text-slate-400 leading-relaxed">
                  {link.desc}
                </p>
              </div>

              <div className="mt-6 pt-3 border-t border-white/5 flex items-center justify-between text-xs font-mono text-cyan-400">
                <span className="flex items-center gap-1 text-[11px] text-slate-500 group-hover:text-cyan-400 transition-colors">
                  <CheckCircle2 size={12} className="text-green-400" /> Verified Link
                </span>
                <span className="flex items-center gap-1 text-slate-400 group-hover:text-white transition-colors">
                  Open <ExternalLink size={12} />
                </span>
              </div>
            </a>
          ))}
        </div>

      </div>
    </section>
  );
};
