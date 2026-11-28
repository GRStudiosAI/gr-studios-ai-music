import React, { useState, useMemo, useEffect } from 'react';
import { Search as SearchIcon, X, Play } from 'lucide-react';
import { useArtist } from '../contexts/ArtistContext';
import { useUserProfile } from '../contexts/UserProfileContext';
import { useMusicPlayer } from '../contexts/MusicPlayerContext';
import { useNavigate } from 'react-router-dom';
import { extractIndividualAudioTracks, extractAlbumContainers } from '../lib/catalogUtils';
import { NeutralArtworkPlaceholder } from '../components/music/NeutralArtworkPlaceholder';
import { slugifyWithId } from '../lib/slugUtils';
import { collection, getDocs, query as firestoreQuery, where } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface SearchPlaylist {
  id: string;
  title?: string;
  name?: string;
  description?: string;
  coverUrl?: string;
  imageUrl?: string;
  tracks?: any[];
  trackIds?: string[];
  isPublic?: boolean;
  published?: boolean;
  creator?: string;
  artistName?: string;
}

export default function SearchPage() {
  const { catalog } = useArtist();
  const { profiles } = useUserProfile();
  const { playTrack, playAlbum } = useMusicPlayer();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'All' | 'Tracks' | 'People' | 'Playlists' | 'Albums'>('All');
  const [publicPlaylists, setPublicPlaylists] = useState<SearchPlaylist[]>([]);

  const publishedCatalog = useMemo(() => catalog.filter(c => c.published !== false), [catalog]);
  const individualTracks = useMemo(() => extractIndividualAudioTracks(publishedCatalog), [publishedCatalog]);
  const albumContainers = useMemo(() => extractAlbumContainers(publishedCatalog), [publishedCatalog]);
  const profileList = useMemo(() => Object.values(profiles), [profiles]);

  useEffect(() => {
    let active = true;
    getDocs(firestoreQuery(collection(db, 'playlists'), where('isPublic', '==', true)))
      .then(snapshot => {
        if (!active) return;
        setPublicPlaylists(snapshot.docs
          .map(item => ({ id: item.id, ...item.data() } as SearchPlaylist))
          .filter(playlist => playlist.isPublic === true && playlist.published !== false));
      })
      .catch(error => console.warn('Unable to load public playlists for search:', error));
    return () => { active = false; };
  }, []);

  const filteredTracks = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return individualTracks.filter(t => 
      t.songTitle?.toLowerCase().includes(q) ||
      t.genre?.toLowerCase().includes(q) ||
      t.credits?.toLowerCase().includes(q) ||
      t.album?.toLowerCase().includes(q)
    );
  }, [individualTracks, query]);

  const filteredAlbums = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return albumContainers.filter(a => 
      a.songTitle?.toLowerCase().includes(q) ||
      a.genre?.toLowerCase().includes(q)
    );
  }, [albumContainers, query]);

  const filteredPeople = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return profileList.filter(p => 
      p.displayName?.toLowerCase().includes(q) ||
      p.bio?.toLowerCase().includes(q) ||
      p.username?.toLowerCase().includes(q)
    );
  }, [profileList, query]);

  const filteredPlaylists = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return publicPlaylists.filter(playlist =>
      (playlist.title || playlist.name || '').toLowerCase().includes(q) ||
      playlist.description?.toLowerCase().includes(q) ||
      playlist.creator?.toLowerCase().includes(q) ||
      playlist.artistName?.toLowerCase().includes(q)
    );
  }, [publicPlaylists, query]);
  const visibleResultCount = activeTab === 'Tracks' ? filteredTracks.length
    : activeTab === 'People' ? filteredPeople.length
    : activeTab === 'Playlists' ? filteredPlaylists.length
    : activeTab === 'Albums' ? filteredAlbums.length
    : filteredTracks.length + filteredPeople.length + filteredPlaylists.length + filteredAlbums.length;

  return (
    <div className="min-h-screen bg-slate-950 text-white px-4 py-6 max-w-2xl mx-auto pb-32">
      {/* Search Header & Input */}
      <div className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur-md pt-2 pb-4 space-y-3">
        <div className="relative flex items-center">
          <SearchIcon className="absolute left-3.5 text-slate-400" size={18} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tracks, artists, albums, playlists..."
            className="w-full bg-slate-900 border border-white/15 rounded-full pl-11 pr-10 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 shadow-inner"
            autoFocus
          />
          {query && (
            <button 
              onClick={() => setQuery('')}
              className="absolute right-3 p-1 text-slate-400 hover:text-white"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {(['All', 'Tracks', 'People', 'Playlists', 'Albums'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-full text-xs font-mono uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer ${
                activeTab === tab
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow-lg shadow-cyan-500/25'
                  : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Search Content */}
      <div className="mt-4 space-y-6">
        {!query.trim() ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 flex items-center justify-center mx-auto">
              <SearchIcon size={28} />
            </div>
            <h3 className="text-lg font-bold uppercase tracking-wider text-white">Search GR Studios AI</h3>
            <p className="text-xs text-slate-400 max-w-xs mx-auto">
              Explore the master catalog, audio releases, artists, and sound recordings.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Tracks Results */}
            {(activeTab === 'All' || activeTab === 'Tracks') && filteredTracks.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-xs font-mono text-cyan-400 uppercase tracking-widest">Tracks ({filteredTracks.length})</h4>
                <div className="space-y-2">
                  {filteredTracks.map(track => (
                    <div
                      key={track.id}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all group"
                    >
                      <button type="button" onClick={() => navigate(`/tracks/${slugifyWithId(track.songTitle || '', track.id)}`)} aria-label={`Open ${track.songTitle}`} className="w-12 h-12 rounded-lg overflow-hidden bg-slate-900 shrink-0 relative">
                        {track.coverArtwork ? (
                          <img src={track.coverArtwork} alt={track.songTitle} className="w-full h-full object-cover" />
                        ) : (
                          <NeutralArtworkPlaceholder iconSize={20} />
                        )}
                      </button>
                      <div className="flex-grow min-w-0">
                        <button type="button" onClick={() => navigate(`/tracks/${slugifyWithId(track.songTitle || '', track.id)}`)} className="text-left text-sm font-bold text-white truncate group-hover:text-cyan-400 transition-colors">
                          {track.songTitle}
                        </button>
                        <p className="text-xs text-slate-400 truncate">{track.credits || 'ZPHRIS • GR Studios AI'}</p>
                      </div>
                      <span className="text-[10px] font-mono text-cyan-400 px-2 py-1 bg-cyan-500/10 rounded border border-cyan-500/30 uppercase">
                        {track.genre || 'Audio'}
                      </span>
                      <button type="button" onClick={() => playTrack(track)} aria-label={`Play ${track.songTitle}`} className="p-2 rounded-full text-cyan-300 hover:bg-cyan-500/20"><Play size={16} /></button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Albums Results */}
            {(activeTab === 'All' || activeTab === 'Albums') && filteredAlbums.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-xs font-mono text-purple-400 uppercase tracking-widest">Albums ({filteredAlbums.length})</h4>
                <div className="grid grid-cols-2 gap-3">
                  {filteredAlbums.map(album => (
                    <div
                      key={album.id}
                      className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all space-y-2 group"
                    >
                      <button type="button" onClick={() => navigate(`/albums/${slugifyWithId(album.songTitle || '', album.id)}`)} aria-label={`Open ${album.songTitle}`} className="aspect-square w-full rounded-xl overflow-hidden bg-slate-900 relative">
                        {album.coverArtwork ? (
                          <img src={album.coverArtwork} alt={album.songTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        ) : (
                          <NeutralArtworkPlaceholder iconSize={24} />
                        )}
                      </button>
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                        <button type="button" onClick={() => navigate(`/albums/${slugifyWithId(album.songTitle || '', album.id)}`)} className="text-left text-xs font-bold text-white truncate group-hover:text-purple-400">{album.songTitle}</button>
                        <p className="text-[10px] text-slate-400 truncate">Album Release</p>
                          </div>
                          <button type="button" onClick={() => playTrack(album)} aria-label={`Play ${album.songTitle}`} className="p-2 rounded-full text-purple-300 hover:bg-purple-500/20 shrink-0"><Play size={16} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Public Playlist Results */}
            {(activeTab === 'All' || activeTab === 'Playlists') && filteredPlaylists.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-xs font-mono text-emerald-400 uppercase tracking-widest">Playlists ({filteredPlaylists.length})</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {filteredPlaylists.map(playlist => {
                    const title = playlist.title || playlist.name || 'Untitled playlist';
                    const artwork = playlist.coverUrl || playlist.imageUrl;
                    return (
                      <div key={playlist.id} className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all space-y-2 group">
                        <button type="button" onClick={() => navigate(`/playlists/${slugifyWithId(title, playlist.id)}`)} aria-label={`Open ${title}`} className="aspect-square w-full rounded-xl overflow-hidden bg-slate-900">
                          {artwork ? <img src={artwork} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" /> : <NeutralArtworkPlaceholder iconSize={24} />}
                        </button>
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                          <button type="button" onClick={() => navigate(`/playlists/${slugifyWithId(title, playlist.id)}`)} className="text-left text-xs font-bold text-white truncate group-hover:text-emerald-300">{title}</button>
                          <p className="text-[10px] text-slate-400 truncate">{playlist.tracks?.length || playlist.trackIds?.length || 0} tracks</p>
                          </div>
                          <button type="button" onClick={() => playlist.tracks?.length && playAlbum(playlist.tracks)} disabled={!playlist.tracks?.length} aria-label={`Play ${title}`} className="p-2 rounded-full text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40 shrink-0"><Play size={16} /></button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* People Results */}
            {(activeTab === 'All' || activeTab === 'People') && filteredPeople.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-xs font-mono text-amber-400 uppercase tracking-widest">Artists & Profiles ({filteredPeople.length})</h4>
                <div className="space-y-2">
                  {filteredPeople.map(p => (
                    <div
                      key={p.uid}
                      onClick={() => navigate(`/profile/${p.uid}`)}
                      className="flex items-center gap-3 p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-900 shrink-0 border border-white/20">
                        {p.photoURL ? (
                          <img src={p.photoURL} alt={p.displayName} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-cyan-500/20 text-cyan-400 font-bold">
                            {p.displayName?.[0] || 'U'}
                          </div>
                        )}
                      </div>
                      <div className="flex-grow min-w-0">
                        <h5 className="text-sm font-bold text-white truncate">{p.displayName}</h5>
                        <p className="text-xs text-slate-400 truncate">{p.bio || p.username || 'GR Studios AI Creator'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {visibleResultCount === 0 && (
              <div className="py-16 text-center space-y-2">
                <p className="text-sm text-slate-400">No results found for "{query}".</p>
                <p className="text-xs text-slate-500 font-mono">Try searching for song titles, genres, or artists.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
