import { getVisibleDocuments } from '../lib/visibleDocuments';
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  Play, 
  Pause, 
  Disc, 
  Music, 
  Calendar, 
  Clock, 
  User, 
  ArrowLeft, 
  Share2, 
  Check, 
  ListMusic,
  Sparkles,
  ExternalLink
} from 'lucide-react';
import { useArtist } from '../contexts/ArtistContext';
import { useMusicPlayer } from '../contexts/MusicPlayerContext';
import { useUserProfile } from '../contexts/UserProfileContext';
import { MusicRelease, AlbumRecord } from '../types/artist';
import { matchesSlugOrId, slugify, slugifyWithId } from '../lib/slugUtils';
import { NeutralArtworkPlaceholder } from '../components/music/NeutralArtworkPlaceholder';
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { resolveMediaUrl } from '../lib/mediaUtils';

export default function AlbumPage() {
  const { albumSlug, id } = useParams<{ albumSlug?: string; id?: string }>();
  const identifier = albumSlug || id || '';
  const { catalog, profile } = useArtist();
  const { profiles, fetchProfile } = useUserProfile();
  const { currentTrack, isPlaying, playTrack, playAlbum, togglePlay } = useMusicPlayer();
  const navigate = useNavigate();

  const [dbAlbum, setDbAlbum] = useState<MusicRelease | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // 1. Search in catalog for album record
  const foundInCatalog = useMemo(() => {
    if (!identifier) return null;
    return catalog.find(item => 
      (item.releaseType === 'Album' || item.id?.startsWith('album-')) && 
      matchesSlugOrId(item, identifier)
    ) || null;
  }, [catalog, identifier]);

  // 2. Fallback to Firestore albums collection
  useEffect(() => {
    let isMounted = true;
    async function loadAlbum() {
      if (foundInCatalog) {
        setDbAlbum(foundInCatalog);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const cleanId = identifier.replace(/^album-db-/, '').replace(/^album-/, '');
        let targetDoc: any = null;
        const docSnap = await getDoc(doc(db, 'albums', cleanId));
        if (docSnap.exists()) {
          targetDoc = docSnap;
        } else {
          const allAlbumsSnap = await getVisibleDocuments('albums');
          const found = allAlbumsSnap.docs.find(d => {
            const data = d.data();
            return d.id === identifier ||
                   d.id === cleanId ||
                   matchesSlugOrId({ id: d.id, slug: data.slug, name: data.name, title: data.title }, identifier);
          });
          if (found) targetDoc = found;
        }
        
        if (targetDoc && isMounted) {
          const data = targetDoc.data();
          const albumName = data.name || data.title || 'Untitled Album';
          const tracks = Array.isArray(data.tracks) ? data.tracks : (data.tracks ? Object.values(data.tracks) : []);

          const albumRelease: MusicRelease = {
            id: `album-${targetDoc.id}`,
            songTitle: albumName,
            album: albumName,
            releaseType: 'Album',
            releaseDate: data.releaseDate || '2026',
            genre: data.genre || 'Electronic',
            musicStyle: 'Master Release',
            description: data.description || '',
            lyricsStatus: 'Available',
            coverArtwork: data.imageUrl || data.coverUrl || '',
            soundcloudAlbumUrl: data.soundCloudUrl || '',
            explicit: false,
            copyright: data.copyright || '© 2026 GR Studios AI',
            credits: data.artistName || data.credits || 'GR Studios AI',
            published: data.published !== false,
            displayOrder: 1,
            tracks: tracks.map((t: any, idx: number) => ({
              id: t.id || `track-${targetDoc.id}-${idx + 1}`,
              trackNumber: t.trackNumber || idx + 1,
              title: t.title || t.songTitle || `Track ${idx + 1}`,
              soundCloudUrl: t.soundCloudUrl || '',
              duration: t.duration || '3:30',
              genre: t.genre || data.genre,
              audioUrl: t.audioUrl || ''
            })),
            ownerUid: data.ownerUid || data.userId || data.artistId
          };

          setDbAlbum(albumRelease);
          setLoading(false);
          return;
        }
      } catch (err) {
        console.error('Error fetching dynamic album:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadAlbum();
    return () => { isMounted = false; };
  }, [identifier, foundInCatalog]);

  const album = foundInCatalog || dbAlbum;

  // Resolve artist/owner profile
  useEffect(() => {
    if (album?.ownerUid && !profiles[album.ownerUid]) {
      fetchProfile(album.ownerUid);
    }
  }, [album?.ownerUid, profiles, fetchProfile]);

  const ownerProfile = album?.ownerUid ? profiles[album.ownerUid] : null;
  const artistName = album?.credits || ownerProfile?.displayName || profile.artistName || 'ZPHRIS';
  const artistUsername = ownerProfile?.username ? ownerProfile.username.replace(/^@/, '') : (album?.ownerUid || 'zphris');

  const albumTracks: any[] = useMemo(() => {
    if (!album) return [];
    if (album.tracks && album.tracks.length > 0) return album.tracks;
    // Find all tracks in catalog that belong to this album
    const targetAlbumName = (album.album || album.songTitle || '').toLowerCase().trim();
    return catalog.filter(c => 
      c.album && 
      c.album.toLowerCase().trim() === targetAlbumName && 
      c.id !== album.id
    ).map((c, idx) => ({
      id: c.id,
      trackNumber: c.trackNumber || idx + 1,
      title: c.songTitle,
      audioUrl: c.audioUrl,
      soundCloudUrl: c.soundCloudUrl,
      duration: '3:45',
      genre: c.genre
    }));
  }, [album, catalog]);

  const handlePlayAlbum = () => {
    if (!album || albumTracks.length === 0) return;
    const mappedTracks: MusicRelease[] = albumTracks.map((t: any, idx: number) => ({
      ...t,
      id: t.id || `atrack-${idx}-${album.id}`,
      songTitle: t.title || t.songTitle || `Track ${idx + 1}`,
      album: album.album || album.songTitle,
      coverArtwork: album.coverArtwork,
      releaseType: 'Album',
      genre: t.genre || album.genre,
      published: true,
      releaseDate: album.releaseDate,
      lyricsStatus: 'Available'
    }));
    playAlbum(mappedTracks);
  };

  const handlePlayTrack = (trackItem: any) => {
    const trackRelease: MusicRelease = {
      ...trackItem,
      id: trackItem.id,
      songTitle: trackItem.title || trackItem.songTitle || 'Track',
      album: album?.songTitle || 'Album',
      coverArtwork: album?.coverArtwork || '',
      releaseType: 'Album',
      genre: trackItem.genre || album?.genre || 'Electronic',
      published: true,
      releaseDate: album?.releaseDate || '2026',
      lyricsStatus: 'Available'
    };
    if (currentTrack?.id === trackRelease.id) {
      togglePlay();
    } else {
      playTrack(trackRelease);
    }
  };

  const handleShare = () => {
    const canonicalUrl = `${window.location.origin}/albums/${album ? slugifyWithId(album.songTitle || '', album.id) : ''}`;
    navigator.clipboard.writeText(canonicalUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-8 font-mono">
        <div className="w-12 h-12 border-2 border-purple-400 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs text-slate-400 tracking-widest uppercase animate-pulse">Loading Album &amp; Tracklist...</p>
      </div>
    );
  }

  if (!album) {
    return (
      <div className="min-h-[60vh] max-w-2xl mx-auto px-4 py-16 text-center font-mono space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center mx-auto">
          <Disc size={32} />
        </div>
        <h1 className="text-2xl font-black text-white uppercase tracking-tight">Album Not Found</h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          The requested album "{identifier}" could not be located in the music catalog or may have been unlisted.
        </p>
        <Link 
          to="/library" 
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-colors"
        >
          <ArrowLeft size={16} /> Return to Library
        </Link>
      </div>
    );
  }

  const artworkUrl = resolveMediaUrl(album.coverArtwork, 'image');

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

      {/* Main Album Header */}
      <div className="bg-slate-900/70 border border-white/10 rounded-3xl p-6 sm:p-10 backdrop-blur-2xl shadow-2xl relative overflow-hidden space-y-8">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row items-center md:items-start gap-8 relative z-10">
          {/* Cover Art */}
          <div className="w-56 h-56 sm:w-64 sm:h-64 rounded-2xl overflow-hidden shrink-0 border border-white/10 shadow-2xl relative group">
            {artworkUrl ? (
              <img 
                src={artworkUrl} 
                alt={album.songTitle} 
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
              />
            ) : (
              <NeutralArtworkPlaceholder className="w-full h-full" iconSize={48} />
            )}
          </div>

          {/* Details & Actions */}
          <div className="flex-1 space-y-4 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="px-2.5 py-1 bg-purple-500/10 border border-purple-500/30 text-purple-300 text-[10px] font-bold rounded-full uppercase tracking-wider">
                Official Album / EP
              </span>
              <span className="px-2.5 py-1 bg-white/5 border border-white/10 text-slate-400 text-[10px] rounded-full uppercase tracking-wider">
                {album.genre || 'Electronic'}
              </span>
              <span className="px-2.5 py-1 bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-[10px] rounded-full uppercase tracking-wider">
                {albumTracks.length} {albumTracks.length === 1 ? 'Track' : 'Tracks'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight uppercase">
              {album.songTitle}
            </h1>

            <div className="flex items-center justify-center md:justify-start gap-2 text-sm text-slate-400">
              <span>By</span>
              <Link 
                to={`/artists/${artistUsername}`} 
                className="text-cyan-400 hover:text-cyan-300 font-bold transition-colors inline-flex items-center gap-1.5"
              >
                <User size={14} /> {artistName}
              </Link>
              <span className="text-slate-600">•</span>
              <div className="flex items-center gap-1">
                <Calendar size={13} /> {album.releaseDate || '2026'}
              </div>
            </div>

            {/* Play Button Bar */}
            <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
              <button
                onClick={handlePlayAlbum}
                disabled={albumTracks.length === 0}
                className="px-6 py-3 rounded-full bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs uppercase tracking-widest inline-flex items-center gap-2 transition-all shadow-lg hover:shadow-cyan-500/25 cursor-pointer disabled:opacity-50"
              >
                <Play size={16} /> Play Entire Album
              </button>

              <button
                onClick={handleShare}
                className="p-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer inline-flex items-center gap-2 text-xs"
                title="Share Album"
              >
                {copied ? <Check size={16} className="text-emerald-400" /> : <Share2 size={16} />}
                <span>{copied ? 'Copied Link' : 'Share'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Description Section */}
        {album.description && (
          <div className="border-t border-white/10 pt-6 space-y-2">
            <span className="text-slate-500 uppercase tracking-widest block text-[10px]">Album Overview &amp; Concept</span>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
              {album.description}
            </p>
          </div>
        )}

        {/* Ordered Tracklist */}
        <div className="border-t border-white/10 pt-8 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider inline-flex items-center gap-2">
              <ListMusic size={16} className="text-cyan-400" /> Ordered Tracklist
            </h3>
            <span className="text-[10px] text-slate-500 uppercase tracking-widest">
              {albumTracks.length} Total Tracks
            </span>
          </div>

          <div className="space-y-2">
            {albumTracks.map((item: any, idx: number) => {
              const isPlayingThisTrack = currentTrack?.id === item.id && isPlaying;
              return (
                <div 
                  key={item.id || idx}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/60 border border-white/5 hover:border-cyan-500/30 transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => handlePlayTrack(item)}
                      className="w-9 h-9 rounded-lg bg-white/5 group-hover:bg-cyan-500 text-slate-400 group-hover:text-slate-950 flex items-center justify-center shrink-0 transition-all cursor-pointer"
                    >
                      {isPlayingThisTrack ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
                    </button>
                    <span className="text-xs text-slate-500 font-mono w-5 text-right">{item.trackNumber || idx + 1}.</span>
                    <div className="min-w-0">
                      <Link 
                        to={`/tracks/${item.id ? slugifyWithId(item.title || item.songTitle || '', item.id) : slugify(item.title || item.songTitle || '')}`}
                        className="text-sm font-bold text-white hover:text-cyan-400 transition-colors truncate block"
                      >
                        {item.title || item.songTitle || `Track ${idx + 1}`}
                      </Link>
                      <span className="text-[10px] text-slate-500">{item.genre || album.genre}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-slate-400 shrink-0">
                    <span className="font-mono text-[11px]">{item.duration || '3:30'}</span>
                    <Link
                      to={`/tracks/${item.id ? slugifyWithId(item.title || item.songTitle || '', item.id) : slugify(item.title || item.songTitle || '')}`}
                      className="p-1.5 rounded-md hover:bg-white/10 text-slate-500 hover:text-cyan-400 transition-colors"
                      title="View Track Page"
                    >
                      <ExternalLink size={13} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

