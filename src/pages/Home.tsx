import { memberApi } from '../lib/memberApi';
import { useSavedTracks } from '../lib/useSavedTracks';
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Play, 
  Pause, 
  Disc, 
  Disc3, 
  Radio, 
  Sparkles, 
  TrendingUp, 
  Music, 
  Heart, 
  UserPlus, 
  Users, 
  Calendar, 
  MapPin, 
  ExternalLink, 
  ArrowRight, 
  Check, 
  ListMusic, 
  Compass, 
  Flame, 
  Shield, 
  X, 
  Clock, 
  Upload, 
  Volume2,
  Headphones
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { collection, getDocs, query, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useArtist } from '../contexts/ArtistContext';
import { useAuth } from '../contexts/AuthContext';
import { useMusicPlayer } from '../contexts/MusicPlayerContext';
import { useBranding } from '../contexts/BrandingContext';
import { useUserProfile } from '../contexts/UserProfileContext';
import { MusicRelease, AlbumRecord } from '../types/artist';
import { extractAlbumContainers, extractIndividualAudioTracks } from '../lib/catalogUtils';
import { slugifyWithId } from '../lib/slugUtils';
import { NeutralArtworkPlaceholder } from '../components/music/NeutralArtworkPlaceholder';

interface LiveEvent {
  id: string;
  title: string;
  artist: string;
  type: 'Global Livestream' | 'Virtual Premiere' | 'Studio Showcase' | 'Live Session';
  date: string;
  time: string;
  city: string;
  venue: string;
  accessType: 'Free Access' | 'Artist Pro' | 'Public RSVP';
  streamUrl?: string;
}

const VERIFIED_EVENTS: LiveEvent[] = [];

export default function Home() {
  const { catalog, profile } = useArtist();
  const { user, isAdmin } = useAuth();
  const { branding } = useBranding();
  const { profiles } = useUserProfile();
  const { currentTrack, isPlaying, playTrack, playAlbum, togglePlay } = useMusicPlayer();
  const navigate = useNavigate();

  const isFounder = isAdmin || (user as any)?.isFounder === true || user?.email?.toLowerCase().trim() === 'batmanbeyond349@gmail.com';
  const platformName = branding?.siteName || 'GR Studios AI';

  // 1. Published Catalog & Standalone Audio Tracks
  const publishedCatalog = useMemo(() => {
    return catalog.filter(c => c.published !== false);
  }, [catalog]);

  const individualTracks = useMemo(() => {
    return extractIndividualAudioTracks(publishedCatalog);
  }, [publishedCatalog]);

  const albumContainers = useMemo(() => {
    return extractAlbumContainers(publishedCatalog);
  }, [publishedCatalog]);

  // 2. Local Storage States (Likes, Follows, History)
  const { likedTrackIds, toggleLikeTrack: toggleSavedTrack } = useSavedTracks(catalog);

  const [followedIds, setFollowedIds] = useState<string[]>(() => {
    try {
      const cached = localStorage.getItem(`grstudios_user_following:${user?.uid || 'anonymous'}`);
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const [historyTracks, setHistoryTracks] = useState<MusicRelease[]>(() => {
    try {
      const cached = localStorage.getItem(`grstudios_user_history:${user?.uid || 'anonymous'}`);
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try { setFollowedIds(JSON.parse(localStorage.getItem(`grstudios_user_following:${user?.uid || 'anonymous'}`) || '[]')); } catch { setFollowedIds([]); }
    try { setHistoryTracks(JSON.parse(localStorage.getItem(`grstudios_user_history:${user?.uid || 'anonymous'}`) || '[]')); } catch { setHistoryTracks([]); }
  }, [user?.uid]);
  // Re-read history on window event
  useEffect(() => {
    const handleHistoryUpdate = () => {
      try {
        const cached = localStorage.getItem(`grstudios_user_history:${user?.uid || 'anonymous'}`);
        if (cached) setHistoryTracks(JSON.parse(cached));
      } catch {}
    };
    window.addEventListener('grstudios_history_updated', handleHistoryUpdate);
    return () => window.removeEventListener('grstudios_history_updated', handleHistoryUpdate);
  }, [user?.uid]);

  const toggleLike = (trackId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    toggleSavedTrack(trackId);
  };

  const toggleFollow = (creatorId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    void memberApi('activity', { action: followedIds.includes(creatorId) ? 'unfollow' : 'follow', targetUid: creatorId })
      .then(() => setFollowedIds(previous => previous.includes(creatorId) ? previous.filter(id => id !== creatorId) : [...previous, creatorId]))
      .catch(e => console.error(e.message));
  };

  // 3. User Name Dynamic Resolution (for "Mixed for {signed-in user}")
  const signedInUserName = useMemo(() => {
    if (!user) return 'You';
    if (user.displayName && user.displayName.trim()) return user.displayName;
    if (user.email) return user.email.split('@')[0];
    return 'You';
  }, [user]);

  // 4. Section 1 Data: "Your Latest Upload"
  const yourLatestUploads = useMemo(() => {
    if (!user) return [];
    return publishedCatalog.filter(c => 
      c.ownerUid === user.uid || 
      c.userId === user.uid || 
      (isFounder && (!c.ownerUid || c.ownerUid === user.uid))
    );
  }, [publishedCatalog, user, isFounder]);

  // 5. Section 2 Data: "More of What You Like"
  const moreOfWhatYouLike = useMemo(() => {
    // Collect genres from liked tracks or history
    const likedGenres = new Set<string>();
    likedTrackIds.forEach(id => {
      const track = publishedCatalog.find(t => t.id === id);
      if (track?.genre) likedGenres.add(track.genre.toLowerCase());
    });
    historyTracks.forEach(t => {
      if (t.genre) likedGenres.add(t.genre.toLowerCase());
    });

    if (likedGenres.size > 0) {
      const matched = individualTracks.filter(t => 
        t.genre && likedGenres.has(t.genre.toLowerCase()) && !likedTrackIds.includes(t.id)
      );
      if (matched.length > 0) return matched.slice(0, 8);
    }
    // Fallback: top releases from the catalog
    return individualTracks.slice(0, 8);
  }, [individualTracks, likedTrackIds, historyTracks, publishedCatalog]);

  // 6. Section 4 Data: "Mixed for {signed-in user}"
  const userMixes = useMemo(() => {
    const genres = Array.from(new Set(individualTracks.map(t => t.genre || 'Electronic'))).slice(0, 4);
    return genres.map((genre, idx) => {
      const mixTracks = individualTracks.filter(t => (t.genre || 'Electronic') === genre);
      return {
        id: `mix-${idx + 1}`,
        title: `${genre} Daily Mix`,
        subtitle: `Curated selection of ${mixTracks.length} tracks`,
        genre,
        tracks: mixTracks,
        artwork: mixTracks[0]?.coverArtwork || profile.coverUrl || `${import.meta.env.BASE_URL}assets/zphris_studio_banner.jpg`,
      };
    }).filter(m => m.tracks.length > 0);
  }, [individualTracks, profile]);

  // 7. Section 5 Data: Location & Events Near You
  const [selectedCity, setSelectedCity] = useState<string>('Worldwide / Online');
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [rsvpEvents, setRsvpEvents] = useState<string[]>([]);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setIsDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsDetectingLocation(false);
        // Privacy protection: Do not display coordinates or street address
        setSelectedCity('Detected Region (Local)');
      },
      () => {
        setIsDetectingLocation(false);
        setSelectedCity('Worldwide / Online');
      },
      { timeout: 6000 }
    );
  };

  const filteredEvents = useMemo(() => {
    if (selectedCity === 'Worldwide / Online') {
      return VERIFIED_EVENTS;
    }
    const matched = VERIFIED_EVENTS.filter(e => e.city.toLowerCase().includes(selectedCity.toLowerCase()));
    return matched.length > 0 ? matched : VERIFIED_EVENTS.filter(e => e.city.includes('Worldwide'));
  }, [selectedCity]);

  // 8. Section 6 Data: "Trending by Genre"
  const availableGenres = useMemo(() => {
    const raw = individualTracks.map(t => t.genre).filter(Boolean);
    const set = new Set(raw);
    return ['All', ...Array.from(set).slice(0, 6)];
  }, [individualTracks]);

  const [activeTrendingGenre, setActiveTrendingGenre] = useState<string>('All');

  const trendingTracks = useMemo(() => {
    if (activeTrendingGenre === 'All') {
      return individualTracks.slice(0, 8);
    }
    return individualTracks
      .filter(t => t.genre?.toLowerCase() === activeTrendingGenre.toLowerCase())
      .slice(0, 8);
  }, [individualTracks, activeTrendingGenre]);

  // 9. Section 7 Data: "Made for You" (Avoids duplicates from latest upload or recently played)
  const madeForYouTracks = useMemo(() => {
    const excludedIds = new Set([
      ...yourLatestUploads.map(t => t.id),
      ...historyTracks.slice(0, 4).map(t => t.id)
    ]);
    const candidates = individualTracks.filter(t => !excludedIds.has(t.id));
    return candidates.length > 0 ? candidates.slice(0, 8) : individualTracks.slice(0, 8);
  }, [individualTracks, yourLatestUploads, historyTracks]);

  // 10. Section 8 Data: "Albums for You"
  const [activeAlbumModal, setActiveAlbumModal] = useState<MusicRelease | null>(null);

  // 11. Section 9 Data: "Discover with Stations"
  const stations = useMemo(() => {
    return [
      {
        id: 'station-continuum',
        name: 'GR Studios Continuum Radio',
        description: 'Endless continuous shuffle stream of all high-resolution releases',
        badge: 'Continuous AI Radio',
        genre: 'Hybrid Electronic & Cyber',
        tracks: individualTracks,
        artwork: individualTracks[0]?.coverArtwork || profile.coverUrl || `${import.meta.env.BASE_URL}assets/zphris_studio_banner.jpg`,
      },
      {
        id: 'station-electronic',
        name: 'Cybernetic Pulse Station',
        description: 'Atmospheric darkwave, electro synth, and heavy bass grooves',
        badge: 'Genre Radio',
        genre: 'Darkwave / Cyber',
        tracks: individualTracks.filter(t => (t.genre || '').toLowerCase().includes('darkwave') || (t.genre || '').toLowerCase().includes('electronic')),
        artwork: individualTracks[1]?.coverArtwork || individualTracks[0]?.coverArtwork,
      },
      {
        id: 'station-artist',
        name: 'ZPHRIS Official Artist Radio',
        description: 'Broadcast stream dedicated to Zephyris official master compositions',
        badge: 'Artist Station',
        genre: 'Electronic / Acapella',
        tracks: individualTracks.filter(t => (t as any).artistId === 'zephyris' || !t.ownerUid || isFounder),
        artwork: profile.photoUrl || individualTracks[0]?.coverArtwork,
      },
      {
        id: 'station-chill',
        name: 'Deep Focus & Ambient Lab',
        description: 'Hypnotic downtempo rhythms, binaural tones, and spatial soundscapes',
        badge: 'Mood Radio',
        genre: 'Ambient / Soundscape',
        tracks: individualTracks.filter(t => (t.genre || '').toLowerCase().includes('ambient') || (t.genre || '').toLowerCase().includes('soundtrack')),
        artwork: individualTracks[2]?.coverArtwork || individualTracks[0]?.coverArtwork,
      }
    ].filter(s => s.tracks.length > 0);
  }, [individualTracks, profile, isFounder]);

  const handleStartStation = (station: typeof stations[0]) => {
    if (station.tracks.length > 0) {
      playTrack(station.tracks[0], station.tracks);
    }
  };

  // 12. Section 10 Data: "Curated by {my platform}"
  const curatedCollections = useMemo(() => {
    return [
      {
        id: 'curated-masters',
        title: 'Staff Master Audio Recordings',
        curator: `${platformName} Editorial`,
        badge: 'Official Platform Collection',
        description: 'Studio master recordings encoded for 24-bit lossless streaming and vinyl master reproduction.',
        tracks: individualTracks.slice(0, 10),
        artwork: individualTracks[0]?.coverArtwork || profile.coverUrl,
      },
      {
        id: 'curated-concept',
        title: 'The Darkwave & Industrial Archive',
        curator: `${platformName} Sound Lab`,
        badge: 'Editorial Selection',
        description: 'Cyberpunk rhythms, synthesized beatbox drops, and atmospheric vocal textures.',
        tracks: individualTracks.filter(t => (t.genre || '').toLowerCase().includes('cyber') || (t.genre || '').toLowerCase().includes('darkwave')),
        artwork: individualTracks[1]?.coverArtwork || individualTracks[0]?.coverArtwork,
      },
      {
        id: 'curated-vocal',
        title: 'Signature Acapellas & Choral Stems',
        curator: `${platformName} Vocal Division`,
        badge: 'Studio Stems',
        description: 'Original polyphonic voice arrangements and acapella layers recorded at GR Studios.',
        tracks: individualTracks.filter(t => t.lyricsStatus === 'Vocal / Beatbox' || (t.songTitle || '').toLowerCase().includes('vocal')),
        artwork: individualTracks[2]?.coverArtwork || individualTracks[0]?.coverArtwork,
      }
    ].filter(c => c.tracks.length > 0);
  }, [individualTracks, profile, platformName]);

  // 13. Section 11 Data: "New Crew, Suggested for You"
  const [suggestedProfiles, setSuggestedProfiles] = useState<any[]>([]);

  useEffect(() => {
    const fetchSuggestedCrew = async () => {
      try {
        const q = query(collection(db, 'public_profiles'), limit(8));
        const snap = await getDocs(q);
        const crewList: any[] = [];
        snap.forEach(docSnap => {
          const d = docSnap.data();
          if (docSnap.id !== user?.uid) {
            crewList.push({
              uid: docSnap.id,
              displayName: d.displayName || d.name || 'Creator',
              username: d.username || `@${(d.displayName || 'artist').toLowerCase().replace(/\s+/g, '')}`,
              photoURL: d.photoURL || d.photoUrl || '',
              bio: d.bio || 'Music producer & sound creator on GR Studios AI.',
              tier: d.subscriptionTier === 'artist_pro' ? 'Artist Pro' : 'Creator'
            });
          }
        });
        setSuggestedProfiles(crewList);
      } catch (err) {
        console.warn('Could not fetch crew profiles:', err);
      }
    };
    fetchSuggestedCrew();
  }, [user]);

  // Helper for single track play
  const handlePlaySingle = (track: MusicRelease, queueList: MusicRelease[] = individualTracks) => {
    if (currentTrack?.id === track.id) {
      togglePlay();
    } else {
      playTrack(track, queueList);
    }
  };

  const openTrackPage = (track: MusicRelease) => {
    navigate(`/tracks/${slugifyWithId(track.songTitle || '', track.id)}`);
  };

  const handleTrackCardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>, track: MusicRelease) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openTrackPage(track);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white pb-32 pt-20 font-sans selection:bg-cyan-500 selection:text-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 mt-4 sm:mt-6">

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 1: YOUR LATEST UPLOAD */}
        {/* ------------------------------------------------------------------- */}
        <section aria-labelledby="section-latest-upload" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Upload size={18} className="text-cyan-400" />
                <h2 id="section-latest-upload" className="text-base sm:text-lg font-black uppercase tracking-wide text-white font-mono">
                  Your Latest Upload
                </h2>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                {user ? 'Your most recently uploaded master recordings and releases' : 'Sign in to access your master uploads and personal releases'}
              </p>
            </div>

            <Link
              to="/profile?tab=tracks"
              className="px-3.5 py-1.5 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 hover:text-white border border-cyan-500/30 rounded-xl text-xs font-mono font-bold uppercase transition-all flex items-center justify-center gap-1.5 w-max shadow-sm"
            >
              <span>See All Your Tracks</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {!user ? (
            <div className="p-8 rounded-2xl bg-slate-900/40 border border-white/10 text-center space-y-3 font-mono">
              <Upload size={32} className="mx-auto text-slate-500 opacity-60" />
              <h3 className="text-sm font-bold text-white uppercase">Personal Uploads Available on Sign-In</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                Log into your verified artist account to manage and stream your personal catalog.
              </p>
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-500 text-slate-950 font-bold rounded-xl text-xs hover:bg-cyan-400 transition-colors shadow-md"
              >
                Go to Profile &rarr;
              </Link>
            </div>
          ) : yourLatestUploads.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900/40 border border-white/10 text-center space-y-3 font-mono">
              <Disc3 size={32} className="mx-auto text-slate-500 opacity-60" />
              <h3 className="text-sm font-bold text-white uppercase">No Master Uploads Yet</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                You have not uploaded any master recordings under this account yet. Share your high-res audio on GR Studios AI.
              </p>
              <Link
                to="/music/upload"
                className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-cyan-500 to-purple-600 text-white font-bold rounded-xl text-xs hover:opacity-90 transition-opacity shadow-md"
              >
                <Upload size={14} />
                <span>Upload Your First Track</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {yourLatestUploads.slice(0, 4).map((track) => {
                const isCurrent = currentTrack?.id === track.id;
                return (
                  <div
                    key={`latest-${track.id}`}
                    onClick={() => openTrackPage(track)}
                    onKeyDown={(event) => handleTrackCardKeyDown(event, track)}
                    role="link"
                    tabIndex={0}
                    className={`p-3.5 rounded-2xl bg-slate-900/70 border transition-all cursor-pointer group flex flex-col justify-between ${
                      isCurrent ? 'border-cyan-500 shadow-[0_0_15px_rgba(34,211,238,0.2)] bg-slate-900' : 'border-white/10 hover:border-cyan-500/40'
                    }`}
                  >
                    <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-slate-950 mb-3 shadow-md">
                      {track.coverArtwork ? (
                        <img src={track.coverArtwork} alt={track.songTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      ) : (
                        <NeutralArtworkPlaceholder iconSize={32} />
                      )}
                      <button type="button" aria-label={`${isCurrent && isPlaying ? 'Pause' : 'Play'} ${track.songTitle}`} onClick={(event) => { event.stopPropagation(); handlePlaySingle(track, yourLatestUploads); }} className={`absolute inset-0 bg-black/50 flex items-center justify-center text-white transition-opacity ${
                        isCurrent && isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}>
                        {isCurrent && isPlaying ? <Pause size={28} /> : <Play size={28} className="fill-white" />}
                      </button>
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-slate-950/80 text-cyan-300 border border-white/10">
                        {track.releaseType || 'Single'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                        <span className="truncate">{track.genre || 'Electronic'}</span>
                        <span>{track.releaseDate || '2026'}</span>
                      </div>
                      <h4 className="text-sm font-bold text-white truncate group-hover:text-cyan-300 transition-colors">
                        {track.songTitle}
                      </h4>
                      <p className="text-xs text-slate-400 truncate font-mono">
                        {track.album || 'Standalone'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 2: MORE OF WHAT YOU LIKE */}
        {/* ------------------------------------------------------------------- */}
        <section aria-labelledby="section-more-like" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Heart size={18} className="text-rose-400" />
                <h2 id="section-more-like" className="text-base sm:text-lg font-black uppercase tracking-wide text-white font-mono">
                  More of What You Like
                </h2>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Personalized music recommendations based on your listening taste and liked records
              </p>
            </div>

            <Link
              to="/library?tab=playlists"
              className="px-3.5 py-1.5 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 hover:text-white border border-purple-500/30 rounded-xl text-xs font-mono font-bold uppercase transition-all flex items-center justify-center gap-1.5 w-max shadow-sm"
            >
              <span>Go to Playlist</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {moreOfWhatYouLike.map((track) => {
              const isCurrent = currentTrack?.id === track.id;
              const isLiked = likedTrackIds.includes(track.id);
              return (
                <div
                  key={`rec-${track.id}`}
                  onClick={() => openTrackPage(track)}
                  onKeyDown={(event) => handleTrackCardKeyDown(event, track)}
                  role="link"
                  tabIndex={0}
                  className={`p-3.5 rounded-2xl bg-slate-900/60 border transition-all cursor-pointer group flex flex-col justify-between ${
                    isCurrent ? 'border-cyan-500 shadow-[0_0_15px_rgba(34,211,238,0.2)] bg-slate-900' : 'border-white/10 hover:border-purple-500/40'
                  }`}
                >
                  <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-slate-950 mb-3 shadow-md">
                    {track.coverArtwork ? (
                      <img src={track.coverArtwork} alt={track.songTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    ) : (
                      <NeutralArtworkPlaceholder iconSize={32} />
                    )}
                    <button type="button" aria-label={`${isCurrent && isPlaying ? 'Pause' : 'Play'} ${track.songTitle}`} onClick={(event) => { event.stopPropagation(); handlePlaySingle(track, moreOfWhatYouLike); }} className={`absolute inset-0 bg-black/50 flex items-center justify-center text-white transition-opacity ${
                      isCurrent && isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}>
                      {isCurrent && isPlaying ? <Pause size={28} /> : <Play size={28} className="fill-white" />}
                    </button>

                    <button
                      onClick={(e) => toggleLike(track.id, e)}
                      aria-label={isLiked ? 'Unlike track' : 'Like track'}
                      className={`absolute top-2 right-2 p-1.5 rounded-lg backdrop-blur-md transition-colors ${
                        isLiked ? 'bg-rose-500 text-white' : 'bg-black/60 text-slate-400 hover:text-rose-400'
                      }`}
                    >
                      <Heart size={14} className={isLiked ? 'fill-white' : ''} />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 uppercase">
                      {track.genre || 'Electronic'}
                    </span>
                    <h4 className="text-sm font-bold text-white truncate group-hover:text-cyan-300 transition-colors">
                      {track.songTitle}
                    </h4>
                    <p className="text-xs text-slate-400 truncate font-mono">
                      {track.album || profile.artistBrand || 'GR Studios'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 3: RECENTLY PLAYED */}
        {/* ------------------------------------------------------------------- */}
        <section aria-labelledby="section-recently-played" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Clock size={18} className="text-cyan-400" />
                <h2 id="section-recently-played" className="text-base sm:text-lg font-black uppercase tracking-wide text-white font-mono">
                  Recently Played
                </h2>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Your authenticated listening history ordered by recent playback
              </p>
            </div>

            <Link
              to="/library?tab=history"
              className="text-xs font-mono text-cyan-400 hover:underline flex items-center gap-1 w-max"
            >
              <span>View Full History ({historyTracks.length})</span> &rarr;
            </Link>
          </div>

          {historyTracks.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900/40 border border-white/10 text-center space-y-3 font-mono">
              <Headphones size={32} className="mx-auto text-slate-500 opacity-60" />
              <h3 className="text-sm font-bold text-white uppercase">No Recent Activity Recorded</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                Play any release in the music portal to start tracking your personal listening history.
              </p>
              {individualTracks.length > 0 && (
                <button
                  onClick={() => handlePlaySingle(individualTracks[0])}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  <Play size={12} className="fill-white" />
                  <span>Play Something Now</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {historyTracks.slice(0, 6).map((track, hIdx) => {
                const isCurrent = currentTrack?.id === track.id;
                return (
                  <div
                    key={`hist-${track.id}-${hIdx}`}
                    onClick={() => openTrackPage(track)}
                    onKeyDown={(event) => handleTrackCardKeyDown(event, track)}
                    role="link"
                    tabIndex={0}
                    className={`p-2.5 rounded-xl bg-slate-900/60 border transition-all cursor-pointer group ${
                      isCurrent ? 'border-cyan-500 bg-slate-900' : 'border-white/10 hover:border-cyan-500/30'
                    }`}
                  >
                    <div className="relative aspect-square rounded-lg overflow-hidden bg-slate-950 mb-2">
                      {track.coverArtwork ? (
                        <img src={track.coverArtwork} alt={track.songTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      ) : (
                        <NeutralArtworkPlaceholder iconSize={24} />
                      )}
                      <button type="button" aria-label={`${isCurrent && isPlaying ? 'Pause' : 'Play'} ${track.songTitle}`} onClick={(event) => { event.stopPropagation(); handlePlaySingle(track, historyTracks); }} className={`absolute inset-0 bg-black/50 flex items-center justify-center text-white transition-opacity ${
                        isCurrent && isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}>
                        {isCurrent && isPlaying ? <Pause size={20} /> : <Play size={20} className="fill-white" />}
                      </button>
                    </div>
                    <h5 className="text-xs font-bold text-white truncate group-hover:text-cyan-300 transition-colors">
                      {track.songTitle}
                    </h5>
                    <p className="text-[10px] text-slate-400 truncate font-mono">
                      {track.genre || 'Electronic'}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 4: MIXED FOR {SIGNED-IN USER} */}
        {/* ------------------------------------------------------------------- */}
        <section aria-labelledby="section-mixed-user" className="space-y-4">
          <div className="border-b border-white/10 pb-3 space-y-0.5">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-cyan-400" />
              <h2 id="section-mixed-user" className="text-base sm:text-lg font-black uppercase tracking-wide text-white font-mono">
                Mixed for {signedInUserName}
              </h2>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Dynamically synthesized audio playlists matching your sound profile
            </p>
          </div>

          {userMixes.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900/40 border border-white/10 text-center space-y-2 font-mono">
              <Disc3 size={32} className="mx-auto text-slate-500 opacity-60" />
              <p className="text-xs text-slate-400">Mixes will generate once more audio tracks are cataloged.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {userMixes.map((mix) => (
                <div
                  key={mix.id}
                  className="p-4 rounded-2xl bg-gradient-to-b from-slate-900/90 to-slate-950 border border-purple-500/20 hover:border-cyan-500/40 transition-all space-y-3 group"
                >
                  <div className="relative aspect-square rounded-xl overflow-hidden bg-slate-950 shadow-lg">
                    {mix.artwork ? (
                      <img src={mix.artwork} alt={mix.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    ) : (
                      <NeutralArtworkPlaceholder iconSize={36} />
                    )}
                    <button
                      onClick={() => playAlbum(mix.tracks)}
                      aria-label={`Play ${mix.title}`}
                      className="absolute bottom-3 right-3 p-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-xl shadow-xl transition-all cursor-pointer group-hover:scale-105"
                    >
                      <Play size={18} className="fill-current" />
                    </button>
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-black/70 text-cyan-300 border border-white/10">
                      {mix.genre}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors">
                      {mix.title}
                    </h4>
                    <p className="text-xs text-slate-400 font-mono">
                      {mix.subtitle}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 5: EVENTS NEAR YOU */}
        {/* ------------------------------------------------------------------- */}
        <section aria-labelledby="section-events" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Calendar size={18} className="text-amber-400" />
                <h2 id="section-events" className="text-base sm:text-lg font-black uppercase tracking-wide text-white font-mono">
                  Events Near You
                </h2>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Verified live performances, streaming sessions, and virtual stage broadcasts
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleDetectLocation}
                disabled={isDetectingLocation}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-white/15 rounded-xl text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <MapPin size={12} className="text-amber-400" />
                <span>{isDetectingLocation ? 'Detecting...' : selectedCity}</span>
              </button>

              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="bg-slate-900 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-amber-400 cursor-pointer"
              >
                <option value="Worldwide / Online">All Worldwide Streams</option>
                <option value="Minneapolis, MN">Minneapolis / Midwest</option>
                <option value="Chicago, IL">Chicago</option>
              </select>
            </div>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900/40 border border-white/10 text-center space-y-3 font-mono">
              <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center mx-auto">
                <Calendar size={22} />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  No Events Nearby Yet
                </h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  There are no upcoming events available right now. Check back as new events are added.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredEvents.map((event) => {
                const isRsvpd = rsvpEvents.includes(event.id);
                return (
                  <div
                    key={event.id}
                    className="p-5 rounded-2xl bg-slate-900/60 border border-white/10 hover:border-amber-500/30 transition-all flex flex-col justify-between space-y-4 font-mono"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          {event.type}
                        </span>
                        <span className="text-xs text-slate-400 flex items-center gap-1">
                          <MapPin size={12} className="text-cyan-400" /> {event.city}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-white tracking-tight">
                        {event.title}
                      </h3>

                      <div className="text-xs text-slate-300 space-y-0.5">
                        <p className="text-slate-400">Featuring: <span className="text-white font-bold">{event.artist}</span></p>
                        <p className="text-slate-400">Venue: <span className="text-cyan-400">{event.venue}</span></p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                      <div className="text-slate-300">
                        <span className="text-white font-bold block">{event.date}</span>
                        <span className="text-[10px] text-slate-400">{event.time}</span>
                      </div>

                      <button
                        onClick={() => {
                          setRsvpEvents(prev => 
                            prev.includes(event.id) ? prev.filter(i => i !== event.id) : [...prev, event.id]
                          );
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer flex items-center gap-1.5 ${
                          isRsvpd
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md'
                        }`}
                      >
                        {isRsvpd ? (
                          <>
                            <Check size={14} /> RSVP Confirmed
                          </>
                        ) : (
                          <>
                            <Calendar size={14} /> RSVP Access
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 6: TRENDING BY GENRE */}
        {/* ------------------------------------------------------------------- */}
        <section aria-labelledby="section-trending-genre" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Flame size={18} className="text-orange-400" />
                <h2 id="section-trending-genre" className="text-base sm:text-lg font-black uppercase tracking-wide text-white font-mono">
                  Trending by Genre
                </h2>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Top streams and listener favorites categorized by authentic musical genre
              </p>
            </div>

            {/* In-section genre selector */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1">
              {availableGenres.map((genre) => (
                <button
                  key={genre}
                  onClick={() => setActiveTrendingGenre(genre)}
                  className={`px-3 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer whitespace-nowrap ${
                    activeTrendingGenre === genre
                      ? 'bg-orange-500 text-slate-950 font-bold shadow-md shadow-orange-500/20'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {trendingTracks.map((track) => {
              const isCurrent = currentTrack?.id === track.id;
              return (
                <div
                  key={`trending-${track.id}`}
                  onClick={() => openTrackPage(track)}
                  onKeyDown={(event) => handleTrackCardKeyDown(event, track)}
                  role="link"
                  tabIndex={0}
                  className={`p-3.5 rounded-2xl bg-slate-900/60 border transition-all cursor-pointer group flex flex-col justify-between ${
                    isCurrent ? 'border-cyan-500 shadow-[0_0_15px_rgba(34,211,238,0.2)] bg-slate-900' : 'border-white/10 hover:border-orange-500/40'
                  }`}
                >
                  <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-slate-950 mb-3 shadow-md">
                    {track.coverArtwork ? (
                      <img src={track.coverArtwork} alt={track.songTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    ) : (
                      <NeutralArtworkPlaceholder iconSize={32} />
                    )}
                    <button type="button" aria-label={`${isCurrent && isPlaying ? 'Pause' : 'Play'} ${track.songTitle}`} onClick={(event) => { event.stopPropagation(); handlePlaySingle(track, trendingTracks); }} className={`absolute inset-0 bg-black/50 flex items-center justify-center text-white transition-opacity ${
                      isCurrent && isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}>
                      {isCurrent && isPlaying ? <Pause size={28} /> : <Play size={28} className="fill-white" />}
                    </button>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-orange-500/20 text-orange-300 uppercase">
                      {track.genre || 'Electronic'}
                    </span>
                    <h4 className="text-sm font-bold text-white truncate group-hover:text-cyan-300 transition-colors">
                      {track.songTitle}
                    </h4>
                    <p className="text-xs text-slate-400 truncate font-mono">
                      {track.album || profile.artistBrand || 'GR Studios'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 7: MADE FOR YOU */}
        {/* ------------------------------------------------------------------- */}
        <section aria-labelledby="section-made-for-you" className="space-y-4">
          <div className="border-b border-white/10 pb-3 space-y-0.5">
            <div className="flex items-center gap-2">
              <Compass size={18} className="text-emerald-400" />
              <h2 id="section-made-for-you" className="text-base sm:text-lg font-black uppercase tracking-wide text-white font-mono">
                Made for You
              </h2>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Curated selection aligned with your preferences, excluding recently played duplicates
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {madeForYouTracks.map((track) => {
              const isCurrent = currentTrack?.id === track.id;
              return (
                <div
                  key={`mfy-${track.id}`}
                  onClick={() => openTrackPage(track)}
                  onKeyDown={(event) => handleTrackCardKeyDown(event, track)}
                  role="link"
                  tabIndex={0}
                  className={`p-3.5 rounded-2xl bg-slate-900/60 border transition-all cursor-pointer group flex flex-col justify-between ${
                    isCurrent ? 'border-cyan-500 shadow-[0_0_15px_rgba(34,211,238,0.2)] bg-slate-900' : 'border-white/10 hover:border-emerald-500/40'
                  }`}
                >
                  <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-slate-950 mb-3 shadow-md">
                    {track.coverArtwork ? (
                      <img src={track.coverArtwork} alt={track.songTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    ) : (
                      <NeutralArtworkPlaceholder iconSize={32} />
                    )}
                    <button type="button" aria-label={`${isCurrent && isPlaying ? 'Pause' : 'Play'} ${track.songTitle}`} onClick={(event) => { event.stopPropagation(); handlePlaySingle(track, madeForYouTracks); }} className={`absolute inset-0 bg-black/50 flex items-center justify-center text-white transition-opacity ${
                      isCurrent && isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}>
                      {isCurrent && isPlaying ? <Pause size={28} /> : <Play size={28} className="fill-white" />}
                    </button>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 uppercase">
                      {track.genre || 'Electronic'}
                    </span>
                    <h4 className="text-sm font-bold text-white truncate group-hover:text-cyan-300 transition-colors">
                      {track.songTitle}
                    </h4>
                    <p className="text-xs text-slate-400 truncate font-mono">
                      {track.album || profile.artistBrand || 'GR Studios'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 8: ALBUMS FOR YOU */}
        {/* ------------------------------------------------------------------- */}
        <section aria-labelledby="section-albums-for-you" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Disc size={18} className="text-purple-400" />
                <h2 id="section-albums-for-you" className="text-base sm:text-lg font-black uppercase tracking-wide text-white font-mono">
                  Albums for You
                </h2>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Full-length LPs, EPs, and concept records (click an album to open its detail page)
              </p>
            </div>

            <Link
              to="/library?tab=albums"
              className="text-xs font-mono text-cyan-400 hover:underline flex items-center gap-1 w-max"
            >
              <span>Explore All Albums ({albumContainers.length})</span> &rarr;
            </Link>
          </div>

          {albumContainers.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900/40 border border-white/10 text-center space-y-2 font-mono">
              <Disc size={32} className="mx-auto text-slate-500 opacity-60" />
              <p className="text-xs text-slate-400">No album records registered yet in the music portal.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {albumContainers.map((album) => {
                const trackCount = album.tracks?.length || 0;
                return (
                  <div
                    key={`alb-${album.id}`}
                    onClick={() => navigate(`/albums/${slugifyWithId(album.songTitle || '', album.id)}`)}
                    role="link"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        navigate(`/albums/${slugifyWithId(album.songTitle || '', album.id)}`);
                      }
                    }}
                    className="p-5 rounded-2xl bg-slate-900/70 border border-purple-500/20 hover:border-purple-500/50 transition-all cursor-pointer group flex flex-col justify-between space-y-4 shadow-xl"
                  >
                    <div className="flex gap-4 items-start">
                      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-slate-950 shrink-0 border border-white/10 shadow-md relative">
                        {album.coverArtwork ? (
                          <img src={album.coverArtwork} alt={album.songTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        ) : (
                          <NeutralArtworkPlaceholder iconSize={32} />
                        )}
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[8px] font-mono font-bold bg-black/80 text-purple-300">
                          {album.releaseType || 'Album'}
                        </span>
                      </div>

                      <div className="min-w-0 space-y-1">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold uppercase">
                          {album.genre || 'LP Project'}
                        </span>
                        <h4 className="text-base font-black text-white truncate group-hover:text-purple-300 transition-colors">
                          {album.songTitle}
                        </h4>
                        <p className="text-xs text-slate-400 font-mono">
                          {album.releaseDate || '2026'} • {trackCount > 0 ? `${trackCount} tracks` : 'Full Album'}
                        </p>
                        <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                          {album.description || 'Master studio album produced under GR Studios AI.'}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                      <span className="text-[10px] font-mono text-cyan-400 font-bold uppercase flex items-center gap-1">
                        <ListMusic size={12} /> View Album Details
                      </span>
                      <span className="px-3 py-1 bg-white/5 group-hover:bg-purple-500 group-hover:text-slate-950 text-white rounded-lg text-xs font-mono font-bold transition-all">
                        Open &rarr;
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 9: DISCOVER WITH STATIONS */}
        {/* ------------------------------------------------------------------- */}
        <section aria-labelledby="section-stations" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Radio size={18} className="text-cyan-400" />
                <h2 id="section-stations" className="text-base sm:text-lg font-black uppercase tracking-wide text-white font-mono">
                  Discover with Stations
                </h2>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Continuous dynamic broadcast stations with automatic track rotation and smart shuffle
              </p>
            </div>

            <Link
              to="/library?tab=stations"
              className="text-xs font-mono text-cyan-400 hover:underline flex items-center gap-1 w-max"
            >
              <span>View All Stations</span> &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {stations.map((station) => (
              <div
                key={station.id}
                className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 hover:border-cyan-500/40 transition-all flex flex-col justify-between space-y-4 group"
              >
                <div className="space-y-3">
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-950 shadow-md">
                    {station.artwork ? (
                      <img src={station.artwork} alt={station.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-900">
                        <Radio size={36} className="text-cyan-400 opacity-60" />
                      </div>
                    )}
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-black/80 text-cyan-300 border border-white/10">
                      {station.badge}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors">
                      {station.name}
                    </h4>
                    <p className="text-xs text-slate-400 font-mono leading-relaxed mt-1">
                      {station.description}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-400">{station.tracks.length} tracks in loop</span>
                  <button
                    onClick={() => handleStartStation(station)}
                    className="px-3 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg uppercase flex items-center gap-1.5 transition-colors cursor-pointer shadow-md"
                  >
                    <Play size={12} className="fill-current" />
                    <span>Tune In</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 10: CURATED BY {PLATFORM} */}
        {/* ------------------------------------------------------------------- */}
        <section aria-labelledby="section-curated" className="space-y-4">
          <div className="border-b border-white/10 pb-3 space-y-0.5">
            <div className="flex items-center gap-2">
              <Shield size={18} className="text-purple-400" />
              <h2 id="section-curated" className="text-base sm:text-lg font-black uppercase tracking-wide text-white font-mono">
                Curated by {platformName}
              </h2>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Official editorial playlists, studio master stems, and platform showcase anthologies
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {curatedCollections.map((col) => (
              <div
                key={col.id}
                className="p-5 rounded-2xl bg-gradient-to-b from-slate-900/90 to-purple-950/20 border border-purple-500/30 hover:border-cyan-400/50 transition-all flex flex-col justify-between space-y-4 shadow-xl group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      {col.badge}
                    </span>
                    <span className="text-xs font-mono text-cyan-400">{col.tracks.length} master tracks</span>
                  </div>

                  <h3 className="text-base font-black text-white tracking-tight group-hover:text-cyan-300 transition-colors">
                    {col.title}
                  </h3>

                  <p className="text-xs text-slate-300 font-mono leading-relaxed">
                    {col.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400">
                    By {col.curator}
                  </span>
                  <button
                    onClick={() => playAlbum(col.tracks)}
                    className="px-3.5 py-1.5 bg-gradient-to-r from-purple-600 to-cyan-500 hover:opacity-90 text-white text-xs font-mono font-bold uppercase rounded-xl flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                  >
                    <Play size={12} className="fill-white" />
                    <span>Play Collection</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 11: NEW CREW, SUGGESTED FOR YOU */}
        {/* ------------------------------------------------------------------- */}
        <section aria-labelledby="section-new-crew" className="space-y-4">
          <div className="border-b border-white/10 pb-3 space-y-0.5">
            <div className="flex items-center gap-2">
              <Users size={18} className="text-cyan-400" />
              <h2 id="section-new-crew" className="text-base sm:text-lg font-black uppercase tracking-wide text-white font-mono">
                New Crew, Suggested for You
              </h2>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Recommended recording artists, music producers, and verified sound creators to follow
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Primary Resident Artist Profile */}
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-cyan-500/30 hover:border-cyan-400 transition-all flex flex-col justify-between space-y-3 font-mono shadow-lg">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-800 shrink-0 border border-cyan-400/40">
                  {profile.photoUrl ? (
                    <img src={profile.photoUrl} alt="ZPHRIS" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-purple-950 text-cyan-400 font-black text-sm">
                      Z
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <h4 className="text-xs font-bold text-white truncate">
                      {profile.artistName || 'ZPHRIS (Zephyris)'}
                    </h4>
                    <span className="p-0.5 bg-cyan-500/20 text-cyan-400 rounded" title="Verified Founder">
                      <Shield size={10} />
                    </span>
                  </div>
                  <span className="text-[10px] text-cyan-400">@zphris • Founder</span>
                </div>
              </div>

              <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                {profile.shortDescription || 'Resident music composer and audio architect at GR Studios AI.'}
              </p>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                <Link
                  to="/music/artist"
                  className="text-[11px] text-cyan-400 hover:underline"
                >
                  View Profile
                </Link>
                <button
                  onClick={(e) => toggleFollow('zephyris-primary', e)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition-all cursor-pointer ${
                    followedIds.includes('zephyris-primary')
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  {followedIds.includes('zephyris-primary') ? 'Following' : '+ Follow'}
                </button>
              </div>
            </div>

            {/* Other Community & Creator Profiles */}
            {suggestedProfiles.map((crew) => {
              const isFollowing = followedIds.includes(crew.uid);
              return (
                <div
                  key={crew.uid}
                  className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 hover:border-cyan-500/30 transition-all flex flex-col justify-between space-y-3 font-mono shadow-md"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-800 shrink-0 border border-white/10">
                      {crew.photoURL ? (
                        <img src={crew.photoURL} alt={crew.displayName} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-400 font-bold text-xs">
                          {crew.displayName.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-white truncate">
                        {crew.displayName}
                      </h4>
                      <span className="text-[10px] text-slate-400">{crew.username}</span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                    {crew.bio}
                  </p>

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                    <Link
                      to={`/profile/${crew.uid}`}
                      className="text-[11px] text-slate-300 hover:text-white hover:underline"
                    >
                      View Profile
                    </Link>
                    <button
                      onClick={(e) => toggleFollow(crew.uid, e)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition-all cursor-pointer ${
                        isFollowing
                          ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                          : 'bg-white/10 hover:bg-white/20 text-white'
                      }`}
                    >
                      {isFollowing ? 'Following' : '+ Follow'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

      </div>

      {/* ------------------------------------------------------------------- */}
      {/* ALBUM DETAIL MODAL FOR SECTION 8 */}
      {/* ------------------------------------------------------------------- */}
      {activeAlbumModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-slate-900 border border-purple-500/30 rounded-2xl shadow-2xl overflow-hidden font-mono text-white animate-in fade-in duration-200 my-auto">
            <div className="flex items-center justify-between p-4 border-b border-white/10 bg-black/40">
              <div className="flex items-center gap-2">
                <Disc size={18} className="text-purple-400" />
                <span className="text-xs font-bold uppercase text-slate-300">Album Presentation</span>
              </div>
              <button
                onClick={() => setActiveAlbumModal(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                aria-label="Close Album Detail"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
              <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start text-center sm:text-left">
                <div className="w-36 h-36 rounded-xl overflow-hidden bg-slate-950 shrink-0 border border-white/10 shadow-lg">
                  {activeAlbumModal.coverArtwork ? (
                    <img src={activeAlbumModal.coverArtwork} alt={activeAlbumModal.songTitle} className="w-full h-full object-cover" />
                  ) : (
                    <NeutralArtworkPlaceholder iconSize={40} />
                  )}
                </div>

                <div className="space-y-2 flex-1">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] bg-purple-500/20 text-purple-300 uppercase font-bold border border-purple-500/30">
                      {activeAlbumModal.genre || 'Album'}
                    </span>
                    <span className="text-xs text-slate-400">
                      {activeAlbumModal.releaseDate || '2026'}
                    </span>
                  </div>

                  <h3 className="text-xl font-black text-white">
                    {activeAlbumModal.songTitle}
                  </h3>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {activeAlbumModal.description || 'Full-length album project release from GR Studios AI.'}
                  </p>

                  <div className="pt-2 flex flex-wrap gap-2 justify-center sm:justify-start">
                    <button
                      onClick={() => {
                        const albumTracks = activeAlbumModal.tracks && activeAlbumModal.tracks.length > 0 
                          ? activeAlbumModal.tracks.map((t: any, idx: number) => ({
                              ...t,
                              id: t.id || `alb-tr-${idx}-${activeAlbumModal.id}`,
                              songTitle: t.title || t.songTitle || `Track ${idx + 1}`,
                              album: activeAlbumModal.songTitle,
                              coverArtwork: t.coverArtwork || activeAlbumModal.coverArtwork,
                              genre: t.genre || activeAlbumModal.genre,
                              releaseType: 'Album',
                              published: true,
                            }))
                          : [activeAlbumModal];
                        playAlbum(albumTracks);
                        setActiveAlbumModal(null);
                      }}
                      className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 transition-colors cursor-pointer shadow-lg"
                    >
                      <Play size={14} className="fill-current" />
                      <span>Play Entire Album</span>
                    </button>

                    <Link
                      to="/library?tab=albums"
                      onClick={() => setActiveAlbumModal(null)}
                      className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white font-bold rounded-xl text-xs uppercase transition-colors"
                    >
                      View in Library
                    </Link>
                  </div>
                </div>
              </div>

              {/* Tracklist if available */}
              {activeAlbumModal.tracks && activeAlbumModal.tracks.length > 0 && (
                <div className="space-y-2 pt-2">
                  <h4 className="text-xs font-bold uppercase text-slate-400 border-b border-white/10 pb-1">
                    Track Listing ({activeAlbumModal.tracks.length} tracks)
                  </h4>
                  <div className="divide-y divide-white/5 bg-slate-950/60 rounded-xl border border-white/5 overflow-hidden text-xs">
                    {activeAlbumModal.tracks.map((tr: any, idx: number) => (
                      <div key={tr.id || idx} className="p-3 flex items-center justify-between hover:bg-white/5 transition-colors">
                        <div className="flex items-center gap-3">
                          <span className="text-slate-500 font-bold w-4">{idx + 1}</span>
                          <span className="text-white font-bold">{tr.title || tr.songTitle || `Track ${idx + 1}`}</span>
                        </div>
                        <span className="text-slate-400 text-[11px]">{tr.genre || activeAlbumModal.genre}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
