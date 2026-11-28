package com.example.data

import android.content.ComponentName
import android.content.Context
import android.net.Uri
import android.util.Log
import androidx.core.content.ContextCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.example.Track
import com.google.common.util.concurrent.ListenableFuture
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

enum class MusicRepeatMode { OFF, ONE, ALL }
enum class PlaybackMode { IDLE, MUSIC, VIDEO }

/** UI-facing state and controls for the one Media3 engine hosted by MusicPlaybackService. */
class PlayerManager(
  context: Context,
  private val r2Config: R2ConfigManager?
) {
  private val appContext = context.applicationContext
  private val scope = CoroutineScope(Dispatchers.Main.immediate + Job())
  private var controllerFuture: ListenableFuture<MediaController>? = null
  @Volatile private var controller: MediaController? = null
  private val _mediaController = MutableStateFlow<MediaController?>(null)
  val mediaController: StateFlow<MediaController?> = _mediaController.asStateFlow()
  private val tracksById = mutableMapOf<String, Track>()
  private val pendingActions = mutableListOf<(MediaController) -> Unit>()
  private var musicShuffleSetting = false
  private var musicRepeatSetting = Player.REPEAT_MODE_OFF

  private val _activeMode = MutableStateFlow(PlaybackMode.IDLE)
  val activeMode: StateFlow<PlaybackMode> = _activeMode.asStateFlow()

  private val _currentTrack = MutableStateFlow<Track?>(null)
  val currentTrack: StateFlow<Track?> = _currentTrack.asStateFlow()
  private val _isPlaying = MutableStateFlow(false)
  val isPlaying: StateFlow<Boolean> = _isPlaying.asStateFlow()
  private val _progress = MutableStateFlow(0f)
  val progress: StateFlow<Float> = _progress.asStateFlow()
  private val _currentPositionMs = MutableStateFlow(0L)
  val currentPositionMs: StateFlow<Long> = _currentPositionMs.asStateFlow()
  private val _durationMs = MutableStateFlow(0L)
  val durationMs: StateFlow<Long> = _durationMs.asStateFlow()
  private val _volume = MutableStateFlow(0.85f)
  val volume: StateFlow<Float> = _volume.asStateFlow()
  private val _errorMessage = MutableStateFlow<String?>(null)
  val errorMessage: StateFlow<String?> = _errorMessage.asStateFlow()
  private val _queue = MutableStateFlow<List<Track>>(emptyList())
  val queue: StateFlow<List<Track>> = _queue.asStateFlow()
  private val _shuffleEnabled = MutableStateFlow(false)
  val shuffleEnabled: StateFlow<Boolean> = _shuffleEnabled.asStateFlow()
  private val _repeatMode = MutableStateFlow(MusicRepeatMode.OFF)
  val repeatMode: StateFlow<MusicRepeatMode> = _repeatMode.asStateFlow()

  private val playerListener = object : Player.Listener {
    override fun onEvents(player: Player, events: Player.Events) = syncState(player)
    override fun onPlayerError(error: PlaybackException) {
      Log.e("PlayerManager", "Media3 playback error: ${error.errorCodeName}", error)
      val userFriendly = when (error.errorCode) {
        PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED,
        PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT ->
          "Network error while streaming media. Please check your connection."
        PlaybackException.ERROR_CODE_IO_FILE_NOT_FOUND,
        PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS ->
          "Unable to load media stream from server."
        PlaybackException.ERROR_CODE_PARSING_CONTAINER_UNSUPPORTED,
        PlaybackException.ERROR_CODE_DECODING_FAILED ->
          "Unsupported or corrupted media format."
        else -> error.localizedMessage ?: "Playback error (${error.errorCodeName})."
      }
      _errorMessage.value = userFriendly
      syncState(controller)
    }
  }

  init {
    connectController()
    scope.launch {
      while (true) {
        controller?.let(::syncState)
        delay(400)
      }
    }
  }

  private fun connectController() {
    val token = SessionToken(appContext, ComponentName(appContext, MusicPlaybackService::class.java))
    val future = MediaController.Builder(appContext, token).buildAsync()
    controllerFuture = future
    future.addListener({
      try {
        val connected = future.get()
        controller = connected
        _mediaController.value = connected
        connected.addListener(playerListener)
        connected.volume = _volume.value
        syncState(connected)
        pendingActions.toList().also { pendingActions.clear() }.forEach { it(connected) }
      } catch (error: Exception) {
        Log.e("PlayerManager", "Unable to connect to playback session", error)
        _errorMessage.value = "Playback service could not be started."
      }
    }, ContextCompat.getMainExecutor(appContext))
  }

  private fun withController(action: (MediaController) -> Unit) {
    val active = controller
    if (active != null) action(active) else pendingActions += action
  }

  fun setQueueAndPlay(tracks: List<Track>, startIndex: Int) {
    if (tracks.isEmpty()) return
    _errorMessage.value = null
    tracks.forEach { tracksById[it.id] = it }
    val playableTracks = tracks.mapNotNull { track -> toMediaItem(track)?.let { track to it } }
    if (playableTracks.isEmpty()) {
      _errorMessage.value = "No playable media URL is available for this selection."
      return
    }
    
    val newMode = if (playableTracks.any { it.first.isVideo }) PlaybackMode.VIDEO else PlaybackMode.MUSIC
    _activeMode.value = newMode
    
    _queue.value = playableTracks.map { it.first }
    val validIndex = startIndex.coerceIn(0, tracks.lastIndex)
    val selectedPlayableIndex = playableTracks.indexOfFirst { it.first.id == tracks[validIndex].id }.takeIf { it >= 0 } ?: 0
    withController { player ->
      player.stop()
      val selectedTrack = playableTracks[selectedPlayableIndex].first
      if (selectedTrack.isVideo) {
        player.shuffleModeEnabled = false
        player.repeatMode = Player.REPEAT_MODE_OFF
      } else {
        player.shuffleModeEnabled = musicShuffleSetting
        player.repeatMode = musicRepeatSetting
      }
      player.setMediaItems(playableTracks.map { it.second }, selectedPlayableIndex, 0L)
      player.prepare()
      player.play()
      syncState(player)
    }
  }

  fun playTrack(track: Track) = setQueueAndPlay(listOf(track), 0)

  private fun toMediaItem(track: Track): MediaItem? {
    val url = if (track.isVideo) resolveVideoUrl(track) else resolveAudioUrl(track)
    if (url.isBlank()) return null
    val uri = Uri.parse(url)
    val mimeType = when {
      track.isVideo -> when {
        url.contains(".m3u8", ignoreCase = true) -> MimeTypes.APPLICATION_M3U8
        url.contains(".webm", ignoreCase = true) -> MimeTypes.VIDEO_WEBM
        else -> MimeTypes.VIDEO_MP4
      }
      else -> when {
        url.contains(".flac", ignoreCase = true) -> MimeTypes.AUDIO_FLAC
        url.contains(".wav", ignoreCase = true) -> MimeTypes.AUDIO_WAV
        url.contains(".ogg", ignoreCase = true) -> MimeTypes.AUDIO_OGG
        url.contains(".aac", ignoreCase = true) -> MimeTypes.AUDIO_AAC
        url.contains(".m4a", ignoreCase = true) -> MimeTypes.AUDIO_MP4
        else -> MimeTypes.AUDIO_MPEG
      }
    }
    val metadata = MediaMetadata.Builder()
      .setTitle(track.title)
      .setArtist(track.artist)
      .setAlbumTitle(track.album)
      .setArtworkUri(track.coverUrl?.let { r2Config?.resolveArtworkUrl(it, isAlbumArtwork = false, isVideoArtwork = track.isVideo) }?.let(Uri::parse))
      .setIsPlayable(true)
      .setMediaType(if (track.isVideo) MediaMetadata.MEDIA_TYPE_VIDEO else MediaMetadata.MEDIA_TYPE_MUSIC)
      .build()
    return MediaItem.Builder()
      .setMediaId(track.id)
      .setUri(uri)
      .setMimeType(mimeType)
      .setRequestMetadata(
        MediaItem.RequestMetadata.Builder()
          .setMediaUri(uri)
          .build()
      )
      .setMediaMetadata(metadata)
      .build()
  }

  private fun syncState(player: Player?) {
    if (player == null) return
    val item = player.currentMediaItem
    val id = item?.mediaId
    val track = id?.let(tracksById::get) ?: item?.let {
      val isVideo = it.mediaMetadata.mediaType == MediaMetadata.MEDIA_TYPE_VIDEO ||
        (it.localConfiguration?.uri ?: it.requestMetadata.mediaUri)?.toString()?.let { uriStr ->
          uriStr.substringAfterLast('.', "").substringBefore('?').lowercase() in setOf("mp4", "m3u8", "webm", "mov", "mkv") || uriStr.contains("video", ignoreCase = true)
        } ?: false
      Track(
        id = it.mediaId,
        title = it.mediaMetadata.title?.toString().orEmpty().ifBlank { "Playing Track" },
        artist = it.mediaMetadata.artist?.toString().orEmpty().ifBlank { "GR Studios" },
        album = it.mediaMetadata.albumTitle?.toString().orEmpty().ifBlank { "Studio Release" },
        duration = formatTime(player.duration.coerceAtLeast(0L)),
        coverColor = androidx.compose.ui.graphics.Color.DarkGray,
        audioUrl = if (!isVideo) (it.localConfiguration?.uri ?: it.requestMetadata.mediaUri)?.toString() else null,
        videoUrl = if (isVideo) (it.localConfiguration?.uri ?: it.requestMetadata.mediaUri)?.toString() else null,
        coverUrl = it.mediaMetadata.artworkUri?.toString(),
        isVideo = isVideo
      )
    }
    _currentTrack.value = track
    _isPlaying.value = player.isPlaying
    _currentPositionMs.value = player.currentPosition.coerceAtLeast(0L)
    _durationMs.value = player.duration.takeIf { it > 0L && it != androidx.media3.common.C.TIME_UNSET } ?: 0L
    _progress.value = if (_durationMs.value > 0) (_currentPositionMs.value.toFloat() / _durationMs.value).coerceIn(0f, 1f) else 0f
    
    if (player.playbackState == Player.STATE_IDLE || player.playbackState == Player.STATE_ENDED) {
        _activeMode.value = PlaybackMode.IDLE
    } else {
        _activeMode.value = if (track?.isVideo == true) PlaybackMode.VIDEO else PlaybackMode.MUSIC
    }

    if (track?.isVideo == true) {
      _shuffleEnabled.value = false
      _repeatMode.value = MusicRepeatMode.OFF
    } else {
      musicShuffleSetting = player.shuffleModeEnabled
      musicRepeatSetting = player.repeatMode
      _shuffleEnabled.value = player.shuffleModeEnabled
      _repeatMode.value = when (player.repeatMode) {
        Player.REPEAT_MODE_ONE -> MusicRepeatMode.ONE
        Player.REPEAT_MODE_ALL -> MusicRepeatMode.ALL
        else -> MusicRepeatMode.OFF
      }
    }
    _queue.value = (0 until player.mediaItemCount).map { index ->
      val queueItem = player.getMediaItemAt(index)
      tracksById[queueItem.mediaId] ?: run {
        val isVideo = queueItem.mediaMetadata.mediaType == MediaMetadata.MEDIA_TYPE_VIDEO ||
          (queueItem.localConfiguration?.uri ?: queueItem.requestMetadata.mediaUri)?.toString()?.let { uriStr ->
            uriStr.substringAfterLast('.', "").substringBefore('?').lowercase() in setOf("mp4", "m3u8", "webm", "mov", "mkv") || uriStr.contains("video", ignoreCase = true)
          } ?: false
        Track(
          id = queueItem.mediaId,
          title = queueItem.mediaMetadata.title?.toString().orEmpty().ifBlank { "Track ${index + 1}" },
          artist = queueItem.mediaMetadata.artist?.toString().orEmpty().ifBlank { "GR Studios" },
          album = queueItem.mediaMetadata.albumTitle?.toString().orEmpty().ifBlank { "Studio Release" },
          duration = formatTime(player.duration.coerceAtLeast(0L)),
          coverColor = androidx.compose.ui.graphics.Color.DarkGray,
          audioUrl = if (!isVideo) (queueItem.localConfiguration?.uri ?: queueItem.requestMetadata.mediaUri)?.toString() else null,
          videoUrl = if (isVideo) (queueItem.localConfiguration?.uri ?: queueItem.requestMetadata.mediaUri)?.toString() else null,
          coverUrl = queueItem.mediaMetadata.artworkUri?.toString(),
          isVideo = isVideo
        )
      }
    }
  }

  fun togglePlayPause() = withController { player ->
    _errorMessage.value = null
    if (player.isPlaying) {
      player.pause()
    } else {
      if (player.mediaItemCount == 0) return@withController
      if (player.playbackState == Player.STATE_IDLE || player.playbackState == Player.STATE_ENDED) {
        player.prepare()
      }
      player.play()
    }
  }

  fun seekTo(progressFraction: Float) = withController { player ->
    val duration = player.duration
    if (duration > 0L && duration != androidx.media3.common.C.TIME_UNSET) {
      player.seekTo((progressFraction.coerceIn(0f, 1f) * duration).toLong())
    }
  }

  fun setVolume(newVolume: Float) {
    val volume = newVolume.coerceIn(0f, 1f)
    _volume.value = volume
    withController { it.volume = volume }
  }

  fun playNextTrack() = withController { it.seekToNextMediaItem() }
  fun playPrevTrack() = withController { it.seekToPreviousMediaItem() }

  fun toggleShuffle() {
      musicShuffleSetting = !musicShuffleSetting
      _shuffleEnabled.value = musicShuffleSetting
      withController { if (_currentTrack.value?.isVideo != true) it.shuffleModeEnabled = musicShuffleSetting }
  }

  fun cycleRepeatMode() = withController {
      val current = musicRepeatSetting
      musicRepeatSetting = when (current) {
          Player.REPEAT_MODE_OFF -> Player.REPEAT_MODE_ALL
          Player.REPEAT_MODE_ALL -> Player.REPEAT_MODE_ONE
          else -> Player.REPEAT_MODE_OFF
      }
      if (_currentTrack.value?.isVideo != true) it.repeatMode = musicRepeatSetting
      _repeatMode.value = when (musicRepeatSetting) {
          Player.REPEAT_MODE_ONE -> MusicRepeatMode.ONE
          Player.REPEAT_MODE_ALL -> MusicRepeatMode.ALL
          else -> MusicRepeatMode.OFF
      }
  }

  fun cyclePlaybackMode() = withController { player ->
      val currentShuffle = musicShuffleSetting
      val currentRepeat = musicRepeatSetting
      
      val nextMode = when {
          !currentShuffle && currentRepeat == Player.REPEAT_MODE_OFF -> "SHUFFLE"
          currentShuffle && currentRepeat == Player.REPEAT_MODE_OFF -> "REPEAT_ONE"
          !currentShuffle && currentRepeat == Player.REPEAT_MODE_ONE -> "REPEAT_ALL"
          else -> "OFF"
      }
      
      when (nextMode) {
          "SHUFFLE" -> { musicShuffleSetting = true; musicRepeatSetting = Player.REPEAT_MODE_OFF }
          "REPEAT_ONE" -> { musicShuffleSetting = false; musicRepeatSetting = Player.REPEAT_MODE_ONE }
          "REPEAT_ALL" -> { musicShuffleSetting = false; musicRepeatSetting = Player.REPEAT_MODE_ALL }
          else -> { musicShuffleSetting = false; musicRepeatSetting = Player.REPEAT_MODE_OFF }
      }
      
      if (_currentTrack.value?.isVideo != true) {
          player.shuffleModeEnabled = musicShuffleSetting
          player.repeatMode = musicRepeatSetting
      }
      _shuffleEnabled.value = musicShuffleSetting
      _repeatMode.value = when (musicRepeatSetting) {
          Player.REPEAT_MODE_ONE -> MusicRepeatMode.ONE
          Player.REPEAT_MODE_ALL -> MusicRepeatMode.ALL
          else -> MusicRepeatMode.OFF
      }
  }

  fun pauseVideoIfNeeded() {
    withController { if (_currentTrack.value?.isVideo == true) it.pause() }
  }

  fun clearErrorMessage() { _errorMessage.value = null }

  fun release() {
    controller?.removeListener(playerListener)
    controller = null
    _mediaController.value = null
    controllerFuture?.let(MediaController::releaseFuture)
    controllerFuture = null
    scope.coroutineContext[Job]?.cancel()
  }

  fun resolveAudioUrl(track: Track): String {
    val raw = track.audioUrl?.trim()?.ifBlank { null } ?: track.videoUrl?.trim()?.ifBlank { null }
    return resolve(raw, isVideo = false)
  }

  fun resolveVideoUrl(track: Track): String {
    val raw = track.videoUrl?.trim()?.ifBlank { null } ?: track.audioUrl?.trim()?.ifBlank { null }
    return resolve(raw, isVideo = true)
  }

  private fun resolve(rawValue: String?, isVideo: Boolean): String {
    val raw = rawValue?.trim().orEmpty()
    if (raw.isBlank()) return ""
    return r2Config?.resolvePlaybackUrl(raw, isVideo) ?: raw
  }

  private fun formatTime(ms: Long): String {
    if (ms <= 0L || ms == androidx.media3.common.C.TIME_UNSET) return "0:00"
    val totalSeconds = ms / 1000
    return "${totalSeconds / 60}:${(totalSeconds % 60).toString().padStart(2, '0')}"
  }
}
