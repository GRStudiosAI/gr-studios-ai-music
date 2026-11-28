import { apiFetch } from "../../../../packages/api-client/index.mjs";
import React, { useState } from 'react';
import { 
  Disc, 
  Plus, 
  Trash2, 
  Edit3, 
  ArrowUp, 
  ArrowDown, 
  Eye, 
  EyeOff, 
  Music2, 
  Calendar, 
  Save, 
  X,
  ExternalLink,
  Upload,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';
import { useAuth } from '../../contexts/AuthContext';
import { MusicRelease } from '../../types/artist';
import { extractIndividualAudioTracks, isAlbumContainerRecord, isVideoRecord } from '../../lib/catalogUtils';
import { auth } from '../../lib/firebase';
import { supabase } from '../../lib/supabase';
import { isValidSoundCloudUrl } from '../../lib/url-validation';
import { NeutralArtworkPlaceholder } from '../music/NeutralArtworkPlaceholder';
import { DeleteConfirmationDialog } from '../common/DeleteConfirmationDialog';

type CatalogRow = { track: MusicRelease; editable: boolean };
type TrackGroup = { title: string; album: boolean; rows: CatalogRow[] };

function groupTracks(catalog: MusicRelease[]) {
  const audio = catalog.filter(item => !isVideoRecord(item) && item.musicStyle !== 'Movie / Film');
  const albums = audio.filter(isAlbumContainerRecord);
  const originals = new Map(audio.filter(item => !isAlbumContainerRecord(item)).map(track => [track.id, track]));
  const albumById = new Map(albums.map(album => [album.id.replace(/^album-db-/, ''), album]));
  const groups = new Map<string, TrackGroup>();
  const normalized = (value?: string) => (value || '').trim().toLowerCase();
  const owner = (item: MusicRelease) => item.ownerUid || item.userId || '';
  for (const entry of extractIndividualAudioTracks([...albums, ...originals.values()])) {
    const original = originals.get(entry.id);
    const track = original ? { ...original, trackNumber: original.trackNumber || entry.trackNumber } : entry;
    const parentId = (entry.parentAlbumId || track.parentAlbumId || '').replace(/^album-db-/, '');
    const parent = albumById.get(parentId) || albums.find(album => owner(album) === owner(track) &&
      normalized(album.songTitle) === normalized(track.album));
    const albumName = parent?.songTitle || (track.isAlbumTrack || parentId ||
      ['Album', 'EP'].includes(track.releaseType) ? track.album : '');
    if (!original && parent && track.id === 'track-' + parent.id.replace(/^album-db-/, '') + '-1' &&
        track.songTitle === parent.songTitle && !track.audioUrl && !track.soundCloudUrl) continue;
    const kind = track.releaseType === 'Single' ? 'Singles' : track.releaseType || 'Other tracks';
    const title = albumName || kind;
    const key = albumName ? 'album:' + (parent?.id || owner(track) + ':' + normalized(albumName)) : 'type:' + kind;
    if (!groups.has(key)) groups.set(key, { title, album: Boolean(albumName), rows: [] });
    const rows = groups.get(key)!.rows;
    const duplicate = albumName && rows.findIndex(row =>
      row.track.trackNumber === track.trackNumber && normalized(row.track.songTitle) === normalized(track.songTitle));
    if (typeof duplicate === 'number' && duplicate >= 0) {
      if (original && !rows[duplicate].editable) rows[duplicate] = { track, editable: true };
    } else {
      rows.push({ track, editable: Boolean(original) });
    }
  }
  for (const group of groups.values()) {
    group.rows.sort((a, b) => group.album
      ? (a.track.trackNumber || 0) - (b.track.trackNumber || 0)
      : (a.track.displayOrder || 0) - (b.track.displayOrder || 0));
  }
  return [...groups.entries()].sort(([, a], [, b]) =>
    Number(a.album) - Number(b.album) ||
    Number(b.title === 'Singles') - Number(a.title === 'Singles') ||
    a.title.localeCompare(b.title));
}

export const AdminMusicCatalog: React.FC = () => {
  const { catalog, saveCatalogItem, reorderCatalog, refreshCatalog } = useArtist();
  const { user } = useAuth();
  const trackGroups = React.useMemo(() => groupTracks(catalog), [catalog]);
  
  const [editingTrack, setEditingTrack] = useState<MusicRelease | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Deletion state
  const [itemToDelete, setItemToDelete] = useState<MusicRelease | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!itemToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      const token = await user?.getIdToken();
      if (!token) throw new Error('Authentication required');
      const docId = itemToDelete.id;
      let bucket = '';
      let objectKey = '';
      if (itemToDelete.audioUrl && (itemToDelete.audioUrl.includes('music.grstudios.shop') || itemToDelete.audioUrl.includes('music-assets.grstudios.shop'))) {
        bucket = 'music';
        objectKey = itemToDelete.audioUrl.split('/').pop() || '';
      } else if (itemToDelete.audioUrl && itemToDelete.audioUrl.includes('albums.grstudios.shop')) {
        bucket = 'albums';
        objectKey = itemToDelete.audioUrl.split('/').pop() || '';
      }
      const queryParams = new URLSearchParams();
      if (bucket) queryParams.append('bucket', bucket);
      if (objectKey) queryParams.append('objectKey', objectKey);

      const res = await apiFetch(`/api/music/catalog/artist_catalog/${encodeURIComponent(docId)}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) {
        const resJson = await res.json().catch(() => ({}));
        throw new Error(resJson.error || resJson.details || 'Failed to delete item');
      }

      await refreshCatalog();
    } catch (err: any) {
      console.error('Delete error:', err);
      alert(err.message || 'Failed to delete');
    } finally {
      setIsDeleting(false);
      setItemToDelete(null);
    }
  };

  const releaseTypes: MusicRelease['releaseType'][] = [
    'Album', 'Single', 'EP', 'SoundCloud Release', 'Promotional', 'Experimental'
  ];

  const lyricsStatuses: MusicRelease['lyricsStatus'][] = [
    'Available', 'Instrumental', 'Vocal / Beatbox', 'Pending'
  ];

  const startNewTrack = () => {
    const newTrack: MusicRelease = {
      id: `track-${Date.now()}`,
      songTitle: '',
      trackNumber: 1,
      album: 'Singles Catalog',
      releaseType: 'Single',
      releaseDate: new Date().toISOString().split('T')[0],
      genre: 'ShadowPulse / Vocal',
      musicStyle: 'Original ShadowPulse Genre Family',
      description: '',
      lyricsStatus: 'Available',
      coverArtwork: '',
      soundcloudAlbumUrl: '',
      streamingLinks: {
        soundcloud: 'https://soundcloud.com',
      },
      explicit: false,
      isrc: '', // Do NOT invent bogus numbers
      upc: '',  // Do NOT invent bogus numbers
      copyright: '© GR Studios AI / ZPHRIS (Zephyris)',
      credits: 'Written & Performed by ZPHRIS (Zephyris) • Executive Producer: GR Studios AI',
      published: true,
      displayOrder: Math.max(0, ...catalog.map(item => item.displayOrder || 0)) + 1,
    };
    setEditingTrack(newTrack);
    setIsNew(true);
    setSelectedImageFile(null);
    setPreviewImageUrl(null);
    setUploadProgress(0);
    setErrorMessage(null);
  };

  const openEditModal = (track: MusicRelease) => {
    setEditingTrack(track);
    setIsNew(false);
    setSelectedImageFile(null);
    setPreviewImageUrl(track.coverArtwork || null);
    setUploadProgress(0);
    setErrorMessage(null);
  };

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedImageFile(file);
      const objectUrl = URL.createObjectURL(file);
      setPreviewImageUrl(objectUrl);
    }
  };

  const uploadArtworkFile = async (file: File): Promise<string> => {
    setUploadProgress(20);
    
    // We need to convert the file to base64 to match the API expectation
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = async () => {
            try {
                const idToken = await (auth.currentUser as any).getIdToken();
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
                        folder: 'albums',
                        userId: auth.currentUser?.uid
                    })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error || 'Upload failed');
                
                setUploadProgress(100);
                resolve(data.publicUrl);
            } catch (err) {
                console.error('Failed to upload cover:', err);
                reject(err);
            }
        };
        reader.readAsDataURL(file);
    });
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrack) return;

    setSaving(true);
    setErrorMessage(null);
    try {
      let finalCoverArtwork = editingTrack.coverArtwork;

      // If a local image file was selected, upload it first
      if (selectedImageFile) {
        setUploadingImage(true);
        try {
          finalCoverArtwork = await uploadArtworkFile(selectedImageFile);
        } catch (uploadErr: any) {
          throw new Error('Image upload failed: ' + (uploadErr.message || 'Storage error'));
        } finally {
          setUploadingImage(false);
        }
      }

      const updatedPayload: MusicRelease = {
        ...editingTrack,
        coverArtwork: finalCoverArtwork,
        soundcloudAlbumUrl: editingTrack.soundcloudAlbumUrl ? editingTrack.soundcloudAlbumUrl.trim() : undefined,
      };

      await saveCatalogItem(updatedPayload);
      setEditingTrack(null);
      setIsNew(false);
      setSelectedImageFile(null);
      setPreviewImageUrl(null);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'Error saving track to catalog.');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (rows: CatalogRow[], index: number, offset: -1 | 1) => {
    const items = rows.map(row => row.track);
    const target = index + offset;
    if (target < 0 || target >= items.length) return;
    [items[index], items[target]] = [items[target], items[index]];
    try {
      await reorderCatalog(items);
    } catch {
      setErrorMessage('Could not reorder these tracks.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <h3 className="text-xl font-black text-white uppercase tracking-tight flex items-center gap-2">
            <Disc className="text-cyan-400" size={20} />
            ZPHRIS Tracks Catalog
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Manage individual tracks, organized by album and release type.
          </p>
        </div>

        <button
          onClick={startNewTrack}
          className="px-4 py-2.5 bg-cyan-950 hover:bg-cyan-900 text-cyan-200 font-black uppercase text-xs rounded-xl transition-colors flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-cyan-400/20"
        >
          <Plus size={16} /> Add New Track
        </button>
      </div>

      {errorMessage && !editingTrack && <p role="alert" className="text-red-300">{errorMessage}</p>}
      {!trackGroups.length && <p className="text-slate-400">No tracks in the catalog.</p>}
      {trackGroups.map(([key, group]) => (
        <section key={key} className="space-y-3">
          <h4 className="text-lg font-bold text-white">{group.title}</h4>
          {group.rows.map(({ track, editable }, idx) => (
          <div
            key={`track-${track.id || 'trk'}-${idx}`}
            className={`p-4 bg-slate-900/50 border rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 backdrop-blur-xl transition-all ${
              track.published ? 'border-white/10 hover:border-white/20' : 'border-red-500/20 opacity-70'
            }`}
          >
            {/* Left: Artwork + Title + Meta */}
            <div className="flex items-center gap-4 min-w-0">
              {track.coverArtwork ? (
                <img
                  src={track.coverArtwork}
                  alt={track.songTitle}
                  className="w-14 h-14 rounded-xl object-cover shrink-0 border border-white/10"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl shrink-0 border border-white/10 overflow-hidden bg-slate-800">
                  <NeutralArtworkPlaceholder iconSize={20} />
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-[9px] font-mono px-2 py-0.5 bg-cyan-500/15 text-cyan-300 rounded border border-cyan-500/30 uppercase">
                    {group.album ? 'Album track' : track.releaseType}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    Track #{track.trackNumber || idx + 1}
                  </span>
                  {!track.published && (
                    <span className="text-[9px] font-mono px-1.5 bg-red-500/20 text-red-400 rounded">
                      Unpublished
                    </span>
                  )}
                  {track.explicit && (
                    <span className="text-[9px] font-mono px-1 bg-red-500/30 text-red-300 rounded">
                      Explicit
                    </span>
                  )}
                </div>

                <h4 className="text-base font-bold text-white truncate">
                  {track.songTitle}
                </h4>

                <p className="text-xs text-slate-400 font-mono truncate">
                  {track.musicStyle || track.genre || 'Audio track'}
                </p>
              </div>
            </div>

            {/* Right: Actions & Order */}
            <div className="flex items-center gap-3 shrink-0 self-end md:self-center">
              <span className="text-xs font-mono text-slate-500 hidden lg:inline">
                {track.releaseDate}
              </span>

              {!group.album && group.rows.length > 1 && <div className="flex gap-1 bg-black/60 p-1 rounded-lg border border-white/10">
                <button
                  disabled={idx === 0}
                  onClick={() => void handleMove(group.rows, idx, -1)}
                  className="p-1 text-slate-400 hover:text-cyan-400 disabled:opacity-30 disabled:hover:text-inherit"
                  title="Move up in catalog order"
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  disabled={idx === group.rows.length - 1}
                  onClick={() => void handleMove(group.rows, idx, 1)}
                  className="p-1 text-slate-400 hover:text-cyan-400 disabled:opacity-30 disabled:hover:text-inherit"
                  title="Move down in catalog order"
                >
                  <ArrowDown size={13} />
                </button>
              </div>}

              {editable ? <>
              <button
                onClick={() => openEditModal(track)}
                className="p-2 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer"
                title="Edit track properties"
              >
                <Edit3 size={15} />
              </button>

              <button
                onClick={() => setItemToDelete(track)}
                className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors cursor-pointer"
                title="Delete track"
              >
                <Trash2 size={15} />
              </button>
              </> : <span className="text-xs text-slate-400">Stored with album</span>}
            </div>
          </div>
          ))}
        </section>
      ))}

      <DeleteConfirmationDialog 
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={confirmDelete}
        title="Delete Track"
        message={`Are you sure you want to delete "${itemToDelete?.songTitle || itemToDelete?.album}"? This action cannot be undone.`}
        isDeleting={isDeleting}
      />

      {/* Edit / Add Modal */}
      {editingTrack && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl">
          <div className="max-w-2xl w-full bg-slate-900 border border-white/20 rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="p-4 bg-slate-950 border-b border-white/10 flex items-center justify-between">
              <h4 className="text-base font-bold text-white uppercase tracking-tight">
                {isNew ? 'Add New Music Catalog Entry' : 'Edit Track Properties'}
              </h4>
              <button
                onClick={() => setEditingTrack(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 overflow-y-auto space-y-4 text-xs">
              {errorMessage && (
                <div className="p-3 bg-red-500/15 border border-red-500/30 rounded-xl text-red-300 text-xs font-mono flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0 text-red-400" />
                  <span>{errorMessage}</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Song Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingTrack.songTitle}
                    onChange={e => setEditingTrack({ ...editingTrack, songTitle: e.target.value })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                    placeholder="e.g. Sub-Zero Percussion"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Album / Project Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingTrack.album}
                    onChange={e => setEditingTrack({ ...editingTrack, album: e.target.value })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                    placeholder="e.g. ShadowPulse: Volume I"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Release Type
                  </label>
                  <select
                    value={editingTrack.releaseType}
                    onChange={e => setEditingTrack({ ...editingTrack, releaseType: e.target.value as any })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                  >
                    {releaseTypes.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Track Number
                  </label>
                  <input
                    type="number"
                    value={editingTrack.trackNumber || 1}
                    onChange={e => setEditingTrack({ ...editingTrack, trackNumber: parseInt(e.target.value) || 1 })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Release Date
                  </label>
                  <input
                    type="date"
                    value={editingTrack.releaseDate}
                    onChange={e => setEditingTrack({ ...editingTrack, releaseDate: e.target.value })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Genre Classification
                  </label>
                  <input
                    type="text"
                    value={editingTrack.genre}
                    onChange={e => setEditingTrack({ ...editingTrack, genre: e.target.value })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                    placeholder="e.g. Beatbox / Vocal Percussion"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Music Style Category
                  </label>
                  <input
                    type="text"
                    value={editingTrack.musicStyle}
                    onChange={e => setEditingTrack({ ...editingTrack, musicStyle: e.target.value })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                    placeholder="e.g. Beatbox & Vocal Percussion"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                  Track Description / Audio Concept
                </label>
                <textarea
                  rows={2}
                  value={editingTrack.description}
                  onChange={e => setEditingTrack({ ...editingTrack, description: e.target.value })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400 resize-none"
                  placeholder="Describe vocal techniques, harmonic structure, or production background..."
                />
              </div>

              {/* Cover Artwork URL & Upload Component */}
              <div className="p-4 bg-black/40 border border-white/10 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-mono uppercase text-slate-300 font-bold flex items-center gap-2">
                    <Upload size={13} className="text-purple-400" />
                    Album Artwork Upload & Management
                  </label>
                  {editingTrack.coverArtwork && (
                    <span className="text-[10px] font-mono text-cyan-400">Artwork Linked</span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  {/* Current or Preview Image Display */}
                  <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-black/80 border border-white/20 shrink-0">
                    {previewImageUrl || editingTrack.coverArtwork ? (
                      <img
                        src={previewImageUrl || editingTrack.coverArtwork}
                        alt="Artwork Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-slate-800 flex items-center justify-center">
                        <Music2 size={32} className="text-slate-600" />
                      </div>
                    )}
                    {uploadingImage && (
                      <div className="absolute inset-0 bg-black/80 flex items-center justify-center">
                        <span className="text-[10px] font-mono text-purple-300 animate-pulse">{uploadProgress}%</span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-3 w-full">
                    {/* Direct Image URL input */}
                    <div>
                      <label className="block text-[9px] font-mono text-slate-400 mb-1">
                        Artwork Image URL (HTTP/HTTPS or relative path)
                      </label>
                      <input
                        type="text"
                        value={editingTrack.coverArtwork}
                        onChange={e => {
                          setEditingTrack({ ...editingTrack, coverArtwork: e.target.value });
                          if (!selectedImageFile) {
                            setPreviewImageUrl(e.target.value);
                          }
                        }}
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400 font-mono text-[11px]"
                        placeholder="https://... or /assets/cover.jpg"
                      />
                    </div>

                    {/* File upload input */}
                    <div>
                      <label className="block text-[9px] font-mono text-slate-400 mb-1">
                        Or Upload Artwork File (Uploads directly to Cloud Storage)
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageFileSelect}
                        className="w-full text-[11px] text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[10px] file:font-mono file:bg-purple-600/30 file:text-purple-300 hover:file:bg-purple-600/50 file:cursor-pointer"
                      />
                      {uploadProgress > 0 && uploadProgress < 100 && (
                        <div className="w-full bg-white/10 rounded-full h-1.5 mt-2 overflow-hidden">
                          <div
                            className="bg-purple-500 h-1.5 transition-all duration-300"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Lyrics Status */}
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                  Lyrics Status
                </label>
                <select
                  value={editingTrack.lyricsStatus}
                  onChange={e => setEditingTrack({ ...editingTrack, lyricsStatus: e.target.value as any })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                >
                  {lyricsStatuses.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              {/* Dedicated SoundCloud Album URL field */}
              <div className="p-3 bg-orange-500/5 border border-orange-500/20 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-mono uppercase text-orange-400 font-bold flex items-center gap-1.5">
                    <Music2 size={13} />
                    SoundCloud Album URL
                  </label>
                  {editingTrack.soundcloudAlbumUrl && (
                    <span className="text-[9px] font-mono text-slate-400">
                      {isValidSoundCloudUrl(editingTrack.soundcloudAlbumUrl) ? (
                        <span className="text-emerald-400 flex items-center gap-1">
                          <CheckCircle size={10} /> Valid URL
                        </span>
                      ) : (
                        <span className="text-yellow-400 flex items-center gap-1">
                          <AlertCircle size={10} /> Not a recognized SoundCloud URL
                        </span>
                      )}
                    </span>
                  )}
                </div>
                <input
                  type="url"
                  value={editingTrack.soundcloudAlbumUrl || ''}
                  onChange={e => setEditingTrack({
                    ...editingTrack,
                    soundcloudAlbumUrl: e.target.value
                  })}
                  className="w-full bg-black/60 border border-orange-500/30 rounded-xl px-3 py-2 text-white outline-none focus:border-orange-400 font-mono text-[11px]"
                  placeholder="https://soundcloud.com/artist/sets/album-name"
                />
                <p className="text-[9px] text-slate-400 font-mono">
                  Direct link to this album's playlist / set on SoundCloud. Displayed on public album cards.
                </p>
              </div>

              {/* Streaming Links */}
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                  SoundCloud Track URL
                </label>
                <input
                  type="text"
                  value={editingTrack.streamingLinks?.soundcloud || ''}
                  onChange={e => setEditingTrack({
                    ...editingTrack,
                    streamingLinks: { ...editingTrack.streamingLinks, soundcloud: e.target.value }
                  })}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400 font-mono text-[11px]"
                  placeholder="https://soundcloud.com/..."
                />
              </div>

              {/* Verified Identifiers (No bogus numbers, optional only) */}
              <div className="p-3 bg-black/40 border border-white/5 rounded-xl space-y-2">
                <span className="text-[10px] font-mono uppercase text-cyan-400 block font-bold">
                  Official Standard Identifiers (Leave blank if not registered)
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[9px] font-mono text-slate-500 mb-1">ISRC (When Available)</label>
                    <input
                      type="text"
                      value={editingTrack.isrc || ''}
                      onChange={e => setEditingTrack({ ...editingTrack, isrc: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs outline-none"
                      placeholder="Optional"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-mono text-slate-500 mb-1">UPC (When Available)</label>
                    <input
                      type="text"
                      value={editingTrack.upc || ''}
                      onChange={e => setEditingTrack({ ...editingTrack, upc: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs outline-none"
                      placeholder="Optional"
                    />
                  </div>
                </div>
              </div>

              {/* Credits & Copyright */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Credits
                  </label>
                  <input
                    type="text"
                    value={editingTrack.credits}
                    onChange={e => setEditingTrack({ ...editingTrack, credits: e.target.value })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1 font-bold">
                    Copyright Notice
                  </label>
                  <input
                    type="text"
                    value={editingTrack.copyright}
                    onChange={e => setEditingTrack({ ...editingTrack, copyright: e.target.value })}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              {/* Toggles */}
              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingTrack.published}
                    onChange={e => setEditingTrack({ ...editingTrack, published: e.target.checked })}
                    className="rounded bg-black border-white/20"
                  />
                  <span className="text-slate-300">Published to Live Catalog</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingTrack.explicit}
                    onChange={e => setEditingTrack({ ...editingTrack, explicit: e.target.checked })}
                    className="rounded bg-black border-white/20"
                  />
                  <span className="text-slate-300">Explicit Content</span>
                </label>
              </div>

              {/* Modal Buttons */}
              <div className="pt-4 border-t border-white/10 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingTrack(null)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 bg-cyan-400 hover:bg-cyan-300 text-black font-bold rounded-lg flex items-center gap-2"
                >
                  {saving ? 'Saving...' : 'Save Track to Catalog'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
