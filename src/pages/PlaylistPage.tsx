import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  Play, 
  Pause, 
  ListMusic, 
  Music, 
  User, 
  ArrowLeft, 
  Share2, 
  Check, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Plus, 
  Lock, 
  Globe, 
  ExternalLink,
  Sparkles
} from 'lucide-react';
import { useArtist } from '../contexts/ArtistContext';
import { useMusicPlayer } from '../contexts/MusicPlayerContext';
import { useAuth } from '../contexts/AuthContext';
import { useUserProfile } from '../contexts/UserProfileContext';
import { MusicRelease } from '../types/artist';
import { matchesSlugOrId, slugify, slugifyWithId } from '../lib/slugUtils';
import { NeutralArtworkPlaceholder } from '../components/music/NeutralArtworkPlaceholder';
import { collection, doc, getDoc, getDocs, query, where, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { resolveMediaUrl } from '../lib/mediaUtils';

interface PlaylistData {
  id: string;
  title: string;
  slug?: string;
  description?: string;
  coverUrl?: string;
  imageUrl?: string;
  tracks?: any[];
  trackIds?: string[];
  ownerUid?: string;
  userId?: string;
  isPublic?: boolean;
  published?: boolean;
  createdAt?: any;
}

export default function PlaylistPage() {
  const { playlistSlug, id } = useParams<{ playlistSlug?: string; id?: string }>();
  const identifier = playlistSlug || id || '';
  const { catalog } = useArtist();
  const { user } = useAuth();
  const { profiles, fetchProfile } = useUserProfile();
  const { currentTrack, isPlaying, playTrack, playAlbum, togglePlay } = useMusicPlayer();
  const navigate = useNavigate();

  const [playlist, setPlaylist] = useState<PlaylistData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [isSavingOrder, setIsSavingOrder] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Fetch playlist from Firestore
  useEffect(() => {
    let isMounted = true;
    async function loadPlaylist() {
      if (!identifier) return;
      setLoading(true);
      setPlaylist(null);
      try {
        const cleanId = identifier.replace(/^playlist-/, '');
        // Direct document IDs remain supported for existing links.
        let docSnap = await getDoc(doc(db, 'playlists', identifier));
        if (!docSnap.exists() && cleanId !== identifier) {
          docSnap = await getDoc(doc(db, 'playlists', cleanId));
        }

        // Shared title slugs are resolved only against explicitly public records.
        // Private playlists remain reachable by document ID for their owner.
        if (!docSnap.exists()) {
          const publicPlaylists = await getDocs(query(collection(db, 'playlists'), where('isPublic', '==', true)));
          const matchingPlaylist = publicPlaylists.docs.find((playlistDoc) =>
            matchesSlugOrId({ id: playlistDoc.id, ...playlistDoc.data() } as PlaylistData, identifier)
          );
          if (matchingPlaylist) docSnap = matchingPlaylist;
        }

        if (docSnap.exists() && isMounted) {
          const data = docSnap.data() as PlaylistData;
          const playlistRecord = { ...data, id: docSnap.id };
          const recordOwner = playlistRecord.ownerUid || playlistRecord.userId;
          if ((playlistRecord.isPublic === false || playlistRecord.published === false) && user?.uid !== recordOwner) {
            setPlaylist(null);
          } else {
            setPlaylist(playlistRecord);
          }
        }
      } catch (err) {
        console.error('Error fetching dynamic playlist:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadPlaylist();
    return () => { isMounted = false; };
  }, [identifier, user?.uid]);

  // Resolve owner profile
  useEffect(() => {
    const ownerId = playlist?.ownerUid || playlist?.userId;
    if (ownerId && !profiles[ownerId]) {
      fetchProfile(ownerId);
    }
  }, [playlist, profiles, fetchProfile]);

  const ownerUid = playlist?.ownerUid || playlist?.userId;
  const isOwner = Boolean(user && ownerUid && user.uid === ownerUid);
  const ownerProfile = ownerUid ? profiles[ownerUid] : null;
  const ownerName = ownerProfile?.displayName || 'GR Studios Curator';
  const ownerUsername = ownerProfile?.username ? ownerProfile.username.replace(/^@/, '') : (ownerUid || 'member');

  // Resolved tracklist from playlist.tracks or by matching trackIds against catalog
  const playlistTracks = useMemo(() => {
    if (!playlist) return [];
    if (playlist.tracks && playlist.tracks.length > 0) {
      return playlist.tracks.map((t: any, idx: number) => {
        const fromCatalog = catalog.find(c => c.id === t.id);
        return {
          id: t.id,
          trackNumber: idx + 1,
          title: t.title || t.songTitle || fromCatalog?.songTitle || `Track ${idx + 1}`,
          audioUrl: t.audioUrl || fromCatalog?.audioUrl || '',
          coverArtwork: t.coverArtwork || fromCatalog?.coverArtwork || playlist.coverUrl || '',
          duration: t.duration || '3:45',
          genre: t.genre || fromCatalog?.genre || 'Electronic'
        };
      });
    }
    if (playlist.trackIds && playlist.trackIds.length > 0) {
      return playlist.trackIds.map((tId: string, idx: number) => {
        const fromCatalog = catalog.find(c => c.id === tId);
        return {
          id: tId,
          trackNumber: idx + 1,
          title: fromCatalog?.songTitle || `Track ${idx + 1}`,
          audioUrl: fromCatalog?.audioUrl || '',
          coverArtwork: fromCatalog?.coverArtwork || playlist.coverUrl || '',
          duration: '3:45',
          genre: fromCatalog?.genre || 'Electronic'
        };
      });
    }
    return [];
  }, [playlist, catalog]);

  const handlePlayAll = () => {
    if (!playlist || playlistTracks.length === 0) return;
    const mappedTracks: MusicRelease[] = playlistTracks.map((t: any, idx: number) => ({
      ...t,
      id: t.id || `ptrack-${idx}-${playlist.id}`,
      songTitle: t.title,
      album: playlist.title,
      coverArtwork: t.coverArtwork || playlist.coverUrl || '',
      releaseType: 'Album',
      genre: t.genre || 'Electronic',
      published: true,
      releaseDate: '2026',
      lyricsStatus: 'Available'
    }));
    playAlbum(mappedTracks);
  };

  const handlePlaySingle = (item: any) => {
    const trackRelease: MusicRelease = {
      ...item,
      songTitle: item.title,
      album: playlist?.title || 'Playlist',
      coverArtwork: item.coverArtwork || playlist?.coverUrl || '',
      releaseType: 'Single',
      genre: item.genre || 'Electronic',
      published: true,
      releaseDate: '2026',
      lyricsStatus: 'Available'
    };
    if (currentTrack?.id === trackRelease.id) {
      togglePlay();
    } else {
      playTrack(trackRelease);
    }
  };

  const handleShare = () => {
    const publicShareId = playlist?.isPublic === true && playlist.published !== false
      ? slugifyWithId(playlist.title || '', playlist.id)
      : playlist?.id;
    const canonicalUrl = `${window.location.origin}/playlists/${publicShareId}`;
    navigator.clipboard.writeText(canonicalUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  // Reordering and removing (Owner actions)
  const handleRemoveTrack = async (trackId: string) => {
    if (!isOwner || !playlist) return;
    const updated = playlistTracks.filter(t => t.id !== trackId);
    setPlaylist(prev => prev ? { ...prev, tracks: updated, trackIds: updated.map(u => u.id) } : null);
    try {
      await updateDoc(doc(db, 'playlists', playlist.id), {
        tracks: updated,
        trackIds: updated.map(u => u.id),
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      console.error('Failed to remove track from playlist:', err);
    }
  };

  const handleMoveTrack = async (index: number, direction: 'up' | 'down') => {
    if (!isOwner || !playlist) return;
    const newIdx = direction === 'up' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= playlistTracks.length) return;

    const copy = [...playlistTracks];
    const temp = copy[index];
    copy[index] = copy[newIdx];
    copy[newIdx] = temp;

    setPlaylist(prev => prev ? { ...prev, tracks: copy, trackIds: copy.map(c => c.id) } : null);
    setIsSavingOrder(true);
    try {
      await updateDoc(doc(db, 'playlists', playlist.id), {
        tracks: copy,
        trackIds: copy.map(c => c.id),
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      console.error('Failed to reorder playlist:', err);
    } finally {
      setIsSavingOrder(false);
    }
  };

  const handleAddTrack = async (item: MusicRelease) => {
    if (!isOwner || !playlist) return;
    if (playlistTracks.some(t => t.id === item.id)) return;

    const updated = [
      ...playlistTracks,
      {
        id: item.id,
        trackNumber: playlistTracks.length + 1,
        title: item.songTitle,
        audioUrl: item.audioUrl || '',
        coverArtwork: item.coverArtwork || '',
        duration: '3:45',
        genre: item.genre
      }
    ];

    setPlaylist(prev => prev ? { ...prev, tracks: updated, trackIds: updated.map(u => u.id) } : null);
    setIsAddModalOpen(false);
    try {
      await updateDoc(doc(db, 'playlists', playlist.id), {
        tracks: updated,
        trackIds: updated.map(u => u.id),
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      console.error('Failed to add track to playlist:', err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-8 font-mono">
        <div className="w-12 h-12 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs text-slate-400 tracking-widest uppercase animate-pulse">Loading Playlist &amp; Tracks...</p>
      </div>
    );
  }

  if (!playlist) {
    return (
      <div className="min-h-[60vh] max-w-2xl mx-auto px-4 py-16 text-center font-mono space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
          <ListMusic size={32} />
        </div>
        <h1 className="text-2xl font-black text-white uppercase tracking-tight">Playlist Not Found</h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          The requested playlist "{identifier}" could not be located or may be private.
        </p>
        <Link 
          to="/library" 
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase tracking-wider rounded-xl transition-colors"
        >
          <ArrowLeft size={16} /> Return to Library
        </Link>
      </div>
    );
  }

  const artworkUrl = resolveMediaUrl(playlist.coverUrl || playlist.imageUrl, 'image');

  return (
    <div className="min-h-screen py-8 sm:py-12 max-w-5xl mx-auto px-4 sm:px-6 font-mono text-slate-200">
      {/* Back button */}
      <div className="mb-6">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-cyan-400 transition-colors uppercase tracking-wider cursor-pointer"
        >
          <ArrowLeft size={14} /> Back
        </button>
      </div>

      {/* Main Playlist Header */}
      <div className="bg-slate-900/70 border border-white/10 rounded-3xl p-6 sm:p-10 backdrop-blur-2xl shadow-2xl relative overflow-hidden space-y-8">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row items-center md:items-start gap-8 relative z-10">
          {/* Cover Art */}
          <div className="w-56 h-56 sm:w-64 sm:h-64 rounded-2xl overflow-hidden shrink-0 border border-white/10 shadow-2xl relative group">
            {artworkUrl ? (
              <img 
                src={artworkUrl} 
                alt={playlist.title} 
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
              />
            ) : (
              <NeutralArtworkPlaceholder className="w-full h-full" iconSize={48} />
            )}
          </div>

          {/* Details & Actions */}
          <div className="flex-1 space-y-4 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold rounded-full uppercase tracking-wider inline-flex items-center gap-1.5">
                <ListMusic size={11} /> Playlist
              </span>
              <span className="px-2.5 py-1 bg-white/5 border border-white/10 text-slate-400 text-[10px] rounded-full uppercase tracking-wider inline-flex items-center gap-1">
                {playlist.isPublic !== false ? (
                  <>
                    <Globe size={11} className="text-emerald-400" /> Public
                  </>
                ) : (
                  <>
                    <Lock size={11} className="text-amber-400" /> Private
                  </>
                )}
              </span>
              <span className="px-2.5 py-1 bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-[10px] rounded-full uppercase tracking-wider">
                {playlistTracks.length} {playlistTracks.length === 1 ? 'Track' : 'Tracks'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight uppercase">
              {playlist.title}
            </h1>

            <div className="flex items-center justify-center md:justify-start gap-2 text-sm text-slate-400">
              <span>Curated by</span>
              <Link 
                to={`/artists/${ownerUsername}`} 
                className="text-cyan-400 hover:text-cyan-300 font-bold transition-colors inline-flex items-center gap-1.5"
              >
                <User size={14} /> {ownerName}
              </Link>
            </div>

            {/* Play Button Bar */}
            <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
              <button
                onClick={handlePlayAll}
                disabled={playlistTracks.length === 0}
                className="px-6 py-3 rounded-full bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs uppercase tracking-widest inline-flex items-center gap-2 transition-all shadow-lg hover:shadow-cyan-500/25 cursor-pointer disabled:opacity-50"
              >
                <Play size={16} /> Play Playlist
              </button>

              <button
                onClick={handleShare}
                className="p-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer inline-flex items-center gap-2 text-xs"
                title="Share Playlist"
              >
                {copied ? <Check size={16} className="text-emerald-400" /> : <Share2 size={16} />}
                <span>{copied ? 'Copied Link' : 'Share'}</span>
              </button>

              {isOwner && (
                <button
                  onClick={() => setIsAddModalOpen(true)}
                  className="px-4 py-3 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus size={15} /> Add Tracks
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Description Section */}
        {playlist.description && (
          <div className="border-t border-white/10 pt-6 space-y-2">
            <span className="text-slate-500 uppercase tracking-widest block text-[10px]">Playlist Description</span>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
              {playlist.description}
            </p>
          </div>
        )}

        {/* Ordered Tracklist */}
        <div className="border-t border-white/10 pt-8 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider inline-flex items-center gap-2">
              <ListMusic size={16} className="text-emerald-400" /> Track Selection
            </h3>
            <span className="text-[10px] text-slate-500 uppercase tracking-widest">
              {isSavingOrder ? 'Saving order...' : `${playlistTracks.length} Total Tracks`}
            </span>
          </div>

          {playlistTracks.length === 0 ? (
            <div className="p-8 text-center bg-slate-950/40 border border-white/5 rounded-2xl space-y-3">
              <p className="text-sm text-slate-400">This playlist currently has no tracks.</p>
              {isOwner && (
                <button
                  onClick={() => setIsAddModalOpen(true)}
                  className="px-4 py-2 bg-emerald-500 text-slate-950 rounded-xl text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
                >
                  <Plus size={14} /> Add Tracks Now
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {playlistTracks.map((item: any, idx: number) => {
                const isPlayingThisTrack = currentTrack?.id === item.id && isPlaying;
                return (
                  <div 
                    key={item.id || idx}
                    className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/60 border border-white/5 hover:border-emerald-500/30 transition-all group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        onClick={() => handlePlaySingle(item)}
                        className="w-9 h-9 rounded-lg bg-white/5 group-hover:bg-emerald-500 text-slate-400 group-hover:text-slate-950 flex items-center justify-center shrink-0 transition-all cursor-pointer"
                      >
                        {isPlayingThisTrack ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
                      </button>
                      <span className="text-xs text-slate-500 font-mono w-5 text-right">{idx + 1}.</span>
                      <div className="min-w-0">
                        <Link 
                          to={`/tracks/${item.id ? slugifyWithId(item.title || '', item.id) : slugify(item.title || '')}`}
                          className="text-sm font-bold text-white hover:text-emerald-400 transition-colors truncate block"
                        >
                          {item.title}
                        </Link>
                        <span className="text-[10px] text-slate-500">{item.genre || 'Electronic'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-400 shrink-0">
                      <span className="font-mono text-[11px]">{item.duration || '3:30'}</span>
                      <Link
                        to={`/tracks/${item.id ? slugifyWithId(item.title || '', item.id) : slugify(item.title || '')}`}
                        className="p-1.5 rounded-md hover:bg-white/10 text-slate-500 hover:text-emerald-400 transition-colors"
                        title="View Track"
                      >
                        <ExternalLink size={13} />
                      </Link>

                      {isOwner && (
                        <div className="flex items-center gap-1 border-l border-white/10 pl-2">
                          <button
                            onClick={() => handleMoveTrack(idx, 'up')}
                            disabled={idx === 0}
                            className="p-1 rounded hover:bg-white/10 text-slate-400 disabled:opacity-20 cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            onClick={() => handleMoveTrack(idx, 'down')}
                            disabled={idx === playlistTracks.length - 1}
                            className="p-1 rounded hover:bg-white/10 text-slate-400 disabled:opacity-20 cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown size={13} />
                          </button>
                          <button
                            onClick={() => handleRemoveTrack(item.id)}
                            className="p-1 rounded hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                            title="Remove from Playlist"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add Track Modal (Owner only) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-bold text-white text-sm uppercase tracking-wider">Add Tracks from Catalog</h3>
              <button 
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-2 pr-1 custom-scrollbar">
              {catalog.filter(c => c.releaseType !== 'Album').map(track => {
                const alreadyIn = playlistTracks.some(t => t.id === track.id);
                return (
                  <div 
                    key={track.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/60 border border-white/5"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-xs font-bold text-white truncate">{track.songTitle}</p>
                      <p className="text-[10px] text-slate-500">{track.album || 'Single'}</p>
                    </div>
                    <button
                      onClick={() => handleAddTrack(track)}
                      disabled={alreadyIn}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors shrink-0 ${
                        alreadyIn 
                          ? 'bg-white/5 text-slate-600 cursor-not-allowed' 
                          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                      }`}
                    >
                      {alreadyIn ? 'Added' : 'Add'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

