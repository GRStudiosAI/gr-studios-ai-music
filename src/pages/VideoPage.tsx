import { apiFetch } from "../../../packages/api-client/index.mjs";
import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Film,
  Play,
  Share2,
  Calendar,
  Sparkles,
  ArrowLeft,
  Check,
  Disc,
  Info
} from 'lucide-react';
import { matchesSlugOrId, slugify } from '../lib/slugUtils';
import { resolveMediaUrl } from '../lib/mediaUtils';
import { useMusicPlayer } from '../contexts/MusicPlayerContext';
import { MusicRelease } from '../types/artist';

interface VideoRecord {
  id: string;
  title?: string;
  songTitle?: string;
  artistName?: string;
  artistId?: string;
  videoUrl?: string;
  audioUrl?: string;
  coverArtwork?: string;
  posterUrl?: string;
  genre?: string;
  album?: string;
  description?: string;
  releaseDate?: string;
  copyright?: string;
  duration?: number;
  slug?: string;
}

export default function VideoPage() {
  const { videoSlug, id } = useParams<{ videoSlug?: string; id?: string }>();
  const identifier = videoSlug || id || '';
  const navigate = useNavigate();
  const { playTrack, setIsVideoExpanded } = useMusicPlayer();

  const [video, setVideo] = useState<VideoRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadVideo() {
      if (!identifier) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      setVideo(null);

      try {
        const response = await apiFetch('/api/sync/videos', { cache: 'no-store' });
        if (!response.ok) {
          throw new Error(`Published video catalog request failed (HTTP ${response.status}).`);
        }
        const data = await response.json();
        const candidateVideos: VideoRecord[] = (Array.isArray(data.videos) ? data.videos : [])
          .filter((record: any) => record && record.published === true && (record.videoUrl || record.audioUrl))
          .map((record: any) => ({
            ...record,
            id: String(record.id),
            title: record.title || record.songTitle || 'Untitled Video',
            videoUrl: record.videoUrl || record.audioUrl,
            coverArtwork: record.coverArtwork || record.posterUrl || record.coverUrl || '',
            artistName: record.artistName || record.artist || 'GR Studios AI',
          }));

        if (cancelled) return;

        const matched = candidateVideos.find(v => matchesSlugOrId(v, identifier));
        if (matched) {
          setVideo(matched);
        } else {
          setError(`Music video "${identifier}" could not be located in the catalog.`);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load video details.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadVideo();
    return () => {
      cancelled = true;
    };
  }, [identifier]);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSendToUniversalPlayer = () => {
    if (!video) return;
    const release: MusicRelease = {
      id: video.id,
      songTitle: video.title || 'Untitled Video',
      album: video.album || 'GR Studios Release',
      releaseType: 'Promotional',
      releaseDate: video.releaseDate || new Date().toISOString(),
      genre: 'Video',
      description: video.description || '',
      musicStyle: 'Video',
      lyricsStatus: 'Pending',
      coverArtwork: video.coverArtwork || '',
      explicit: false,
      copyright: video.copyright || '',
      credits: video.artistName || 'GR Studios AI',
      displayOrder: 0,
      published: true,
      audioUrl: video.videoUrl || video.audioUrl || '',
      videoUrl: video.videoUrl,
      mediaType: 'video'
    };
    playTrack(release);
    setIsVideoExpanded(true);
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center font-mono">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin" />
          <p className="text-xs uppercase tracking-widest text-slate-400">Loading Video...</p>
        </div>
      </div>
    );
  }

  if (error || !video) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center font-mono space-y-6">
        <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400">
          <Film size={28} />
        </div>
        <h1 className="text-2xl font-black uppercase text-white tracking-wider">Video Not Found</h1>
        <p className="text-xs text-slate-400 max-w-md mx-auto">{error || 'The requested music video is not available.'}</p>
        <div className="flex items-center justify-center gap-4 pt-4">
          <button
            onClick={() => navigate(-1)}
            className="px-5 py-2.5 rounded-xl border border-white/20 text-slate-300 hover:text-white text-xs uppercase"
          >
            Go Back
          </button>
          <Link
            to="/videos"
            className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs uppercase"
          >
            Browse Videos
          </Link>
        </div>
      </div>
    );
  }

  const artistSlug = slugify(video.artistName || 'artist');
  const posterUrl = video.coverArtwork
    ? resolveMediaUrl(video.coverArtwork, 'image', 'video') || video.coverArtwork
    : '';

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8 font-mono">
      {/* Back button */}
      <div>
        <Link
          to="/videos"
          className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-cyan-400 transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Back to Video Catalog</span>
        </Link>
      </div>

      {/* The shared player owns video playback so navigation never creates a second stream. */}
      <div className="relative rounded-3xl overflow-hidden bg-black border border-white/10 shadow-2xl">
        <div className="relative w-full aspect-video flex flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950 text-slate-300 gap-5 p-6">
          {posterUrl && <img src={posterUrl} alt="" className="absolute inset-0 w-full h-full object-cover opacity-35" />}
          <div className="absolute inset-0 bg-gradient-to-br from-slate-950/70 via-slate-950/35 to-cyan-950/70" />
          <Film size={48} className="relative z-10 text-cyan-400 opacity-80" aria-hidden="true" />
          <button
            type="button"
            onClick={handleSendToUniversalPlayer}
            className="relative z-10 px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm uppercase flex items-center justify-center gap-2 transition-colors"
            aria-label={`Play ${video.title || 'video'}`}
          >
            <Play size={18} className="fill-current" aria-hidden="true" />
            <span>Play Video</span>
          </button>
          <p className="relative z-10 text-xs text-white/80">Playback continues in the GR Studios AI player as you browse.</p>
        </div>
      </div>

      {/* Metadata & Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/30">
                Official Video
              </span>
              {video.genre && (
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  {video.genre}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-white uppercase tracking-tight">
              {video.title || 'Untitled Video'}
            </h1>

            <div className="flex items-center gap-3 text-sm text-slate-300">
              <Link
                to={`/artists/${artistSlug}`}
                className="font-bold text-cyan-400 hover:underline"
              >
                {video.artistName || 'GR Studios AI'}
              </Link>
              {video.album && (
                <>
                  <span className="text-slate-600">•</span>
                  <Link
                    to={`/albums/${slugify(video.album)}`}
                    className="text-slate-400 hover:text-white flex items-center gap-1"
                  >
                    <Disc size={13} />
                    <span>{video.album}</span>
                  </Link>
                </>
              )}
              {video.releaseDate && (
                <>
                  <span className="text-slate-600">•</span>
                  <span className="text-slate-500 text-xs flex items-center gap-1">
                    <Calendar size={13} />
                    <span>{video.releaseDate}</span>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Description */}
          {video.description && (
            <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10 space-y-2">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <Info size={14} className="text-cyan-400" />
                <span>About this release</span>
              </h3>
              <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">
                {video.description}
              </p>
            </div>
          )}

          {/* Copyright / Credits */}
          {video.copyright && (
            <p className="text-[11px] text-slate-500">
              © {video.copyright}
            </p>
          )}
        </div>

        {/* Action Sidebar */}
        <div className="space-y-4">
          <div className="p-6 rounded-2xl bg-slate-900/70 border border-white/10 space-y-4">
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-widest">
              Quick Actions
            </h3>

            <button
              onClick={handleSendToUniversalPlayer}
              type="button"
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-slate-950 font-black text-xs uppercase flex items-center justify-center gap-2 transition-all shadow-lg shadow-cyan-500/20"
            >
              <Play size={16} className="fill-current" />
              <span>Play in GR Player</span>
            </button>

            <button
              onClick={handleShare}
              className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs uppercase border border-white/10 flex items-center justify-center gap-2 transition-all"
            >
              {copied ? (
                <>
                  <Check size={16} className="text-emerald-400" />
                  <span className="text-emerald-400">Link Copied!</span>
                </>
              ) : (
                <>
                  <Share2 size={16} />
                  <span>Share Video URL</span>
                </>
              )}
            </button>

            <Link
              to="/upload"
              className="w-full py-3 px-4 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 font-bold text-xs uppercase flex items-center justify-center gap-2 transition-all"
            >
              <Sparkles size={16} />
              <span>Upload Video Master</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

