import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import { MusicRelease } from '../types/artist';
import { useArtist } from './ArtistContext';
import { useAuth } from './AuthContext';
import { resolveMediaUrl } from '../lib/mediaUtils';
import { flushListeningOutbox, getListeningState, listeningPlatform, ListeningState, saveListeningProgress } from '../lib/listeningSync';

export function getTrackMediaType(track: MusicRelease | null): 'audio' | 'video' {
  if (!track) return 'audio';
  if (track.mediaType === 'audio') return 'audio';
  if (track.mediaType === 'video') return 'video';
  if (track.mimeType && track.mimeType.startsWith('video')) return 'video';
  if (track.mimeType && track.mimeType.startsWith('audio')) return 'audio';

  const video = (track.videoUrl || '').trim();
  const audio = (track.audioUrl || '').trim();

  if (video && !audio) return 'video';
  if (audio && !video) return 'audio';

  const videoExts = ['.mp4', '.webm', '.mov', '.m4v', '.avi', '.mkv', '.mpeg', '.mpg', '.ts', '.mts', '.m2ts', '.3gp', '.3g2', '.wmv', '.asf', '.flv', '.ogv', '.vob', '.mxf', '.dv', '.f4v'];
  const lowerAudio = audio.toLowerCase();
  if (videoExts.some(ext => lowerAudio.endsWith(ext)) || lowerAudio.includes('/video/') || lowerAudio.includes('video=')) {
    return 'video';
  }
  return 'audio';
}

export type VisualizerStyle = 'bars' | 'waveform' | 'circular' | 'spectrum';
export type VisualizerColor = string;

interface MusicPlayerContextType {
  currentTrack: MusicRelease | null;
  queue: MusicRelease[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  repeatMode: 'off' | 'all' | 'one';
  isShuffle: boolean;
  toggleRepeatMode: () => void;
  toggleShuffle: () => void;
  playTrack: (track: MusicRelease, queue?: MusicRelease[]) => void;
  playAlbum: (tracks: MusicRelease[]) => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (time: number) => void;
  setVolume: (volume: number) => void;
  stop: () => void;
  playerToast: string | null;
  showPlayerToast: (msg: string) => void;
  playbackRate: number;
  activeMediaType: 'audio' | 'video';
  isVideoExpanded: boolean;
  subtitlesEnabled: boolean;
  isFullscreen: boolean;
  setPlaybackRate: (rate: number) => void;
  setIsVideoExpanded: (expanded: boolean) => void;
  setSubtitlesEnabled: (enabled: boolean) => void;
  toggleFullscreen: (containerRef?: React.RefObject<HTMLDivElement | null>) => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  analyserNode: AnalyserNode | null;
  visualizerEnabled: boolean;
  setVisualizerEnabled: (enabled: boolean) => void;
  visualizerStyle: VisualizerStyle;
  setVisualizerStyle: (style: VisualizerStyle) => void;
  visualizerColor: VisualizerColor;
  setVisualizerColor: (color: VisualizerColor) => void;
  customColor: string;
  setCustomColor: (color: string) => void;
  sensitivity: number;
  setSensitivity: (val: number) => void;
  thickness: number;
  setThickness: (val: number) => void;
  smoothing: number;
  setSmoothing: (val: number) => void;
  glow: number;
  setGlow: (val: number) => void;
  resetVisualizerDefaults: () => void;
  crossDeviceResume: ListeningState | null;
  resumeCrossDevice: () => void;
  isPlayerHidden: boolean;
  setIsPlayerHidden: (hidden: boolean) => void;
}

const MusicPlayerContext = createContext<MusicPlayerContextType | undefined>(undefined);

export const MusicPlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { catalog } = useArtist();
  const { user } = useAuth();
  const [currentTrack, setCurrentTrack] = useState<MusicRelease | null>(null);
  const [queue, setQueue] = useState<MusicRelease[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');
  const [isShuffle, setIsShuffle] = useState<boolean>(false);
  const [playerToast, setPlayerToast] = useState<string | null>(null);
  const [playbackRate, setPlaybackRateState] = useState<number>(1);
  const [activeMediaType, setActiveMediaType] = useState<'audio' | 'video'>('audio');
  const [isVideoExpanded, setIsVideoExpanded] = useState<boolean>(false);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [crossDeviceResume, setCrossDeviceResume] = useState<ListeningState | null>(null);
  const [isPlayerHidden, setIsPlayerHidden] = useState<boolean>(false);

  // Visualizer configuration preferences persisted in localStorage
  const [visualizerEnabled, setVisualizerEnabledState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('grstudios_visualizer_enabled');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const [visualizerStyle, setVisualizerStyleState] = useState<VisualizerStyle>(() => {
    try {
      const saved = localStorage.getItem('grstudios_visualizer_style');
      return (saved as VisualizerStyle) || 'bars';
    } catch {
      return 'bars';
    }
  });

  const [visualizerColor, setVisualizerColorState] = useState<VisualizerColor>(() => {
    try {
      const saved = localStorage.getItem('grstudios_visualizer_color');
      return saved || 'cyan';
    } catch {
      return 'cyan';
    }
  });

  const [customColor, setCustomColorState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('grstudios_visualizer_custom_color');
      return saved || '#22d3ee';
    } catch {
      return '#22d3ee';
    }
  });

  const [sensitivity, setSensitivityState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('grstudios_visualizer_sensitivity');
      return saved !== null ? parseFloat(saved) : 1.5;
    } catch {
      return 1.5;
    }
  });

  const [thickness, setThicknessState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('grstudios_visualizer_thickness');
      return saved !== null ? parseFloat(saved) : 2.0;
    } catch {
      return 2.0;
    }
  });

  const [smoothing, setSmoothingState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('grstudios_visualizer_smoothing');
      return saved !== null ? parseFloat(saved) : 0.85;
    } catch {
      return 0.85;
    }
  });

  const [glow, setGlowState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('grstudios_visualizer_glow');
      return saved !== null ? parseInt(saved, 10) : 12;
    } catch {
      return 12;
    }
  });

  const setVisualizerEnabled = (val: boolean) => {
    setVisualizerEnabledState(val);
    try { localStorage.setItem('grstudios_visualizer_enabled', JSON.stringify(val)); } catch {}
  };

  const setVisualizerStyle = (style: VisualizerStyle) => {
    setVisualizerStyleState(style);
    try { localStorage.setItem('grstudios_visualizer_style', style); } catch {}
  };

  const setVisualizerColor = (color: VisualizerColor) => {
    setVisualizerColorState(color);
    try { localStorage.setItem('grstudios_visualizer_color', color); } catch {}
  };

  const setCustomColor = (color: string) => {
    setCustomColorState(color);
    try { localStorage.setItem('grstudios_visualizer_custom_color', color); } catch {}
  };

  const setSensitivity = (val: number) => {
    setSensitivityState(val);
    try { localStorage.setItem('grstudios_visualizer_sensitivity', String(val)); } catch {}
  };

  const setThickness = (val: number) => {
    setThicknessState(val);
    try { localStorage.setItem('grstudios_visualizer_thickness', String(val)); } catch {}
  };

  const setSmoothing = (val: number) => {
    setSmoothingState(val);
    try { localStorage.setItem('grstudios_visualizer_smoothing', String(val)); } catch {}
  };

  const setGlow = (val: number) => {
    setGlowState(val);
    try { localStorage.setItem('grstudios_visualizer_glow', String(val)); } catch {}
  };

  const resetVisualizerDefaults = () => {
    setVisualizerStyle('bars');
    setVisualizerColor('cyan');
    setCustomColor('#22d3ee');
    setSensitivity(1.5);
    setThickness(2.0);
    setSmoothing(0.85);
    setGlow(12);
  };

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Android lock-screen and notification media controls.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    const session = navigator.mediaSession;
    const track = currentTrack;
    const artwork = track?.coverArtwork;

    try {
      session.metadata = track ? new MediaMetadata({
        title: track.songTitle || 'GR Studios Music',
        artist: (track as any).artistName || (track as any).artist || 'Zephyris',
        album: track.album || 'GR Studios AI',
        artwork: artwork ? [{ src: artwork, sizes: '512x512', type: 'image/jpeg' }] : [],
      }) : null;

      session.playbackState = isPlaying ? 'playing' : 'paused';

      const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
        ['play', () => { void togglePlay(); }],
        ['pause', () => { if (isPlaying) togglePlay(); }],
        ['previoustrack', () => prevTrack()],
        ['nexttrack', () => nextTrack()],
        ['seekbackward', (details) => seek(Math.max(0, currentTime - (details.seekOffset ?? 10)))],
        ['seekforward', (details) => seek(Math.min(duration || currentTime + 10, currentTime + (details.seekOffset ?? 10)))],
        ['seekto', (details) => { if (details.seekTime != null) seek(details.seekTime); }],
      ];

      for (const [action, handler] of handlers) {
        try { session.setActionHandler(action, handler); } catch { /* Action unsupported by browser */ }
      }

      if (duration > 0 && Number.isFinite(currentTime)) {
        try {
          session.setPositionState({
            duration,
            playbackRate: 1,
            position: Math.min(currentTime, duration),
          });
        } catch { /* Position state unsupported or not ready */ }
      }
    } catch (error) {
      console.warn('Unable to update Android media session:', error);
    }

    return () => {
      for (const action of ['play', 'pause', 'previoustrack', 'nexttrack', 'seekbackward', 'seekforward', 'seekto'] as MediaSessionAction[]) {
        try { session.setActionHandler(action, null); } catch { /* Unsupported action */ }
      }
    };
  }, [currentTrack, isPlaying, currentTime, duration]);


  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);

  const currentTrackRef = useRef<MusicRelease | null>(currentTrack);
  const userRef = useRef(user);
  const playbackSnapshotRef = useRef({ position: 0, duration: 0, sessionId: '', startPositionMs: 0 });
  const pendingResumePositionRef = useRef<number | null>(null);
  const queueRef = useRef<MusicRelease[]>(queue);
  const repeatModeRef = useRef<'off' | 'all' | 'one'>(repeatMode);
  const isShuffleRef = useRef<boolean>(isShuffle);
  const shuffleHistoryRef = useRef<string[]>([]);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    playbackSnapshotRef.current = { ...playbackSnapshotRef.current, position: currentTime, duration };
  }, [currentTime, duration]);

  const saveCurrentProgress = () => {
    const activeTrack = currentTrackRef.current;
    const activeUser = userRef.current;
    const snapshot = playbackSnapshotRef.current;
    const activeElement = getTrackMediaType(activeTrack) === 'video' ? videoRef.current : audioRef.current;
    let playedMs = 0;
    if (activeElement) {
      for (let i = 0; i < activeElement.played.length; i += 1) {
        playedMs += Math.max(0, activeElement.played.end(i) - activeElement.played.start(i)) * 1000;
      }
    }
    const durationMs = Math.floor(Math.max(snapshot.duration, 0) * 1000);
    const remainingDurationMs = Math.max(0, durationMs - snapshot.startPositionMs);
    const completedShortTrack = durationMs >= 3_000 && remainingDurationMs > 0 &&
      snapshot.position * 1000 / durationMs >= 0.95 && playedMs / remainingDurationMs >= 0.95;
    if (!activeTrack || !activeUser || !snapshot.sessionId || (playedMs < 15_000 && !completedShortTrack)) return;
    try {
      const key = `grstudios_user_history:${activeUser.uid}`;
      const prior: MusicRelease[] = JSON.parse(localStorage.getItem(key) || '[]');
      if (prior[0]?.id !== activeTrack.id) {
        const updated = [activeTrack, ...prior.filter(item => item.id !== activeTrack.id)].slice(0, 40);
        localStorage.setItem(key, JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('grstudios_history_updated', { detail: { tracks: updated } }));
      }
    } catch {}
    void saveListeningProgress(activeUser, {
      trackId: activeTrack.id,
      sessionId: snapshot.sessionId,
      positionMs: Math.floor(snapshot.position * 1000),
      durationMs,
      playedMs: Math.floor(Math.min(playedMs, durationMs || playedMs)),
      startPositionMs: snapshot.startPositionMs,
      platform: listeningPlatform(),
      clientUpdatedAt: Date.now(),
    }).catch(() => {});
  };

  useEffect(() => {
    if (!user) {
      setCrossDeviceResume(null);
      return;
    }
    let cancelled = false;
    const load = async () => {
      try {
        const [remote] = await Promise.all([getListeningState(user), flushListeningOutbox(user)]);
        if (cancelled) return;
        const last = remote.state;
        if (last?.trackId && last.positionMs >= 15_000 && !last.completed) setCrossDeviceResume(last);
        const recentTracks = remote.history
          .sort((a, b) => b.serverUpdatedAt - a.serverUpdatedAt)
          .map(item => catalog.find(track => track.id === item.trackId))
          .filter((track): track is MusicRelease => Boolean(track));
        if (recentTracks.length) {
          const unique = recentTracks.filter((track, index) => recentTracks.findIndex(other => other.id === track.id) === index).slice(0, 40);
          localStorage.setItem(`grstudios_user_history:${user.uid}`, JSON.stringify(unique));
          window.dispatchEvent(new CustomEvent('grstudios_history_updated', { detail: { tracks: unique } }));
        }
      } catch (error) {
        console.warn('Cross-device listening state is unavailable:', error);
      }
    };
    void load();
    const onOnline = () => { void flushListeningOutbox(user); };
    window.addEventListener('online', onOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', onOnline);
    };
  }, [user, catalog]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => saveCurrentProgress(), 15_000);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    const persistOnBackground = () => {
      if (document.visibilityState === 'hidden' || (typeof document.visibilityState === 'undefined')) saveCurrentProgress();
    };
    window.addEventListener('pagehide', persistOnBackground);
    document.addEventListener('visibilitychange', persistOnBackground);
    return () => {
      window.removeEventListener('pagehide', persistOnBackground);
      document.removeEventListener('visibilitychange', persistOnBackground);
    };
  }, []);

  const resumeCrossDevice = () => {
    if (!crossDeviceResume) return;
    const track = catalog.find(item => item.id === crossDeviceResume.trackId);
    if (!track) return;
    pendingResumePositionRef.current = crossDeviceResume.positionMs / 1000;
    setCrossDeviceResume(null);
    playTrack(track);
  };

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);

  useEffect(() => {
    isShuffleRef.current = isShuffle;
  }, [isShuffle]);

  const showPlayerToast = (msg: string) => {
    setPlayerToast(msg);
    setTimeout(() => {
      setPlayerToast(prev => (prev === msg ? null : prev));
    }, 4500);
  };

  const toggleRepeatMode = () => {
    setRepeatMode(prev => {
      if (prev === 'off') {
        showPlayerToast('Repeat Mode: REPEAT ALL');
        return 'all';
      }
      if (prev === 'all') {
        showPlayerToast('Repeat Mode: REPEAT ONE');
        return 'one';
      }
      showPlayerToast('Repeat Mode: OFF');
      return 'off';
    });
  };

  const toggleShuffle = () => {
    setIsShuffle(prev => {
      const nextVal = !prev;
      showPlayerToast(nextVal ? 'Shuffle: ON' : 'Shuffle: OFF');
      return nextVal;
    });
  };

  const toggleFullscreen = (containerRef?: React.RefObject<HTMLDivElement | null>) => {
    const targetElement = containerRef?.current || videoRef.current || document.documentElement;

    if (!document.fullscreenElement && !(document as any).webkitFullscreenElement) {
      if (targetElement.requestFullscreen) {
        targetElement.requestFullscreen().catch(err => {
          console.warn('Fullscreen request notice:', err?.message || err);
        });
      } else if ((targetElement as any).webkitRequestFullscreen) {
        try {
          (targetElement as any).webkitRequestFullscreen();
        } catch (err) {
          console.warn('Webkit fullscreen notice:', err);
        }
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(err => {
          console.warn('Exit fullscreen notice:', err?.message || err);
        });
      } else if ((document as any).webkitExitFullscreen) {
        try {
          (document as any).webkitExitFullscreen();
        } catch (err) {
          console.warn('Webkit exit fullscreen notice:', err);
        }
      }
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFs = Boolean(document.fullscreenElement || (document as any).webkitFullscreenElement);
      setIsFullscreen(isFs);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  const playTrack = (track: MusicRelease, newQueue?: MusicRelease[]) => {
    saveCurrentProgress();
    const mediaType = getTrackMediaType(track);
    setActiveMediaType(mediaType);

    setCurrentTrack(track);
    currentTrackRef.current = track;
    playbackSnapshotRef.current = {
      position: 0,
      duration: 0,
      sessionId: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      startPositionMs: Math.floor((pendingResumePositionRef.current || 0) * 1000),
    };
    setCurrentTime(0);
    setDuration(0);

    if (newQueue) {
      setQueue(newQueue);
      queueRef.current = newQueue;
    } else if (!queueRef.current.some(t => t.id === track.id)) {
      const updatedQueue = [...queueRef.current, track];
      setQueue(updatedQueue);
      queueRef.current = updatedQueue;
    }

    if (!shuffleHistoryRef.current.includes(track.id)) {
      shuffleHistoryRef.current.push(track.id);
    }

    if (mediaType === 'video') {
      const rawUrl = track.videoUrl || track.audioUrl;
      if (!rawUrl || !rawUrl.trim()) {
        console.warn(`Video master file is missing for "${track.songTitle}".`);
        showPlayerToast(`Video file is missing for "${track.songTitle}". Upload master via the Upload page.`);
        return;
      }

      const resolvedUrl = resolveMediaUrl(rawUrl, 'video');
      if (!resolvedUrl) {
        console.warn(`Unable to resolve video URL for "${track.songTitle}": ${rawUrl}`);
        showPlayerToast(`Video source URL for "${track.songTitle}" could not be resolved.`);
        return;
      }

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
      }

      setIsVideoExpanded(true);

      if (videoRef.current) {
        const videoEl = videoRef.current;
        const currentAbsSrc = videoEl.src ? new URL(videoEl.src, window.location.origin).href : '';
        const targetAbsSrc = new URL(resolvedUrl, window.location.origin).href;

        if (currentAbsSrc !== targetAbsSrc) {
          videoEl.src = resolvedUrl;
          videoEl.load();
        }

        videoEl.play().then(() => {
          setIsPlaying(true);
        }).catch(err => {
          if (err.name === 'AbortError') return;
          setIsPlaying(false);
          const errMsg = err instanceof Error ? err.message : String(err);
          console.warn(`Video playback issue for "${track.songTitle}": ${errMsg}`);
          showPlayerToast(`Unable to play video for "${track.songTitle}". Verify media source.`);
        });
      }
    } else {
      const rawUrl = track.audioUrl || track.videoUrl;
      if (!rawUrl || !rawUrl.trim()) {
        console.warn(`Audio master file is missing for "${track.songTitle}".`);
        showPlayerToast(`Audio master file is missing for "${track.songTitle}". Upload master via the Upload page.`);
        return;
      }

      const isAlbumRelease = Boolean(track.isAlbumTrack || track.album || (track as any).albumId || (track as any).albumName || (track.audioUrl && track.audioUrl.includes('albums.grstudios.shop')));
      const resolvedUrl = resolveMediaUrl(rawUrl, 'audio', isAlbumRelease ? 'album' : 'track');
      if (!resolvedUrl) {
        console.warn(`Unable to resolve audio URL for "${track.songTitle}": ${rawUrl}`);
        showPlayerToast(`Audio source URL for "${track.songTitle}" could not be resolved.`);
        return;
      }

      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
        videoRef.current.removeAttribute('src');
        videoRef.current.load();
      }

      if (audioRef.current) {
        const audioEl = audioRef.current;
        audioEl.crossOrigin = 'anonymous';

        const currentAbsSrc = audioEl.src ? new URL(audioEl.src, window.location.origin).href : '';
        const targetAbsSrc = new URL(resolvedUrl, window.location.origin).href;

        if (currentAbsSrc !== targetAbsSrc) {
          audioEl.src = resolvedUrl;
          audioEl.load();
        }

        if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
          audioCtxRef.current.resume().catch(() => {});
        }

        audioEl.play().then(() => {
          setIsPlaying(true);
        }).catch(err => {
          if (err.name === 'AbortError') return;
          setIsPlaying(false);
          const errMsg = err instanceof Error ? err.message : String(err);
          console.warn(`Audio playback issue for "${track.songTitle}": ${errMsg}`);
          showPlayerToast(`Unable to play audio for "${track.songTitle}". Verify media source.`);
        });
      }
    }
  };

  const playAlbum = (tracks: MusicRelease[]) => {
    const playable = tracks.filter(t => Boolean(t.audioUrl || t.videoUrl) && t.published !== false);
    if (playable.length === 0) {
      showPlayerToast('No playable masters found for this album.');
      return;
    }
    playable.sort((a, b) => (a.trackNumber || a.displayOrder || 0) - (b.trackNumber || b.displayOrder || 0));
    setQueue(playable);
    queueRef.current = playable;
    shuffleHistoryRef.current = [];

    if (isShuffleRef.current && playable.length > 1) {
      const randomIndex = Math.floor(Math.random() * playable.length);
      playTrack(playable[randomIndex], playable);
    } else {
      playTrack(playable[0], playable);
    }
  };

  const handleTrackEnded = () => {
    saveCurrentProgress();
    const activeQueue = queueRef.current;
    const activeTrack = currentTrackRef.current;
    const mode = repeatModeRef.current;
    const shuffleOn = isShuffleRef.current;

    if (!activeTrack || activeQueue.length === 0) {
      setIsPlaying(false);
      return;
    }

    if (mode === 'one') {
      const activeRef = activeMediaType === 'video' ? videoRef.current : audioRef.current;
      if (activeRef) {
        activeRef.currentTime = 0;
        activeRef.play().then(() => setIsPlaying(true)).catch(() => {});
      }
      return;
    }

    const currentIndex = activeQueue.findIndex(t => t.id === activeTrack.id);

    if (shuffleOn && activeQueue.length > 1) {
      const otherIndices = activeQueue.map((_, i) => i).filter(i => i !== currentIndex);
      const randomIndex = otherIndices[Math.floor(Math.random() * otherIndices.length)];
      playTrack(activeQueue[randomIndex], activeQueue);
      return;
    }

    if (currentIndex !== -1 && currentIndex < activeQueue.length - 1) {
      playTrack(activeQueue[currentIndex + 1], activeQueue);
    } else if (mode === 'all') {
      playTrack(activeQueue[0], activeQueue);
    } else {
      setIsPlaying(false);
    }
  };

  const nextTrack = () => {
    const activeQueue = queueRef.current;
    const activeTrack = currentTrackRef.current;
    if (activeQueue.length === 0 || !activeTrack) return;

    if (repeatModeRef.current === 'one') {
      playTrack(activeTrack, activeQueue);
      return;
    }

    const currentIndex = activeQueue.findIndex(t => t.id === activeTrack.id);

    if (isShuffleRef.current && activeQueue.length > 1) {
      const otherIndices = activeQueue.map((_, i) => i).filter(i => i !== currentIndex);
      const randomIndex = otherIndices[Math.floor(Math.random() * otherIndices.length)];
      playTrack(activeQueue[randomIndex], activeQueue);
      return;
    }

    if (currentIndex !== -1 && currentIndex < activeQueue.length - 1) {
      playTrack(activeQueue[currentIndex + 1], activeQueue);
    } else if (repeatModeRef.current === 'all') {
      playTrack(activeQueue[0], activeQueue);
    } else {
      playTrack(activeQueue[0], activeQueue);
    }
  };

  const prevTrack = () => {
    const activeQueue = queueRef.current;
    const activeTrack = currentTrackRef.current;
    if (activeQueue.length === 0 || !activeTrack) return;

    if (repeatModeRef.current === 'one') {
      playTrack(activeTrack, activeQueue);
      return;
    }

    const currentIndex = activeQueue.findIndex(t => t.id === activeTrack.id);

    if (isShuffleRef.current && activeQueue.length > 1) {
      const otherIndices = activeQueue.map((_, i) => i).filter(i => i !== currentIndex);
      const randomIndex = otherIndices[Math.floor(Math.random() * otherIndices.length)];
      playTrack(activeQueue[randomIndex], activeQueue);
      return;
    }

    if (currentIndex > 0) {
      playTrack(activeQueue[currentIndex - 1], activeQueue);
    } else {
      playTrack(activeQueue[activeQueue.length - 1], activeQueue);
    }
  };

  const togglePlay = () => {
    const activeRef = activeMediaType === 'video' ? videoRef.current : audioRef.current;
    if (!activeRef) return;

    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }

    if (isPlaying) {
      saveCurrentProgress();
      activeRef.pause();
      setIsPlaying(false);
    } else {
      activeRef.play().then(() => {
        setIsPlaying(true);
      }).catch(err => {
        console.warn('Playback toggle error:', err);
        showPlayerToast('Unable to resume playback. Select a valid media track.');
      });
    }
  };

  const seek = (time: number) => {
    const activeRef = activeMediaType === 'video' ? videoRef.current : audioRef.current;
    if (!activeRef) return;
    activeRef.currentTime = time;
    setCurrentTime(time);
  };

  const setVolume = (val: number) => {
    setVolumeState(val);
    if (audioRef.current) audioRef.current.volume = val;
    if (videoRef.current) videoRef.current.volume = val;
  };

  const stop = () => {
    saveCurrentProgress();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentTrack(null);
    setCurrentTime(0);
    setDuration(0);
  };

  useEffect(() => {
    audioRef.current = new Audio();
    audioRef.current.volume = volume;
    audioRef.current.crossOrigin = 'anonymous';

    const audio = audioRef.current;

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx && !audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
        analyserRef.current = audioCtxRef.current.createAnalyser();
        analyserRef.current.fftSize = 512;
        analyserRef.current.minDecibels = -85;
        analyserRef.current.maxDecibels = -25;
        analyserRef.current.smoothingTimeConstant = 0.75;
        sourceNodeRef.current = audioCtxRef.current.createMediaElementSource(audio);
        sourceNodeRef.current.connect(analyserRef.current);
        analyserRef.current.connect(audioCtxRef.current.destination);
        setAnalyserNode(analyserRef.current);
      }
    } catch (err) {
      console.warn('Web Audio API analyser connection notice:', err);
    }

    const handlePlay = () => {
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(err => {
          console.warn('AudioContext resume on play event notice:', err);
        });
      }
    };

    const handleTimeUpdate = () => {
      if (getTrackMediaType(currentTrackRef.current) === 'audio') setCurrentTime(audio.currentTime);
    };
    const handleDurationChange = () => {
      if (getTrackMediaType(currentTrackRef.current) === 'audio') setDuration(audio.duration || 0);
    };
    const handlePause = () => {
      if (getTrackMediaType(currentTrackRef.current) === 'audio') {
        setIsPlaying(false);
        saveCurrentProgress();
      }
    };
    const handleLoadedMetadata = () => {
      const resumeAt = pendingResumePositionRef.current;
      if (resumeAt !== null && getTrackMediaType(currentTrackRef.current) === 'audio') {
        audio.currentTime = Math.min(resumeAt, Number.isFinite(audio.duration) ? audio.duration : resumeAt);
        pendingResumePositionRef.current = null;
      }
    };
    const handleEnded = () => {
      if (getTrackMediaType(currentTrackRef.current) === 'audio') handleTrackEnded();
    };
    const handleError = (e: Event) => {
      const activeTrack = currentTrackRef.current;
      if (!activeTrack) return;
      if (getTrackMediaType(activeTrack) !== 'audio') return;
      if (!audio.src || audio.src === window.location.href || audio.networkState === 0) return;
      const errCode = audio.error ? audio.error.code : 0;
      const errMessage = audio.error ? audio.error.message : 'Media source error';
      console.warn(`Audio element error for "${activeTrack.songTitle}": code ${errCode}, msg: "${errMessage}", src: "${audio.src}"`, e);
      setIsPlaying(false);
      showPlayerToast(`Storage/Network error loading audio for "${activeTrack.songTitle}" from ${audio.src.split('?')[0]} (Error Code ${errCode})`);
    };

    audio.addEventListener('play', handlePlay);
    audio.addEventListener('playing', handlePlay);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('durationchange', handleDurationChange);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('playing', handlePlay);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('durationchange', handleDurationChange);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.pause();
    };
  }, []);

  const bindVideoListeners = (video: HTMLVideoElement) => {
    if (!video || (video as any).__grstudios_listeners_bound__) return;
    (video as any).__grstudios_listeners_bound__ = true;
    video.volume = volume;

    const handleTimeUpdate = () => {
      if (getTrackMediaType(currentTrackRef.current) === 'video') setCurrentTime(video.currentTime);
    };
    const handleDurationChange = () => {
      if (getTrackMediaType(currentTrackRef.current) === 'video') setDuration(video.duration || 0);
    };
    const handleLoadedMetadata = () => {
      const resumeAt = pendingResumePositionRef.current;
      if (resumeAt !== null && getTrackMediaType(currentTrackRef.current) === 'video') {
        video.currentTime = Math.min(resumeAt, Number.isFinite(video.duration) ? video.duration : resumeAt);
        pendingResumePositionRef.current = null;
      }
    };
    const handleEnded = () => {
      if (getTrackMediaType(currentTrackRef.current) === 'video') handleTrackEnded();
    };
    const handlePlay = () => {
      if (getTrackMediaType(currentTrackRef.current) === 'video') setIsPlaying(true);
    };
    const handlePause = () => {
      if (getTrackMediaType(currentTrackRef.current) === 'video') setIsPlaying(false);
    };
    const handleError = (e: Event) => {
      const activeTrack = currentTrackRef.current;
      if (!activeTrack) return;
      if (getTrackMediaType(activeTrack) !== 'video') return;
      if (!video.src || video.src === window.location.href || video.networkState === 0) return;

      const errCode = video.error ? video.error.code : 0;
      const errMessage = video.error ? video.error.message : 'Video source error';
      console.warn(`Video element error for "${activeTrack.songTitle}": code ${errCode}, msg: "${errMessage}", src: "${video.src}"`, e);
      setIsPlaying(false);
      showPlayerToast(`Storage/Network error loading video for "${activeTrack.songTitle}" (Error Code ${errCode})`);
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('durationchange', handleDurationChange);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('play', handlePlay);
    video.addEventListener('playing', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('error', handleError);
  };

  useEffect(() => {
    const checkVideo = () => {
      if (videoRef.current) {
        bindVideoListeners(videoRef.current);
      }
    };
    checkVideo();
    const interval = setInterval(checkVideo, 500);
    return () => clearInterval(interval);
  }, []);

  return (
    <MusicPlayerContext.Provider
      value={{
        currentTrack,
        queue,
        isPlaying,
        currentTime,
        duration,
        volume,
        repeatMode,
        isShuffle,
        toggleRepeatMode,
        toggleShuffle,
        playTrack,
        playAlbum,
        togglePlay,
        nextTrack,
        prevTrack,
        seek,
        setVolume,
        stop,
        playerToast,
        showPlayerToast,
        playbackRate,
        activeMediaType,
        isVideoExpanded,
        subtitlesEnabled,
        isFullscreen,
        setPlaybackRate: (rate: number) => {
          setPlaybackRateState(rate);
          if (audioRef.current) audioRef.current.playbackRate = rate;
          if (videoRef.current) videoRef.current.playbackRate = rate;
        },
        setIsVideoExpanded,
        setSubtitlesEnabled,
        toggleFullscreen,
        videoRef,
        analyserNode,
        visualizerEnabled,
        setVisualizerEnabled,
        visualizerStyle,
        setVisualizerStyle,
        visualizerColor,
        setVisualizerColor,
        customColor,
        setCustomColor,
        sensitivity,
        setSensitivity,
        thickness,
        setThickness,
        smoothing,
        setSmoothing,
        glow,
        setGlow,
        resetVisualizerDefaults,
        crossDeviceResume,
        resumeCrossDevice,
        isPlayerHidden,
        setIsPlayerHidden,
      }}
    >
      {children}
      {crossDeviceResume && !currentTrack && (
        <div className="fixed bottom-24 left-1/2 z-[90] w-[min(92vw,28rem)] -translate-x-1/2 rounded-xl border border-cyan-400/30 bg-slate-950/95 p-4 text-white shadow-2xl backdrop-blur">
          <div className="text-sm font-semibold">Continue listening?</div>
          <div className="mt-1 truncate text-xs text-slate-300">
            {catalog.find(track => track.id === crossDeviceResume.trackId)?.songTitle || 'Your last track'} · Resume at {Math.floor(crossDeviceResume.positionMs / 60_000)}:{String(Math.floor((crossDeviceResume.positionMs % 60_000) / 1000)).padStart(2, '0')}
          </div>
          <button className="mt-3 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950" onClick={resumeCrossDevice}>Resume</button>
        </div>
      )}
    </MusicPlayerContext.Provider>
  );
};

export const useMusicPlayer = () => {
  const context = useContext(MusicPlayerContext);
  if (!context) {
    throw new Error('useMusicPlayer must be used within a MusicPlayerProvider');
  }
  return context;
};
