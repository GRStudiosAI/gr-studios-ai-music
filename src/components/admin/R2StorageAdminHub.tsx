import { apiFetch } from "../../../../packages/api-client/index.mjs";
import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Cloud,
  Database,
  Film,
  Upload,
  CheckCircle,
  AlertTriangle,
  RefreshCcw,
  Play,
  Trash2,
  Edit2,
  Plus,
  Server,
  FileCheck,
  HardDrive,
  Eye,
  X,
  Sparkles,
  ShieldCheck,
  Disc,
} from 'lucide-react';
import {
  fetchR2Status,
  R2ConfigStatus,
  backupTrackToR2,
  backupBatchToR2,
  fetchR2MusicBackups,
  uploadMovieFileToR2,
  saveMovieRecord,
  fetchMovies,
  deleteMovieRecord,
} from '../../lib/r2Client';
import { R2MusicBackup, MovieRecord, MusicRelease } from '../../types/artist';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';

interface R2StorageAdminHubProps {
  catalogTracks: MusicRelease[];
}

export const R2StorageAdminHub: React.FC<R2StorageAdminHubProps> = ({ catalogTracks }) => {
  const { playTrack } = useMusicPlayer();

  const [status, setStatus] = useState<R2ConfigStatus | null>(null);
  const [backups, setBackups] = useState<Record<string, R2MusicBackup>>({});
  const [movies, setMovies] = useState<MovieRecord[]>([]);
  const [loadingStatus, setLoadingStatus] = useState(true);

  // Backup loading states
  const [backingUpTrackId, setBackingUpTrackId] = useState<string | null>(null);
  const [isBatchBackingUp, setIsBatchBackingUp] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);

  // Movie Upload / Edit Form State
  const [isMovieModalOpen, setIsMovieModalOpen] = useState(false);
  const [editingMovie, setEditingMovie] = useState<MovieRecord | null>(null);
  const [selectedMovieFile, setSelectedMovieFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploadingMovie, setIsUploadingMovie] = useState(false);

  // Form Fields
  const [movieTitle, setMovieTitle] = useState('');
  const [movieSynopsis, setMovieSynopsis] = useState('');
  const [moviePosterUrl, setMoviePosterUrl] = useState('');
  const [movieGenre, setMovieGenre] = useState('Sci-Fi / Cyberpunk');
  const [movieReleaseDate, setMovieReleaseDate] = useState('2026');
  const [movieRuntime, setMovieRuntime] = useState('1h 45m');
  const [movieStatus, setMovieStatus] = useState<'published' | 'draft' | 'archived'>('published');
  const [movieDirector, setMovieDirector] = useState('GR Studios AI Visual Lab');
  const [movieRating, setMovieRating] = useState('PG-13');

  const [hubNotification, setHubNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Migration Preview State
  const [migrationItems, setMigrationItems] = useState<any[]>([]);
  const [migrationSummary, setMigrationSummary] = useState<{ total: number; aligned: number; needsMigration: number }>({ total: 0, aligned: 0, needsMigration: 0 });
  const [loadingMigration, setLoadingMigration] = useState(false);
  const [isExecutingMigration, setIsExecutingMigration] = useState(false);

  useEffect(() => {
    loadR2Data();
    fetchMigrationPreview();
  }, []);

  const loadR2Data = async () => {
    setLoadingStatus(true);
    try {
      const [statusRes, backupRes, movieRes] = await Promise.all([
        fetchR2Status(),
        fetchR2MusicBackups(),
        fetchMovies(),
      ]);
      setStatus(statusRes);
      setBackups(backupRes);
      setMovies(movieRes);
    } catch (e) {
      console.warn('R2 Hub Data Load Error:', e);
    } finally {
      setLoadingStatus(false);
    }
  };

  const fetchMigrationPreview = async () => {
    setLoadingMigration(true);
    try {
      const res = await apiFetch('/api/r2/migration/preview');
      if (res.ok) {
        const data = await res.json();
        setMigrationItems(data.previewItems || []);
        setMigrationSummary(data.summary || { total: 0, aligned: 0, needsMigration: 0 });
      }
    } catch (e) {
      console.warn('Error fetching migration preview:', e);
    } finally {
      setLoadingMigration(false);
    }
  };

  const executeMigration = async () => {
    setIsExecutingMigration(true);
    try {
      const res = await apiFetch('/api/r2/migration/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify('success', data.message || 'Migration successfully completed');
        await fetchMigrationPreview();
      } else {
        notify('error', data.error || 'Failed to execute migration');
      }
    } catch (e: any) {
      notify('error', e.message || 'Migration request failed');
    } finally {
      setIsExecutingMigration(false);
    }
  };

  const notify = (type: 'success' | 'error', message: string) => {
    setHubNotification({ type, message });
    setTimeout(() => setHubNotification(null), 5000);
  };

  // Single Track Backup
  const handleBackupSingleTrack = async (track: MusicRelease) => {
    const mediaUrl = track.audioUrl || track.videoUrl;
    if (!mediaUrl) {
      notify('error', `Track "${track.songTitle}" has no valid audio URL to backup.`);
      return;
    }

    setBackingUpTrackId(track.id);
    const res = await backupTrackToR2(track.id, track.songTitle, mediaUrl);
    setBackingUpTrackId(null);

    if (res.success && res.backup) {
      setBackups((prev) => ({ ...prev, [track.id]: res.backup! }));
      notify('success', `Backed up "${track.songTitle}" to Cloudflare R2 bucket (${res.backup.r2Bucket}).`);
    } else {
      notify('error', res.error || `Failed to backup "${track.songTitle}". Verify R2 credentials on server.`);
    }
  };

  // Batch Backup Catalog
  const handleBatchBackup = async () => {
    const tracksWithAudio = catalogTracks.filter((t) => Boolean(t.audioUrl || t.videoUrl));
    if (tracksWithAudio.length === 0) {
      notify('error', 'No tracks with media URLs found in catalog.');
      return;
    }

    setIsBatchBackingUp(true);
    setBatchProgress({ done: 0, total: tracksWithAudio.length });

    const payload = tracksWithAudio.map((t) => ({
      id: t.id,
      songTitle: t.songTitle,
      audioUrl: t.audioUrl || t.videoUrl,
    }));

    const res = await backupBatchToR2(payload);
    setIsBatchBackingUp(false);
    setBatchProgress(null);

    if (res.success) {
      await loadR2Data();
      notify('success', `Completed R2 music backup for ${tracksWithAudio.length} tracks.`);
    } else {
      notify('error', 'Batch backup encountered errors. Check R2 server settings.');
    }
  };

  // Open Movie Modal
  const handleOpenMovieForm = (movie?: MovieRecord) => {
    if (movie) {
      setEditingMovie(movie);
      setMovieTitle(movie.title);
      setMovieSynopsis(movie.synopsis);
      setMoviePosterUrl(movie.posterUrl);
      setMovieGenre(movie.genre);
      setMovieReleaseDate(movie.releaseDate);
      setMovieRuntime(movie.runtime);
      setMovieStatus(movie.publicationStatus);
      setMovieDirector(movie.director || 'GR Studios AI');
      setMovieRating(movie.rating || 'PG-13');
    } else {
      setEditingMovie(null);
      setMovieTitle('');
      setMovieSynopsis('');
      setMoviePosterUrl('');
      setMovieGenre('Sci-Fi / Cyberpunk');
      setMovieReleaseDate('2026');
      setMovieRuntime('1h 45m');
      setMovieStatus('published');
      setMovieDirector('GR Studios AI Visual Lab');
      setMovieRating('PG-13');
    }
    setSelectedMovieFile(null);
    setUploadProgress(0);
    setIsMovieModalOpen(true);
  };

  // Save Movie Record & Upload Video
  const handleSaveMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movieTitle.trim()) {
      notify('error', 'Movie title is required.');
      return;
    }

    let videoUrl = editingMovie?.videoUrl || '';
    let objectKey = editingMovie?.r2ObjectKey || '';
    let fileSize = editingMovie?.fileSize || 0;

    // If a new video file is selected, upload directly to R2 movies bucket
    if (selectedMovieFile) {
      setIsUploadingMovie(true);
      setUploadProgress(1);

      const uploadRes = await uploadMovieFileToR2(selectedMovieFile, (pct) => {
        setUploadProgress(pct);
      });

      setIsUploadingMovie(false);

      if (!uploadRes.success || !uploadRes.publicUrl) {
        notify('error', uploadRes.error || 'Failed to upload movie video to Cloudflare R2 movies bucket.');
        return;
      }

      videoUrl = uploadRes.publicUrl;
      objectKey = uploadRes.objectKey || '';
      fileSize = selectedMovieFile.size;
    }

    if (!videoUrl) {
      notify('error', 'Please select a movie video file to upload to Cloudflare R2.');
      return;
    }

    const movieId = editingMovie?.id || `movie-${Date.now()}`;
    const record: MovieRecord = {
      id: movieId,
      title: movieTitle,
      synopsis: movieSynopsis,
      posterUrl: moviePosterUrl || 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?q=80&w=1000&auto=format&fit=crop',
      genre: movieGenre,
      releaseDate: movieReleaseDate,
      runtime: movieRuntime,
      published: movieStatus === 'published',
      publicationStatus: movieStatus,
      r2Bucket: status?.moviesBucket || 'gr-studios-movies',
      r2ObjectKey: objectKey,
      videoUrl,
      fileSize,
      director: movieDirector,
      rating: movieRating,
      createdAt: editingMovie?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const saveRes = await saveMovieRecord(record);
    if (saveRes.success) {
      notify('success', `Movie "${movieTitle}" saved to R2 bucket (${record.r2Bucket}).`);
      setIsMovieModalOpen(false);
      await loadR2Data();
    } else {
      notify('error', saveRes.error || 'Failed to save movie record metadata.');
    }
  };

  // Delete Movie
  const handleDeleteMovie = async (movie: MovieRecord) => {
    if (!confirm(`Are you sure you want to delete movie "${movie.title}" and remove its file from R2?`)) return;

    const res = await deleteMovieRecord(movie.id, movie.r2ObjectKey);
    if (res.success) {
      notify('success', `Movie "${movie.title}" deleted.`);
      await loadR2Data();
    } else {
      notify('error', res.error || 'Failed to delete movie.');
    }
  };

  // Preview Movie in Universal Player
  const handlePreviewMovie = (movie: MovieRecord) => {
    playTrack({
      id: movie.id,
      songTitle: movie.title,
      album: 'GR Studios AI Cinema',
      releaseType: 'Promotional',
      releaseDate: movie.releaseDate,
      genre: movie.genre,
      musicStyle: 'Movie / Film',
      description: movie.synopsis,
      lyricsStatus: 'Vocal / Beatbox',
      videoUrl: movie.videoUrl,
      mediaType: 'video',
      coverArtwork: movie.posterUrl,
      explicit: false,
      copyright: '© 2026 GR Studios AI',
      credits: movie.director || 'GR Studios AI',
      published: true,
      displayOrder: 1,
    });
  };

  return (
    <div className="space-y-8">
      {/* Toast Notification */}
      {hubNotification && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-sm font-mono ${
            hubNotification.type === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-300'
              : 'bg-red-950/90 border-red-500/40 text-red-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {hubNotification.type === 'success' ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
            <span>{hubNotification.message}</span>
          </div>
          <button onClick={() => setHubNotification(null)} className="cursor-pointer hover:text-white">
            <X size={16} />
          </button>
        </motion.div>
      )}

      {/* R2 Connection & Bucket Status Header */}
      <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 sm:p-6 shadow-2xl backdrop-blur-xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
            <div className="p-2.5 sm:p-3 bg-gradient-to-br from-orange-500/20 to-amber-500/20 border border-orange-500/40 rounded-xl text-orange-400 shrink-0">
              <Cloud size={22} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white uppercase tracking-tight break-words">
                  Cloudflare R2 Dual-Bucket Architecture
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold border shrink-0 ${
                    status?.configured
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {status?.configured ? 'Active & Configured' : 'Credentials Required'}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-1 break-words">
                Supabase Primary Music • R2 Music Backup Bucket • R2 Primary Movies Bucket
              </p>
            </div>
          </div>

          <button
            onClick={loadR2Data}
            disabled={loadingStatus}
            className="w-full sm:w-auto px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-cyan-400 rounded-xl text-xs font-mono flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
          >
            <RefreshCcw size={14} className={loadingStatus ? 'animate-spin' : ''} />
            <span>Verify Status</span>
          </button>
        </div>

        {/* Bucket Status Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
          {/* 1. Albums Bucket */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-emerald-500/30 flex items-start gap-3">
            <Disc size={20} className="text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-col gap-1">
                <h4 className="text-xs font-bold text-white font-mono uppercase">1. Albums R2 Bucket</h4>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30 break-all">
                  albums (https://albums.grstudios.shop)
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Stores complete album release assets: album audio files for all songs, album covers, artwork, and masters.
              </p>
            </div>
          </div>

          {/* 2. Individual Music Bucket */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-purple-500/30 flex items-start gap-3">
            <HardDrive size={20} className="text-purple-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-col gap-1">
                <h4 className="text-xs font-bold text-white font-mono uppercase">2. Individual Music R2 Bucket</h4>
                <span className="text-[10px] font-mono text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/30 break-all">
                  music (https://music.grstudios.shop)
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Stores independently released standalone songs and individual song covers ONLY.
              </p>
            </div>
          </div>

          {/* 3. Movies & Video Bucket */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-cyan-500/30 flex items-start gap-3">
            <Film size={20} className="text-cyan-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-col gap-1">
                <h4 className="text-xs font-bold text-white font-mono uppercase">3. Movies & Video R2 Bucket</h4>
                <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/30 break-all">
                  movies (https://movies.grstudios.shop)
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Stores MP4 videos and full-length video playback assets.
              </p>
            </div>
          </div>

          {/* 4. User Accounts Bucket */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-amber-500/30 flex items-start gap-3">
            <ShieldCheck size={20} className="text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-col gap-1">
                <h4 className="text-xs font-bold text-white font-mono uppercase">4. User Accounts R2 Bucket</h4>
                <span className="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30 break-all">
                  grstudios-user-accounts (http://account-images.grstudios.shop)
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Stores user profile avatars and account-specific images.
              </p>
            </div>
          </div>

          {/* 5. Shop Assets Bucket */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-500/30 flex items-start gap-3">
            <Server size={20} className="text-slate-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-col gap-1">
                <h4 className="text-xs font-bold text-white font-mono uppercase">5. Store Assets R2 Bucket</h4>
                <span className="text-[10px] font-mono text-slate-400 bg-slate-500/10 px-2 py-0.5 rounded border border-slate-500/30 break-all">
                  grstudios-shop-assets (http://shop-assets.grstudios.shop)
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Stores merchandise and store platform assets.
              </p>
            </div>
          </div>
        </div>

        {/* Missing Credential Notice */}
        {!status?.configured && (
          <div className="mt-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono space-y-2">
            <div className="flex items-center gap-2 font-bold uppercase">
              <AlertTriangle size={16} /> Server R2 Environment Variables Notice
            </div>
            <p className="text-slate-300 leading-relaxed">
              Cloudflare R2 server credentials (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`) are read from server environment settings.
            </p>
          </div>
        )}
      </div>

      {/* SECTION 1: MUSIC BACKUP MANAGEMENT */}
      <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 sm:p-6 shadow-2xl backdrop-blur-xl space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-black text-white uppercase tracking-tight flex items-center gap-2">
              <Database size={18} className="text-purple-400 shrink-0" />
              <span>Music Catalog R2 Backup Hub</span>
            </h3>
            <p className="text-xs text-slate-400 font-mono mt-0.5 break-words">
              Copy audio masters from Supabase to `R2_MUSIC_BUCKET` for redundancy and disaster recovery
            </p>
          </div>

          <button
            onClick={handleBatchBackup}
            disabled={isBatchBackingUp || !status?.configured}
            className="w-full sm:w-auto px-4 py-2.5 bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 disabled:opacity-50 text-white text-xs font-mono font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer shrink-0"
          >
            <Upload size={14} className={isBatchBackingUp ? 'animate-bounce' : ''} />
            <span>{isBatchBackingUp ? 'Backing Up Catalog...' : 'Backup All Tracks to R2'}</span>
          </button>
        </div>

        {batchProgress && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-mono text-purple-300">
              <span>Backing up catalog masters to R2...</span>
              <span>
                {batchProgress.done} / {batchProgress.total}
              </span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${Math.round((batchProgress.done / batchProgress.total) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Tracks List: Responsive Stacked Cards on Mobile, Table on Desktop */}
        {/* Mobile View (< md) */}
        <div className="md:hidden divide-y divide-white/10">
          {catalogTracks.length === 0 ? (
            <div className="py-8 text-center text-slate-500 font-mono text-xs">
              No catalog tracks found to backup.
            </div>
          ) : (
            catalogTracks.map((track, idx) => {
              const backup = backups[track.id];
              const isBackingUp = backingUpTrackId === track.id;

              return (
                <div key={`mob-${track.id || 'trk'}-${idx}`} className="py-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-white text-sm break-words">{track.songTitle}</h4>
                      <p className="text-[11px] text-cyan-400 font-mono mt-0.5">
                        Album: {track.album || 'Single'}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {backup?.verified ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] whitespace-nowrap">
                          <CheckCircle size={12} />
                          Verified ({Math.round(backup.fileSize / 1024)} KB)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 text-slate-400 border border-white/10 text-[10px] whitespace-nowrap">
                          Not Backed Up
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="bg-slate-950/80 p-2.5 rounded-xl border border-white/5 text-[10px] font-mono text-slate-400 break-all">
                    <span className="text-slate-500 block text-[9px] uppercase">Primary Source:</span>
                    {track.audioUrl || track.videoUrl || 'No Source'}
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      onClick={() => handleBackupSingleTrack(track)}
                      disabled={isBackingUp || !status?.configured}
                      className="w-full sm:w-auto px-4 py-2 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-300 rounded-xl text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                    >
                      <Cloud size={13} className={isBackingUp ? 'animate-spin' : ''} />
                      <span>{isBackingUp ? 'Backing up...' : backup ? 'Re-verify R2 Backup' : 'Backup to R2'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop & Tablet Table (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-white/10 text-slate-400 uppercase text-[10px]">
                <th className="pb-3 font-bold">Track Title</th>
                <th className="pb-3 font-bold">Album</th>
                <th className="pb-3 font-bold">Supabase Primary Source</th>
                <th className="pb-3 font-bold">R2 Backup Status</th>
                <th className="pb-3 text-right font-bold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {catalogTracks.map((track, idx) => {
                const backup = backups[track.id];
                const isBackingUp = backingUpTrackId === track.id;

                return (
                  <tr key={`desktop-${track.id || 'trk'}-${idx}`} className="hover:bg-white/5 transition-colors">
                    <td className="py-3 pr-2 font-bold text-white max-w-xs truncate">{track.songTitle}</td>
                    <td className="py-3 px-2 text-cyan-400 truncate">{track.album || 'Single'}</td>
                    <td className="py-3 px-2 text-slate-400 max-w-xs truncate text-[10px]">
                      {track.audioUrl || track.videoUrl || 'No Source'}
                    </td>
                    <td className="py-3 px-2 whitespace-nowrap">
                      {backup?.verified ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px]">
                          <CheckCircle size={12} />
                          Verified R2 Backup ({Math.round(backup.fileSize / 1024)} KB)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 text-slate-400 border border-white/10 text-[10px]">
                          Not Backed Up
                        </span>
                      )}
                    </td>
                    <td className="py-3 pl-2 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleBackupSingleTrack(track)}
                        disabled={isBackingUp || !status?.configured}
                        className="px-3 py-1.5 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-300 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                      >
                        <Cloud size={12} className={isBackingUp ? 'animate-spin' : ''} />
                        <span>{isBackingUp ? 'Backing up...' : backup ? 'Re-verify R2' : 'Backup to R2'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 1.5: R2 STORAGE ARCHITECTURE & MIGRATION PREVIEW */}
      <div className="bg-slate-900/80 border border-emerald-500/30 rounded-2xl p-4 sm:p-6 shadow-2xl backdrop-blur-xl space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-black text-white uppercase tracking-tight flex items-center gap-2">
              <FileCheck size={18} className="text-emerald-400 shrink-0" />
              <span>R2 Storage Migration Preview & Alignment Verification</span>
            </h3>
            <p className="text-xs text-slate-400 font-mono mt-0.5 break-words">
              Inspect current catalog object paths against authoritative 5-bucket rules (`albums`, `music`, `movies`, `grstudios-user-accounts`, `grstudios-shop-assets`)
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchMigrationPreview}
              disabled={loadingMigration}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RefreshCcw size={13} className={loadingMigration ? 'animate-spin' : ''} />
              <span>Refresh Preview</span>
            </button>

            <button
              onClick={executeMigration}
              disabled={isExecutingMigration || migrationSummary.needsMigration === 0}
              className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white text-xs font-mono font-bold rounded-xl flex items-center gap-1.5 shadow-lg transition-all cursor-pointer disabled:opacity-50"
            >
              <Sparkles size={13} className={isExecutingMigration ? 'animate-spin' : ''} />
              <span>{isExecutingMigration ? 'Migrating Assets...' : 'Run Storage Migration & Verification'}</span>
            </button>
          </div>
        </div>

        {/* Summary Badges */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 bg-slate-950/60 rounded-xl border border-white/5 flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400">Total Scanned Media Assets</span>
            <span className="text-sm font-bold font-mono text-white">{migrationSummary.total}</span>
          </div>

          <div className="p-3 bg-slate-950/60 rounded-xl border border-emerald-500/30 flex items-center justify-between">
            <span className="text-xs font-mono text-emerald-400 flex items-center gap-1">
              <CheckCircle size={13} /> Authoritative & Aligned
            </span>
            <span className="text-sm font-bold font-mono text-emerald-400">{migrationSummary.aligned}</span>
          </div>

          <div className="p-3 bg-slate-950/60 rounded-xl border border-amber-500/30 flex items-center justify-between">
            <span className="text-xs font-mono text-amber-400 flex items-center gap-1">
              <AlertTriangle size={13} /> Needs Alignment
            </span>
            <span className="text-sm font-bold font-mono text-amber-400">{migrationSummary.needsMigration}</span>
          </div>
        </div>

        {/* Migration Table */}
        <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-xl border border-white/10 bg-slate-950/60">
          <table className="w-full text-left text-xs font-mono">
            <thead className="sticky top-0 bg-slate-900 border-b border-white/10 text-slate-400 uppercase text-[10px] z-10">
              <tr>
                <th className="p-3 font-bold">Release Title</th>
                <th className="p-3 font-bold">Type / Asset</th>
                <th className="p-3 font-bold">Current URL & Identified Bucket</th>
                <th className="p-3 font-bold">Authoritative Target Bucket</th>
                <th className="p-3 font-bold text-right">Alignment Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {migrationItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-500 font-mono text-xs">
                    {loadingMigration ? 'Scanning catalog and R2 endpoints...' : 'No catalog items found or all assets aligned.'}
                  </td>
                </tr>
              ) : (
                migrationItems.map((item, idx) => (
                  <tr key={`mig-${item.id}-${idx}`} className="hover:bg-white/5 transition-colors">
                    <td className="p-3 font-bold text-white max-w-xs truncate">{item.title}</td>
                    <td className="p-3 text-cyan-400">
                      <span className="px-2 py-0.5 bg-cyan-500/10 border border-cyan-500/30 rounded text-[10px]">
                        {item.releaseType} ({item.assetType})
                      </span>
                    </td>
                    <td className="p-3 max-w-xs truncate text-slate-400 text-[10px]">
                      <div className="truncate">{item.currentUrl}</div>
                      <div className="text-[9px] text-slate-500 uppercase">Bucket: {item.currentBucket}</div>
                    </td>
                    <td className="p-3 text-emerald-400 font-bold text-[11px]">
                      {item.targetBucket}
                    </td>
                    <td className="p-3 text-right">
                      {item.status === 'Aligned' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px]">
                          <CheckCircle size={11} /> Aligned
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px]">
                          <AlertTriangle size={11} /> Needs Alignment
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 2: MOVIES & FILM CATALOG MANAGEMENT */}
      <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 sm:p-6 shadow-2xl backdrop-blur-xl space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-black text-white uppercase tracking-tight flex items-center gap-2">
              <Film size={18} className="text-cyan-400 shrink-0" />
              <span>GR Studios AI Cinema & Movies Hub</span>
            </h3>
            <p className="text-xs text-slate-400 font-mono mt-0.5 break-words">
              Direct upload and streaming of full-length films and videos hosted on `R2_MOVIES_BUCKET`
            </p>
          </div>

          <button
            onClick={() => handleOpenMovieForm()}
            className="w-full sm:w-auto px-4 py-2.5 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer shrink-0"
          >
            <Plus size={14} />
            <span>Upload New Movie to R2</span>
          </button>
        </div>

        {/* Movies Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {movies.map((movie, mIdx) => (
            <div
              key={`movie-${movie.id || 'm'}-${mIdx}`}
              className="bg-slate-950/80 border border-white/10 hover:border-cyan-500/40 rounded-2xl overflow-hidden transition-all group flex flex-col justify-between"
            >
              {/* Poster Banner */}
              <div className="relative h-48 bg-black overflow-hidden">
                <img
                  src={movie.posterUrl}
                  alt={movie.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />

                <span
                  className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold border backdrop-blur-md ${
                    movie.publicationStatus === 'published'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {movie.publicationStatus}
                </span>

                <button
                  onClick={() => handlePreviewMovie(movie)}
                  className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-cyan-500/80 hover:bg-cyan-400 text-slate-950 flex items-center justify-center shadow-2xl transition-all cursor-pointer opacity-90 group-hover:scale-110"
                  title="Preview in Universal Player"
                >
                  <Play size={20} className="fill-current ml-0.5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-4 space-y-2 flex-1">
                <div className="flex items-center justify-between text-[10px] font-mono text-cyan-400">
                  <span>{movie.genre}</span>
                  <span>
                    {movie.runtime} • {movie.releaseDate}
                  </span>
                </div>

                <h4 className="text-sm font-bold text-white truncate">{movie.title}</h4>
                <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">{movie.synopsis}</p>

                <div className="pt-2 text-[10px] font-mono text-slate-500 truncate">
                  R2 Key: {movie.r2ObjectKey || 'Custom URL'}
                </div>
              </div>

              {/* Actions Footer */}
              <div className="p-3 bg-slate-900/60 border-t border-white/5 flex items-center justify-between gap-2">
                <button
                  onClick={() => handlePreviewMovie(movie)}
                  className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
                  aria-label={`Preview ${movie.title}`}
                >
                  <Eye size={12} />
                  <span>Preview</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenMovieForm(movie)}
                    className="p-1.5 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white rounded-lg border border-white/10 cursor-pointer"
                    title="Edit Metadata"
                    aria-label={`Edit ${movie.title} Metadata`}
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    onClick={() => handleDeleteMovie(movie)}
                    className="p-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded-lg border border-red-500/30 cursor-pointer"
                    title="Delete Movie"
                    aria-label={`Delete ${movie.title}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MOVIE FORM MODAL */}
      {isMovieModalOpen && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-950 border border-white/15 rounded-2xl w-full max-w-2xl p-4 sm:p-6 shadow-2xl my-4 sm:my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <h3 className="text-base font-black text-white uppercase tracking-tight flex items-center gap-2">
                <Film size={18} className="text-cyan-400" />
                {editingMovie ? 'Edit Movie Record' : 'Upload New Movie to Cloudflare R2'}
              </h3>
              <button
                onClick={() => setIsMovieModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveMovie} className="space-y-4 pt-4 text-xs font-mono">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1">Movie Title *</label>
                  <input
                    type="text"
                    required
                    value={movieTitle}
                    onChange={(e) => setMovieTitle(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white"
                    placeholder="e.g. Zephyris: ShadowPulse Chronicles"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Genre *</label>
                  <input
                    type="text"
                    required
                    value={movieGenre}
                    onChange={(e) => setMovieGenre(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white"
                    placeholder="e.g. Sci-Fi / Cyberpunk"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Synopsis / Description</label>
                <textarea
                  rows={3}
                  value={movieSynopsis}
                  onChange={(e) => setMovieSynopsis(e.target.value)}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white"
                  placeholder="Enter full film overview and synopsis..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1">Release Date</label>
                  <input
                    type="text"
                    value={movieReleaseDate}
                    onChange={(e) => setMovieReleaseDate(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Runtime</label>
                  <input
                    type="text"
                    value={movieRuntime}
                    onChange={(e) => setMovieRuntime(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Publication Status</label>
                  <select
                    value={movieStatus}
                    onChange={(e) => setMovieStatus(e.target.value as any)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1">Poster Image URL</label>
                  <input
                    type="text"
                    value={moviePosterUrl}
                    onChange={(e) => setMoviePosterUrl(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white"
                    placeholder="https://..."
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Director / Credits</label>
                  <input
                    type="text"
                    value={movieDirector}
                    onChange={(e) => setMovieDirector(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>

              {/* R2 Movie Video File Upload */}
              <div className="p-4 rounded-xl bg-slate-900 border border-cyan-500/30 space-y-3">
                <label className="block text-cyan-400 font-bold">
                  Movie Video Master File (Uploads directly to R2 Movies Bucket)
                </label>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/mov,video/mkv"
                  onChange={(e) => setSelectedMovieFile(e.target.files?.[0] || null)}
                  className="w-full text-slate-300"
                />

                {isUploadingMovie && (
                  <div className="space-y-1 pt-2">
                    <div className="flex justify-between text-cyan-300">
                      <span>Uploading video file directly to Cloudflare R2...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-cyan-400 transition-all duration-200"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsMovieModalOpen(false)}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isUploadingMovie}
                  className="px-5 py-2 bg-gradient-to-r from-cyan-500 to-purple-600 text-slate-950 font-bold rounded-xl shadow-lg cursor-pointer disabled:opacity-50"
                >
                  {isUploadingMovie ? 'Uploading to R2...' : 'Save Movie Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
