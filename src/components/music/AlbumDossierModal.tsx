import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Disc, ExternalLink, Music, Shield, FileText, Layers, Award, Sparkles } from 'lucide-react';
import { AlbumRecord } from '../../types/artist';
import { isValidSoundCloudUrl } from '../../lib/url-validation';

interface AlbumDossierModalProps {
  album: AlbumRecord | null;
  onClose: () => void;
}

export const AlbumDossierModal: React.FC<AlbumDossierModalProps> = ({ album, onClose }) => {
  if (!album) return null;

  const d = album.dossier || {};
  const hasDossierContent = Boolean(
    d.title || d.overview || d.artisticVision || d.genreStyle ||
    d.credits || d.productionNotes || d.releaseInfo ||
    d.tracklistNotes || d.copyrightOwnership || d.additionalNotes || d.supportingLinks
  );

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-4xl max-h-[92vh] bg-slate-900 border border-purple-500/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-white my-auto"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-slate-950/80 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30">
                <Disc size={20} />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-purple-400 block">
                  Official Album Dossier
                </span>
                <h2 className="text-lg sm:text-xl font-black uppercase tracking-tight text-white truncate max-w-md">
                  {d.title || album.name}
                </h2>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close Dossier"
            >
              <X size={20} />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Top Identity Block */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 bg-slate-950/60 p-5 rounded-2xl border border-white/10 items-center">
              <div className="md:col-span-4 flex justify-center">
                <div className="w-48 h-48 sm:w-52 sm:h-52 rounded-xl overflow-hidden bg-black flex items-center justify-center border border-white/10 shadow-lg">
                  {album.imageUrl ? (
                    <img
                      src={album.imageUrl}
                      alt={album.name}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-900 flex items-center justify-center">
                      <Disc size={64} className="text-slate-700" />
                    </div>
                  )}
                </div>
              </div>

              <div className="md:col-span-8 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-bold uppercase">
                    {album.genre || 'Studio Album'}
                  </span>
                  <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-white/10 text-slate-300 border border-white/10">
                    Release: {album.releaseDate || 'Official Project'}
                  </span>
                  <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    Artist: {album.artistName || 'Zephyris (ZPHRIS)'}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight">
                  {album.name}
                </h1>

                <p className="text-slate-300 text-sm leading-relaxed">
                  {album.description}
                </p>

                {album.soundCloudUrl && isValidSoundCloudUrl(album.soundCloudUrl) && (
                  <div className="pt-2">
                    <a
                      href={album.soundCloudUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-500/40 rounded-xl text-xs font-mono transition-all font-bold"
                    >
                      <Music size={14} /> Listen on SoundCloud <ExternalLink size={12} />
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Dossier Content Fields */}
            {hasDossierContent ? (
              <div className="space-y-6">
                {d.overview && (
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-purple-400 flex items-center gap-2">
                      <Sparkles size={14} /> Album Overview & Creative Concept
                    </h3>
                    <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-line">
                      {d.overview}
                    </p>
                  </div>
                )}

                {d.artisticVision && (
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-2">
                      <FileText size={14} /> Artistic Vision & Background
                    </h3>
                    <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-line">
                      {d.artisticVision}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {d.genreStyle && (
                    <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                      <h3 className="text-xs font-mono uppercase tracking-widest text-emerald-400">
                        Genre & Musical Style
                      </h3>
                      <p className="text-slate-200 text-sm whitespace-pre-line leading-relaxed">
                        {d.genreStyle}
                      </p>
                    </div>
                  )}

                  {d.releaseInfo && (
                    <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                      <h3 className="text-xs font-mono uppercase tracking-widest text-yellow-400">
                        Release Information
                      </h3>
                      <p className="text-slate-200 text-sm whitespace-pre-line leading-relaxed">
                        {d.releaseInfo}
                      </p>
                    </div>
                  )}
                </div>

                {d.credits && (
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-indigo-400 flex items-center gap-2">
                      <Award size={14} /> Credits & Personnel
                    </h3>
                    <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-line font-mono">
                      {d.credits}
                    </p>
                  </div>
                )}

                {d.productionNotes && (
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400">
                      Production & Audio Engineering Notes
                    </h3>
                    <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-line">
                      {d.productionNotes}
                    </p>
                  </div>
                )}

                {d.tracklistNotes && (
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-amber-400 flex items-center gap-2">
                      <Layers size={14} /> Tracklist & Relationships
                    </h3>
                    <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-line">
                      {d.tracklistNotes}
                    </p>
                  </div>
                )}

                {d.copyrightOwnership && (
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-purple-400 flex items-center gap-2">
                      <Shield size={14} /> Copyright & Ownership
                    </h3>
                    <p className="text-slate-300 text-xs font-mono leading-relaxed whitespace-pre-line">
                      {d.copyrightOwnership}
                    </p>
                  </div>
                )}

                {d.additionalNotes && (
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-slate-400">
                      Additional Notes
                    </h3>
                    <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-line">
                      {d.additionalNotes}
                    </p>
                  </div>
                )}

                {d.supportingLinks && (
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-white/10 space-y-2">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-2">
                      <ExternalLink size={14} /> Supporting Links & Official References
                    </h3>
                    <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-line font-mono">
                      {d.supportingLinks}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-8 text-center text-slate-400 font-mono text-xs border border-dashed border-white/10 rounded-2xl">
                No custom creative dossier published yet for this project.
              </div>
            )}

            {/* Tracklist if available on album */}
            {album.tracks && album.tracks.length > 0 && (
              <div className="bg-slate-950/60 p-5 rounded-2xl border border-white/10 space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-white flex items-center justify-between">
                  <span>Album Tracklist ({album.tracks.length} Tracks)</span>
                </h3>

                <div className="divide-y divide-white/5">
                  {album.tracks.map((track, idx) => (
                    <div key={track.id || idx} className="py-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 text-xs font-mono text-purple-400 text-right">
                          {String(track.trackNumber || idx + 1).padStart(2, '0')}
                        </span>
                        <div className="truncate">
                          <p className="text-sm font-bold text-white truncate">{track.title}</p>
                          {track.genre && <p className="text-[10px] font-mono text-slate-400">{track.genre}</p>}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {track.duration && (
                          <span className="text-xs font-mono text-slate-400">{track.duration}</span>
                        )}
                        {track.soundCloudUrl && isValidSoundCloudUrl(track.soundCloudUrl) && (
                          <a
                            href={track.soundCloudUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg bg-orange-500/10 text-orange-400 hover:bg-orange-500/20 text-xs font-mono inline-flex items-center gap-1"
                            title="Play Track on SoundCloud"
                          >
                            <Music size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
