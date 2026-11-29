import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Sparkles,
  ArrowLeft,
  Play,
  Disc,
  ListMusic,
  Film,
  Music,
  Share2,
  Check,
  Edit3
} from 'lucide-react';
import { doc, getDoc, setDoc, serverTimestamp, collection, getDocs, query, where, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useArtist } from '../contexts/ArtistContext';
import { useMusicPlayer } from '../contexts/MusicPlayerContext';
import { SpotlightEditorModal, SpotlightItem } from '../components/music/SpotlightEditorModal';
import { slugify, matchesSlugOrId } from '../lib/slugUtils';
import { resolveMediaUrl } from '../lib/mediaUtils';
import { MusicRelease } from '../types/artist';

export default function SpotlightPage() {
  const { username, userId } = useParams<{ username?: string; userId?: string }>();
  const { user } = useAuth();
  const { catalog } = useArtist();
  const albums = catalog.filter(item => item.releaseType === 'Album').map(item => ({ ...item, name: item.songTitle, imageUrl: item.coverArtwork, artistName: item.credits }));
  const { playTrack, playAlbum, setIsVideoExpanded } = useMusicPlayer();

  const [targetUserId, setTargetUserId] = useState<string | null>(userId || null);
  const [profileName, setProfileName] = useState<string>(username || 'Artist');
  const [profileAvatar, setProfileAvatar] = useState<string>('');
  const [profileBio, setProfileBio] = useState<string>('');
  const [spotlightItems, setSpotlightItems] = useState<SpotlightItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  // 1. Resolve target user details
  useEffect(() => {
    let cancelled = false;

    async function resolveUser() {
      setLoading(true);
      try {
        let resolvedUid = userId || null;
        let resolvedName = username || 'Artist';
        let resolvedAvatar = '';
        let resolvedBio = '';

        if (!resolvedUid && username) {
          // Check if username is direct uid
          if (user?.uid === username) {
            resolvedUid = user.uid;
            resolvedName = user.displayName || username;
            resolvedAvatar = user.photoURL || '';
          } else {
            // Search users collection for username/displayName
            try {
              const usersSnap = await getDocs(query(collection(db, 'users'), limit(50)));
              usersSnap.forEach(d => {
                const uData = d.data();
                const uName = uData.username || uData.displayName || uData.handle || '';
                if (d.id === username || slugify(uName) === slugify(username)) {
                  resolvedUid = d.id;
                  resolvedName = uName;
                  resolvedAvatar = uData.photoURL || uData.avatarUrl || '';
                  resolvedBio = uData.bio || uData.about || '';
                }
              });
            } catch (e) {
              console.warn('Could not query users collection:', e);
            }
          }
        } else if (resolvedUid) {
          try {
            const userDoc = await getDoc(doc(db, 'users', resolvedUid));
            if (userDoc.exists()) {
              const uData = userDoc.data();
              resolvedName = uData.username || uData.displayName || resolvedName;
              resolvedAvatar = uData.photoURL || uData.avatarUrl || '';
              resolvedBio = uData.bio || uData.about || '';
            }
          } catch (e) {
            console.warn('Could not read user profile:', e);
          }
        }

        if (!resolvedUid && user) {
          resolvedUid = user.uid;
          resolvedName = user.displayName || 'Artist';
          resolvedAvatar = user.photoURL || '';
        }

        if (cancelled) return;
        setTargetUserId(resolvedUid);
        setProfileName(resolvedName);
        setProfileAvatar(resolvedAvatar);
        setProfileBio(resolvedBio);

        // 2. Fetch Spotlight Data
        if (resolvedUid) {
          try {
            const spotDoc = await getDoc(doc(db, 'spotlights', resolvedUid));
            if (spotDoc.exists() && Array.isArray(spotDoc.data().items)) {
              setSpotlightItems(spotDoc.data().items);
            } else {
              const userSpotDoc = await getDoc(doc(db, 'user_spotlight', resolvedUid));
              if (userSpotDoc.exists() && Array.isArray(userSpotDoc.data().items)) {
                setSpotlightItems(userSpotDoc.data().items);
              }
            }
          } catch (e) {
            console.warn('Could not read spotlights collection:', e);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    resolveUser();
    return () => {
      cancelled = true;
    };
  }, [username, userId, user]);

  const isOwner = Boolean(user && targetUserId && user.uid === targetUserId);

  const handleSaveSpotlight = async (items: SpotlightItem[]) => {
    if (!targetUserId) return;
    setSpotlightItems(items);
    try {
      await setDoc(doc(db, 'spotlights', targetUserId), {
        userId: targetUserId,
        items,
        updatedAt: serverTimestamp()
      }, { merge: true });
      await setDoc(doc(db, 'user_spotlight', targetUserId), {
        userId: targetUserId,
        items,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (e) {
      console.error('Failed to save spotlight to database:', e);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const profileBackUrl = username 
    ? `/artists/${username}` 
    : targetUserId 
      ? `/profile/${targetUserId}` 
      : '/';

  // Prepare available tracks & albums for SpotlightEditorModal
  const availableTracks: MusicRelease[] = catalog.filter(t => t.published !== false);
  const availableAlbums: MusicRelease[] = albums.map(a => ({
    id: a.id,
    songTitle: a.name,
    album: a.name,
    coverArtwork: a.imageUrl,
    releaseDate: a.releaseDate,
    releaseType: 'Album',
    genre: a.genre || 'Electronic',
    description: a.description || '',
    musicStyle: a.genre || 'Electronic',
    lyricsStatus: 'Available',
    explicit: false,
    copyright: '',
    credits: a.artistName || 'Artist',
    displayOrder: 0,
    published: a.published !== false,
    tracks: a.tracks
  } as MusicRelease));

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center font-mono">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin" />
          <p className="text-xs uppercase tracking-widest text-slate-400">Loading User Spotlight...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8 font-mono">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <Link
          to={profileBackUrl}
          className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-cyan-400 transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Back to {profileName}'s Profile</span>
        </Link>

        <div className="flex items-center gap-2">
          {isOwner && (
            <button
              onClick={() => setIsEditorOpen(true)}
              className="px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-bold uppercase flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Edit3 size={14} />
              <span>Customize Spotlight</span>
            </button>
          )}

          <button
            onClick={handleShare}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/10 text-xs uppercase flex items-center gap-1.5 transition-all cursor-pointer"
          >
            {copied ? (
              <>
                <Check size={14} className="text-emerald-400" />
                <span className="text-emerald-400">Link Copied</span>
              </>
            ) : (
              <>
                <Share2 size={14} />
                <span>Share</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Spotlight Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-cyan-950/70 via-slate-900 to-purple-950/70 border border-cyan-500/30 p-6 sm:p-10 shadow-2xl backdrop-blur-2xl">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 relative z-10">
          {profileAvatar ? (
            <img
              src={profileAvatar}
              alt={profileName}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-2 border-cyan-400/60 shadow-xl"
            />
          ) : (
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border-2 border-cyan-400/40 flex items-center justify-center text-cyan-400 shadow-xl">
              <Sparkles size={40} />
            </div>
          )}

          <div className="space-y-2 text-center sm:text-left flex-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
              <Sparkles size={14} />
              <span>Dedicated Spotlight Showcase</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-white uppercase tracking-tight">
              {profileName}'s Spotlight
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl font-mono">
              Curated master releases, featured albums, and signature works selected directly by {profileName}.
            </p>
          </div>
        </div>
      </div>

      {/* Spotlight Content Grid */}
      {spotlightItems.length === 0 ? (
        <div className="text-center py-20 bg-slate-950/40 border border-white/10 rounded-3xl p-8 space-y-4">
          <Sparkles size={48} className="mx-auto text-slate-600 opacity-50" />
          <h3 className="text-base font-bold text-white uppercase tracking-wider">No Spotlight Items Pinned</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {isOwner
              ? 'You have not pinned any tracks or albums to your spotlight yet. Click the button below to curate your showcase.'
              : `${profileName} has not pinned any releases to their spotlight showcase yet.`}
          </p>
          {isOwner && (
            <div className="pt-2">
              <button
                onClick={() => setIsEditorOpen(true)}
                className="px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-purple-600 text-slate-950 font-black rounded-xl text-xs uppercase cursor-pointer shadow-lg hover:opacity-95 transition-all"
              >
                Configure Your Spotlight
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-300 uppercase tracking-widest flex items-center gap-2">
              <Sparkles size={16} className="text-cyan-400" />
              <span>Pinned Releases ({spotlightItems.length} / 5)</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {spotlightItems.map((item, index) => {
              const cover = item.coverArtwork ? (resolveMediaUrl(item.coverArtwork, 'image', 'album') || item.coverArtwork) : '';

              return (
                <div
                  key={item.id}
                  className="group relative bg-slate-900/80 border border-white/10 hover:border-cyan-500/50 rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-[0_10px_30px_rgba(34,211,238,0.15)] flex flex-col"
                >
                  <div className="relative aspect-square bg-slate-950 overflow-hidden">
                    {cover ? (
                      <img
                        src={cover}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-600">
                        {item.type === 'album' ? <Disc size={48} /> : <Music size={48} />}
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-black/30 opacity-70 group-hover:opacity-40 transition-opacity" />

                    {/* Spotlight Rank Badge */}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 backdrop-blur-md">
                      <Sparkles size={12} />
                      <span>Spotlight #{index + 1}</span>
                    </div>

                    {/* Play Button Overlay */}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40 backdrop-blur-[2px]">
                      <button
                        onClick={() => {
                          if (item.type === 'album') {
                            const foundAlbum = albums.find(a => a.id === item.id);
                            if (foundAlbum) playAlbum(catalog.filter(t => t.parentAlbumId === foundAlbum.id || (t.id !== foundAlbum.id && t.album === foundAlbum.songTitle)));
                          } else {
                            const foundTrack = catalog.find(t => t.id === item.id);
                            if (foundTrack) playTrack(foundTrack);
                          }
                        }}
                        className="w-14 h-14 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center shadow-[0_0_25px_rgba(34,211,238,0.6)] transform group-hover:scale-110 transition-transform cursor-pointer"
                        title="Play"
                      >
                        <Play size={24} className="fill-current ml-1 text-slate-950" />
                      </button>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono text-cyan-400 uppercase tracking-widest">
                        {item.type === 'album' ? <Disc size={12} /> : <Music size={12} />}
                        <span>{item.type}</span>
                      </div>
                      <h3 className="text-base font-bold text-white uppercase tracking-tight group-hover:text-cyan-300 transition-colors">
                        {item.title}
                      </h3>
                      {item.subtitle && (
                        <p className="text-xs text-slate-400 font-mono">{item.subtitle}</p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                      <Link
                        to={item.type === 'album' ? `/albums/${slugify(item.title) || item.id}` : `/tracks/${slugify(item.title) || item.id}`}
                        className="text-xs text-cyan-400 hover:text-cyan-300 font-bold uppercase transition-colors"
                      >
                        View Details &rarr;
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Spotlight Editor Modal */}
      {isOwner && (
        <SpotlightEditorModal
          isOpen={isEditorOpen}
          onClose={() => setIsEditorOpen(false)}
          availableTracks={availableTracks}
          availableAlbums={availableAlbums}
          currentSpotlight={spotlightItems}
          onSaveSpotlight={handleSaveSpotlight}
        />
      )}
    </div>
  );
}
