import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Disc, AlertCircle, X, CheckCircle2, Music } from 'lucide-react';
import { NeutralArtworkPlaceholder } from './NeutralArtworkPlaceholder';

interface ConvertPlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  playlist: {
    id: string;
    title: string;
    description?: string;
    coverArtwork?: string;
    tracks?: any[];
  } | null;
  onConfirmConvert: (playlistId: string, playlist: any) => Promise<void>;
}

export const ConvertPlaylistModal: React.FC<ConvertPlaylistModalProps> = ({
  isOpen,
  onClose,
  playlist,
  onConfirmConvert,
}) => {
  const [isConverting, setIsConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !playlist) return null;

  const handleConvert = async () => {
    setIsConverting(true);
    setError(null);
    try {
      await onConfirmConvert(playlist.id, playlist);
      onClose();
    } catch (err: any) {
      console.error('Conversion failed:', err);
      setError(err.message || 'Failed to convert playlist into album.');
    } finally {
      setIsConverting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-slate-900 border border-purple-500/30 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl font-sans"
        >
          <div className="p-5 bg-gradient-to-r from-purple-950/60 via-slate-900 to-slate-950 border-b border-purple-500/20 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Disc className="text-purple-400" size={20} />
              <h3 className="text-sm font-mono uppercase font-bold text-white tracking-wider">
                Convert Playlist to Album
              </h3>
            </div>
            <button onClick={onClose} className="p-1 hover:bg-white/10 text-slate-400 hover:text-white rounded-lg">
              <X size={18} />
            </button>
          </div>

          <div className="p-5 space-y-4 font-mono text-xs">
            {error && (
              <div className="p-3 bg-rose-500/20 border border-rose-500/40 text-rose-300 rounded-xl flex items-center gap-2">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="flex gap-4 items-center bg-black/40 p-3 rounded-xl border border-white/10">
              {playlist.coverArtwork ? (
                <img
                  src={playlist.coverArtwork}
                  alt=""
                  className="w-16 h-16 rounded-lg object-cover shrink-0 border border-white/10"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              ) : (
                <NeutralArtworkPlaceholder className="w-16 h-16 rounded-lg shrink-0 border border-white/10" iconSize={24} />
              )}
              <div className="min-w-0">
                <h4 className="font-bold text-white text-sm truncate">{playlist.title}</h4>
                <p className="text-slate-400 text-[11px]">{playlist.tracks?.length || 0} Tracks</p>
                <p className="text-purple-400 text-[10px] uppercase font-semibold pt-1">Will become an official Album</p>
              </div>
            </div>

            <p className="text-slate-300 leading-relaxed">
              Converting this playlist will create an official Album entry containing all of its tracks in order.
              This playlist will be moved from Playlists to your Albums section.
            </p>

            <div className="p-3 bg-purple-500/10 border border-purple-500/30 rounded-xl text-purple-200 text-[11px]">
              <CheckCircle2 size={14} className="inline mr-1 text-purple-400" /> All track ordering, artwork, and metadata will be preserved safely.
            </div>
          </div>

          <div className="p-4 border-t border-white/10 bg-slate-950/80 flex items-center justify-end gap-3 font-mono text-xs">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleConvert}
              disabled={isConverting}
              className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl shadow-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {isConverting ? 'Converting...' : 'Confirm Conversion'}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
