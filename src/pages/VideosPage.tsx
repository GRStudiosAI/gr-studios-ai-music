import { apiFetch } from "../../../packages/api-client/index.mjs";
import {collection,onSnapshot,query,where} from 'firebase/firestore';
import {db} from '../lib/firebase';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { slugifyWithId } from '../lib/slugUtils';
import { Video, Play, Filter, Search, Film, MonitorPlay } from 'lucide-react';
import { useMusicPlayer, getTrackMediaType } from '../contexts/MusicPlayerContext';
import { MusicRelease } from '../types/artist';
import { NeutralArtworkPlaceholder } from '../components/music/NeutralArtworkPlaceholder';
import { resolveMediaUrl } from '../lib/mediaUtils';

export default function VideosPage() {
  const { playTrack, currentTrack, isPlaying, setIsVideoExpanded } = useMusicPlayer();
  const [videos, setVideos] = useState<MusicRelease[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<string>('All');

  const [revision,setRevision]=useState(0);
  useEffect(()=>onSnapshot(query(collection(db,'movies'),where('published','==',true)),()=>setRevision(v=>v+1),console.error),[]);
  useEffect(() => {
    let cancelled = false;
    apiFetch('/api/sync/videos')
      .then(async response => {
        if (!response.ok) throw new Error(`Video catalog request failed (HTTP ${response.status}).`);
        return response.json();
      })
      .then(data => {
        if (cancelled) return;
        const records = Array.isArray(data.videos) ? data.videos : [];
        setVideos(records.map((record: any) => ({
          ...record,
          songTitle: record.songTitle || record.title || 'Untitled Video',
          album: record.album || 'GR Studios Release',
          releaseType: 'Promotional',
          releaseDate: record.releaseDate || '',
          musicStyle: 'Video',
          lyricsStatus: 'Pending',
          coverArtwork: record.coverArtwork || '',
          explicit: false,
          copyright: '',
          credits: record.artistName || 'GR Studios AI',
          displayOrder: 0,
          published: true,
          mediaType: 'video',
        } as MusicRelease)));
      })
      .catch(err => { if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load videos.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [revision]);

  const videoItems = videos.filter(item =>
    (item.mediaType === 'video' || Boolean(item.videoUrl) || Boolean(item.mimeType?.startsWith('video')) || getTrackMediaType(item) === 'video') && item.published === true
  );

  const genres = ['All', ...Array.from(new Set(videoItems.map(item => item.genre || 'Cinematic')))];

  const filteredVideos = videoItems.filter(item => {
    const matchesSearch = item.songTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (item.album && item.album.toLowerCase().includes(searchQuery.toLowerCase())) ||
                          (item.genre && item.genre.toLowerCase().includes(searchQuery.toLowerCase())) ||
                          (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesGenre = selectedGenre === 'All' || item.genre === selectedGenre;
    return matchesSearch && matchesGenre;
  });

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-4 py-4 sm:py-10 space-y-4">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-purple-950/80 via-slate-900 to-cyan-950/80 border border-purple-500/30 p-6 sm:p-10 shadow-2xl backdrop-blur-2xl">
        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
          <Film size={180} className="text-cyan-400" />
        </div>
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono bg-purple-500/20 text-purple-300 border border-purple-500/40">
            <MonitorPlay size={14} />
            <span>GR Studios Dedicated Video Catalog</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight uppercase">
            Official Video Masters & Movies
          </h1>
          <p className="text-sm sm:text-base text-slate-300 font-mono">
            High-definition MP4 video releases, cinematic visualizers, and live studio performances stored on Cloudflare R2 movies bucket and streamed via the universal media player.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-slate-950/60 border border-white/10 rounded-2xl p-4 backdrop-blur-xl">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search video catalog by title, project, or genre..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900 border border-white/15 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 font-mono transition-all"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <Filter size={14} className="text-cyan-400 shrink-0 ml-1" />
          {genres.slice(0, 6).map((genre) => (
            <button
              key={genre}
              onClick={() => setSelectedGenre(genre)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono transition-all cursor-pointer whitespace-nowrap ${
                selectedGenre === genre
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_15px_rgba(34,211,238,0.4)]'
                  : 'bg-slate-900 text-slate-300 hover:text-white border border-white/10'
              }`}
            >
              {genre}
            </button>
          ))}
        </div>
      </div>

      {/* Videos Grid / Empty State */}
      {filteredVideos.length === 0 ? (
        <div className="text-center py-20 bg-slate-950/40 border border-white/10 rounded-3xl p-8 space-y-4">
          <Film size={48} className="mx-auto text-slate-600 opacity-50" />
          <h3 className="text-base font-bold text-white uppercase tracking-wider font-mono">No Video Releases Found</h3>
            {loading ? <p className="text-xs text-slate-400 font-mono max-w-sm mx-auto">Loading published videos…</p> : error ? <p role="alert" className="text-xs text-rose-300 font-mono max-w-sm mx-auto">{error}</p> : <p className="text-xs text-slate-400 font-mono max-w-sm mx-auto">
            No video records currently populate this feed. Upload a video to share it here.
          </p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVideos.map((videoItem) => {
            const isCurrentlyPlaying = currentTrack?.id === videoItem.id && isPlaying;
            const resolvedCover = videoItem.coverArtwork ? (resolveMediaUrl(videoItem.coverArtwork, 'image', 'video') || videoItem.coverArtwork) : null;

            return (
              <div
                key={videoItem.id}
                className="group relative bg-slate-900/80 border border-white/15 hover:border-cyan-500/50 rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-[0_10px_30px_rgba(34,211,238,0.15)] flex flex-col"
              >
                {/* Thumbnail / Video Preview Area */}
                <div className="relative aspect-video bg-black overflow-hidden">
                  {resolvedCover ? (
                    <img
                      src={resolvedCover}
                      alt={videoItem.songTitle}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  ) : (
                    <video src={(videoItem.videoUrl || '')+'#t=0.1'} muted preload="metadata" className="w-full h-full object-cover"/>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-black/30 opacity-80 group-hover:opacity-60 transition-opacity" />

                  {/* Top Badge */}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono bg-purple-500/30 text-purple-200 border border-purple-500/40 backdrop-blur-md">
                    <Video size={12} />
                    <span>MP4 HD Video</span>
                  </div>

                  {/* Play Button Overlay */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40 backdrop-blur-[2px]">
                    <button
                      onClick={() => {
                        playTrack(videoItem);
                        setIsVideoExpanded(true);
                      }}
                      className="w-14 h-14 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center shadow-[0_0_25px_rgba(34,211,238,0.6)] transform group-hover:scale-110 transition-transform cursor-pointer"
                      title="Watch Video"
                    >
                      <Play size={24} className="fill-current ml-1 text-slate-950" />
                    </button>
                  </div>
                </div>

                {/* Details Section */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest">
                        {videoItem.genre || 'Cinematic'} • {videoItem.album || 'GR Studios Release'}
                      </span>
                      {isCurrentlyPlaying && (
                        <span className="flex items-center gap-1 text-[10px] font-mono text-purple-300 bg-purple-500/20 px-2 py-0.5 rounded-full border border-purple-500/30 animate-pulse">
                          Playing
                        </span>
                      )}
                    </div>
                    <Link
                      to={`/videos/${slugifyWithId(videoItem.songTitle, videoItem.id)}`}
                      className="text-base font-bold text-white uppercase tracking-tight hover:text-cyan-300 transition-colors block"
                    >
                      {videoItem.songTitle}
                    </Link>
                    {videoItem.description && <p className="text-xs text-slate-400 line-clamp-2 font-mono">{videoItem.description}</p>}
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                    <Link
                      to={`/videos/${slugifyWithId(videoItem.songTitle, videoItem.id)}`}
                      className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 uppercase tracking-wider font-bold"
                    >
                      Video Page &rarr;
                    </Link>
                    <button
                      onClick={() => {
                        playTrack(videoItem);
                        setIsVideoExpanded(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500 hover:text-slate-950 border border-cyan-500/30 text-cyan-300 text-xs font-mono font-bold transition-all cursor-pointer flex items-center gap-2"
                    >
                      <Play size={14} className="fill-current" />
                      <span>Watch Now</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
