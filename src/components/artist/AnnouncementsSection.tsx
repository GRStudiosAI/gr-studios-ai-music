import React from 'react';
import { motion } from 'motion/react';
import { Bell, Pin, Calendar, Tag, ArrowRight } from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';

export const AnnouncementsSection: React.FC = () => {
  const { announcements } = useArtist();

  const publishedAnnouncements = announcements.filter(a => a.published);

  if (publishedAnnouncements.length === 0) return null;

  return (
    <section id="artist-announcements" className="py-8 sm:py-12 lg:py-16 bg-black/60 relative border-b border-white/5">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="max-w-3xl mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 bg-yellow-500/10 border border-yellow-500/30 rounded-full text-yellow-300 text-[10px] sm:text-xs font-mono uppercase tracking-widest mb-2 sm:mb-3">
            <Bell size={13} />
            Transmission Wire
          </div>
          <h2 className="text-xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight uppercase">
            Artist Announcements & Bulletins
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 sm:mt-2">
            Official announcements, studio release alerts, licensing updates, and milestone dispatches from GR Studios AI.
          </p>
        </div>

        {/* Announcements List */}
        <div className="space-y-4">
          {publishedAnnouncements.map((item, idx) => (
            <motion.div
              key={`ann-sec-${item.id || 'a'}-${idx}`}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.05 }}
              className={`p-6 rounded-2xl border transition-all ${
                item.pinned
                  ? 'bg-purple-950/20 border-purple-500/40 shadow-lg shadow-purple-500/5'
                  : 'bg-slate-900/40 border-white/10 hover:border-white/20'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  {item.pinned && (
                    <span className="px-2 py-0.5 bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded text-[9px] font-mono uppercase flex items-center gap-1">
                      <Pin size={10} /> Pinned Alert
                    </span>
                  )}
                  <span className="px-2 py-0.5 bg-white/5 text-cyan-400 border border-white/10 rounded text-[9px] font-mono uppercase">
                    {item.category}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-mono text-slate-500">
                  <Calendar size={12} />
                  <span>{item.date}</span>
                </div>
              </div>

              <h4 className="text-lg font-bold text-white tracking-tight mb-2">
                {item.title}
              </h4>

              <p className="text-sm text-slate-300 leading-relaxed font-sans">
                {item.content}
              </p>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
};
