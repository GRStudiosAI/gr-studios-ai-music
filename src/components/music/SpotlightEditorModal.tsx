import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, X, Plus, Trash2, ArrowUp, ArrowDown, Check, Music, Disc, AlertCircle } from 'lucide-react';
import { MusicRelease } from '../../types/artist';

export interface SpotlightItem {
  id: string;
  type: 'track' | 'album';
  title: string;
  coverArtwork: string;
  subtitle?: string;
  audioUrl?: string;
  tracks?: any[];
  order: number;
}

interface SpotlightEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableTracks: MusicRelease[];
  availableAlbums: MusicRelease[];
  currentSpotlight: SpotlightItem[];
  onSaveSpotlight: (items: SpotlightItem[]) => Promise<void>;
}

export const SpotlightEditorModal: React.FC<SpotlightEditorModalProps> = ({
  isOpen,
  onClose,
  availableTracks,
  availableAlbums,
  currentSpotlight,
  onSaveSpotlight,
}) => {
  const [selectedItems, setSelectedItems] = useState<SpotlightItem[]>(() => [...currentSpotlight]);
  const [warning, setWarning] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const isSelected = (id: string) => selectedItems.some(item => item.id === id);

  const handleToggleTrack = (track: MusicRelease) => {
    setWarning(null);
    if (isSelected(track.id)) {
      setSelectedItems(prev => prev.filter(item => item.id !== track.id));
    } else {
      if (selectedItems.length >= 5) {
        setWarning('Maximum of 5 items total allowed in Spotlight.');
        return;
      }
      const newItem: SpotlightItem = {
        id: track.id,
        type: 'track',
        title: track.songTitle,
        coverArtwork: track.coverArtwork,
        subtitle: `${track.album || 'Single'} • Track`,
        audioUrl: track.audioUrl,
        order: selectedItems.length + 1,
      };
      setSelectedItems(prev => [...prev, newItem]);
    }
  };

  const handleToggleAlbum = (album: MusicRelease) => {
    setWarning(null);
    if (isSelected(album.id)) {
      setSelectedItems(prev => prev.filter(item => item.id !== album.id));
    } else {
      if (selectedItems.length >= 5) {
        setWarning('Maximum of 5 items total allowed in Spotlight.');
        return;
      }
      const newItem: SpotlightItem = {
        id: album.id,
        type: 'album',
        title: album.songTitle || album.album,
        coverArtwork: album.coverArtwork,
        subtitle: `${album.tracks?.length || 0} Tracks • Album`,
        tracks: album.tracks || [],
        order: selectedItems.length + 1,
      };
      setSelectedItems(prev => [...prev, newItem]);
    }
  };

  const handleRemove = (id: string) => {
    setWarning(null);
    setSelectedItems(prev => prev.filter(item => item.id !== id));
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    if ((direction === 'up' && index === 0) || (direction === 'down' && index === selectedItems.length - 1)) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const next = [...selectedItems];
    const temp = next[index];
    next[index] = next[targetIndex];
    next[targetIndex] = temp;
    setSelectedItems(next.map((item, idx) => ({ ...item, order: idx + 1 })));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSaveSpotlight(selectedItems.map((item, idx) => ({ ...item, order: idx + 1 })));
      onClose();
    } catch (err) {
      console.error('Failed to save spotlight:', err);
      setWarning('Failed to save spotlight configuration.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-slate-900 border border-white/15 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl font-sans"
        >
          {/* Header */}
          <div className="p-5 border-b border-white/10 flex items-center justify-between bg-slate-950/60">
            <div className="flex items-center gap-2">
              <Sparkles className="text-cyan-400" size={20} />
              <h3 className="text-base font-mono uppercase font-bold text-white tracking-wider">
                Configure Spotlight (Max 5)
              </h3>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          {/* Content */}
          <div className="p-5 overflow-y-auto space-y-6 flex-1 text-xs font-mono">
            {warning && (
              <div className="p-3 bg-amber-500/20 border border-amber-500/40 text-amber-300 rounded-xl flex items-center gap-2">
                <AlertCircle size={16} />
                <span>{warning}</span>
              </div>
            )}

            {/* Selected Spotlight Items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-slate-300 font-bold uppercase tracking-wider">
                  Pinned Spotlight Items ({selectedItems.length}/5)
                </span>
                <span className="text-slate-500 text-[10px]">
                  {5 - selectedItems.length} slots remaining
                </span>
              </div>

              {selectedItems.length === 0 ? (
                <div className="p-6 bg-slate-950/60 border border-dashed border-white/10 rounded-xl text-center text-slate-400">
                  No items pinned yet. Select up to 5 tracks or albums from below to display at the top of your profile.
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedItems.map((item, idx) => (
                    <div
                      key={`spotlight-item-${item.id}`}
                      className="p-3 bg-black/40 border border-white/10 rounded-xl flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-5 font-bold text-cyan-400">{idx + 1}</span>
                        {item.coverArtwork ? (
                          <img src={item.coverArtwork} alt="" className="w-10 h-10 rounded object-cover shrink-0" />
                        ) : (
                          <div className="w-10 h-10 rounded bg-slate-800 flex items-center justify-center shrink-0 border border-white/5">
                            <Music size={16} className="text-slate-600" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">{item.title}</p>
                          <p className="text-[10px] text-slate-400 capitalize">{item.subtitle || item.type}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleMove(idx, 'up')}
                          disabled={idx === 0}
                          className="p-1 hover:bg-white/10 text-slate-300 rounded disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          onClick={() => handleMove(idx, 'down')}
                          disabled={idx === selectedItems.length - 1}
                          className="p-1 hover:bg-white/10 text-slate-300 rounded disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          onClick={() => handleRemove(item.id)}
                          className="p-1 hover:bg-rose-500/20 text-rose-400 rounded transition-colors"
                          title="Remove item"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Selection Options: Tracks & Albums */}
            <div className="space-y-4 pt-4 border-t border-white/10">
              <span className="text-slate-300 font-bold uppercase tracking-wider block">
                Select Catalog Releases
              </span>

              {/* Tracks Section */}
              <div className="space-y-2">
                <span className="text-slate-400 text-[11px] font-bold flex items-center gap-1">
                  <Music size={12} className="text-cyan-400" /> Individual Tracks
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {availableTracks.map(track => {
                    const active = isSelected(track.id);
                    return (
                      <button
                        key={`sel-track-${track.id}`}
                        onClick={() => handleToggleTrack(track)}
                        className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                          active
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'bg-black/30 border-white/10 hover:border-white/30 text-slate-300'
                        }`}
                      >
                        {track.coverArtwork ? (
                          <img src={track.coverArtwork} alt="" className="w-8 h-8 rounded object-cover shrink-0" />
                        ) : (
                          <div className="w-8 h-8 rounded bg-slate-800 flex items-center justify-center shrink-0 border border-white/5">
                            <Music size={12} className="text-slate-600" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-bold truncate text-xs">{track.songTitle}</p>
                          <p className="text-[10px] text-slate-500 truncate">{track.album || 'Single'}</p>
                        </div>
                        {active ? <Check size={16} className="text-cyan-400 shrink-0" /> : <Plus size={16} className="text-slate-500 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Albums Section */}
              {availableAlbums.length > 0 && (
                <div className="space-y-2 pt-2">
                  <span className="text-slate-400 text-[11px] font-bold flex items-center gap-1">
                    <Disc size={12} className="text-purple-400" /> Complete Albums
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {availableAlbums.map(album => {
                      const active = isSelected(album.id);
                      return (
                        <button
                          key={`sel-album-${album.id}`}
                          onClick={() => handleToggleAlbum(album)}
                          className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                            active
                              ? 'bg-purple-500/20 border-purple-400 text-purple-200'
                              : 'bg-black/30 border-white/10 hover:border-white/30 text-slate-300'
                          }`}
                        >
                          {album.coverArtwork ? (
                            <img src={album.coverArtwork} alt="" className="w-8 h-8 rounded object-cover shrink-0" />
                          ) : (
                            <div className="w-8 h-8 rounded bg-slate-800 flex items-center justify-center shrink-0 border border-white/5">
                              <Disc size={12} className="text-slate-600" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-bold truncate text-xs">{album.songTitle || album.album}</p>
                            <p className="text-[10px] text-slate-500">{album.tracks?.length || 0} Tracks</p>
                          </div>
                          {active ? <Check size={16} className="text-purple-400 shrink-0" /> : <Plus size={16} className="text-slate-500 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-white/10 bg-slate-950/80 flex items-center justify-end gap-3 font-mono text-xs">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="px-5 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-xl shadow-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : 'Save Spotlight'}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
