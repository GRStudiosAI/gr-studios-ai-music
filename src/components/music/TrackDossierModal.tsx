import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Music, ExternalLink, Shield, FileText, Award, Sparkles, BookOpen } from 'lucide-react';
import { TrackItem, AlbumRecord } from '../../types/artist';
import { isValidSoundCloudUrl } from '../../lib/url-validation';

interface TrackDossierModalProps {
  track: TrackItem | null;
  parentAlbum?: AlbumRecord | null;
  onClose: () => void;
}

export const TrackDossierModal: React.FC<TrackDossierModalProps> = ({ track, parentAlbum, onClose }) => {
  if (!track) return null;

  const d = track.dossier || {};
  const soundCloudLink = track.soundCloudUrl || d.soundCloudUrl;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-3xl max-h-[92vh] bg-slate-900 border border-purple-500/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-white my-auto"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-slate-950/80 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30 shrink-0">
                <Music size={18} />
              </div>
              <div className="truncate">
                <span className="text-[10px] font-mono uppercase tracking-widest text-purple-400 block">
                  Track Dossier • Cut #{track.trackNumber || 1}
                </span>
                <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-white truncate">
                  {d.title || track.title}
                </h2>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              aria-label="Close Track Dossier"
            >
              <X size={20} />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Track Info Card */}
            <div className="bg-slate-950/60 p-5 rounded-2xl border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-bold uppercase">
                    {d.genreStyle || track.genre || 'Master Track'}
                  </span>
                  {parentAlbum && (
                    <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-white/10 text-slate-300 border border-white/10">
                      Album: {parentAlbum.name}
                    </span>
                  )}
                  {track.duration && (
                    <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-slate-800 text-slate-300">
                      Duration: {track.duration}
                    </span>
                  )}
                </div>

                {soundCloudLink && isValidSoundCloudUrl(soundCloudLink) && (
                  <a
                    href={soundCloudLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-500/40 rounded-xl text-xs font-mono transition-all font-bold shrink-0"
                  >
                    <Music size={12} /> Play on SoundCloud <ExternalLink size={10} />
                  </a>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-black uppercase text-white">
                {d.title || track.title}
              </h1>

              {d.overview && (
                <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                  {d.overview}
                </p>
              )}
            </div>

            {/* Song Concept & Meaning */}
            {d.conceptMeaning && (
              <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                <h3 className="text-xs font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-2">
                  <Sparkles size={14} /> Song Concept & Meaning
                </h3>
                <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-line">
                  {d.conceptMeaning}
                </p>
              </div>
            )}

            {/* Lyrics or Lyrical Notes */}
            {d.lyrics && (
              <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                <h3 className="text-xs font-mono uppercase tracking-widest text-purple-400 flex items-center gap-2">
                  <BookOpen size={14} /> Lyrics & Lyrical Notes
                </h3>
                <div className="bg-black/40 p-4 rounded-xl border border-white/5 max-h-60 overflow-y-auto">
                  <p className="text-slate-200 text-xs sm:text-sm font-mono leading-relaxed whitespace-pre-line">
                    {d.lyrics}
                  </p>
                </div>
              </div>
            )}

            {/* Credits and Production */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {d.credits && (
                <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                  <h3 className="text-xs font-mono uppercase tracking-widest text-indigo-400 flex items-center gap-2">
                    <Award size={14} /> Songwriting & Performance Credits
                  </h3>
                  <p className="text-slate-200 text-xs sm:text-sm leading-relaxed whitespace-pre-line font-mono">
                    {d.credits}
                  </p>
                </div>
              )}

              {d.productionNotes && (
                <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                  <h3 className="text-xs font-mono uppercase tracking-widest text-emerald-400 flex items-center gap-2">
                    <FileText size={14} /> Production & Recording Notes
                  </h3>
                  <p className="text-slate-200 text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                    {d.productionNotes}
                  </p>
                </div>
              )}
            </div>

            {/* Release & Copyright */}
            {(d.releaseInfo || d.copyrightOwnership) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {d.releaseInfo && (
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-yellow-400">
                      Release Information
                    </h3>
                    <p className="text-slate-200 text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                      {d.releaseInfo}
                    </p>
                  </div>
                )}

                {d.copyrightOwnership && (
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-purple-400 flex items-center gap-2">
                      <Shield size={14} /> Copyright & Ownership Details
                    </h3>
                    <p className="text-slate-300 text-xs font-mono leading-relaxed whitespace-pre-line">
                      {d.copyrightOwnership}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Additional Notes & Links */}
            {(d.additionalNotes || d.supportingLinks) && (
              <div className="space-y-4">
                {d.additionalNotes && (
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400">
                      Additional Notes
                    </h3>
                    <p className="text-slate-200 text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                      {d.additionalNotes}
                    </p>
                  </div>
                )}

                {d.supportingLinks && (
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-2">
                      <ExternalLink size={14} /> Supporting Links & References
                    </h3>
                    <p className="text-slate-200 text-xs font-mono leading-relaxed whitespace-pre-line">
                      {d.supportingLinks}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
