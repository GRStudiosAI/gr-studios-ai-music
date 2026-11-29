import React, { useState, useRef, useEffect } from 'react';
import { 
  Play, 
  Pause, 
  SkipForward, 
  SkipBack, 
  Volume2, 
  VolumeX, 
  X, 
  Disc3, 
  Music2, 
  Shuffle, 
  Repeat, 
  Repeat1,
  Video,
  Maximize2,
  Minimize2,
  Subtitles,
  Gauge,
  ChevronUp,
  Maximize
} from 'lucide-react';
import { useMusicPlayer } from '../contexts/MusicPlayerContext';
import { useArtist } from '../contexts/ArtistContext';
import { resolveMediaUrl } from '../lib/mediaUtils';
import { useLocation } from 'react-router-dom';
import { NeutralArtworkPlaceholder } from './music/NeutralArtworkPlaceholder';

export const MusicPlayerBar: React.FC = () => {
  let pathname = '';
  try {
    const location = useLocation();
    pathname = location.pathname;
  } catch {
    // outside router
  }

  const {
    currentTrack,
    isPlayerHidden,
    isPlaying,
    currentTime,
    duration,
    volume,
    playbackRate,
    repeatMode,
    isShuffle,
    activeMediaType,
    isVideoExpanded,
    subtitlesEnabled,
    isFullscreen,
    toggleRepeatMode,
    toggleShuffle,
    playTrack,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    setPlaybackRate,
    setIsVideoExpanded,
    setSubtitlesEnabled,
    toggleFullscreen,
    stop,
    playerToast,
    showPlayerToast,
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
  } = useMusicPlayer();

  if (pathname === '/upload' || pathname.startsWith('/upload/') || pathname === '/music/upload' || isPlayerHidden) {
    return null;
  }

  const { catalog } = useArtist();

  const [muted, setMuted] = useState(false);
  const [prevVolume, setPrevVolume] = useState(volume);
  const [showMobileVolume, setShowMobileVolume] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const volumeRef = useRef<HTMLDivElement>(null);
  const speedMenuRef = useRef<HTMLDivElement>(null);
  const expandedMusicContainerRef = useRef<HTMLDivElement>(null);
  const expandedVideoContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: Event) => {
      if (volumeRef.current && !volumeRef.current.contains(event.target as Node)) {
        setShowMobileVolume(false);
      }
      if (speedMenuRef.current && !speedMenuRef.current.contains(event.target as Node)) {
        setShowSpeedMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const handleIdlePlay = () => {
    if (catalog && catalog.length > 0) {
      playTrack(catalog[0]);
    } else {
      showPlayerToast('Select a track or album from the catalog to begin playback.');
    }
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs)) return '0:00';
    const mins = Math.floor(secs / 60);
    const remainSecs = Math.floor(secs % 60);
    return `${mins}:${remainSecs < 10 ? '0' : ''}${remainSecs}`;
  };

  const toggleMute = () => {
    if (muted) {
      setVolume(prevVolume || 0.8);
      setMuted(false);
    } else {
      setPrevVolume(volume);
      setVolume(0);
      setMuted(true);
    }
  };

  const isVideo = activeMediaType === 'video';
  const rawUrl = currentTrack ? (isVideo ? currentTrack.videoUrl : currentTrack.audioUrl) : null;
  const mediaUrl = rawUrl ? (resolveMediaUrl(rawUrl, isVideo ? 'video' : 'audio') || null) : null;

  const rawCoverUrl = currentTrack?.coverArtwork;
  const resolvedCoverUrl = rawCoverUrl ? (resolveMediaUrl(rawCoverUrl, 'image') || rawCoverUrl) : null;

  return (
    <>
      {/* Toast Notification */}
      {playerToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[160] px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 font-mono text-xs border backdrop-blur-xl bg-slate-950/95 text-cyan-300 border-cyan-500/40 max-w-md text-center pointer-events-none">
          {isVideo ? <Video size={16} className="text-cyan-400 shrink-0" /> : <Music2 size={16} className="text-cyan-400 shrink-0" />}
          <span>{playerToast}</span>
        </div>
      )}

      {/* Persistent Full-Screen Expanded Music Player with Visualizer */}
      {currentTrack && !isVideo && (
        <div
          ref={expandedMusicContainerRef}
          className={`fixed inset-0 z-[200] bg-slate-950/98 text-slate-100 flex flex-col justify-between backdrop-blur-3xl p-3 sm:p-8 pb-[calc(1rem+env(safe-area-inset-bottom))] transition-all duration-300 overflow-x-hidden max-w-[100vw] box-border ${
            isVideoExpanded ? 'opacity-100 pointer-events-auto visible scale-100' : 'opacity-0 pointer-events-none invisible scale-95'
          }`}
        >
          {/* Expanded Header */}
          <div className="flex items-center justify-end gap-2 z-20 pb-2.5 border-b border-white/10">
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                onClick={() => toggleFullscreen(expandedMusicContainerRef)}
                className="p-1.5 sm:p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                aria-label="Toggle Fullscreen"
              >
                {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
              <button
                onClick={() => setIsVideoExpanded(false)}
                className="p-1.5 sm:p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
                title="Minimize to Compact Bar"
                aria-label="Minimize Player"
              >
                <ChevronUp size={16} className="rotate-180" />
              </button>
              <button
                onClick={stop}
                className="p-1.5 sm:p-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-300 transition-all cursor-pointer"
                title="Stop & Close Player"
                aria-label="Close Player"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Central Visual Content Area: Spinning Vinyl Record & Album Cover */}
          <div className="relative flex-1 min-h-0 my-2 flex items-center justify-center overflow-hidden rounded-2xl sm:rounded-3xl bg-slate-950/80 border border-white/15 shadow-2xl p-4 sm:p-8 group w-full box-border">
            {/* Ambient Background Glow */}
            <div className="absolute inset-0 opacity-25 blur-3xl pointer-events-none flex items-center justify-center">
              {resolvedCoverUrl ? (
                <img src={resolvedCoverUrl} alt="" className="w-full h-full object-cover rounded-3xl" />
              ) : (
                <div className="w-full h-full rounded-3xl bg-cyan-500/20" />
              )}
            </div>

            {/* Overlapping Album Cover & Spinning Vinyl Composition */}
            <div className="relative z-10 flex items-center justify-center w-full max-w-3xl h-full max-h-[50vh] sm:max-h-[55vh]">
              <div className="relative flex items-center justify-center max-w-full max-h-full px-2">
                
                {/* 1. Stationary Square Album Cover */}
                <div className="relative z-20 w-36 h-36 sm:w-56 sm:h-56 md:w-64 md:h-64 lg:w-72 lg:h-72 shrink-0 rounded-2xl bg-slate-900 border border-white/20 shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden transition-transform duration-300">
                  {resolvedCoverUrl ? (
                    <img
                      src={resolvedCoverUrl}
                      alt={currentTrack.songTitle}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <NeutralArtworkPlaceholder iconSize={64} />
                  )}
                  {/* Sheen overlay */}
                  <div className="absolute inset-0 bg-gradient-to-tr from-black/40 via-transparent to-white/10 pointer-events-none" />
                </div>

                {/* 2. Overlapping Spinning Vinyl Record */}
                <div className="relative z-10 -ml-16 sm:-ml-24 md:-ml-28 lg:-ml-32 w-36 h-36 sm:w-56 sm:h-56 md:w-64 md:h-64 lg:w-72 lg:h-72 shrink-0 transition-transform duration-500">
                  <div
                    className="w-full h-full rounded-full border-4 border-neutral-800/80 shadow-[0_15px_35px_rgba(0,0,0,0.9)] flex items-center justify-center relative overflow-hidden animate-spin"
                    style={{
                      animationDuration: '12s',
                      animationTimingFunction: 'linear',
                      animationIterationCount: 'infinite',
                      animationPlayState: isPlaying ? 'running' : 'paused',
                      background: 'radial-gradient(circle, #171717 0%, #0a0a0a 40%, #171717 60%, #050505 100%)',
                    }}
                  >
                    {/* Realistic Vinyl Micro-Grooves */}
                    <div
                      className="absolute inset-1 rounded-full opacity-70 pointer-events-none"
                      style={{
                        background: `
                          repeating-radial-gradient(
                            circle at center,
                            transparent 0,
                            transparent 3px,
                            rgba(255, 255, 255, 0.05) 4px,
                            transparent 5px
                          ),
                          conic-gradient(
                            from 0deg,
                            rgba(255, 255, 255, 0.15) 0deg,
                            transparent 45deg,
                            rgba(255, 255, 255, 0.15) 180deg,
                            transparent 225deg,
                            rgba(255, 255, 255, 0.15) 360deg
                          )
                        `,
                      }}
                    />

                    {/* Concentric Groove Borders */}
                    <div className="absolute inset-3 sm:inset-5 rounded-full border border-neutral-800/60 opacity-80" />
                    <div className="absolute inset-6 sm:inset-10 rounded-full border border-neutral-800/80 opacity-60" />
                    <div className="absolute inset-9 sm:inset-14 rounded-full border border-neutral-800/50 opacity-40" />

                    {/* Center Vinyl Label (Matching Track Artwork) */}
                    <div className="relative w-14 h-14 sm:w-20 sm:h-20 md:w-24 md:h-24 rounded-full border-2 border-amber-500/40 bg-slate-900 overflow-hidden shadow-inner flex items-center justify-center">
                      {resolvedCoverUrl ? (
                        <img
                          src={resolvedCoverUrl}
                          alt=""
                          className="w-full h-full object-cover opacity-90 scale-125"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-tr from-purple-900 to-cyan-900 flex items-center justify-center text-cyan-300 font-mono text-[8px] font-bold text-center px-1">
                          ZPHRIS
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/20" />
                      
                      {/* Center Spindle Hole */}
                      <div className="absolute w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 bg-slate-950 border-2 border-slate-700/80 rounded-full shadow-inner z-10" />
                    </div>
                  </div>
                </div>

              </div>
            </div>
          </div>

          {/* Expanded Player Control Console (Slim & Compact with Track Info) */}
          <div className="bg-slate-900/90 border border-white/15 rounded-xl sm:rounded-2xl p-2.5 sm:p-4 lg:p-5 backdrop-blur-2xl space-y-2 sm:space-y-3 z-20">
            {/* 1 & 2. Track Title & Artist Metadata inside Playback Console */}
            <div className="text-center sm:text-left min-w-0 space-y-0.5">
              <h3 className="text-sm sm:text-base lg:text-lg font-black text-white truncate uppercase tracking-tight leading-tight">
                {currentTrack.songTitle}
              </h3>
              <p className="text-[11px] sm:text-xs font-mono text-cyan-400 truncate leading-tight">
                {currentTrack.album || 'ZPHRIS'} • GR Studios AI
              </p>
            </div>

            {/* 3. Slim Progress Bar with Elapsed & Total Duration */}
            <div className="flex items-center gap-2 sm:gap-3 text-[10px] sm:text-xs font-mono text-slate-400">
              <span className="shrink-0 w-8 text-right">{formatTime(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={(e) => seek(Number(e.target.value))}
                className="flex-1 accent-cyan-400 h-1 sm:h-1.5 bg-slate-800 rounded-lg cursor-pointer"
              />
              <span className="shrink-0 w-8 text-left">{formatTime(duration)}</span>
            </div>

            {/* 4 & 5. Playback Controls Row + Speed & Volume */}
            <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
              {/* Playback Speed Button */}
              <div className="relative" ref={speedMenuRef}>
                <button
                  onClick={() => setShowSpeedMenu(!showSpeedMenu)}
                  className="px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-white/5 border border-white/10 text-cyan-400 text-[10px] sm:text-xs font-mono flex items-center gap-1 hover:bg-white/10 transition-all cursor-pointer"
                  title="Playback Speed"
                  aria-label="Playback Speed"
                >
                  <Gauge size={13} />
                  <span>{playbackRate}x</span>
                </button>

                {showSpeedMenu && (
                  <div className="absolute bottom-9 left-0 bg-slate-950 border border-cyan-500/40 rounded-xl p-1 shadow-2xl flex flex-col gap-0.5 z-30 w-20">
                    {[0.5, 1.0, 1.25, 1.5, 2.0].map((rate) => (
                      <button
                        key={rate}
                        onClick={() => {
                          setPlaybackRate(rate);
                          setShowSpeedMenu(false);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-mono text-left transition-colors cursor-pointer ${
                          playbackRate === rate ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Main Playback Buttons: Shuffle, Prev, Play/Pause, Next, Repeat */}
              <div className="flex items-center gap-2 sm:gap-4 justify-center flex-1">
                <button
                  onClick={toggleShuffle}
                  className={`p-1.5 sm:p-2 rounded-lg transition-colors cursor-pointer ${
                    isShuffle ? 'text-cyan-400 bg-cyan-500/20 border border-cyan-500/40' : 'text-slate-400 hover:text-white'
                  }`}
                  title={isShuffle ? 'Shuffle ON' : 'Shuffle OFF'}
                  aria-label="Toggle Shuffle"
                >
                  <Shuffle size={15} />
                </button>

                <button onClick={prevTrack} className="p-1 text-slate-300 hover:text-white cursor-pointer transition-colors" title="Previous" aria-label="Previous Track">
                  <SkipBack size={20} />
                </button>

                <button
                  onClick={togglePlay}
                  className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gradient-to-r from-cyan-500 to-purple-600 hover:scale-105 text-slate-950 flex items-center justify-center shadow-lg shadow-cyan-500/20 cursor-pointer shrink-0 transition-transform"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause size={20} className="fill-current" /> : <Play size={20} className="fill-current ml-0.5" />}
                </button>

                <button onClick={nextTrack} className="p-1 text-slate-300 hover:text-white cursor-pointer transition-colors" title="Next" aria-label="Next Track">
                  <SkipForward size={20} />
                </button>

                <button
                  onClick={toggleRepeatMode}
                  className={`p-1.5 sm:p-2 rounded-lg transition-colors cursor-pointer ${
                    repeatMode !== 'off' ? 'text-purple-300 bg-purple-500/20 border border-purple-500/40' : 'text-slate-400 hover:text-white'
                  }`}
                  title={repeatMode === 'one' ? 'Repeat One' : repeatMode === 'all' ? 'Repeat All' : 'Repeat Off'}
                  aria-label="Toggle Repeat Mode"
                >
                  {repeatMode === 'one' ? <Repeat1 size={15} className="text-purple-300" /> : <Repeat size={15} />}
                </button>
              </div>

              {/* Volume Slider & Mute Toggle */}
              <div className="flex items-center gap-1.5">
                <button onClick={toggleMute} className="text-slate-400 hover:text-white cursor-pointer p-1" aria-label="Mute / Unmute">
                  {volume === 0 || muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    setVolume(Number(e.target.value));
                    if (muted) setMuted(false);
                  }}
                  className="w-16 sm:w-24 accent-cyan-400 h-1 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Video Overlay Container */}
      <div
        ref={expandedVideoContainerRef}
        className={`fixed inset-0 z-[200] bg-slate-950/98 text-slate-100 flex flex-col justify-between backdrop-blur-3xl p-4 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom))] transition-all duration-300 ${
          currentTrack && isVideo && isVideoExpanded
            ? 'opacity-100 pointer-events-auto visible scale-100'
            : 'opacity-0 pointer-events-none invisible scale-95'
        }`}
      >
        <div className="flex items-center justify-end gap-2 z-20 pb-2 border-b border-white/10">

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => toggleFullscreen(expandedVideoContainerRef)}
              className="p-1.5 sm:p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              aria-label="Toggle Fullscreen"
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
            <button
              onClick={() => setIsVideoExpanded(false)}
              className="p-1.5 sm:p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
              title="Minimize Video Viewport"
              aria-label="Minimize Player"
            >
              <ChevronUp size={16} className="rotate-180" />
            </button>
            <button
              onClick={stop}
              className="p-1.5 sm:p-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-300 transition-all cursor-pointer"
              title="Close Media Player"
              aria-label="Close Player"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="relative flex-1 my-2 flex items-center justify-center overflow-hidden rounded-2xl bg-black border border-white/15 shadow-2xl group">
          <video controlsList="nodownload"
            ref={videoRef}
            src={isVideo ? (mediaUrl || undefined) : undefined}
            poster={resolvedCoverUrl || undefined}
            className="w-full h-full object-contain max-h-[72vh] rounded-xl"
            playsInline
          >
            {currentTrack?.subtitlesUrl && (
              <track
                kind="subtitles"
                src={currentTrack.subtitlesUrl}
                srcLang="en"
                label={currentTrack.subtitlesLabel || 'English'}
                default={subtitlesEnabled}
              />
            )}
          </video>

          {!isPlaying && currentTime === 0 && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 z-10">
              {resolvedCoverUrl ? (
                <img
                  src={resolvedCoverUrl}
                  alt={currentTrack?.songTitle || 'GR Studios Media'}
                  className="w-full h-full object-contain max-h-[72vh] rounded-xl shadow-2xl"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              ) : (
                <NeutralArtworkPlaceholder iconSize={64} />
              )}
            </div>
          )}

          <button
            onClick={togglePlay}
            className="absolute inset-0 w-full h-full flex items-center justify-center bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer z-20"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            <div className="w-14 h-14 rounded-full bg-slate-950/80 border border-cyan-400/50 flex items-center justify-center text-cyan-400 shadow-2xl">
              {isPlaying ? <Pause size={28} className="fill-current" /> : <Play size={28} className="fill-current ml-1" />}
            </div>
          </button>
        </div>

        <div className="bg-slate-900/90 border border-white/15 rounded-xl sm:rounded-2xl p-2.5 sm:p-4 lg:p-5 backdrop-blur-2xl space-y-2 sm:space-y-3 z-20">
          {/* 1 & 2. Track Title & Artist Metadata inside Video Console */}
          <div className="text-center sm:text-left min-w-0 space-y-0.5">
            <h3 className="text-sm sm:text-base lg:text-lg font-black text-white truncate uppercase tracking-tight leading-tight">
              {currentTrack?.songTitle || ''}
            </h3>
            <p className="text-[11px] sm:text-xs font-mono text-cyan-400 truncate leading-tight">
              {currentTrack?.album || 'ZPHRIS'} • GR Studios AI
            </p>
          </div>

            {/* 3. Slim Progress Bar */}
            <div className="flex items-center gap-2 sm:gap-3 text-[10px] sm:text-xs font-mono text-slate-400">
              <span className="shrink-0 w-8 text-right">{formatTime(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={(e) => seek(Number(e.target.value))}
                className="flex-1 accent-cyan-400 h-1 sm:h-1.5 bg-slate-800 rounded-lg cursor-pointer"
              />
              <span className="shrink-0 w-8 text-left">{formatTime(duration)}</span>
            </div>

            {/* 4 & 5. Playback Controls Row */}
            <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
              <div className="relative" ref={speedMenuRef}>
                <button
                  onClick={() => setShowSpeedMenu(!showSpeedMenu)}
                  className="px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-white/5 border border-white/10 text-cyan-400 text-[10px] sm:text-xs font-mono flex items-center gap-1 hover:bg-white/10 transition-all cursor-pointer"
                  title="Playback Speed"
                  aria-label="Playback Speed"
                >
                  <Gauge size={13} />
                  <span>{playbackRate}x</span>
                </button>

                {showSpeedMenu && (
                  <div className="absolute bottom-9 left-0 bg-slate-950 border border-cyan-500/40 rounded-xl p-1 shadow-2xl flex flex-col gap-0.5 z-30 w-20">
                    {[0.5, 1.0, 1.25, 1.5, 2.0].map((rate) => (
                      <button
                        key={rate}
                        onClick={() => {
                          setPlaybackRate(rate);
                          setShowSpeedMenu(false);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-mono text-left transition-colors cursor-pointer ${
                          playbackRate === rate ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 sm:gap-4 justify-center flex-1">
                <button
                  onClick={toggleShuffle}
                  className={`p-1.5 sm:p-2 rounded-lg transition-colors cursor-pointer ${
                    isShuffle ? 'text-cyan-400 bg-cyan-500/20 border border-cyan-500/40' : 'text-slate-400 hover:text-white'
                  }`}
                  title={isShuffle ? 'Shuffle ON' : 'Shuffle OFF'}
                  aria-label="Toggle Shuffle"
                >
                  <Shuffle size={15} />
                </button>

                <button onClick={prevTrack} className="p-1 text-slate-300 hover:text-white cursor-pointer transition-colors" title="Previous" aria-label="Previous Track">
                  <SkipBack size={20} />
                </button>

                <button
                  onClick={togglePlay}
                  className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gradient-to-r from-cyan-500 to-purple-600 hover:scale-105 text-slate-950 flex items-center justify-center shadow-lg shadow-cyan-500/20 cursor-pointer shrink-0 transition-transform"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause size={20} className="fill-current" /> : <Play size={20} className="fill-current ml-0.5" />}
                </button>

                <button onClick={nextTrack} className="p-1 text-slate-300 hover:text-white cursor-pointer transition-colors" title="Next" aria-label="Next Track">
                  <SkipForward size={20} />
                </button>

                <button
                  onClick={toggleRepeatMode}
                  className={`p-1.5 sm:p-2 rounded-lg transition-colors cursor-pointer ${
                    repeatMode !== 'off' ? 'text-purple-300 bg-purple-500/20 border border-purple-500/40' : 'text-slate-400 hover:text-white'
                  }`}
                  title={repeatMode === 'one' ? 'Repeat One' : repeatMode === 'all' ? 'Repeat All' : 'Repeat Off'}
                  aria-label="Toggle Repeat Mode"
                >
                  {repeatMode === 'one' ? <Repeat1 size={15} className="text-purple-300" /> : <Repeat size={15} />}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button onClick={toggleMute} className="text-slate-400 hover:text-white cursor-pointer p-1" aria-label="Mute / Unmute">
                  {volume === 0 || muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    setVolume(Number(e.target.value));
                    if (muted) setMuted(false);
                  }}
                  className="w-16 sm:w-24 accent-cyan-400 h-1 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

      {/* Main Compact Bottom Player Bar (Hidden on mobile/tablet when no track selected) */}
      <div className={`fixed bottom-16 md:bottom-0 left-0 right-0 z-[150] bg-slate-950/98 border-t border-purple-500/30 backdrop-blur-xl px-2 py-1 sm:px-4 sm:py-2 shadow-2xl transition-all pb-[env(safe-area-inset-bottom)] ${
        !currentTrack ? 'hidden md:block' : ''
      }`}>
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-1 sm:gap-2">
          {/* Left Slot: Thumbnail + Title + Expand Button */}
          <div className="flex items-center justify-between gap-1 sm:gap-2 w-full md:w-1/4 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 md:flex-initial">
              <div
                onClick={() => currentTrack && setIsVideoExpanded(true)}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-black/80 border border-white/15 overflow-hidden shrink-0 relative group cursor-pointer hover:border-cyan-400/60"
                title="Open Expanded Full-Screen Player"
              >
                {resolvedCoverUrl ? (
                  <img
                    src={resolvedCoverUrl}
                    alt={currentTrack?.songTitle || 'GR Studios'}
                    className="w-full h-full object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                ) : (
                  <NeutralArtworkPlaceholder iconSize={20} />
                )}

                {!isVideo && isPlaying && currentTrack && (
                  <div className="absolute inset-0 bg-purple-950/40 backdrop-blur-[2px] flex items-center justify-center">
                    <Disc3 size={12} className="text-cyan-400 animate-spin" />
                  </div>
                )}

                {isVideo && currentTrack && (
                  <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-all flex items-center justify-center">
                    <Video size={10} className="text-cyan-400" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 pr-1">
                <div className="flex items-center gap-1">
                  <h4 className="text-[10px] sm:text-[11px] font-bold text-white truncate tracking-tight leading-tight">
                    {currentTrack?.songTitle || 'GR Studios Music Portal'}
                  </h4>
                  {isVideo && currentTrack && (
                    <span className="px-1 py-0 rounded text-[7px] font-mono font-bold bg-purple-500/30 text-purple-300 border border-purple-500/40 uppercase shrink-0">
                      VIDEO
                    </span>
                  )}
                </div>
                <p className="text-[8px] sm:text-[9px] font-mono text-cyan-400 truncate leading-tight">
                  {currentTrack ? `${currentTrack.album || 'ZPHRIS'}` : 'Ready to Play'}
                </p>
              </div>
            </div>
            
            {/* ... (Mobile Controls - kept but need minor adjustment) */}

            {/* Mobile Controls */}
            <div className="flex md:hidden items-center justify-end gap-1 sm:gap-2 shrink-0 relative" ref={volumeRef}>
              {currentTrack && (
                <button
                  onClick={() => setIsVideoExpanded(!isVideoExpanded)}
                  className="p-1 text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer shrink-0"
                  title="Expand Player Viewport"
                >
                  <Maximize size={15} />
                </button>
              )}

              <button
                onClick={toggleShuffle}
                className={`p-1 transition-colors cursor-pointer shrink-0 ${
                  isShuffle ? 'text-cyan-400 font-bold' : 'text-slate-400 hover:text-white'
                }`}
                title={isShuffle ? 'Shuffle ON' : 'Shuffle OFF'}
              >
                <Shuffle size={15} />
              </button>

              <button onClick={prevTrack} className="p-1 text-slate-300 hover:text-white cursor-pointer shrink-0" title="Previous">
                <SkipBack size={16} />
              </button>

              <button
                onClick={currentTrack ? togglePlay : handleIdlePlay}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-r from-cyan-500 to-purple-600 text-slate-950 flex items-center justify-center shadow-md cursor-pointer shrink-0"
              >
                {isPlaying ? <Pause size={13} className="fill-current" /> : <Play size={13} className="fill-current ml-0.5" />}
              </button>

              <button onClick={nextTrack} className="p-1 text-slate-300 hover:text-white cursor-pointer shrink-0" title="Next">
                <SkipForward size={16} />
              </button>

              <button
                onClick={toggleRepeatMode}
                className={`p-1 transition-colors cursor-pointer shrink-0 ${
                  repeatMode !== 'off' ? 'text-purple-400 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                {repeatMode === 'one' ? <Repeat1 size={15} className="text-purple-400" /> : <Repeat size={15} />}
              </button>

              <button
                onClick={() => setShowMobileVolume(!showMobileVolume)}
                className={`p-1 transition-colors cursor-pointer shrink-0 ${
                  showMobileVolume || volume === 0 || muted ? 'text-cyan-400' : 'text-slate-300 hover:text-white'
                }`}
              >
                {volume === 0 || muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
            </div>
          </div>

          {/* Desktop Scrubber & Main Controls */}
          <div className="flex flex-col items-center gap-1 sm:gap-2 w-full md:w-2/4 min-w-0">
            <div className="hidden md:flex items-center gap-3 lg:gap-5">
              <button
                onClick={toggleShuffle}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                  isShuffle ? 'text-cyan-400 bg-cyan-500/20 border border-cyan-500/40' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Shuffle size={16} />
              </button>

              <button onClick={prevTrack} className="text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0" title="Previous">
                <SkipBack size={18} />
              </button>

              <button
                onClick={currentTrack ? togglePlay : handleIdlePlay}
                className="w-10 h-10 rounded-full bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-slate-950 flex items-center justify-center shadow-lg shadow-cyan-500/20 transition-transform hover:scale-105 cursor-pointer shrink-0"
              >
                {isPlaying ? <Pause size={18} className="fill-current" /> : <Play size={18} className="fill-current ml-0.5" />}
              </button>

              <button onClick={nextTrack} className="text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0" title="Next">
                <SkipForward size={18} />
              </button>

              <button
                onClick={toggleRepeatMode}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                  repeatMode !== 'off' ? 'text-purple-300 bg-purple-500/20 border border-purple-500/40' : 'text-slate-400 hover:text-white'
                }`}
              >
                {repeatMode === 'one' ? <Repeat1 size={16} className="text-purple-300" /> : <Repeat size={16} />}
              </button>

              {currentTrack && (
                <button
                  onClick={() => setIsVideoExpanded(!isVideoExpanded)}
                  className="p-2 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/30 transition-all cursor-pointer flex items-center justify-center shrink-0"
                  title="Expand Full-Screen Player"
                  aria-label="Expand Full-Screen Player"
                >
                  <Maximize size={15} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-3 w-full text-[10px] sm:text-[11px] font-mono text-slate-400">
              <span className="shrink-0">{formatTime(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={(e) => currentTrack && seek(Number(e.target.value))}
                disabled={!currentTrack}
                className="flex-1 accent-cyan-400 h-1 bg-slate-800 rounded-lg cursor-pointer disabled:opacity-50"
              />
              <span className="shrink-0">{formatTime(duration)}</span>
            </div>
          </div>

          {/* Desktop Volume & Actions */}
          <div className="hidden md:flex items-center justify-end gap-2 lg:gap-4 w-full md:w-1/4 min-w-0">
            <div className="flex items-center gap-2">
              <button onClick={toggleMute} className="text-slate-400 hover:text-white cursor-pointer">
                {volume === 0 || muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  setVolume(Number(e.target.value));
                  if (muted) setMuted(false);
                }}
                className="w-16 lg:w-20 accent-purple-500 h-1 bg-slate-800 rounded-lg cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
