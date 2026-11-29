import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  Play, 
  Pause, 
  Heart, 
  Share2, 
  Disc, 
  Music, 
  Calendar, 
  Clock, 
  User, 
  ArrowLeft, 
  ShieldCheck, 
  ExternalLink, 
  Check, 
  Layers,
  Sparkles,
  ListMusic
} from 'lucide-react';
import { useArtist } from '../contexts/ArtistContext';
import { useMusicPlayer } from '../contexts/MusicPlayerContext';
import { useAuth } from '../contexts/AuthContext';
import { useUserProfile } from '../contexts/UserProfileContext';
import { MusicRelease } from '../types/artist';
import { matchesSlugOrId, slugify, slugifyWithId } from '../lib/slugUtils';
import { NeutralArtworkPlaceholder } from '../components/music/NeutralArtworkPlaceholder';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { resolveMediaUrl } from '../lib/mediaUtils';

export default function TrackPage() {
  const { trackSlug, id } = useParams<{ trackSlug?: string; id?: string }>();
  const identifier = trackSlug || id || '';
  const { catalog, profile } = useArtist();
  const { user } = useAuth();
  const { profiles, fetchProfile } = useUserProfile();
  const { currentTrack, isPlaying, playTrack, togglePlay } = useMusicPlayer();
  const navigate = useNavigate();

  const [dbTrack, setDbTrack] = useState<MusicRelease | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(42);

  // 1. Search in memory catalog
  const foundInCatalog = useMemo(() => {
    if (!identifier) return null;
    return catalog.find(item => matchesSlugOrId(item, identifier)) || null;
  }, [catalog, identifier]);

  // 2. If not found in memory, query Firestore
  useEffect(() => {
    let isMounted = true;
    async function loadTrack() {
      if (foundInCatalog) {
        setDbTrack(foundInCatalog);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        // Direct document lookup
        const docSnap = await getDoc(doc(db, 'artist_catalog', identifier));
        if (docSnap.exists() && isMounted) {
          const data = docSnap.data() as MusicRelease;
          setDbTrack({ ...data, id: docSnap.id });
          setLoading(false);
          return;
        }

        // Check if identifier is in albums
        const albumSnap = await getDoc(doc(db, 'albums', identifier));
        if (albumSnap.exists() && isMounted) {
          const aData = albumSnap.data();
          const firstTrack = aData.tracks?.[0];
          if (firstTrack) {
            setDbTrack({
              id: firstTrack.id || identifier,
              songTitle: firstTrack.title || firstTrack.songTitle || aData.name,
              album: aData.name,
              releaseType: 'Album',
              releaseDate: aData.releaseDate || '2026',
              genre: aData.genre || 'Electronic',
              musicStyle: aData.genre || 'Electronic',
              description: aData.description || '',
              lyricsStatus: 'Available',
              audioUrl: firstTrack.audioUrl || aData.audioUrl,
              coverArtwork: aData.imageUrl || aData.coverUrl,
              explicit: false,
              copyright: aData.copyright || '© 2026 GR Studios AI',
              credits: aData.credits || 'GR Studios AI',
              published: aData.published !== false,
              displayOrder: 1,
              ownerUid: aData.ownerUid || aData.userId
            });
            setLoading(false);
            return;
          }
        }
      } catch (err) {
        console.error('Error fetching dynamic track:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadTrack();
    return () => { isMounted = false; };
  }, [identifier, foundInCatalog]);

  const track = foundInCatalog || dbTrack;

  // Resolve artist/owner profile
  useEffect(() => {
    if (track?.ownerUid && !profiles[track.ownerUid]) {
      fetchProfile(track.ownerUid);
    }
  }, [track?.ownerUid, profiles, fetchProfile]);

  const ownerProfile = track?.ownerUid ? profiles[track.ownerUid] : null;
  const artistName = track?.credits || ownerProfile?.displayName || profile.artistName || 'ZPHRIS';
  const artistUsername = ownerProfile?.username ? ownerProfile.username.replace(/^@/, '') : (track?.ownerUid || 'zphris');

  const isCurrentPlaying = currentTrack?.id === track?.id;

  const handlePlayToggle = () => {
    if (!track) return;
    if (isCurrentPlaying) {
      togglePlay();
    } else {
      playTrack(track);
    }
  };

  const handleShare = () => {
    const canonicalUrl = `${window.location.origin}/tracks/${track ? slugifyWithId(track.songTitle || '', track.id) : ''}`;
    navigator.clipboard.writeText(canonicalUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const handleLike = () => {
    setLiked(!liked);
    setLikeCount(prev => liked ? prev - 1 : prev + 1);
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-8 font-mono">
        <div className="w-12 h-12 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xs text-slate-400 tracking-widest uppercase animate-pulse">Loading Track Audio &amp; Metadata...</p>
      </div>
    );
  }

  if (!track) {
    return (
      <div className="min-h-[60vh] max-w-2xl mx-auto px-4 py-16 text-center font-mono space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center mx-auto">
          <Music size={32} />
        </div>
        <h1 className="text-2xl font-black text-white uppercase tracking-tight">Track Not Found</h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          The requested track "{identifier}" could not be located in the music catalog or may have been unlisted by the artist.
        </p>
        <Link 
          to="/feed" 
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs uppercase tracking-wider rounded-xl transition-colors"
        >
          <ArrowLeft size={16} /> Explore Music Feed
        </Link>
      </div>
    );
  }

  const artworkUrl = resolveMediaUrl(track.coverArtwork, 'image');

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

      {/* Main Track Card */}
      <div className="bg-slate-900/70 border border-white/10 rounded-3xl p-6 sm:p-10 backdrop-blur-2xl shadow-2xl relative overflow-hidden space-y-8">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row items-center md:items-start gap-8 relative z-10">
          {/* Artwork */}
          <div className="w-56 h-56 sm:w-64 sm:h-64 rounded-2xl overflow-hidden shrink-0 border border-white/10 shadow-2xl relative group">
            {artworkUrl ? (
              <img 
                src={artworkUrl} 
                alt={track.songTitle} 
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
              />
            ) : (
              <NeutralArtworkPlaceholder className="w-full h-full" iconSize={48} />
            )}
            <button
              onClick={handlePlayToggle}
              className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <div className="w-16 h-16 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center shadow-lg transform transition-transform group-hover:scale-110">
                {isCurrentPlaying && isPlaying ? <Pause size={28} /> : <Play size={28} className="ml-1" />}
              </div>
            </button>
          </div>

          {/* Track Details & Actions */}
          <div className="flex-1 space-y-4 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="px-2.5 py-1 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-[10px] font-bold rounded-full uppercase tracking-wider">
                {track.releaseType || 'Single'}
              </span>
              <span className="px-2.5 py-1 bg-white/5 border border-white/10 text-slate-400 text-[10px] rounded-full uppercase tracking-wider">
                {track.genre || 'Electronic'}
              </span>
              {track.explicit && (
                <span className="px-1.5 py-0.5 bg-red-500/20 text-red-400 border border-red-500/30 text-[9px] font-bold rounded uppercase">
                  Explicit
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight uppercase">
              {track.songTitle}
            </h1>

            <div className="flex items-center justify-center md:justify-start gap-2 text-sm text-slate-400">
              <span>By</span>
              <Link 
                to={`/artists/${artistUsername}`} 
                className="text-cyan-400 hover:text-cyan-300 font-bold transition-colors inline-flex items-center gap-1.5"
              >
                <User size={14} /> {artistName}
              </Link>
              {track.album && track.album !== 'Single' && (
                <>
                  <span className="text-slate-600">•</span>
                  <span className="text-slate-400">From</span>
                  <Link 
                    to={`/albums/${track.parentAlbumId ? slugifyWithId(track.album, track.parentAlbumId) : slugify(track.album)}`} 
                    className="text-purple-400 hover:text-purple-300 transition-colors inline-flex items-center gap-1"
                  >
                    <Disc size={13} /> {track.album}
                  </Link>
                </>
              )}
            </div>

            {/* Play Button Bar */}
            <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
              <button
                onClick={handlePlayToggle}
                className="px-6 py-3 rounded-full bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs uppercase tracking-widest inline-flex items-center gap-2 transition-all shadow-lg hover:shadow-cyan-500/25 cursor-pointer"
              >
                {isCurrentPlaying && isPlaying ? (
                  <>
                    <Pause size={16} /> Pause Track
                  </>
                ) : (
                  <>
                    <Play size={16} /> Play Audio
                  </>
                )}
              </button>

              <button
                onClick={handleLike}
                className={`p-3 rounded-full border transition-all cursor-pointer inline-flex items-center gap-2 text-xs ${
                  liked 
                    ? 'bg-rose-500/20 text-rose-400 border-rose-500/40' 
                    : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                }`}
                title="Like Track"
              >
                <Heart size={16} className={liked ? 'fill-rose-400' : ''} />
                <span>{likeCount}</span>
              </button>

              <button
                onClick={handleShare}
                className="p-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer inline-flex items-center gap-2 text-xs"
                title="Share Track"
              >
                {copied ? <Check size={16} className="text-emerald-400" /> : <Share2 size={16} />}
                <span>{copied ? 'Copied Link' : 'Share'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Track Metadata & Overview */}
        <div className="border-t border-white/10 pt-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div className="space-y-2">
            <span className="text-slate-500 uppercase tracking-widest block text-[10px]">Release Details</span>
            <div className="flex items-center gap-2 text-slate-300">
              <Calendar size={14} className="text-cyan-400" />
              <span>Released: {track.releaseDate || '2026'}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-300">
              <ShieldCheck size={14} className="text-purple-400" />
              <span>Lyrics: {track.lyricsStatus || 'Available'}</span>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-slate-500 uppercase tracking-widest block text-[10px]">Copyright &amp; Publisher</span>
            <p className="text-slate-300">{track.copyright || '© 2026 GR Studios AI'}</p>
            <p className="text-slate-500 text-[11px]">{track.credits || 'Published by GR Studios AI Music'}</p>
          </div>

          <div className="space-y-2">
            <span className="text-slate-500 uppercase tracking-widest block text-[10px]">Audio Streaming</span>
            <p className="text-slate-300">Cloudflare R2 Master Hi-Res Audio</p>
            <div className="flex items-center gap-2 text-cyan-400 font-bold">
              <Sparkles size={12} /> Lossless Cyber Stream
            </div>
          </div>
        </div>

        {/* Description Section */}
        {track.description && (
          <div className="border-t border-white/10 pt-6 space-y-2">
            <span className="text-slate-500 uppercase tracking-widest block text-[10px]">Track Overview &amp; Story</span>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
              {track.description}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

