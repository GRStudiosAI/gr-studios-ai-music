import { apiFetch } from "../../../../packages/api-client/index.mjs";
import { getVisibleDocuments } from '../../lib/visibleDocuments';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Upload, 
  X, 
  Music, 
  Video, 
  Film, 
  Disc, 
  ListMusic, 
  CheckCircle2, 
  AlertCircle, 
  ArrowUp, 
  ArrowDown, 
  Trash2, 
  Camera, 
  Play, 
  Pause, 
  Loader2, 
  Sparkles, 
  Plus, 
  Globe, 
  Lock, 
  Info, 
  Layers,
  FileAudio,
  FileVideo,
  Search,
  ExternalLink,
  ChevronRight
} from 'lucide-react';
import { useUpload } from '../../contexts/UploadContext';
import { useArtist } from '../../contexts/ArtistContext';
import { useAuth } from '../../contexts/AuthContext';
import { TrackItem, MusicRelease, AlbumRecord } from '../../types/artist';
import { db } from '../../lib/firebase';
import { collection, getDocs, doc, setDoc, query, serverTimestamp } from 'firebase/firestore';
import { slugify } from '../../lib/slugUtils';
import { Link } from 'react-router-dom';

interface UnifiedUploadStudioProps {
  onClose: () => void;
  onSuccess?: () => void;
}

interface PendingAlbumTrack {
  id: string;
  file?: File;
  title: string;
  trackNumber: number;
  duration?: string;
  audioUrl?: string;
  status: 'pending' | 'uploading' | 'completed' | 'error';
  errorMessage?: string;
}

const GENRE_OPTIONS = [
  'Electronic',
  'Ambient / Chill',
  'Hip Hop / Rap',
  'Synthwave',
  'Cinematic / Score',
  'Cyberpunk',
  'Pop',
  'Rock / Alternative',
  'R&B / Soul',
  'Experimental',
  'Acoustic / Instrumental'
];

const MOVIE_GENRE_OPTIONS = [
  'Sci-Fi / Cyberpunk',
  'Music Video',
  'Documentary',
  'Short Film',
  'Animation',
  'Concert / Live Session',
  'Visualizer / Art',
  'Cinematic Trailer',
  'Studio Behind-the-Scenes'
];

export const UnifiedUploadStudio: React.FC<UnifiedUploadStudioProps> = ({ onClose, onSuccess }) => {
  const { user, isAdmin, login } = useAuth();
  const { uploadFileToR2, isUploading: isR2Uploading } = useUpload();
  const { catalog, saveAlbum, saveCatalogItem, refreshCatalog } = useArtist();

  // Primary Dropdowns
  const [contentType, setContentType] = useState<'music' | 'movie'>('music');
  const [musicType, setMusicType] = useState<'single' | 'album' | 'playlist'>('single');
  const [destination, setDestination] = useState<string>('none');

  // Common metadata
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState(user?.displayName || 'GR Studios Artist');
  const [genre, setGenre] = useState(GENRE_OPTIONS[0]);
  const [releaseDate, setReleaseDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);

  // Files & URLs
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string>('');
  const [singleAudioFile, setSingleAudioFile] = useState<File | null>(null);
  const [singleAudioDuration, setSingleAudioDuration] = useState<string>('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string>('');

  // Album multi-track manager
  const [albumTracks, setAlbumTracks] = useState<PendingAlbumTrack[]>([]);

  // Playlist track manager
  const [playlistTrackIds, setPlaylistTrackIds] = useState<string[]>([]);
  const [trackSearchQuery, setTrackSearchQuery] = useState('');

  // Destination selections
  const [selectedExistingAlbumId, setSelectedExistingAlbumId] = useState<string>('');
  const [newAlbumTitle, setNewAlbumTitle] = useState('');
  const [selectedExistingPlaylistId, setSelectedExistingPlaylistId] = useState<string>('');
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');

  // Existing collections loaded from db
  const [existingPlaylists, setExistingPlaylists] = useState<any[]>([]);

  // Execution & Progress State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [overallProgress, setOverallProgress] = useState(0);
  const [progressStatus, setProgressStatus] = useState('');
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [uploadResult, setUploadResult] = useState<{
    success: boolean;
    message: string;
    viewUrl?: string;
    type?: string;
    title?: string;
  } | null>(null);

  // Audio Preview for Single Track
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);

  // Load existing playlists
  useEffect(() => {
    const loadPlaylists = async () => {
      try {
        const snap = await getVisibleDocuments('playlists');
        if (!snap.empty) {
          const loaded = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setExistingPlaylists(loaded);
        }
      } catch (err) {
        console.warn('Could not load playlists for dropdown:', err);
      }
    };
    loadPlaylists();
  }, []);

  // Filter available albums
  const availableAlbums = useMemo(() => {
    return catalog.filter(c => c.releaseType === 'Album' || c.id.startsWith('album-'));
  }, [catalog]);

  // Adjust destination options safely when contentType or musicType changes
  useEffect(() => {
    if (contentType === 'movie') {
      setDestination('movies');
    } else if (musicType === 'single') {
      if (destination === 'movies') setDestination('none');
    } else if (musicType === 'album') {
      if (destination !== 'new_album' && destination !== 'existing_album') {
        setDestination('new_album');
      }
    } else if (musicType === 'playlist') {
      if (destination !== 'new_playlist' && destination !== 'existing_playlist') {
        setDestination('new_playlist');
      }
    }
  }, [contentType, musicType]);

  // Handle Cover Art file selection
  const handleCoverSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setValidationErrors(prev => ({ ...prev, cover: 'Please select a valid image file (JPG, PNG, WEBP).' }));
      return;
    }
    setValidationErrors(prev => {
      const copy = { ...prev };
      delete copy.cover;
      return copy;
    });
    setCoverFile(file);
    const objectUrl = URL.createObjectURL(file);
    setCoverPreview(objectUrl);
  };

  // Handle Single Audio file selection
  const handleSingleAudioSelect = (file: File) => {
    if (!file.type.startsWith('audio/') && !file.name.match(/\.(mp3|wav|flac|m4a|aac|ogg)$/i)) {
      setValidationErrors(prev => ({ ...prev, audio: 'Please select a supported audio file (MP3, WAV, FLAC, M4A, OGG).' }));
      return;
    }
    setValidationErrors(prev => {
      const copy = { ...prev };
      delete copy.audio;
      return copy;
    });
    setSingleAudioFile(file);
    if (!title) {
      // Auto-suggest title from filename
      const clean = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      setTitle(clean);
    }

    // Attempt duration calculation
    try {
      const tempAudio = new Audio(URL.createObjectURL(file));
      tempAudio.onloadedmetadata = () => {
        const mins = Math.floor(tempAudio.duration / 60);
        const secs = Math.floor(tempAudio.duration % 60);
        setSingleAudioDuration(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
      };
    } catch {}
  };

  // Handle Video file selection
  const handleVideoSelect = (file: File) => {
    if (!file.type.startsWith('video/') && !file.name.match(/\.(mp4|webm|mov|mkv)$/i)) {
      setValidationErrors(prev => ({ ...prev, video: 'Please select a valid video file (MP4, WEBM, MOV).' }));
      return;
    }
    setValidationErrors(prev => {
      const copy = { ...prev };
      delete copy.video;
      return copy;
    });
    setVideoFile(file);
    setVideoPreview(URL.createObjectURL(file));
    if (!title) {
      const clean = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      setTitle(clean);
    }
  };

  // Handle multi-file audio selection for Album
  const handleMultiAudioSelect = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const validAudioFiles = fileArray.filter(f => f.type.startsWith('audio/') || f.name.match(/\.(mp3|wav|flac|m4a|aac|ogg)$/i));

    if (validAudioFiles.length === 0) {
      setValidationErrors(prev => ({ ...prev, albumTracks: 'No valid audio files found in selection.' }));
      return;
    }

    setValidationErrors(prev => {
      const copy = { ...prev };
      delete copy.albumTracks;
      return copy;
    });

    const startIdx = albumTracks.length;
    const newPendingTracks: PendingAlbumTrack[] = validAudioFiles.map((file, i) => {
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/^\d+[\s._-]+/, '').replace(/[-_]/g, ' ');
      return {
        id: `pending-${Date.now()}-${startIdx + i}-${Math.random().toString(36).substr(2, 5)}`,
        file,
        title: cleanTitle || `Track ${startIdx + i + 1}`,
        trackNumber: startIdx + i + 1,
        status: 'pending'
      };
    });

    setAlbumTracks(prev => [...prev, ...newPendingTracks]);
  };

  // Reorder Album Tracks
  const moveAlbumTrack = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= albumTracks.length) return;
    setAlbumTracks(prev => {
      const updated = [...prev];
      const [moved] = updated.splice(fromIdx, 1);
      updated.splice(toIdx, 0, moved);
      return updated.map((t, idx) => ({ ...t, trackNumber: idx + 1 }));
    });
  };

  // Remove Album Track
  const removeAlbumTrack = (trackId: string) => {
    setAlbumTracks(prev => {
      const filtered = prev.filter(t => t.id !== trackId);
      return filtered.map((t, idx) => ({ ...t, trackNumber: idx + 1 }));
    });
  };

  // Update Album Track Title
  const updateAlbumTrackTitle = (trackId: string, newTitle: string) => {
    setAlbumTracks(prev => prev.map(t => t.id === trackId ? { ...t, title: newTitle } : t));
  };

  // Validation before submission
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!title.trim()) {
      errors.title = 'Title is required.';
    }

    if (!user) {
      errors.auth = 'Authentication required. Please sign in to upload media.';
    }

    if (contentType === 'music') {
      if (musicType === 'single') {
        if (!singleAudioFile) {
          errors.audio = 'An audio file is required for Single Track upload.';
        }
      } else if (musicType === 'album') {
        if (albumTracks.length === 0) {
          errors.albumTracks = 'Please add at least one audio track to the album.';
        }
      } else if (musicType === 'playlist') {
        if (playlistTrackIds.length === 0) {
          errors.playlistTracks = 'Please add at least one track to the playlist.';
        }
      }
    } else if (contentType === 'movie') {
      if (!videoFile) {
        errors.video = 'A video file is required for Movie / Video upload.';
      }
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Primary Submission Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    if (!user) return;

    setIsSubmitting(true);
    setOverallProgress(5);
    setProgressStatus('Initiating secure media upload session...');

    try {
      if (contentType === 'music') {
        if (musicType === 'single') {
          await submitSingleTrack();
        } else if (musicType === 'album') {
          await submitAlbum();
        } else if (musicType === 'playlist') {
          await submitPlaylist();
        }
      } else if (contentType === 'movie') {
        await submitMovie();
      }

      await refreshCatalog();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      console.error('[UnifiedUploadStudio] Submission error:', err);
      setValidationErrors(prev => ({
        ...prev,
        submit: err.message || 'Upload operation failed. Please check your connection and retry.'
      }));
      setIsSubmitting(false);
    }
  };

  // Submit Single Track
  const submitSingleTrack = async () => {
    if (!singleAudioFile || !user) return;

    // 1. Upload Cover Artwork (if provided)
    let resolvedArtworkUrl = 'https://assets.grstudios.shop/music/default-cover.jpg';
    if (coverFile) {
      setProgressStatus('Uploading cover artwork to Cloudflare R2...');
      setOverallProgress(20);
      resolvedArtworkUrl = await uploadFileToR2(coverFile, 'artwork');
    }

    // 2. Upload Audio Track
    setProgressStatus('Uploading master audio file to R2 music bucket...');
    setOverallProgress(50);
    const resolvedAudioUrl = await uploadFileToR2(singleAudioFile, 'audio');

    // 3. Resolve Destination & Parent Album (if applicable)
    let parentAlbumId: string | undefined = undefined;
    let albumName = 'Single';

    if (destination === 'existing_album' && selectedExistingAlbumId) {
      parentAlbumId = selectedExistingAlbumId;
      const found = availableAlbums.find(a => a.id === selectedExistingAlbumId);
      if (found) albumName = found.songTitle || found.album || 'Album';
    } else if (destination === 'new_album' && newAlbumTitle.trim()) {
      const generatedAlbumId = `album-${Date.now()}`;
      parentAlbumId = generatedAlbumId;
      albumName = newAlbumTitle.trim();

      // Create new album container record
      await saveAlbum({
        id: generatedAlbumId,
        name: albumName,
        artistName: artist || user.displayName || 'Artist',
        artistId: user.uid,
        description: description || `Album containing ${title}`,
        imageUrl: resolvedArtworkUrl,
        genre: genre || 'Electronic',
        releaseDate: releaseDate || new Date().toISOString().split('T')[0],
        published: isPublic,
        soundCloudUrl: '',
        ownerUid: user.uid,
        userId: user.uid,
        tracks: []
      });
    }

    // 4. Save track record to artist_catalog
    setProgressStatus('Persisting track metadata to catalog database...');
    setOverallProgress(85);

    const stableTrackId = `track-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
    const newTrackRecord: MusicRelease = {
      id: stableTrackId,
      songTitle: title.trim(),
      slug: slugify(title.trim()) || stableTrackId,
      album: albumName,
      releaseType: 'Single',
      releaseDate: releaseDate || new Date().toISOString().split('T')[0],
      genre: genre || 'Electronic',
      musicStyle: genre || 'Electronic',
      description: description.trim(),
      lyricsStatus: 'Available',
      audioUrl: resolvedAudioUrl,
      coverArtwork: resolvedArtworkUrl,
      explicit: false,
      copyright: `© ${new Date().getFullYear()} ${artist || user.displayName || 'GR Studios AI'}`,
      credits: artist || user.displayName || 'GR Studios AI',
      published: isPublic,
      displayOrder: 1,
      ownerUid: user.uid,
      userId: user.uid,
      parentAlbumId: parentAlbumId,
      isAlbumTrack: Boolean(parentAlbumId)
    };

    await saveCatalogItem(newTrackRecord);

    // If destination was album, update the album's tracks array
    if (parentAlbumId) {
      const albumDocRef = doc(db, 'albums', parentAlbumId.replace(/^album-db-|^album-/, ''));
      try {
        const snap = await getVisibleDocuments('albums');
        const matchingDoc = snap.docs.find(d => d.id === parentAlbumId || d.id === parentAlbumId?.replace('album-', ''));
        if (matchingDoc) {
          const currentData = matchingDoc.data();
          const trs = Array.isArray(currentData.tracks) ? currentData.tracks : [];
          trs.push({
            id: stableTrackId,
            trackNumber: trs.length + 1,
            title: title.trim(),
            audioUrl: resolvedAudioUrl,
            coverArtwork: resolvedArtworkUrl
          });
          await setDoc(matchingDoc.ref, { tracks: trs, updatedAt: serverTimestamp() }, { merge: true });
        }
      } catch (e) {
        console.warn('Could not append single track to parent album array:', e);
      }
    }

    setOverallProgress(100);
    setProgressStatus('Single Track successfully published!');
    setUploadResult({
      success: true,
      type: 'Single Track',
      title: title.trim(),
      message: `"${title.trim()}" was successfully uploaded and registered to your music catalog.`,
      viewUrl: `/tracks/${slugify(title.trim()) ? `${slugify(title.trim())}-${stableTrackId}` : stableTrackId}`
    });
    setIsSubmitting(false);
  };

  // Submit Album / EP with multi-track list
  const submitAlbum = async () => {
    if (albumTracks.length === 0 || !user) return;

    // 1. Upload Album Artwork
    let resolvedArtworkUrl = 'https://assets.grstudios.shop/albums/default-album.jpg';
    if (coverFile) {
      setProgressStatus('Uploading album cover artwork to R2 albums bucket...');
      setOverallProgress(15);
      resolvedArtworkUrl = await uploadFileToR2(coverFile, 'album_artwork', { isAlbum: true, releaseType: 'Album' });
    }

    const generatedAlbumId = destination === 'existing_album' && selectedExistingAlbumId 
      ? selectedExistingAlbumId 
      : `album-${Date.now()}`;

    const albumRecordName = title.trim();

    // 2. Upload Each Track in the Album
    const completedTracks: TrackItem[] = [];
    const totalTracks = albumTracks.length;

    for (let i = 0; i < totalTracks; i++) {
      const tr = albumTracks[i];
      const trackProgressBase = 20 + Math.floor((i / totalTracks) * 60);
      setOverallProgress(trackProgressBase);
      setProgressStatus(`Uploading track ${i + 1} of ${totalTracks}: "${tr.title}"...`);

      // Mark track status in UI
      setAlbumTracks(prev => prev.map(t => t.id === tr.id ? { ...t, status: 'uploading' } : t));

      let trackAudioUrl = tr.audioUrl || '';
      if (tr.file) {
        trackAudioUrl = await uploadFileToR2(tr.file, 'album_audio', { isAlbum: true, releaseType: 'Album' });
      }

      setAlbumTracks(prev => prev.map(t => t.id === tr.id ? { ...t, status: 'completed', audioUrl: trackAudioUrl } : t));

      const stableTrackId = `track-${generatedAlbumId.replace('album-', '')}-${i + 1}`;

      const trackItem: TrackItem = {
        id: stableTrackId,
        trackNumber: i + 1,
        title: tr.title.trim(),
        audioUrl: trackAudioUrl,
        genre: genre || 'Electronic'
      };
      completedTracks.push(trackItem);

      // Persist individual track record to artist_catalog for full catalog indexing
      await saveCatalogItem({
        id: stableTrackId,
        songTitle: tr.title.trim(),
        trackNumber: i + 1,
        album: albumRecordName,
        releaseType: 'Album',
        releaseDate: releaseDate || new Date().toISOString().split('T')[0],
        genre: genre || 'Electronic',
        musicStyle: genre || 'Electronic',
        description: description.trim(),
        lyricsStatus: 'Available',
        audioUrl: trackAudioUrl,
        coverArtwork: resolvedArtworkUrl,
        explicit: false,
        copyright: `© ${new Date().getFullYear()} ${artist || user.displayName || 'GR Studios AI'}`,
        credits: artist || user.displayName || 'GR Studios AI',
        published: isPublic,
        displayOrder: i + 1,
        ownerUid: user.uid,
        userId: user.uid,
        parentAlbumId: generatedAlbumId,
        isAlbumTrack: true
      });
    }

    // 3. Persist the Album Record Container
    setProgressStatus('Finalizing album container and tracklist associations...');
    setOverallProgress(90);

    const albumRecord: AlbumRecord = {
      id: generatedAlbumId,
      name: albumRecordName,
      slug: slugify(albumRecordName) || generatedAlbumId,
      artistName: artist.trim() || user.displayName || 'Artist',
      artistId: user.uid,
      description: description.trim(),
      imageUrl: resolvedArtworkUrl,
      genre: genre || 'Electronic',
      releaseDate: releaseDate || new Date().toISOString().split('T')[0],
      soundCloudUrl: '',
      published: isPublic,
      tracks: completedTracks,
      ownerUid: user.uid,
      userId: user.uid
    };

    await saveAlbum(albumRecord);

    setOverallProgress(100);
    setProgressStatus('Album / EP successfully published!');
    setUploadResult({
      success: true,
      type: 'Album',
      title: albumRecordName,
      message: `Album "${albumRecordName}" and all ${totalTracks} tracks were successfully uploaded, indexed, and linked.`,
      viewUrl: `/albums/${slugify(albumRecordName) ? `${slugify(albumRecordName)}-${generatedAlbumId}` : generatedAlbumId}`
    });
    setIsSubmitting(false);
  };

  // Submit Playlist
  const submitPlaylist = async () => {
    if (playlistTrackIds.length === 0 || !user) return;

    let resolvedArtworkUrl = 'https://assets.grstudios.shop/music/default-playlist.jpg';
    if (coverFile) {
      setProgressStatus('Uploading playlist artwork...');
      setOverallProgress(30);
      resolvedArtworkUrl = await uploadFileToR2(coverFile, 'artwork');
    }

    setProgressStatus('Saving playlist collection...');
    setOverallProgress(75);

    const playlistId = destination === 'existing_playlist' && selectedExistingPlaylistId 
      ? selectedExistingPlaylistId 
      : `playlist-${Date.now()}`;

    const playlistDocRef = doc(db, 'playlists', playlistId);
    await setDoc(playlistDocRef, {
      id: playlistId,
      title: title.trim(),
      name: title.trim(),
      description: description.trim(),
      coverUrl: resolvedArtworkUrl,
      imageUrl: resolvedArtworkUrl,
      trackIds: playlistTrackIds,
      tracks: playlistTrackIds.map(tId => {
        const found = catalog.find(c => c.id === tId);
        return found ? { id: found.id, title: found.songTitle, audioUrl: found.audioUrl, coverArtwork: found.coverArtwork } : { id: tId };
      }),
      ownerUid: user.uid,
      userId: user.uid,
      published: isPublic,
      isPublic,
      updatedAt: serverTimestamp(),
      createdAt: serverTimestamp()
    }, { merge: true });

    setOverallProgress(100);
    setProgressStatus('Playlist created successfully!');
    setUploadResult({
      success: true,
      type: 'Playlist',
      title: title.trim(),
      message: `Playlist "${title.trim()}" with ${playlistTrackIds.length} tracks has been created.`,
      viewUrl: `/playlists/${slugify(title.trim()) ? `${slugify(title.trim())}-${playlistId}` : playlistId}`
    });
    setIsSubmitting(false);
  };

  // Submit Movie / Video
  const submitMovie = async () => {
    if (!videoFile || !user) return;

    // 1. Upload Poster Artwork
    let resolvedPosterUrl = 'https://movies.grstudios.shop/default-poster.jpg';
    if (coverFile) {
      setProgressStatus('Uploading movie poster artwork to R2 movies bucket...');
      setOverallProgress(20);
      resolvedPosterUrl = await uploadFileToR2(coverFile, 'movie_poster');
    }

    // 2. Upload Video File
    setProgressStatus('Uploading feature video to Cloudflare R2 movies bucket...');
    setOverallProgress(50);
    const resolvedVideoUrl = await uploadFileToR2(videoFile, 'video');

    // 3. Save Movie Metadata to Server & Firestore
    setProgressStatus('Registering movie title to cinema catalog...');
    setOverallProgress(85);

    const movieId = `movie-${Date.now()}`;
    const token = await user.getIdToken();

    const moviePayload = {
      id: movieId,
      title: title.trim(),
      slug: slugify(title.trim()) || movieId,
      creator: artist.trim() || user.displayName || 'Director',
      director: artist.trim() || user.displayName || 'Director',
      description: description.trim(),
      videoUrl: resolvedVideoUrl,
      posterUrl: resolvedPosterUrl,
      genre: genre || 'Sci-Fi / Cyberpunk',
      releaseDate: releaseDate || new Date().toISOString().split('T')[0],
      published: isPublic,
      ownerUid: user.uid,
      userId: user.uid
    };

    // Attempt backend save endpoint first
    try {
      const res = await apiFetch('/api/r2/movies/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(moviePayload)
      });
      if (!res.ok) {
        throw new Error('Server movie save failed, using direct database save');
      }
    } catch {
      // Direct Firestore write fallback
      await setDoc(doc(db, 'movies', movieId), {
        ...moviePayload,
        updatedAt: serverTimestamp(),
        createdAt: serverTimestamp()
      }, { merge: true });
    }

    setOverallProgress(100);
    setProgressStatus('Movie / Video successfully published!');
    setUploadResult({
      success: true,
      type: 'Movie / Video',
      title: title.trim(),
      message: `"${title.trim()}" is now published to the Cinema & Video catalog with R2 streaming media.`,
      viewUrl: `/videos/${slugify(title.trim()) || movieId}`
    });
    setIsSubmitting(false);
  };

  // Render Destination Dropdown options
  const renderDestinationOptions = () => {
    if (contentType === 'movie') {
      return (
        <option value="movies">Cinema & Video Catalog</option>
      );
    }

    if (musicType === 'single') {
      return (
        <>
          <option value="none">No collection / Standalone Single</option>
          <option value="existing_album">Select an existing album</option>
          <option value="new_album">Create a new album</option>
          <option value="existing_playlist">Select an existing playlist</option>
          <option value="new_playlist">Create a new playlist</option>
        </>
      );
    }

    if (musicType === 'album') {
      return (
        <>
          <option value="new_album">Create a new album / EP release</option>
          {availableAlbums.length > 0 && (
            <option value="existing_album">Add tracks to an existing album</option>
          )}
        </>
      );
    }

    if (musicType === 'playlist') {
      return (
        <>
          <option value="new_playlist">Create a new playlist</option>
          {existingPlaylists.length > 0 && (
            <option value="existing_playlist">Add tracks to an existing playlist</option>
          )}
        </>
      );
    }
  };

  return (
    <div className="fixed inset-0 z-[250] flex items-start justify-center overflow-y-auto overflow-x-hidden px-2 pt-2 pb-[calc(7rem+env(safe-area-inset-bottom))] bg-black/85 backdrop-blur-xl font-sans">
      <div className="w-full max-w-4xl max-h-[calc(100dvh-7rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] bg-slate-950 border border-purple-500/30 rounded-2xl shadow-[0_0_50px_rgba(34,211,238,0.15)] overflow-hidden flex flex-col my-0 shrink-0">
        
        {/* STUDIO HEADER */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-purple-600/30 border border-cyan-400/40 flex items-center justify-center text-cyan-400 shadow-md">
              <Upload size={20} />
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight text-white uppercase flex items-center gap-2 font-mono">
                Unified Media Upload Studio
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  R2 Engine
                </span>
              </h2>
              <p className="text-xs text-slate-400 font-mono">
                Publish Songs, Albums, Playlists &amp; Videos with verified Cloudflare R2 storage
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
            title="Close Upload Studio"
          >
            <X size={20} />
          </button>
        </div>

        {/* UPLOAD RESULT / SUCCESS MODAL SCREEN */}
        {uploadResult ? (
          <div className="p-8 text-center space-y-4 font-mono">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto shadow-lg animate-bounce">
              <CheckCircle2 size={36} />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-black uppercase text-white tracking-wide">Upload Complete</h3>
              <p className="text-sm text-slate-300 max-w-md mx-auto">{uploadResult.message}</p>
            </div>
            <div className="flex items-center justify-center gap-4 pt-4">
              <button
                type="button"
                onClick={() => {
                  setUploadResult(null);
                  setTitle('');
                  setDescription('');
                  setCoverFile(null);
                  setCoverPreview('');
                  setSingleAudioFile(null);
                  setVideoFile(null);
                  setVideoPreview('');
                  setAlbumTracks([]);
                  setPlaylistTrackIds([]);
                }}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white border border-white/20 rounded-xl font-bold text-xs uppercase cursor-pointer transition-all"
              >
                Upload Another Release
              </button>
              {uploadResult.viewUrl && (
                <Link
                  to={uploadResult.viewUrl}
                  className="px-5 py-2.5 bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 text-slate-950 font-black rounded-xl text-xs uppercase cursor-pointer shadow-lg transition-all flex items-center justify-center gap-1.5"
                >
                  <ExternalLink size={14} />
                  <span>View Published Page</span>
                </Link>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs uppercase cursor-pointer transition-all"
              >
                Done
              </button>
            </div>
          </div>
        ) : (

        /* PRIMARY FORM */
        <form onSubmit={handleSubmit} className="p-3 sm:p-4 space-y-3 flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin scrollbar-thumb-white/10">

          {/* GLOBAL PROGRESS BAR DURING UPLOADING */}
          {isSubmitting && (
            <div className="p-4 bg-slate-900/90 border border-cyan-500/40 rounded-xl space-y-2 font-mono">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-cyan-300 flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin text-cyan-400" />
                  {progressStatus}
                </span>
                <span className="text-cyan-400">{overallProgress}%</span>
              </div>
              <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-cyan-400 via-purple-500 to-emerald-400 h-full transition-all duration-300"
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* VALIDATION ERROR BANNER */}
          {validationErrors.submit && (
            <div className="p-3.5 bg-rose-500/20 border border-rose-500/40 rounded-xl text-xs text-rose-300 flex items-center gap-2 font-mono">
              <AlertCircle size={16} className="shrink-0 text-rose-400" />
              <span>{validationErrors.submit}</span>
            </div>
          )}

          {/* AUTHENTICATION REQUIRED BANNER */}
          {!user && (
            <div className="p-3.5 bg-purple-950/50 border border-purple-500/40 rounded-xl text-xs text-purple-200 flex flex-col sm:flex-row items-center justify-between gap-3 font-mono">
              <div className="flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0 text-purple-400" />
                <span>Sign in to publish tracks, albums, playlists, or videos.</span>
              </div>
              <button
                type="button"
                onClick={() => login()}
                className="px-4 py-1.5 bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 text-slate-950 font-bold uppercase rounded-lg text-[11px] shrink-0 cursor-pointer shadow-md"
              >
                Sign In with Google
              </button>
            </div>
          )}

          {/* 1. PRIMARY CONFIGURATION DROPDOWNS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 bg-slate-900/70 p-4 rounded-xl border border-white/10">
            
            {/* Dropdown A: Content Type */}
            <div className="space-y-1.5 font-mono">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Layers size={13} className="text-cyan-400" />
                Content Type
              </label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value as any)}
                className="w-full bg-slate-950 border border-white/15 focus:border-cyan-400 rounded-lg px-3 py-2.5 text-xs text-white outline-none cursor-pointer"
              >
                <option value="music">Music</option>
                <option value="movie">Movie / Video</option>
              </select>
            </div>

            {/* Dropdown B: Music Content Type (shown only when Content Type === 'music') */}
            {contentType === 'music' && (
              <div className="space-y-1.5 font-mono">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Music size={13} className="text-purple-400" />
                  Music Format
                </label>
                <select
                  value={musicType}
                  onChange={(e) => setMusicType(e.target.value as any)}
                  className="w-full bg-slate-950 border border-white/15 focus:border-purple-400 rounded-lg px-3 py-2.5 text-xs text-white outline-none cursor-pointer"
                >
                  <option value="single">Single Track</option>
                  <option value="album">Album / EP</option>
                  <option value="playlist">Playlist</option>
                </select>
              </div>
            )}

            {/* Dropdown C: Destination / Collection */}
            <div className="space-y-1.5 font-mono">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Disc size={13} className="text-cyan-400" />
                Destination / Collection
              </label>
              <select
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full bg-slate-950 border border-white/15 focus:border-cyan-400 rounded-lg px-3 py-2.5 text-xs text-white outline-none cursor-pointer"
              >
                {renderDestinationOptions()}
              </select>
            </div>

          </div>

          {/* CONDITIONAL DESTINATION PICKERS */}
          {destination === 'existing_album' && contentType === 'music' && (
            <div className="p-3.5 bg-purple-950/20 border border-purple-500/30 rounded-xl space-y-1.5 font-mono">
              <label className="text-[11px] font-bold text-purple-300 uppercase">Select Target Album</label>
              <select
                value={selectedExistingAlbumId}
                onChange={(e) => setSelectedExistingAlbumId(e.target.value)}
                className="w-full bg-slate-900 border border-purple-400/40 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="">-- Choose an existing album --</option>
                {availableAlbums.map(album => (
                  <option key={album.id} value={album.id}>
                    {album.songTitle || (album as any).name || album.album}
                  </option>
                ))}
              </select>
            </div>
          )}

          {destination === 'new_album' && musicType === 'single' && (
            <div className="p-3.5 bg-purple-950/20 border border-purple-500/30 rounded-xl space-y-1.5 font-mono">
              <label className="text-[11px] font-bold text-purple-300 uppercase">New Album Name</label>
              <input
                type="text"
                placeholder="Enter album name for this single..."
                value={newAlbumTitle}
                onChange={(e) => setNewAlbumTitle(e.target.value)}
                className="w-full bg-slate-900 border border-purple-400/40 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
          )}

          {destination === 'existing_playlist' && contentType === 'music' && (
            <div className="p-3.5 bg-cyan-950/20 border border-cyan-500/30 rounded-xl space-y-1.5 font-mono">
              <label className="text-[11px] font-bold text-cyan-300 uppercase">Select Target Playlist</label>
              <select
                value={selectedExistingPlaylistId}
                onChange={(e) => setSelectedExistingPlaylistId(e.target.value)}
                className="w-full bg-slate-900 border border-cyan-400/40 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="">-- Choose an existing playlist --</option>
                {existingPlaylists.map(pl => (
                  <option key={pl.id} value={pl.id}>{pl.title || pl.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* 2. MAIN METADATA FIELDS */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Title Field */}
              <div className="space-y-1 font-mono">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                  {contentType === 'movie' ? 'Movie / Video Title *' : musicType === 'album' ? 'Album / EP Title *' : musicType === 'playlist' ? 'Playlist Title *' : 'Track Title *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={contentType === 'movie' ? 'e.g. Neon Horizon' : musicType === 'album' ? 'e.g. Cybernetic Resonance' : 'e.g. Midnight Reverie'}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={`w-full bg-slate-900 border rounded-xl px-3.5 py-2.5 text-xs text-white outline-none transition-colors ${
                    validationErrors.title ? 'border-rose-500' : 'border-white/15 focus:border-cyan-400'
                  }`}
                />
                {validationErrors.title && (
                  <p className="text-[10px] text-rose-400 font-bold">{validationErrors.title}</p>
                )}
              </div>

              {/* Artist / Creator Field */}
              <div className="space-y-1 font-mono">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                  {contentType === 'movie' ? 'Director / Creator' : 'Artist / Creator'}
                </label>
                <input
                  type="text"
                  placeholder="e.g. ZPHRIS / GR Studios AI"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  className="w-full bg-slate-900 border border-white/15 focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none transition-colors"
                />
              </div>

            </div>

            {/* Genre, Release Date & Visibility Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              
              <div className="space-y-1 font-mono">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Genre / Style</label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full bg-slate-900 border border-white/15 focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none cursor-pointer"
                >
                  {(contentType === 'movie' ? MOVIE_GENRE_OPTIONS : GENRE_OPTIONS).map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1 font-mono">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Release Date</label>
                <input
                  type="date"
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                  className="w-full bg-slate-900 border border-white/15 focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none"
                />
              </div>

              <div className="space-y-1 font-mono">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Visibility</label>
                <button
                  type="button"
                  onClick={() => setIsPublic(!isPublic)}
                  className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                    isPublic
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                  }`}
                >
                  {isPublic ? (
                    <>
                      <Globe size={14} /> Public (Visible to all)
                    </>
                  ) : (
                    <>
                      <Lock size={14} /> Private (Owner Only)
                    </>
                  )}
                </button>
              </div>

            </div>

            {/* Description / Synopsis / Lyrics */}
            <div className="space-y-1 font-mono">
              <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                {contentType === 'movie' ? 'Description & Synopsis' : musicType === 'single' ? 'Description / Lyrics' : 'Description'}
              </label>
              <textarea
                rows={3}
                placeholder={contentType === 'movie' ? 'Write a synopsis or creative description for this video...' : 'Write notes, inspiration, or lyrics...'}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-slate-900 border border-white/15 focus:border-cyan-400 rounded-xl p-3 text-xs text-white outline-none resize-none leading-relaxed"
              />
            </div>
          </div>

          {/* 3. ARTWORK & MEDIA PICKERS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            
            {/* Artwork Picker (Cover Art / Movie Poster) */}
            <div className="bg-slate-900/60 p-4 rounded-xl border border-white/10 space-y-3 font-mono">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200 uppercase flex items-center gap-1.5">
                  <Camera size={14} className="text-cyan-400" />
                  {contentType === 'movie' ? 'Poster / Thumbnail' : musicType === 'album' ? 'Album Artwork' : 'Cover Artwork'}
                </span>
                {coverPreview && (
                  <span className="text-[10px] text-emerald-400 font-bold">Selected</span>
                )}
              </div>

              {coverPreview ? (
                <div className="relative group rounded-xl overflow-hidden border border-white/15 aspect-video sm:aspect-square max-h-48 flex items-center justify-center bg-black">
                  <img src={coverPreview} alt="Preview" className="w-full h-full object-cover" />
                  <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white cursor-pointer">
                    <Camera size={24} className="text-cyan-400 mb-1" />
                    <span className="text-[10px] font-bold uppercase">Replace Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleCoverSelect(file);
                      }}
                    />
                  </label>
                </div>
              ) : (
                <label className="border-2 border-dashed border-white/20 hover:border-cyan-400/50 rounded-xl p-6 text-center cursor-pointer flex flex-col items-center justify-center gap-2 bg-black/30 hover:bg-black/50 transition-all">
                  <Camera size={28} className="text-slate-400" />
                  <span className="text-xs font-bold text-slate-300 uppercase">Browse or Drop Artwork</span>
                  <span className="text-[10px] text-slate-500">JPG, PNG, WEBP (Square recommended)</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleCoverSelect(file);
                    }}
                  />
                </label>
              )}
              {validationErrors.cover && (
                <p className="text-[10px] text-rose-400 font-bold">{validationErrors.cover}</p>
              )}
            </div>

            {/* Content File Area (Single Audio / Video / Playlist Tracker) */}
            <div className="bg-slate-900/60 p-4 rounded-xl border border-white/10 space-y-3 font-mono">
              
              {/* If Single Track: Audio Picker */}
              {contentType === 'music' && musicType === 'single' && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200 uppercase flex items-center gap-1.5">
                      <FileAudio size={14} className="text-purple-400" />
                      Audio Track File *
                    </span>
                    {singleAudioDuration && (
                      <span className="text-[10px] text-cyan-400 font-bold">{singleAudioDuration}</span>
                    )}
                  </div>

                  {singleAudioFile ? (
                    <div className="p-4 bg-slate-950 border border-cyan-500/30 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="min-w-0 flex items-center gap-2">
                          <Music size={16} className="text-cyan-400 shrink-0" />
                          <span className="text-xs text-white font-bold truncate">{singleAudioFile.name}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSingleAudioFile(null)}
                          className="text-slate-400 hover:text-rose-400 p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-2">
                        <span>{(singleAudioFile.size / (1024 * 1024)).toFixed(2)} MB</span>
                        <span>•</span>
                        <span className="text-emerald-400">Ready to upload to music R2 bucket</span>
                      </div>
                    </div>
                  ) : (
                    <label className="border-2 border-dashed border-white/20 hover:border-purple-400/50 rounded-xl p-6 text-center cursor-pointer flex flex-col items-center justify-center gap-2 bg-black/30 hover:bg-black/50 transition-all">
                      <FileAudio size={28} className="text-slate-400" />
                      <span className="text-xs font-bold text-slate-300 uppercase">Browse or Drop Audio File</span>
                      <span className="text-[10px] text-slate-500">MP3, WAV, FLAC, M4A, OGG</span>
                      <input
                        type="file"
                        accept="audio/*,.mp3,.aac,.m4a,.mp4,.ogg,.opus,.weba,.webm,.wma,.ra,.ram,.amr,.ac3,.eac3,.wav,.flac,.aif,.aiff,.caf,.ape,.wv,.tta,.ofr,.ofs,.shn,.dsf,.dff,.au,.snd,.mid,.midi"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleSingleAudioSelect(file);
                        }}
                      />
                    </label>
                  )}
                  {validationErrors.audio && (
                    <p className="text-[10px] text-rose-400 font-bold">{validationErrors.audio}</p>
                  )}
                </>
              )}

              {/* If Movie: Video File Picker */}
              {contentType === 'movie' && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200 uppercase flex items-center gap-1.5">
                      <FileVideo size={14} className="text-cyan-400" />
                      Video Media File *
                    </span>
                    {videoFile && (
                      <span className="text-[10px] text-cyan-400 font-bold">
                        {(videoFile.size / (1024 * 1024)).toFixed(1)} MB
                      </span>
                    )}
                  </div>

                  {videoFile ? (
                    <div className="p-4 bg-slate-950 border border-cyan-500/30 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="min-w-0 flex items-center gap-2">
                          <Video size={16} className="text-cyan-400 shrink-0" />
                          <span className="text-xs text-white font-bold truncate">{videoFile.name}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setVideoFile(null);
                            setVideoPreview('');
                          }}
                          className="text-slate-400 hover:text-rose-400 p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-2">
                        <span className="text-emerald-400">Valid video media</span>
                        <span>•</span>
                        <span>Destination: Cloudflare R2 movies bucket</span>
                      </div>
                    </div>
                  ) : (
                    <label className="border-2 border-dashed border-white/20 hover:border-cyan-400/50 rounded-xl p-6 text-center cursor-pointer flex flex-col items-center justify-center gap-2 bg-black/30 hover:bg-black/50 transition-all">
                      <FileVideo size={28} className="text-slate-400" />
                      <span className="text-xs font-bold text-slate-300 uppercase">Browse or Drop Video File</span>
                      <span className="text-[10px] text-slate-500">MP4, WEBM, MOV (Direct streaming)</span>
                      <input
                        type="file"
                        accept="video/*,.mp4,.webm,.mov,.m4v,.avi,.mkv,.mpeg,.mpg,.ts,.mts,.m2ts,.3gp,.3g2,.wmv,.asf,.flv,.ogv,.vob,.mxf,.dv,.f4v,.mpd,.m4s,.m3u8"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleVideoSelect(file);
                        }}
                      />
                    </label>
                  )}
                  {validationErrors.video && (
                    <p className="text-[10px] text-rose-400 font-bold">{validationErrors.video}</p>
                  )}
                </>
              )}

              {/* If Playlist or Album notes */}
              {contentType === 'music' && (musicType === 'album' || musicType === 'playlist') && (
                <div className="p-4 bg-slate-950/80 border border-white/5 rounded-xl space-y-2 text-slate-400 text-xs">
                  <span className="font-bold text-cyan-300 uppercase block">
                    {musicType === 'album' ? 'Album / EP Container' : 'Playlist Collection'}
                  </span>
                  <p className="text-[11px] leading-relaxed">
                    {musicType === 'album'
                      ? 'Upload multiple audio files below to build your album tracklist. Each track will be individually registered and playable in order.'
                      : 'Select existing tracks from your catalog to arrange your custom playlist order without duplicating audio files.'}
                  </p>
                </div>
              )}

            </div>

          </div>

          {/* 4. MULTI-FILE ALBUM TRACKLIST MANAGER */}
          {contentType === 'music' && musicType === 'album' && (
            <div className="bg-slate-900/60 p-4 sm:p-5 rounded-xl border border-white/10 space-y-4 font-mono">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-xs font-bold text-white uppercase flex items-center gap-2">
                    <Disc size={15} className="text-cyan-400" />
                    Album Tracklist ({albumTracks.length} Tracks)
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Reorder tracks, edit song titles, and inspect file upload status
                  </p>
                </div>
                
                <label className="px-3.5 py-1.5 bg-gradient-to-r from-cyan-500 to-purple-600 hover:opacity-90 text-slate-950 font-bold text-xs uppercase rounded-lg flex items-center gap-1.5 cursor-pointer shadow-md w-max">
                  <Plus size={14} /> Add Audio Files
                  <input
                    type="file"
                    multiple
                    accept="audio/*,.mp3,.aac,.m4a,.mp4,.ogg,.opus,.weba,.webm,.wma,.ra,.ram,.amr,.ac3,.eac3,.wav,.flac,.aif,.aiff,.caf,.ape,.wv,.tta,.ofr,.ofs,.shn,.dsf,.dff,.au,.snd,.mid,.midi"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) handleMultiAudioSelect(e.target.files);
                    }}
                  />
                </label>
              </div>

              {validationErrors.albumTracks && (
                <p className="text-[11px] text-rose-400 font-bold">{validationErrors.albumTracks}</p>
              )}

              {albumTracks.length === 0 ? (
                <label className="border-2 border-dashed border-white/15 hover:border-cyan-400/40 rounded-xl p-8 text-center cursor-pointer flex flex-col items-center justify-center gap-2 bg-black/20 hover:bg-black/40 transition-all">
                  <FileAudio size={32} className="text-purple-400 opacity-60" />
                  <span className="text-xs font-bold text-slate-300 uppercase">Select multiple audio files at once</span>
                  <span className="text-[10px] text-slate-500">Hold Shift or Ctrl to select all tracks of your album</span>
                  <input
                    type="file"
                    multiple
                    accept="audio/*,.mp3,.aac,.m4a,.mp4,.ogg,.opus,.weba,.webm,.wma,.ra,.ram,.amr,.ac3,.eac3,.wav,.flac,.aif,.aiff,.caf,.ape,.wv,.tta,.ofr,.ofs,.shn,.dsf,.dff,.au,.snd,.mid,.midi"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) handleMultiAudioSelect(e.target.files);
                    }}
                  />
                </label>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {albumTracks.map((track, idx) => (
                    <div 
                      key={track.id} 
                      className="flex items-center gap-2 p-2.5 bg-slate-950 border border-white/10 rounded-xl hover:border-white/20 transition-all"
                    >
                      <span className="w-6 text-center text-xs font-bold text-cyan-400 shrink-0">
                        {track.trackNumber}
                      </span>

                      <div className="flex-1 min-w-0">
                        <input
                          type="text"
                          value={track.title}
                          onChange={(e) => updateAlbumTrackTitle(track.id, e.target.value)}
                          className="w-full bg-slate-900 border border-white/10 focus:border-cyan-400 rounded-lg px-2.5 py-1 text-xs text-white"
                          placeholder="Song Title"
                        />
                      </div>

                      {track.file && (
                        <span className="text-[10px] text-slate-500 shrink-0 hidden sm:inline">
                          {(track.file.size / (1024 * 1024)).toFixed(1)} MB
                        </span>
                      )}

                      {/* Status indicator */}
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                        track.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                        track.status === 'uploading' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 animate-pulse' :
                        'bg-slate-800 text-slate-400'
                      }`}>
                        {track.status === 'completed' ? 'Uploaded' : track.status === 'uploading' ? 'Uploading...' : 'Ready'}
                      </span>

                      {/* Move Up / Move Down */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveAlbumTrack(idx, idx - 1)}
                          className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                          title="Move Track Up"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === albumTracks.length - 1}
                          onClick={() => moveAlbumTrack(idx, idx + 1)}
                          className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                          title="Move Track Down"
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeAlbumTrack(track.id)}
                          className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                          title="Remove Track"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 5. PLAYLIST TRACK SELECTOR & ORDERING */}
          {contentType === 'music' && musicType === 'playlist' && (
            <div className="bg-slate-900/60 p-4 sm:p-5 rounded-xl border border-white/10 space-y-4 font-mono">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-xs font-bold text-white uppercase flex items-center gap-2">
                    <ListMusic size={15} className="text-cyan-400" />
                    Playlist Tracks ({playlistTrackIds.length} Added)
                  </h3>
                  <p className="text-[10px] text-slate-400">Search and attach existing catalog tracks to this playlist</p>
                </div>
              </div>

              {validationErrors.playlistTracks && (
                <p className="text-[11px] text-rose-400 font-bold">{validationErrors.playlistTracks}</p>
              )}

              {/* Track Search Box */}
              <div className="relative">
                <Search size={14} className="absolute left-3 top-3 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search catalog by title, artist, or album..."
                  value={trackSearchQuery}
                  onChange={(e) => setTrackSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-white/15 focus:border-cyan-400 rounded-xl pl-9 pr-4 py-2 text-xs text-white"
                />
              </div>

              {/* Search Results */}
              {trackSearchQuery.trim() && (
                <div className="bg-slate-950 border border-white/10 rounded-xl max-h-40 overflow-y-auto divide-y divide-white/5">
                  {catalog
                    .filter(c => 
                      c.songTitle.toLowerCase().includes(trackSearchQuery.toLowerCase()) ||
                      (c.album && c.album.toLowerCase().includes(trackSearchQuery.toLowerCase()))
                    )
                    .map(track => {
                      const isAdded = playlistTrackIds.includes(track.id);
                      return (
                        <div key={track.id} className="p-2 flex items-center justify-between hover:bg-white/5">
                          <div className="min-w-0 pr-2">
                            <span className="text-xs text-white font-bold block truncate">{track.songTitle}</span>
                            <span className="text-[10px] text-slate-400 block truncate">{track.album || 'Single'}</span>
                          </div>
                          <button
                            type="button"
                            disabled={isAdded}
                            onClick={() => {
                              setPlaylistTrackIds(prev => [...prev, track.id]);
                              setTrackSearchQuery('');
                            }}
                            className={`px-2.5 py-1 rounded text-[10px] font-bold ${
                              isAdded 
                                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer'
                            }`}
                          >
                            {isAdded ? 'Added' : 'Add Track'}
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}

              {/* Added Playlist Tracks Reorder List */}
              {playlistTrackIds.length > 0 && (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {playlistTrackIds.map((tId, idx) => {
                    const track = catalog.find(c => c.id === tId);
                    return (
                      <div key={tId} className="flex items-center justify-between p-2 bg-slate-950 border border-white/10 rounded-lg text-xs">
                        <span className="text-cyan-400 font-bold w-6">{idx + 1}.</span>
                        <span className="flex-1 truncate text-white">{track?.songTitle || tId}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const updated = [...playlistTrackIds];
                              const [moved] = updated.splice(idx, 1);
                              updated.splice(idx - 1, 0, moved);
                              setPlaylistTrackIds(updated);
                            }}
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === playlistTrackIds.length - 1}
                            onClick={() => {
                              const updated = [...playlistTrackIds];
                              const [moved] = updated.splice(idx, 1);
                              updated.splice(idx + 1, 0, moved);
                              setPlaylistTrackIds(updated);
                            }}
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                          >
                            <ArrowDown size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPlaylistTrackIds(prev => prev.filter(id => id !== tId))}
                            className="p-1 text-slate-400 hover:text-rose-400"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 6. SUBMIT BUTTON & CONTROLS */}
          <div className="flex items-center justify-between pt-4 border-t border-white/10 font-mono">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting || isR2Uploading}
              className="px-6 py-2.5 bg-gradient-to-r from-cyan-500 via-purple-600 to-cyan-500 hover:opacity-90 disabled:opacity-50 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg flex items-center gap-2 cursor-pointer transition-all"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="animate-spin text-slate-950" />
                  <span>Processing Upload...</span>
                </>
              ) : (
                <>
                  <Upload size={16} className="text-slate-950" />
                  <span>
                    Publish {contentType === 'movie' ? 'Movie / Video' : musicType === 'album' ? 'Album & Tracklist' : musicType === 'playlist' ? 'Playlist' : 'Single Track'}
                  </span>
                </>
              )}
            </button>
          </div>

        </form>
        )}

      </div>
    </div>
  );
};
