import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { Radio, ExternalLink, Calendar, Music, Sparkles } from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';
import { NeutralArtworkPlaceholder } from '../music/NeutralArtworkPlaceholder';
import { MusicRelease } from '../../types/artist';

import { isVideoRecord, isAlbumContainerRecord } from '../../lib/catalogUtils';

export const SinglesSection: React.FC = () => {
  const { catalog } = useArtist();

  const singlesAndDrops = useMemo(() => {
    return catalog.filter(
      track => track.published &&
        !isVideoRecord(track) &&
        !isAlbumContainerRecord(track) &&
        (track.releaseType === 'Single' || track.releaseType === 'SoundCloud Release' || track.releaseType === 'Experimental')
    );
  }, [catalog]);

  if (singlesAndDrops.length === 0) return null;

  return (
    <section id="singles-section" className="py-8 sm:py-12 lg:py-16 bg-black/40 relative border-b border-white/5">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="max-w-3xl mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 bg-cyan-500/10 border border-cyan-500/30 rounded-full text-cyan-300 text-[10px] sm:text-xs font-mono uppercase tracking-widest mb-2 sm:mb-3">
            <Radio size={13} />
            Singles & Independent Drops
          </div>
          <h2 className="text-xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight uppercase">
            Singles, Drops & Experimental Works
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 sm:mt-2">
            Standalone single releases, SoundCloud drops, acoustic explorations, and experimental frequency experiments by ZPHRIS (Zephyris).
          </p>
        </div>

        {/* Grid of singles */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {singlesAndDrops.map((track, idx) => (
            <div
              key={`single-track-${track.id || 'trk'}-${idx}`}
              className="bg-slate-900/40 border border-white/10 hover:border-cyan-500/30 rounded-2xl p-5 backdrop-blur-xl flex flex-col justify-between group transition-all"
            >
              <div>
                <div className="flex items-start gap-4 mb-4">
                  {track.coverArtwork ? (
                    <img
                      src={track.coverArtwork}
                      alt={track.songTitle}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 border border-white/10 group-hover:scale-105 transition-transform"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  ) : (
                    <NeutralArtworkPlaceholder className="w-16 h-16 rounded-xl shrink-0 border border-white/10" iconSize={24} />
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="text-[9px] font-mono px-2 py-0.5 bg-cyan-500/15 text-cyan-300 rounded border border-cyan-500/30 uppercase inline-block mb-1">
                      {track.releaseType}
                    </span>
                    <h4 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors truncate">
                      {track.songTitle}
                    </h4>
                    <p className="text-[10px] font-mono text-purple-400 truncate">
                      {track.genre}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed line-clamp-3 mb-4">
                  {track.description}
                </p>
              </div>

              <div className="border-t border-white/5 pt-3 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                  <span className="flex items-center gap-1">
                    <Calendar size={11} /> {track.releaseDate}
                  </span>
                  <span>{track.lyricsStatus}</span>
                </div>

                <div className="text-[9px] font-mono text-slate-500 truncate">
                  {track.credits}
                </div>

                {track.streamingLinks?.soundcloud && (
                  <div className="pt-1">
                    <a
                      href={track.streamingLinks.soundcloud}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2 bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/30 rounded-lg text-xs font-mono flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Music size={12} /> Listen on SoundCloud <ExternalLink size={10} />
                    </a>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};
