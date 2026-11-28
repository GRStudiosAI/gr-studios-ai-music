import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Disc, 
  Search, 
  Filter, 
  ExternalLink, 
  Calendar, 
  ShieldCheck, 
  Info,
  X,
  Music2,
  SlidersHorizontal,
  ArrowUpDown,
  Tag,
  Check,
  RotateCcw,
  Play,
  Pause
} from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { MusicRelease } from '../../types/artist';
import { isValidSoundCloudUrl } from '../../lib/url-validation';
import { NeutralArtworkPlaceholder } from '../music/NeutralArtworkPlaceholder';
import { isVideoRecord } from '../../lib/catalogUtils';

interface MusicCatalogSectionProps {
  onOpenPlayer?: (track: MusicRelease) => void;
}

export const MusicCatalogSection: React.FC<MusicCatalogSectionProps> = ({ onOpenPlayer }) => {
  const { catalog, profile } = useArtist();
  const { currentTrack, isPlaying, playTrack, playAlbum, togglePlay, showPlayerToast } = useMusicPlayer();
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  
  // Filter states
  const [selectedType, setSelectedType] = useState('all');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [selectedMusicStyle, setSelectedMusicStyle] = useState('all');
  const [selectedAlbum, setSelectedAlbum] = useState('all');
  const [selectedLyrics, setSelectedLyrics] = useState('all');
  
  // Sort state
  const [sortBy, setSortBy] = useState<'order' | 'date-desc' | 'date-asc' | 'title-asc' | 'title-desc'>('order');
  
  // Detail Modal state
  const [activeModalTrack, setActiveModalTrack] = useState<MusicRelease | null>(null);

  // Extract unique filter sets dynamically from catalog
  const uniqueGenres = useMemo(() => {
    const set = new Set<string>();
    catalog.forEach(item => {
      if (item.genre) {
        // Support compound genres like "ShadowPulse / Cyber Darkwave"
        const parts = item.genre.split(/[\/,]/).map(s => s.trim()).filter(Boolean);
        parts.forEach(p => set.add(p));
      }
    });
    return Array.from(set).sort();
  }, [catalog]);

  const uniqueMusicStyles = useMemo(() => {
    const set = new Set<string>();
    catalog.forEach(item => {
      if (item.musicStyle) {
        set.add(item.musicStyle.trim());
      }
    });
    return Array.from(set).sort();
  }, [catalog]);

  const uniqueAlbums = useMemo(() => {
    const set = new Set<string>();
    catalog.forEach(item => {
      if (item.album) {
        set.add(item.album.trim());
      }
    });
    return Array.from(set).sort();
  }, [catalog]);

  const releaseTypes = ['all', 'Album', 'Single', 'EP', 'SoundCloud Release', 'Experimental'];

  const lyricsStatuses = ['all', 'Available', 'Instrumental', 'Vocal / Beatbox', 'Pending'];

  // Check if any filter is active
  const hasActiveFilters = useMemo(() => {
    return (
      searchQuery.trim().length > 0 ||
      selectedType !== 'all' ||
      selectedGenre !== 'all' ||
      selectedMusicStyle !== 'all' ||
      selectedAlbum !== 'all' ||
      selectedLyrics !== 'all' ||
      sortBy !== 'order'
    );
  }, [searchQuery, selectedType, selectedGenre, selectedMusicStyle, selectedAlbum, selectedLyrics, sortBy]);

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedType('all');
    setSelectedGenre('all');
    setSelectedMusicStyle('all');
    setSelectedAlbum('all');
    setSelectedLyrics('all');
    setSortBy('order');
  };

  // Perform search & filter & sort
  const filteredCatalog = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const result = catalog.filter(track => {
      if (!track.published) return false;
      if (isVideoRecord(track)) return false;

      // Search across title, album, genre, musicStyle, credits, description, isrc, upc, and nested tracks
      if (query) {
        const titleMatch = track.songTitle?.toLowerCase().includes(query);
        const albumMatch = track.album?.toLowerCase().includes(query);
        const genreMatch = track.genre?.toLowerCase().includes(query);
        const styleMatch = track.musicStyle?.toLowerCase().includes(query);
        const descMatch = track.description?.toLowerCase().includes(query);
        const creditsMatch = track.credits?.toLowerCase().includes(query);
        const isrcMatch = track.isrc?.toLowerCase().includes(query);
        const upcMatch = track.upc?.toLowerCase().includes(query);
        const trackMatch = track.tracks && Array.isArray(track.tracks)
          ? track.tracks.some((t: any) => (t.songTitle || t.title || '').toLowerCase().includes(query))
          : false;

        if (!titleMatch && !albumMatch && !genreMatch && !styleMatch && !descMatch && !creditsMatch && !isrcMatch && !upcMatch && !trackMatch) {
          return false;
        }
      }

      // Filter by Release Type
      if (selectedType !== 'all' && track.releaseType !== selectedType) {
        return false;
      }

      // Filter by Genre
      if (selectedGenre !== 'all') {
        const gLower = selectedGenre.toLowerCase();
        if (!track.genre?.toLowerCase().includes(gLower)) {
          return false;
        }
      }

      // Filter by Music Style
      if (selectedMusicStyle !== 'all') {
        if (track.musicStyle !== selectedMusicStyle) {
          return false;
        }
      }

      // Filter by Album
      if (selectedAlbum !== 'all') {
        if (track.album !== selectedAlbum) {
          return false;
        }
      }

      // Filter by Lyrics Status
      if (selectedLyrics !== 'all') {
        if (track.lyricsStatus !== selectedLyrics) {
          return false;
        }
      }

      return true;
    });

    // Apply Sorting
    return result.sort((a, b) => {
      if (sortBy === 'date-desc') {
        return (b.releaseDate || '').localeCompare(a.releaseDate || '');
      }
      if (sortBy === 'date-asc') {
        return (a.releaseDate || '').localeCompare(b.releaseDate || '');
      }
      if (sortBy === 'title-asc') {
        return (a.songTitle || '').localeCompare(b.songTitle || '');
      }
      if (sortBy === 'title-desc') {
        return (b.songTitle || '').localeCompare(a.songTitle || '');
      }
      // Default: displayOrder or catalog order
      return (a.displayOrder || 0) - (b.displayOrder || 0);
    });
  }, [catalog, searchQuery, selectedType, selectedGenre, selectedMusicStyle, selectedAlbum, selectedLyrics, sortBy]);

  return (
    <section id="music-catalog" className="pt-20 lg:pt-28 pb-28 sm:pb-32 bg-black/60 relative border-b border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-purple-500/10 border border-purple-500/30 rounded-full text-purple-300 text-xs font-mono uppercase tracking-widest mb-3">
              <Disc size={13} />
              Verified Discography
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight uppercase">
              Official Music Catalog
            </h2>
            <p className="text-sm sm:text-base text-slate-400 mt-2 max-w-3xl">
              All compositions, master releases, and experimental recordings by {profile.artistBrand || 'ZPHRIS'} ({profile.artistName || 'Zephyris'}). Use the search bar and filter controls below to explore specific tracks, genres, and release formats.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3.5 py-1.5 bg-slate-900/80 border border-white/10 rounded-xl text-xs font-mono text-slate-400">
              Showing: <strong className="text-cyan-400 font-bold">{filteredCatalog.length}</strong> / {catalog.length} Tracks
            </div>
            {hasActiveFilters && (
              <button
                onClick={clearAllFilters}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 rounded-xl text-xs font-mono transition-colors cursor-pointer"
                title="Reset all active search and filter options"
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter & Search Dashboard */}
        <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-5 sm:p-6 mb-8 backdrop-blur-xl shadow-2xl space-y-4">
          
          {/* Top Row: Search Input + Sort Selection */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 items-center">
            
            {/* Search Input (7 cols on desktop) */}
            <div className="md:col-span-8 relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search tracks by title, album, genre, style, credits, or ISRC..."
                className="w-full bg-black/60 border border-white/10 focus:border-cyan-400 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                  aria-label="Clear search input"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Sort Dropdown (4 cols on desktop) */}
            <div className="md:col-span-4 flex items-center gap-2">
              <span className="text-[11px] font-mono uppercase text-slate-400 shrink-0 flex items-center gap-1">
                <ArrowUpDown size={12} className="text-cyan-400" />
                Sort:
              </span>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as any)}
                className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-slate-200 outline-none focus:border-cyan-400 cursor-pointer"
              >
                <option value="order">Catalog Default Order</option>
                <option value="date-desc">Newest Release First</option>
                <option value="date-asc">Oldest Release First</option>
                <option value="title-asc">Song Title (A → Z)</option>
                <option value="title-desc">Song Title (Z → A)</option>
              </select>
            </div>
          </div>

          {/* Quick Release Type Pill Buttons */}
          <div className="pt-2 border-t border-white/5 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono uppercase text-slate-400 shrink-0 flex items-center gap-1.5 mr-1">
              <Filter size={12} className="text-purple-400" />
              Type:
            </span>
            {releaseTypes.map(type => {
              const count = type === 'all' 
                ? catalog.length 
                : catalog.filter(t => t.releaseType === type).length;
              return (
                <button
                  key={type}
                  onClick={() => setSelectedType(type)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase transition-all cursor-pointer flex items-center gap-1.5 ${
                    selectedType === type
                      ? 'bg-purple-600 text-white font-bold shadow-[0_0_12px_rgba(168,85,247,0.4)] border border-purple-400/50'
                      : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 border border-white/5'
                  }`}
                >
                  <span>{type}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${selectedType === type ? 'bg-purple-900/80 text-purple-200' : 'bg-black/40 text-slate-500'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Detailed Filters Row: Genre, Music Style, Album, Lyrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/5">
            
            {/* Genre Filter */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Tag size={10} className="text-cyan-400" />
                Genre
              </label>
              <select
                value={selectedGenre}
                onChange={e => setSelectedGenre(e.target.value)}
                className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-400 cursor-pointer"
              >
                <option value="all">All Genres ({uniqueGenres.length})</option>
                {uniqueGenres.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            {/* Music Style Filter */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <SlidersHorizontal size={10} className="text-emerald-400" />
                Music Style Family
              </label>
              <select
                value={selectedMusicStyle}
                onChange={e => setSelectedMusicStyle(e.target.value)}
                className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-emerald-400 cursor-pointer"
              >
                <option value="all">All Styles ({uniqueMusicStyles.length})</option>
                {uniqueMusicStyles.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Album / Project Filter */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Disc size={10} className="text-purple-400" />
                Album / Project
              </label>
              <select
                value={selectedAlbum}
                onChange={e => setSelectedAlbum(e.target.value)}
                className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-purple-400 cursor-pointer"
              >
                <option value="all">All Albums & Collections</option>
                {uniqueAlbums.map(alb => (
                  <option key={alb} value={alb}>{alb}</option>
                ))}
              </select>
            </div>

            {/* Lyrics / Vocal Status Filter */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Check size={10} className="text-yellow-400" />
                Vocal / Lyrics Status
              </label>
              <select
                value={selectedLyrics}
                onChange={e => setSelectedLyrics(e.target.value)}
                className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-yellow-400 cursor-pointer"
              >
                <option value="all">All Vocal Formats</option>
                {lyricsStatuses.filter(s => s !== 'all').map(stat => (
                  <option key={stat} value={stat}>{stat}</option>
                ))}
              </select>
            </div>

          </div>

          {/* Active Filters Summary Pills */}
          {hasActiveFilters && (
            <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-white/5 text-[11px] font-mono">
              <span className="text-slate-500 uppercase text-[10px]">Active Filters:</span>
              {searchQuery && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 rounded-lg">
                  Search: "{searchQuery}"
                  <button onClick={() => setSearchQuery('')} className="hover:text-white cursor-pointer ml-0.5">
                    <X size={11} />
                  </button>
                </span>
              )}
              {selectedType !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-purple-500/15 border border-purple-500/30 text-purple-300 rounded-lg">
                  Type: {selectedType}
                  <button onClick={() => setSelectedType('all')} className="hover:text-white cursor-pointer ml-0.5">
                    <X size={11} />
                  </button>
                </span>
              )}
              {selectedGenre !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-pink-500/15 border border-pink-500/30 text-pink-300 rounded-lg">
                  Genre: {selectedGenre}
                  <button onClick={() => setSelectedGenre('all')} className="hover:text-white cursor-pointer ml-0.5">
                    <X size={11} />
                  </button>
                </span>
              )}
              {selectedMusicStyle !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 rounded-lg">
                  Style: {selectedMusicStyle}
                  <button onClick={() => setSelectedMusicStyle('all')} className="hover:text-white cursor-pointer ml-0.5">
                    <X size={11} />
                  </button>
                </span>
              )}
              {selectedAlbum !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 rounded-lg">
                  Album: {selectedAlbum}
                  <button onClick={() => setSelectedAlbum('all')} className="hover:text-white cursor-pointer ml-0.5">
                    <X size={11} />
                  </button>
                </span>
              )}
              {selectedLyrics !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 rounded-lg">
                  Lyrics: {selectedLyrics}
                  <button onClick={() => setSelectedLyrics('all')} className="hover:text-white cursor-pointer ml-0.5">
                    <X size={11} />
                  </button>
                </span>
              )}
              {sortBy !== 'order' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-500/15 border border-blue-500/30 text-blue-300 rounded-lg">
                  Sorted: {sortBy}
                  <button onClick={() => setSortBy('order')} className="hover:text-white cursor-pointer ml-0.5">
                    <X size={11} />
                  </button>
                </span>
              )}
              <button
                onClick={clearAllFilters}
                className="text-slate-400 hover:text-white underline cursor-pointer text-[10px] ml-1"
              >
                Clear all
              </button>
            </div>
          )}

        </div>

        {/* Catalog Table / Grid */}
        {filteredCatalog.length === 0 ? (
          <div className="p-12 text-center bg-slate-900/40 border border-white/10 rounded-2xl">
            <Music2 size={42} className="text-slate-600 mx-auto mb-3" />
            <h4 className="text-white font-bold text-base">No Tracks Match Current Filters</h4>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md mx-auto">
              No music catalog cuts match the specified search term or filter parameters. Try clearing your filters or broadening your search keywords.
            </p>
            <button
              onClick={clearAllFilters}
              className="mt-5 px-5 py-2.5 bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 text-white text-xs font-mono font-bold uppercase rounded-xl transition-all cursor-pointer shadow-lg"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCatalog.map((track, idx) => {
              const isAlbum = track.releaseType === 'Album' && track.tracks && track.tracks.length > 0;
              if (isAlbum) {
                const albumName = track.album || track.songTitle;
                const rawTracks = track.tracks || [];
                const normalizedTracks: MusicRelease[] = rawTracks.map((t: any, tidx: number) => ({
                  id: t.id || `${track.id}-track-${t.trackNumber || tidx + 1}`,
                  songTitle: t.songTitle || t.title || `Track ${tidx + 1}`,
                  trackNumber: t.trackNumber || tidx + 1,
                  album: albumName,
                  releaseType: 'Album' as MusicRelease['releaseType'],
                  releaseDate: track.releaseDate,
                  genre: t.genre || track.genre,
                  musicStyle: track.musicStyle,
                  description: track.description,
                  lyricsStatus: (t.audioUrl ? 'Available' : 'Instrumental') as MusicRelease['lyricsStatus'],
                  audioUrl: t.audioUrl || '',
                  coverArtwork: track.coverArtwork,
                  soundCloudUrl: t.soundCloudUrl || '',
                  streamingLinks: { soundcloud: t.soundCloudUrl || '' },
                  soundcloudAlbumUrl: track.soundcloudAlbumUrl,
                  explicit: false,
                  copyright: track.copyright,
                  credits: track.credits,
                  published: track.published,
                  displayOrder: t.trackNumber || tidx + 1
                }));
                const soundCloudAlbumUrl = track.soundcloudAlbumUrl && isValidSoundCloudUrl(track.soundcloudAlbumUrl) ? track.soundcloudAlbumUrl : undefined;

                return (
                  <motion.div
                    key={`album-card-${track.id || 'alb'}-${idx}`}
                    initial={{ opacity: 0, y: 15 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.04 }}
                    className="bg-slate-900/50 border border-white/10 hover:border-purple-500/50 rounded-2xl overflow-hidden backdrop-blur-xl flex flex-col justify-between group transition-all shadow-xl hover:shadow-2xl hover:shadow-purple-500/10"
                  >
                    {/* Album Card Header with Artwork */}
                    <div className="p-5 flex items-start gap-4">
                      <div className="relative w-18 h-18 sm:w-20 sm:h-20 shrink-0 rounded-xl overflow-hidden bg-black/80 border border-white/10 group-hover:scale-105 transition-transform duration-300">
                        {track.coverArtwork ? (
                          <img
                            src={track.coverArtwork}
                            alt={albumName}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <NeutralArtworkPlaceholder iconSize={24} />
                        )}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button
                            onClick={() => setActiveModalTrack({ ...track, tracks: normalizedTracks as any, songTitle: albumName })}
                            className="p-2 bg-white text-black rounded-full hover:bg-cyan-400 transition-colors shadow-md cursor-pointer"
                            title="View album dossier & tracklist"
                            aria-label={`View dossier for ${albumName}`}
                          >
                            <Info size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          <span className="text-[9px] font-mono px-2 py-0.5 bg-purple-500/20 text-purple-300 rounded border border-purple-500/30 uppercase font-bold">
                            Studio Album
                          </span>
                          <span className="text-[9px] font-mono text-cyan-400">
                            {normalizedTracks.length} Tracks
                          </span>
                        </div>

                        <h4 className="text-base font-bold text-white tracking-tight truncate group-hover:text-cyan-300 transition-colors">
                          {albumName}
                        </h4>

                        <p className="text-xs text-slate-400 truncate mt-0.5 font-mono">
                          ZPHRIS / Zephyris
                        </p>

                        <p className="text-[10px] text-purple-400 font-mono mt-1 truncate">
                          {track.musicStyle || 'ShadowPulse'}
                        </p>
                      </div>
                    </div>

                    {/* Album Metadata Footer */}
                    <div className="px-5 pb-5 pt-3 border-t border-white/5 space-y-3 bg-slate-950/50">
                      <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                        {track.description || 'Official studio album release featuring high-resolution electronic masters.'}
                      </p>

                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-1">
                        <span className="flex items-center gap-1 text-slate-400">
                          <Calendar size={11} className="text-cyan-400" /> {track.releaseDate || '2026'}
                        </span>
                        <span className="px-2 py-0.5 bg-purple-500/10 text-purple-300 rounded border border-purple-500/20">
                          Full Album Master
                        </span>
                      </div>

                      {/* Action Buttons */}
                      <div className="pt-2 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 w-full justify-between flex-wrap">
                          <button
                            onClick={() => {
                              const playable = normalizedTracks.filter(t => t.audioUrl && t.published);
                              if (playable.length === 0) {
                                showPlayerToast(`Audio master is not yet available for "${albumName}". Please upload audio files in the shield admin.`);
                              } else {
                                playAlbum(normalizedTracks);
                              }
                            }}
                            className="px-3 py-1.5 bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-slate-950 rounded-lg text-xs font-mono transition-colors flex items-center gap-1.5 cursor-pointer font-bold shadow-md shadow-cyan-500/20"
                            title="Play Entire Album sequentially"
                          >
                            <Play size={12} className="fill-current" /> Play Album
                          </button>

                          <button
                            onClick={() => setActiveModalTrack({ ...track, tracks: normalizedTracks as any, songTitle: albumName })}
                            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white rounded-lg text-xs font-mono transition-colors flex items-center gap-1 cursor-pointer border border-white/10"
                            title="View album dossier and tracklist"
                          >
                            <Info size={12} /> Dossier
                          </button>

                          {soundCloudAlbumUrl && (
                            <a
                              href={soundCloudAlbumUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 bg-orange-500/15 hover:bg-orange-500/25 text-orange-300 border border-orange-500/30 rounded-lg text-xs font-mono transition-colors flex items-center gap-1 font-bold"
                              title="Open full album on SoundCloud"
                            >
                              <Music2 size={11} /> SoundCloud <ExternalLink size={10} />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              }

              return (
              <motion.div
                key={`track-card-${track.id || 'trk'}-${idx}`}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.04 }}
                className="bg-slate-900/50 border border-white/10 hover:border-purple-500/50 rounded-2xl overflow-hidden backdrop-blur-xl flex flex-col justify-between group transition-all shadow-xl hover:shadow-2xl hover:shadow-purple-500/10"
              >
                {/* Track Card Header with Artwork */}
                <div className="p-3 flex items-start gap-3">
                  <div className="relative w-14 h-14 sm:w-20 sm:h-20 shrink-0 rounded-lg overflow-hidden bg-black/80 border border-white/10 group-hover:scale-105 transition-transform duration-300">
                    {track.coverArtwork ? (
                      <img
                        src={track.coverArtwork}
                        alt={track.songTitle}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <NeutralArtworkPlaceholder iconSize={20} />
                    )}
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <button
                        onClick={() => setActiveModalTrack(track)}
                        className="p-1.5 bg-white text-black rounded-full hover:bg-cyan-400 transition-colors shadow-md cursor-pointer"
                        title="View details & rights dossier"
                        aria-label={`View dossier for ${track.songTitle}`}
                      >
                        <Info size={11} />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1 mb-0.5 flex-wrap">
                      <span className="text-[8px] font-mono px-1.5 py-0.5 bg-purple-500/20 text-purple-300 rounded border border-purple-500/30 uppercase font-bold">
                        {track.releaseType}
                      </span>
                      {track.trackNumber && (
                        <span className="text-[8px] font-mono text-slate-400">
                          #{track.trackNumber}
                        </span>
                      )}
                      {track.explicit && (
                        <span className="text-[7px] font-mono px-1 bg-red-500/20 text-red-400 rounded">
                          E
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-bold text-white tracking-tight truncate group-hover:text-cyan-300 transition-colors">
                      {track.songTitle}
                    </h4>

                    <p className="text-[10px] text-slate-400 truncate mt-0.5 font-mono">
                      {track.album}
                    </p>

                    <p className="text-[9px] text-cyan-400/90 font-mono truncate">
                      {track.musicStyle}
                    </p>
                  </div>
                </div>

                {/* Track Details & Metadata Footer */}
                <div className="px-5 pb-5 pt-3 border-t border-white/5 space-y-3 bg-slate-950/50">
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {track.description}
                  </p>

                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-1">
                    <span className="flex items-center gap-1 text-slate-400">
                      <Calendar size={11} className="text-cyan-400" /> {track.releaseDate}
                    </span>
                    <span className="px-2 py-0.5 bg-white/5 rounded text-slate-400 border border-white/5">
                      Lyrics: {track.lyricsStatus}
                    </span>
                  </div>

                  {/* Configured ISRC / UPC: Display ONLY if genuinely present */}
                  {(track.isrc || track.upc) && (
                    <div className="text-[9px] font-mono text-slate-500 flex flex-wrap gap-2 border-t border-white/5 pt-2">
                      {track.isrc && <span>ISRC: <strong className="text-slate-300">{track.isrc}</strong></span>}
                      {track.upc && <span>UPC: <strong className="text-slate-300">{track.upc}</strong></span>}
                    </div>
                  )}

                  {/* Copyright Notice */}
                  <div className="text-[9px] font-mono text-slate-500 truncate pt-1">
                    {track.copyright || '© GR Studios AI / ZPHRIS (Zephyris)'}
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-2 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap w-full justify-between">
                      <div className="flex items-center gap-2">
                        {track.audioUrl ? (
                          <button
                            onClick={() => {
                              if (currentTrack?.id === track.id) {
                                togglePlay();
                              } else {
                                playTrack(track, filteredCatalog);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors flex items-center gap-1.5 cursor-pointer font-bold ${
                              currentTrack?.id === track.id && isPlaying
                                ? 'bg-cyan-500 text-slate-950'
                                : 'bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-slate-950 shadow-md shadow-cyan-500/20'
                            }`}
                            title={currentTrack?.id === track.id && isPlaying ? 'Pause' : 'Play Track'}
                          >
                            {currentTrack?.id === track.id && isPlaying ? (
                              <><Pause size={12} className="fill-current" /> Pause</>
                            ) : (
                              <><Play size={12} className="fill-current" /> Play</>
                            )}
                          </button>
                        ) : (
                          <span className="px-2.5 py-1.5 bg-white/5 text-slate-500 rounded-lg text-[10px] font-mono" title="Direct audio master not uploaded yet">
                            Audio Unavailable
                          </span>
                        )}

                        <button
                          onClick={() => setActiveModalTrack(track)}
                          className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white rounded-lg text-xs font-mono transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Info size={12} /> Dossier
                        </button>
                      </div>

                      {track.soundcloudAlbumUrl && isValidSoundCloudUrl(track.soundcloudAlbumUrl) && (
                        <a
                          href={track.soundcloudAlbumUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 bg-orange-500/15 hover:bg-orange-500/25 text-orange-300 border border-orange-500/30 rounded-lg text-xs font-mono transition-colors flex items-center gap-1 font-bold"
                          title="Open full album on SoundCloud"
                        >
                          <Music2 size={11} /> Album <ExternalLink size={10} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
            })}
          </div>
        )}

      </div>

      {/* Track Detail Dossier Modal */}
      <AnimatePresence>
        {activeModalTrack && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/90 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-2xl w-full bg-slate-900 border border-white/15 rounded-2xl overflow-hidden shadow-2xl relative max-h-[90vh] flex flex-col"
            >
              {/* Header */}
              <div className="p-5 bg-slate-950 border-b border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-cyan-400 block mb-1">
                    Official Track Dossier // {activeModalTrack.releaseType}
                  </span>
                  <h3 className="text-xl font-black text-white">{activeModalTrack.songTitle}</h3>
                </div>
                <button
                  onClick={() => setActiveModalTrack(null)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                  aria-label="Close track dossier"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 overflow-y-auto space-y-5 text-xs text-slate-300">
                <div className="flex flex-col sm:flex-row gap-5 items-start">
                  {activeModalTrack.coverArtwork ? (
                    <img
                      src={activeModalTrack.coverArtwork}
                      alt={activeModalTrack.songTitle}
                      className="w-32 h-32 rounded-xl object-cover shrink-0 border border-white/10"
                    />
                  ) : (
                    <NeutralArtworkPlaceholder className="w-32 h-32 rounded-xl shrink-0 border border-white/10" iconSize={32} />
                  )}
                  <div className="space-y-2 flex-1">
                    <p><strong>Artist:</strong> <span className="text-white">ZPHRIS (Zephyris)</span></p>
                    <p><strong>Label:</strong> <span className="text-white">GR Studios AI</span></p>
                    <p><strong>Album:</strong> <span className="text-cyan-400">{activeModalTrack.album}</span></p>
                    <p><strong>Genre:</strong> <span className="text-purple-300">{activeModalTrack.genre}</span></p>
                    <p><strong>Music Style:</strong> <span className="text-emerald-400">{activeModalTrack.musicStyle}</span></p>
                    <p><strong>Release Date:</strong> <span>{activeModalTrack.releaseDate}</span></p>
                    <p><strong>Lyrics Status:</strong> <span>{activeModalTrack.lyricsStatus}</span></p>
                    {activeModalTrack.soundcloudAlbumUrl && isValidSoundCloudUrl(activeModalTrack.soundcloudAlbumUrl) && (
                      <p className="pt-1">
                        <strong>SoundCloud Album:</strong>{' '}
                        <a
                          href={activeModalTrack.soundcloudAlbumUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-orange-400 hover:text-orange-300 underline font-mono text-[11px]"
                        >
                          <Music2 size={11} /> Open Full Album on SoundCloud <ExternalLink size={10} />
                        </a>
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-4 bg-black/40 border border-white/5 rounded-xl space-y-2">
                  <strong className="text-white font-mono uppercase text-[10px] tracking-wider block">Description & Audio Concept</strong>
                  <p className="text-slate-300 leading-relaxed">{activeModalTrack.description}</p>
                </div>

                {activeModalTrack.tracks && activeModalTrack.tracks.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between">
                      <strong className="text-white font-mono uppercase text-[10px] tracking-wider">Project Tracklist ({activeModalTrack.tracks.length} Cuts)</strong>
                      <button
                        onClick={() => playAlbum(activeModalTrack.tracks as any)}
                        className="px-3 py-1 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 rounded-lg text-[11px] font-mono flex items-center gap-1 cursor-pointer font-bold"
                      >
                        <Play size={11} className="fill-current" /> Play Entire Album
                      </button>
                    </div>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {activeModalTrack.tracks.map((tItem: any, tidx: number) => {
                        const isThisTrackPlaying = currentTrack?.id === tItem.id;
                        const hasAudio = !!tItem.audioUrl;
                        return (
                          <div
                            key={tItem.id || tidx}
                            className={`p-3 bg-black/40 border rounded-xl flex items-center justify-between gap-3 ${
                              isThisTrackPlaying ? 'border-cyan-400/50 bg-cyan-950/20' : 'border-white/5'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {hasAudio ? (
                                <button
                                  onClick={() => {
                                    if (isThisTrackPlaying) {
                                      togglePlay();
                                    } else {
                                      playTrack(tItem, activeModalTrack.tracks as any);
                                    }
                                  }}
                                  className="w-7 h-7 rounded-lg bg-white/10 hover:bg-cyan-500 hover:text-slate-950 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                                >
                                  {isThisTrackPlaying && isPlaying ? (
                                    <Pause size={12} className="fill-current" />
                                  ) : (
                                    <Play size={12} className="fill-current ml-0.5" />
                                  )}
                                </button>
                              ) : (
                                <span className="w-7 h-7 rounded-lg bg-white/5 text-slate-600 flex items-center justify-center text-xs font-mono shrink-0">-</span>
                              )}
                              <span className="w-5 text-center text-[11px] font-mono text-slate-500">{tItem.trackNumber || tidx + 1}</span>
                              <div className="min-w-0">
                                <h6 className="text-xs font-bold text-white truncate">{tItem.songTitle || tItem.title}</h6>
                                <p className="text-[10px] font-mono text-slate-400">{hasAudio ? 'Ready for Streaming' : 'Audio Pending'}</p>
                              </div>
                            </div>
                            <span className="text-[10px] font-mono px-2 py-0.5 bg-white/5 text-slate-400 rounded shrink-0">{tItem.lyricsStatus || 'Available'}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="p-4 bg-black/40 border border-white/5 rounded-xl space-y-2 font-mono text-[11px]">
                  <strong className="text-white uppercase text-[10px] tracking-wider block">Production Credits & Rights</strong>
                  <p className="text-slate-400">Credits: {activeModalTrack.credits}</p>
                  <p className="text-slate-400">Copyright: {activeModalTrack.copyright}</p>
                  {/* Display ISRC/UPC ONLY when configured */}
                  {activeModalTrack.isrc && <p className="text-slate-400">ISRC: <span className="text-white">{activeModalTrack.isrc}</span></p>}
                  {activeModalTrack.upc && <p className="text-slate-400">UPC: <span className="text-white">{activeModalTrack.upc}</span></p>}
                </div>

                <div className="p-4 bg-purple-500/10 border border-purple-500/20 rounded-xl space-y-2">
                  <div className="flex items-center gap-2 text-purple-300 font-bold">
                    <ShieldCheck size={16} /> Licensing Availability
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Master and synchronization rights for this track are managed directly by GR Studios AI. Submit an inquiry through the Licensing section to secure clearance for film, streaming, gaming, or commercial broadcast.
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-950 border-t border-white/10 flex items-center justify-between">
                <span className="text-[10px] font-mono text-slate-500">GR Studios AI Official Rights Portal</span>
                <button
                  onClick={() => setActiveModalTrack(null)}
                  className="px-4 py-2 bg-white text-black font-black uppercase text-xs rounded-lg hover:bg-cyan-400 transition-colors cursor-pointer"
                >
                  Close Dossier
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </section>
  );
};
