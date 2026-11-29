import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useUserProfile } from '../contexts/UserProfileContext';
import { useSavedTracks } from '../lib/useSavedTracks';
import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, 
  Pause, 
  Heart, 
  ListMusic, 
  Disc3, 
  Radio, 
  Users, 
  ShoppingBag, 
  History, 
  Search, 
  Filter, 
  Trash2, 
  ExternalLink, 
  Check, 
  Plus, 
  Music2, 
  UserPlus, 
  UserCheck,
  ChevronDown
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useArtist } from '../contexts/ArtistContext';
import { useMusicPlayer } from '../contexts/MusicPlayerContext';
import { MusicRelease } from '../types/artist';
import { Link, useNavigate } from 'react-router-dom';
import { NeutralArtworkPlaceholder } from '../components/music/NeutralArtworkPlaceholder';
import { extractAlbumContainers, isAlbumContainerRecord } from '../lib/catalogUtils';
import { slugifyWithId } from '../lib/slugUtils';

type LibraryTab = 'overview' | 'likes' | 'playlists' | 'albums' | 'stations' | 'following' | 'collection' | 'history';

interface PlaylistEntity {
  id: string;
  title: string;
  description: string;
  coverUrl: string;
  creator: string;
  tracks: MusicRelease[];
  isCreatedByMe: boolean;
  isLiked: boolean;
}

interface StationEntity {
  id: string;
  name: string;
  genre: string;
  coverUrl: string;
  trackCount: number;
}

interface FollowingEntity {
  id: string;
  name: string;
  handle: string;
  avatarUrl: string;
  followerCount: string;
  verified: boolean;
}

export default function LibraryPage() {
  const { user } = useAuth();
  const { profiles } = useUserProfile();
  const { catalog, profile } = useArtist();
  const { currentTrack, isPlaying, playTrack, playAlbum, togglePlay } = useMusicPlayer();
  const navigate = useNavigate();

  // Active tab state from URL search params or default to 'overview'
  const [activeTab, setActiveTab] = useState<LibraryTab>(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab') as LibraryTab;
    if (['overview', 'likes', 'playlists', 'albums', 'stations', 'following', 'collection', 'history'].includes(tab)) {
      return tab;
    }
    return 'overview';
  });

  // Filter states
  const [playlistFilter, setPlaylistFilter] = useState<'all' | 'created' | 'liked'>('all');
  const [albumFilter, setAlbumFilter] = useState<'all' | 'created' | 'liked'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Local storage state for User Library actions (Strict Zero Fake Data Policy: default to [] and clear stale mock cache)
  const { likedTrackIds, toggleLikeTrack: toggleSavedTrack } = useSavedTracks(catalog);

  const [followedArtistIds, setFollowedArtistIds] = useState<string[]>(() => {
    try {
      const cached = localStorage.getItem(`grstudios_user_following:${user?.uid || 'anonymous'}`);
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const [playlists, setPlaylists] = useState<PlaylistEntity[]>(() => {
    try {
      const cached = localStorage.getItem(`grstudios_user_playlists:${user?.uid || 'anonymous'}`);
      if (cached) return JSON.parse(cached);
    } catch {}
    return [];
  });

  useEffect(() => {
    setPlaylists([]); setFollowedArtistIds([]);
  }, [user?.uid]);

  useEffect(() => {
    setPlaylists([]); setFollowedArtistIds([]);
    if (!user) return;
    const a=onSnapshot(query(collection(db,'playlists'),where('ownerUid','==',user.uid)),snapshot=>setPlaylists(snapshot.docs.map(d=>{const p=d.data();return {id:d.id,title:p.title||p.name||'Playlist',description:p.description||'',coverUrl:p.coverArtwork||p.imageUrl||'',creator:p.artistName||'',tracks:p.tracks||[],isCreatedByMe:true,isLiked:false};})),console.error);
    const b=onSnapshot(query(collection(db,'follows'),where('actorUid','==',user.uid)),snapshot=>setFollowedArtistIds(snapshot.docs.map(d=>d.data().targetUid)),console.error);
    return()=>{a();b()};
  }, [user?.uid]);

  const [historyTracks, setHistoryTracks] = useState<MusicRelease[]>([]);
  const historyKey = `grstudios_user_history:${user?.uid || 'anonymous'}`;

  useEffect(() => {
    try {
      const cached = localStorage.getItem(historyKey);
      setHistoryTracks(cached ? JSON.parse(cached) : []);
    } catch {
      setHistoryTracks([]);
    }
    const syncHistory = (event: Event) => {
      const tracks = (event as CustomEvent<{ tracks?: MusicRelease[] }>).detail?.tracks;
      if (Array.isArray(tracks)) setHistoryTracks(tracks);
    };
    window.addEventListener('grstudios_history_updated', syncHistory);
    return () => window.removeEventListener('grstudios_history_updated', syncHistory);
  }, [historyKey]);

  const toggleLikeTrack = (trackId: string) => toggleSavedTrack(trackId);

  const clearHistory = () => {
    setHistoryTracks([]);
  };

  const playEntireAlbum = (albumTarget: string | MusicRelease) => {
    if (typeof albumTarget !== 'string' && albumTarget.tracks && albumTarget.tracks.length > 0) {
      const mappedTracks: MusicRelease[] = albumTarget.tracks.map((t: any, idx: number) => ({
        ...t,
        id: t.id || `atrack-${idx}-${albumTarget.id}`,
        songTitle: t.title || t.songTitle || `Track ${idx + 1}`,
        album: albumTarget.songTitle || albumTarget.album,
        coverArtwork: t.coverArtwork || albumTarget.coverArtwork || '',
        releaseType: albumTarget.releaseType || 'Album',
        genre: t.genre || albumTarget.genre,
        published: true,
        releaseDate: albumTarget.releaseDate
      }));
      playAlbum(mappedTracks);
      return;
    }
    const albumName = typeof albumTarget === 'string' ? albumTarget : (albumTarget.album || albumTarget.songTitle);
    const container = catalog.find(c => isAlbumContainerRecord(c) && (c.songTitle === albumName || c.album === albumName));
    if (container && container.tracks && container.tracks.length > 0) {
      const mappedTracks: MusicRelease[] = container.tracks.map((t: any, idx: number) => ({
        ...t,
        id: t.id || `atrack-${idx}-${container.id}`,
        songTitle: t.title || t.songTitle || `Track ${idx + 1}`,
        album: container.songTitle || albumName,
        coverArtwork: t.coverArtwork || container.coverArtwork || '',
        releaseType: container.releaseType || 'Album',
        genre: t.genre || container.genre,
        published: true,
        releaseDate: container.releaseDate
      }));
      playAlbum(mappedTracks);
    } else {
      const tracks = catalog.filter(t => t.album === albumName && t.published !== false && !isAlbumContainerRecord(t));
      if (tracks.length > 0) {
        playAlbum(tracks);
      }
    }
  };

  // Filtered tracks for Likes (Only tracks actually liked by user)
  const likedTracks = useMemo(() => {
    return catalog.filter(t => (likedTrackIds.includes(t.id) || likedTrackIds.includes(t.songTitle)) && !isAlbumContainerRecord(t));
  }, [catalog, likedTrackIds]);

  // Filtered albums (Parent Album container records in catalog)
  const albumsList = useMemo(() => {
    const containers = extractAlbumContainers(catalog);
    if (containers.length > 0) {
      return containers;
    }
    const map = new Map<string, MusicRelease>();
    catalog.forEach(item => {
      if (item.album && item.album !== 'Single' && item.album !== 'Standalone' && !map.has(item.album)) {
        map.set(item.album, item);
      }
    });
    return Array.from(map.values());
  }, [catalog]);

  const filteredAlbums = useMemo(() => {
    return albumsList;
  }, [albumsList]);

  // Filtered playlists
  const filteredPlaylists = useMemo(() => {
    if (playlistFilter === 'created') {
      return playlists.filter(p => p.isCreatedByMe);
    }
    if (playlistFilter === 'liked') {
      return playlists.filter(p => p.isLiked);
    }
    return playlists;
  }, [playlists, playlistFilter]);

  // Stations (Strict Zero Fake Data: empty until user activity exists)
  const stationsList: StationEntity[] = [];

  // Following list (Strict Zero Fake Data)
  const followingList: FollowingEntity[] = followedArtistIds.map(id=>({id,name:profiles[id]?.displayName||'Member',handle:profiles[id]?.username||'',avatarUrl:profiles[id]?.photoURL||'',followerCount:'',verified:profiles[id]?.badge==='artist'||profiles[id]?.badge==='artist_vip'}));

  const filteredFollowing = useMemo(() => {
    if (!searchQuery.trim()) return followingList;
    const q = searchQuery.toLowerCase();
    return followingList.filter(f => f.name.toLowerCase().includes(q) || f.handle.toLowerCase().includes(q));
  }, [followingList, searchQuery]);

  const tabs: { id: LibraryTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'likes', label: 'Likes' },
    { id: 'playlists', label: 'Playlists' },
    { id: 'albums', label: 'Albums' },
    { id: 'stations', label: 'Stations' },
    { id: 'following', label: 'Following' },
    { id: 'collection', label: 'Collection' },
    { id: 'history', label: 'History' },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pt-16 pb-28">
      {/* Library Subnavigation Header Tabs */}
      <div className="bg-slate-950/90 border-b border-white/10 sticky top-12 z-30 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <nav className="flex items-center space-x-1 sm:space-x-4 overflow-x-auto scrollbar-none py-3" aria-label="Library subnavigation">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    const url = new URL(window.location.href);
                    url.searchParams.set('tab', tab.id);
                    window.history.pushState({}, '', url.toString());
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer relative ${
                    isActive
                      ? 'text-white font-bold bg-white/10 border border-white/15 shadow-[0_0_15px_rgba(34,211,238,0.2)]'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-cyan-400 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* 1. OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-12">
            {/* Recently Played Section */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-mono uppercase tracking-wider text-slate-300 font-bold">Recently played</h3>
                <button onClick={() => setActiveTab('history')} className="text-xs font-mono text-cyan-400 hover:underline cursor-pointer">
                  See all &rarr;
                </button>
              </div>
              {historyTracks.length === 0 ? (
                <div className="p-8 bg-slate-900/40 border border-white/10 rounded-2xl text-center text-slate-400 text-xs font-mono">
                  No listening history recorded yet. Play tracks to see them here.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {historyTracks.map((track, idx) => (
                    <div
                      key={`recent-${track.id || idx}`}
                      onClick={() => navigate(`/tracks/${slugifyWithId(track.songTitle || '', track.id)}`)}
                      role="link"
                      tabIndex={0}
                      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate(`/tracks/${slugifyWithId(track.songTitle || '', track.id)}`); } }}
                      className="group bg-slate-900/60 border border-white/10 rounded-xl p-3 hover:border-cyan-400/40 transition-all cursor-pointer flex flex-col justify-between"
                    >
                      <div className="aspect-square rounded-lg overflow-hidden bg-slate-800 relative mb-3 shadow-md">
                        {track.coverArtwork ? (
                          <img
                            src={track.coverArtwork}
                            alt={track.songTitle}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                          />
                        ) : (
                          <NeutralArtworkPlaceholder iconSize={24} />
                        )}
                        <button type="button" aria-label={`Play ${track.songTitle}`} onClick={event => { event.stopPropagation(); playTrack(track); }} className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="w-10 h-10 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center shadow-lg">
                            <Play size={18} className="fill-current ml-0.5" />
                          </span>
                        </button>
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-white truncate mb-0.5">{track.songTitle}</h4>
                        <p className="text-[10px] font-mono text-cyan-400 truncate">{track.album || 'ZPHRIS'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Likes Section */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-mono uppercase tracking-wider text-slate-300 font-bold">Likes</h3>
                <button onClick={() => setActiveTab('likes')} className="text-xs font-mono text-cyan-400 hover:underline cursor-pointer">
                  See all ({likedTracks.length}) &rarr;
                </button>
              </div>
              {likedTracks.length === 0 ? (
                <div className="p-8 bg-slate-900/40 border border-white/10 rounded-2xl text-center text-slate-400 text-xs font-mono">
                  You have no likes yet — explore music and heart tracks to save them here.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {likedTracks.slice(0, 6).map((track, idx) => (
                    <div
                      key={`like-ov-${track.id || idx}`}
                      onClick={() => navigate(`/tracks/${slugifyWithId(track.songTitle || '', track.id)}`)}
                      role="link"
                      tabIndex={0}
                      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate(`/tracks/${slugifyWithId(track.songTitle || '', track.id)}`); } }}
                      className="group bg-slate-900/60 border border-white/10 rounded-xl p-3 hover:border-cyan-400/40 transition-all cursor-pointer flex flex-col justify-between"
                    >
                      <div className="aspect-square rounded-lg overflow-hidden bg-slate-800 relative mb-3">
                        {track.coverArtwork ? (
                          <img src={track.coverArtwork} alt={track.songTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        ) : (
                          <NeutralArtworkPlaceholder iconSize={24} />
                        )}
                        <button type="button" aria-label={`Play ${track.songTitle}`} onClick={event => { event.stopPropagation(); playTrack(track); }} className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="w-10 h-10 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center">
                            <Play size={18} className="fill-current ml-0.5" />
                          </span>
                        </button>
                      </div>
                      <h4 className="text-xs font-bold text-white truncate">{track.songTitle}</h4>
                      <p className="text-[10px] font-mono text-cyan-400 truncate">ZPHRIS</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Playlists Section */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-mono uppercase tracking-wider text-slate-300 font-bold">Playlists</h3>
                <button onClick={() => setActiveTab('playlists')} className="text-xs font-mono text-cyan-400 hover:underline cursor-pointer">
                  See all &rarr;
                </button>
              </div>
              {playlists.length === 0 ? (
                <div className="p-8 bg-slate-900/40 border border-white/10 rounded-2xl text-center text-slate-400 text-xs font-mono">
                  No playlists in your library yet.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {playlists.map((pl) => (
                    <div
                      key={`pl-ov-${pl.id}`}
                      onClick={() => pl.tracks.length > 0 && playAlbum(pl.tracks)}
                      className="group bg-slate-900/60 border border-white/10 rounded-xl p-3 hover:border-cyan-400/40 transition-all cursor-pointer"
                    >
                      <div className="aspect-square rounded-lg overflow-hidden bg-slate-800 relative mb-3">
                        {pl.coverUrl ? (
                          <img src={pl.coverUrl} alt={pl.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        ) : (
                          <NeutralArtworkPlaceholder iconSize={24} />
                        )}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <div className="w-10 h-10 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center">
                            <Play size={18} className="fill-current ml-0.5" />
                          </div>
                        </div>
                      </div>
                      <h4 className="text-xs font-bold text-white truncate">{pl.title}</h4>
                      <p className="text-[10px] font-mono text-slate-400 truncate">{pl.creator}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Albums Section */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-mono uppercase tracking-wider text-slate-300 font-bold">Albums</h3>
                <button onClick={() => setActiveTab('albums')} className="text-xs font-mono text-cyan-400 hover:underline cursor-pointer">
                  See all &rarr;
                </button>
              </div>
              {albumsList.length === 0 ? (
                <div className="p-8 bg-slate-900/40 border border-white/10 rounded-2xl text-center text-slate-400 text-xs font-mono">
                  No saved albums in your library.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {albumsList.slice(0, 6).map((album, idx) => (
                    <div
                      key={`alb-ov-${album.id || idx}`}
                      onClick={() => navigate(`/albums/${slugifyWithId(album.songTitle || album.album || '', album.id)}`)}
                      role="link"
                      tabIndex={0}
                      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate(`/albums/${slugifyWithId(album.songTitle || album.album || '', album.id)}`); } }}
                      className="group bg-slate-900/60 border border-white/10 rounded-xl p-3 hover:border-cyan-400/40 transition-all cursor-pointer"
                    >
                      <div className="aspect-square rounded-lg overflow-hidden bg-slate-800 relative mb-3">
                        {album.coverArtwork ? (
                          <img src={album.coverArtwork} alt={album.album} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        ) : (
                          <NeutralArtworkPlaceholder iconSize={24} />
                        )}
                        <button type="button" aria-label={`Play ${album.songTitle || album.album || 'album'}`} onClick={event => { event.stopPropagation(); playEntireAlbum(album); }} className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="w-10 h-10 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center">
                            <Play size={18} className="fill-current ml-0.5" />
                          </span>
                        </button>
                      </div>
                      <h4 className="text-xs font-bold text-white truncate">{album.album}</h4>
                      <p className="text-[10px] font-mono text-cyan-400 truncate">ZPHRIS • {album.releaseDate?.substring(0, 4) || '2026'}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Following Section */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-mono uppercase tracking-wider text-slate-300 font-bold">Following</h3>
                <button onClick={() => setActiveTab('following')} className="text-xs font-mono text-cyan-400 hover:underline cursor-pointer">
                  See all &rarr;
                </button>
              </div>
              {followingList.length === 0 ? (
                <div className="p-8 bg-slate-900/40 border border-white/10 rounded-2xl text-center text-slate-400 text-xs font-mono">
                  You are not following any artists yet.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                  {followingList.map((artist) => (
                    <div key={`fol-ov-${artist.id}`} className="bg-slate-900/60 border border-white/10 rounded-2xl p-4 text-center flex flex-col items-center">
                      <img src={artist.avatarUrl || profile.photoUrl || ''} alt={artist.name} className="w-20 h-20 rounded-full object-cover border-2 border-cyan-400/30 mb-3 shadow-lg" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                      {!artist.avatarUrl && !profile.photoUrl && <div className="w-20 h-20 rounded-full bg-slate-800 flex items-center justify-center mb-3"><Users size={32} className="text-slate-600" /></div>}
                      <h4 className="text-xs font-bold text-white truncate w-full flex items-center justify-center gap-1">
                        {artist.name}
                        {artist.verified && <Check size={12} className="text-cyan-400" />}
                      </h4>
                      <p className="text-[10px] font-mono text-slate-400 mb-3">{artist.followerCount}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. LIKES TAB */}
        {activeTab === 'likes' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-black uppercase text-white font-mono tracking-tight">Liked Tracks</h2>
                <p className="text-xs font-mono text-slate-400">{likedTracks.length} liked tracks in your library</p>
              </div>
              {likedTracks.length > 0 && (
                <button
                  onClick={() => playAlbum(likedTracks)}
                  className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-purple-600 text-slate-950 rounded-xl font-mono text-xs font-bold flex items-center gap-2 shadow-lg hover:scale-105 transition-all cursor-pointer"
                >
                  <Play size={14} className="fill-current" />
                  <span>Play All Likes</span>
                </button>
              )}
            </div>

            {likedTracks.length === 0 ? (
              <div className="py-20 text-center text-slate-400 font-mono text-sm">
                <Heart size={36} className="mx-auto mb-3 opacity-30 text-rose-500" />
                You have no likes yet. Explore music and heart tracks to save them here.
              </div>
            ) : (
              <div className="divide-y divide-white/5 bg-slate-900/40 border border-white/10 rounded-2xl overflow-hidden">
                {likedTracks.map((track, idx) => (
                  <div key={`like-row-${track.id || idx}`} className="p-3 sm:p-4 flex items-center justify-between gap-4 hover:bg-white/5 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        onClick={() => playTrack(track)}
                        className="w-12 h-12 rounded-lg bg-slate-800 overflow-hidden relative shrink-0 cursor-pointer group"
                      >
                        {track.coverArtwork ? (
                          <img src={track.coverArtwork} alt={track.songTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        ) : (
                          <NeutralArtworkPlaceholder iconSize={24} />
                        )}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Play size={16} className="fill-current text-white" />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <button type="button" onClick={() => navigate(`/tracks/${slugifyWithId(track.songTitle || '', track.id)}`)} className="text-xs sm:text-sm font-bold text-white truncate text-left hover:text-cyan-300">{track.songTitle}</button>
                        <p className="text-[11px] font-mono text-cyan-400 truncate">{track.album || 'ZPHRIS'} • ZPHRIS</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        onClick={() => toggleLikeTrack(track.id)}
                        className="p-2 text-rose-500 hover:text-rose-400 transition-colors cursor-pointer"
                        title="Unlike"
                      >
                        <Heart size={18} className="fill-current" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 3. PLAYLISTS TAB */}
        {activeTab === 'playlists' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-black uppercase text-white font-mono tracking-tight">Your Playlists</h2>
                <p className="text-xs font-mono text-slate-400">Hear your own playlists and the playlists you've liked</p>
              </div>

              <div className="flex items-center gap-3">
                <select
                  value={playlistFilter}
                  onChange={(e) => setPlaylistFilter(e.target.value as any)}
                  className="bg-slate-900 border border-white/15 rounded-xl px-3 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-cyan-400 cursor-pointer"
                >
                  <option value="all">Filter: All Playlists</option>
                  <option value="created">Created by me</option>
                  <option value="liked">Liked playlists</option>
                </select>
              </div>
            </div>

            {filteredPlaylists.length === 0 ? (
              <div className="py-20 text-center text-slate-400 font-mono text-sm">
                <ListMusic size={36} className="mx-auto mb-3 opacity-30 text-cyan-400" />
                No playlists found in your library.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {filteredPlaylists.map((pl) => (
                  <div key={`pl-card-${pl.id}`} className="bg-slate-900/60 border border-white/10 rounded-2xl p-4 flex flex-col justify-between hover:border-cyan-400/40 transition-all">
                    <div>
                      <div className="aspect-square rounded-xl overflow-hidden bg-slate-800 relative mb-3 shadow-lg group">
                        {pl.coverUrl ? (
                          <img src={pl.coverUrl} alt={pl.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                        ) : (
                          <NeutralArtworkPlaceholder iconSize={32} />
                        )}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button
                            onClick={() => pl.tracks.length > 0 && playAlbum(pl.tracks)}
                            className="w-12 h-12 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center shadow-xl hover:scale-110 transition-transform cursor-pointer"
                          >
                            <Play size={20} className="fill-current ml-0.5" />
                          </button>
                        </div>
                      </div>
                      <h3 className="text-sm font-bold text-white truncate mb-1">{pl.title}</h3>
                      <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed mb-3">{pl.description}</p>
                    </div>
                    <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[10px] font-mono text-cyan-400">
                      <span>{pl.tracks.length} tracks</span>
                      <span>{pl.creator}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. ALBUMS TAB */}
        {activeTab === 'albums' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-black uppercase text-white font-mono tracking-tight">Albums & Releases</h2>
                <p className="text-xs font-mono text-slate-400">Hear your saved albums and releases</p>
              </div>
            </div>

            {filteredAlbums.length === 0 ? (
              <div className="py-20 text-center text-slate-400 font-mono text-sm">
                <Disc3 size={36} className="mx-auto mb-3 opacity-30 text-cyan-400" />
                No saved albums in your library.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
                {filteredAlbums.map((album, idx) => (
                  <div
                    key={`alb-tab-${album.id || idx}`}
                    onClick={() => navigate(`/albums/${slugifyWithId(album.songTitle || album.album || '', album.id)}`)}
                    role="link"
                    tabIndex={0}
                    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate(`/albums/${slugifyWithId(album.songTitle || album.album || '', album.id)}`); } }}
                    className="group bg-slate-900/60 border border-white/10 rounded-2xl p-3 hover:border-cyan-400/40 transition-all cursor-pointer flex flex-col justify-between"
                  >
                    <div className="aspect-square rounded-xl overflow-hidden bg-slate-800 relative mb-3 shadow-lg">
                      {album.coverArtwork ? (
                        <img src={album.coverArtwork} alt={album.album} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      ) : (
                        <NeutralArtworkPlaceholder iconSize={24} />
                      )}
                      <button type="button" aria-label={`Play ${album.songTitle || album.album || 'album'}`} onClick={event => { event.stopPropagation(); playEntireAlbum(album); }} className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="w-10 h-10 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center shadow-lg">
                          <Play size={18} className="fill-current ml-0.5" />
                        </span>
                      </button>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white truncate mb-0.5">{album.album}</h4>
                      <p className="text-[10px] font-mono text-cyan-400 truncate">ZPHRIS • {album.releaseDate?.substring(0, 4) || '2026'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. STATIONS TAB */}
        {activeTab === 'stations' && (
          <div className="space-y-6">
            <div className="border-b border-white/10 pb-4">
              <h2 className="text-lg font-black uppercase text-white font-mono tracking-tight">Liked Stations</h2>
              <p className="text-xs font-mono text-slate-400">Continuous radio stations based on your listening habits</p>
            </div>

            {stationsList.length === 0 ? (
              <div className="py-20 text-center text-slate-400 font-mono text-sm">
                <Radio size={36} className="mx-auto mb-3 opacity-30 text-cyan-400" />
                No stations available or feature not yet active.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {stationsList.map((st) => (
                  <div key={`st-${st.id}`} className="bg-slate-900/60 border border-white/10 rounded-2xl p-5 flex items-center gap-4 hover:border-cyan-400/40 transition-all cursor-pointer group" onClick={() => catalog.length > 0 && playAlbum(catalog)}>
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-800 relative shrink-0 shadow-md">
                      {st.coverUrl ? (
                        <img src={st.coverUrl} alt={st.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      ) : (
                        <NeutralArtworkPlaceholder iconSize={24} />
                      )}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Play size={18} className="fill-current text-white" />
                      </div>
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white truncate mb-1">{st.name}</h3>
                      <p className="text-xs font-mono text-cyan-400 truncate mb-1">{st.genre}</p>
                      <span className="text-[10px] font-mono text-slate-400">{st.trackCount} tracks in rotation</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 6. FOLLOWING TAB */}
        {activeTab === 'following' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-black uppercase text-white font-mono tracking-tight">Following Artists & Users</h2>
                <p className="text-xs font-mono text-slate-400">Hear what the people you follow have posted</p>
              </div>

              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter following..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-slate-900 border border-white/15 rounded-xl pl-9 pr-3 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-cyan-400 w-60"
                />
              </div>
            </div>

            {filteredFollowing.length === 0 ? (
              <div className="py-20 text-center text-slate-400 font-mono text-sm">
                <Users size={36} className="mx-auto mb-3 opacity-30 text-purple-400" />
                You are not following any artists or users yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
                {filteredFollowing.map((artist) => (
                  <div key={`fol-tab-${artist.id}`} className="bg-slate-900/60 border border-white/10 rounded-2xl p-5 text-center flex flex-col items-center hover:border-cyan-400/40 transition-all">
                    <img src={artist.avatarUrl || profile.photoUrl || ''} alt={artist.name} className="w-24 h-24 rounded-full object-cover border-2 border-cyan-400/30 mb-3 shadow-xl" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                    {!artist.avatarUrl && !profile.photoUrl && <div className="w-24 h-24 rounded-full bg-slate-800 flex items-center justify-center mb-3"><Users size={40} className="text-slate-600" /></div>}
                    <h4 className="text-xs sm:text-sm font-bold text-white truncate w-full flex items-center justify-center gap-1 mb-0.5">
                      {artist.name}
                      {artist.verified && <Check size={12} className="text-cyan-400" />}
                    </h4>
                    <p className="text-[10px] font-mono text-cyan-400 mb-1">{artist.handle}</p>
                    <p className="text-[10px] font-mono text-slate-400 mb-4">{artist.followerCount}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 7. COLLECTION TAB */}
        {activeTab === 'collection' && (
          <div className="space-y-6">
            <div className="border-b border-white/10 pb-4">
              <h2 className="text-lg font-black uppercase text-white font-mono tracking-tight">Your Collection & Purchases</h2>
              <p className="text-xs font-mono text-slate-400">Acquired tracks, albums, and digital merchandise entitlements</p>
            </div>

            <div className="py-20 text-center text-slate-400 font-mono text-sm">
              <ShoppingBag size={36} className="mx-auto mb-3 opacity-30 text-cyan-400" />
              You have not purchased any items yet.
            </div>
          </div>
        )}

        {/* 8. HISTORY TAB */}
        {activeTab === 'history' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-black uppercase text-white font-mono tracking-tight">Listening History</h2>
                <p className="text-xs font-mono text-slate-400">Hear the tracks you've played recently</p>
              </div>

              {historyTracks.length > 0 && (
                <button
                  onClick={clearHistory}
                  className="px-4 py-2 bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>Clear all history</span>
                </button>
              )}
            </div>

            {historyTracks.length === 0 ? (
              <div className="py-20 text-center text-slate-400 font-mono text-sm">
                <History size={36} className="mx-auto mb-3 opacity-30 text-purple-400" />
                Your listening history is empty. Play some tracks to record your recent history.
              </div>
            ) : (
              <div className="divide-y divide-white/5 bg-slate-900/40 border border-white/10 rounded-2xl overflow-hidden">
                {historyTracks.map((track, idx) => (
                  <div key={`hist-row-${track.id || idx}`} className="p-4 flex items-center justify-between gap-4 hover:bg-white/5 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        onClick={() => playTrack(track)}
                        className="w-12 h-12 rounded-lg bg-slate-800 overflow-hidden relative shrink-0 cursor-pointer group"
                      >
                        {track.coverArtwork ? (
                          <img src={track.coverArtwork} alt={track.songTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        ) : (
                          <NeutralArtworkPlaceholder iconSize={24} />
                        )}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Play size={16} className="fill-current text-white" />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <button type="button" onClick={() => navigate(`/tracks/${slugifyWithId(track.songTitle || '', track.id)}`)} className="text-xs sm:text-sm font-bold text-white truncate text-left hover:text-cyan-300">{track.songTitle}</button>
                        <p className="text-[11px] font-mono text-cyan-400 truncate">{track.album || 'ZPHRIS'} • ZPHRIS</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 text-xs font-mono text-slate-400">
                      <span>Played recently</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
