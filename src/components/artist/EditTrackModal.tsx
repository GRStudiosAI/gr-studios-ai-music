import { apiFetch } from "../../../../packages/api-client/index.mjs";
import React, { useState } from 'react';
import { X, Save, Upload, Trash2, Edit3 } from 'lucide-react';
import { updateTrackMetadata, deleteTrack } from '../../lib/music-management';
import { useAuth } from '../../contexts/AuthContext';

interface EditTrackModalProps {
  track: any;
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  onDelete: () => void;
  albumsList: any[];
}

export const EditTrackModal: React.FC<EditTrackModalProps> = ({ track, isOpen, onClose, onSave, onDelete, albumsList }) => {
  const { user } = useAuth();
  const [title, setTitle] = useState(track.songTitle || '');
  const [description, setDescription] = useState(track.description || '');
  const [genre, setGenre] = useState(track.genre || '');
  const [coverUrl, setCoverUrl] = useState(track.coverArtwork || '');
  const [albumName, setAlbumName] = useState(track.album || '');
  const [trackNumber, setTrackNumber] = useState(track.trackNumber || '');
  const [isPublic, setIsPublic] = useState(track.published !== false);
  const [scheduledDate, setScheduledDate] = useState(track.scheduledReleaseDate || '');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const idToken = await user?.getIdToken();
        const response = await apiFetch('/api/upload-media', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({
            dataBase64: reader.result,
            filename: file.name,
            mimeType: file.type,
            folder: 'tracks',
            userId: user?.uid
          })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Upload failed');
        setCoverUrl(data.publicUrl);
      } catch (err) {
        console.error('Failed to upload cover:', err);
        alert('Failed to upload artwork.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      await updateTrackMetadata(track.id, { 
        songTitle: title, 
        description,
        genre, 
        coverArtwork: coverUrl,
        album: albumName,
        trackNumber: parseInt(trackNumber) || null,
        published: isPublic,
        scheduledReleaseDate: scheduledDate || null
      });
      onSave();
      onClose();
    } catch (e) {
      console.error(e);
      alert('Failed to save track.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Are you sure you want to delete the track "${track.songTitle}"?`)) return;
    setLoading(true);
    try {
      await deleteTrack(track.id);
      onDelete();
      onClose();
    } catch (e) {
      console.error(e);
      alert('Failed to delete track.');
    } finally {
      setLoading(false);
    }
  };

  const handleReleaseNow = async () => {
    if (!window.confirm("Are you sure you want to release this track now?")) return;
    setLoading(true);
    try {
      await updateTrackMetadata(track.id, { 
        published: true,
        scheduledReleaseDate: null 
      });
      onSave();
      onClose();
    } catch (e) {
      console.error(e);
      alert('Failed to release track.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 overflow-y-auto backdrop-blur-md">
      <div className="bg-slate-900 border border-white/10 rounded-3xl w-full max-w-3xl my-10 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-white/10 bg-slate-800/50 font-mono">
          <h2 className="text-white font-black text-xl uppercase tracking-tighter flex items-center gap-2">
            <Edit3 size={20} className="text-cyan-400" /> Edit Track Details
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X className="text-slate-400" /></button>
        </div>
        
        <div className="p-6 font-mono">
          <div className="flex flex-col md:flex-row gap-8">
            {/* Left: Artwork Area */}
            <div className="w-full md:w-64 shrink-0 space-y-4">
              <div className="relative group aspect-square rounded-2xl overflow-hidden border border-white/10 shadow-lg bg-slate-800">
                {coverUrl ? (
                  <img src={coverUrl} alt="Cover" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-slate-800 flex items-center justify-center">
                    <Upload size={32} className="text-slate-700" />
                  </div>
                )}
                <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center cursor-pointer">
                  <Upload size={32} className="text-cyan-400 mb-2" />
                  <span className="text-[10px] font-bold text-white uppercase tracking-wider">Change Artwork</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} />
                </label>
              </div>
              <p className="text-[10px] text-slate-500 text-center uppercase tracking-widest">
                Recommended: 1000x1000px JPG/PNG
              </p>
              
              <div className="pt-4 border-t border-white/5 space-y-2">
                <button 
                  onClick={handleDelete} disabled={loading}
                  className="w-full py-2.5 bg-red-950/30 hover:bg-red-900/50 text-red-400 rounded-xl font-bold text-[10px] uppercase tracking-widest border border-red-500/20 transition-all flex items-center justify-center gap-2"
                >
                  <Trash2 size={14} /> Delete Track
                </button>
              </div>
            </div>

            {/* Right: Fields Area */}
            <div className="flex-1 space-y-5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Track Title</label>
                <input 
                  value={title} onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-slate-800/80 border border-white/10 focus:border-cyan-400/50 p-3 rounded-xl text-white text-xs outline-none transition-all font-bold" 
                  placeholder="Enter track title"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Description / Lyrics</label>
                <textarea 
                  value={description} onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-800/80 border border-white/10 focus:border-cyan-400/50 p-3 rounded-xl text-white text-[11px] h-32 outline-none transition-all resize-none leading-relaxed" 
                  placeholder="Tell your fans about this track..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Genre</label>
                  <input 
                    value={genre} onChange={(e) => setGenre(e.target.value)}
                    className="w-full bg-slate-800/80 border border-white/10 focus:border-cyan-400/50 p-3 rounded-xl text-white text-xs outline-none transition-all" 
                    placeholder="e.g. Electronic"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Album Assignment</label>
                  <select 
                    value={albumName} onChange={(e) => setAlbumName(e.target.value)} 
                    className="w-full bg-slate-800/80 border border-white/10 focus:border-cyan-400/50 p-3 rounded-xl text-white text-xs outline-none transition-all"
                  >
                    <option value="">None (Single)</option>
                    {albumsList.map(a => <option key={a.id} value={a.songTitle}>{a.songTitle}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Release Status</label>
                  <select 
                    value={isPublic ? 'public' : 'private'} onChange={(e) => setIsPublic(e.target.value === 'public')} 
                    className="w-full bg-slate-800/80 border border-white/10 focus:border-cyan-400/50 p-3 rounded-xl text-white text-xs outline-none transition-all font-bold"
                  >
                    <option value="private">🔒 Private Draft</option>
                    <option value="public">🌐 Public Now</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Scheduled Release</label>
                  <input 
                    type="datetime-local"
                    value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full bg-slate-800/80 border border-white/10 focus:border-cyan-400/50 p-3 rounded-xl text-white text-xs outline-none transition-all"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-800/50 border-t border-white/10 flex items-center justify-end gap-3 font-mono">
          <button 
            onClick={onClose} 
            className="py-2.5 px-6 bg-slate-700 hover:bg-slate-600 rounded-xl font-bold text-[10px] uppercase tracking-widest text-white transition-all"
          >
            Cancel
          </button>
          
          {scheduledDate && new Date(scheduledDate) > new Date() && (
            <button 
              onClick={handleReleaseNow} disabled={loading}
              className="py-2.5 px-6 bg-amber-600 hover:bg-amber-500 rounded-xl font-bold text-[10px] uppercase tracking-widest text-white transition-all shadow-lg"
            >
              Release Now
            </button>
          )}

          <button 
            onClick={handleSave} disabled={loading}
            className="py-2.5 px-10 bg-cyan-500 hover:bg-cyan-400 rounded-xl font-black text-[10px] uppercase tracking-widest text-slate-950 transition-all shadow-[0_0_15px_rgba(34,211,238,0.3)] disabled:opacity-50"
          >
            {loading ? 'Processing...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};
