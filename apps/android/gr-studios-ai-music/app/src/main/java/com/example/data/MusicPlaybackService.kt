package com.example.data

import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import kotlinx.coroutines.launch
import kotlinx.coroutines.cancel
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture

/** Owns the single playback engine and session beyond the lifetime of the Activity. */
@OptIn(UnstableApi::class)
class MusicPlaybackService : MediaSessionService() {
  private var mediaSession: MediaSession? = null
  private var player: ExoPlayer? = null

  private val serviceScope=kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob()+kotlinx.coroutines.Dispatchers.Main.immediate)
  private val likeCommand=androidx.media3.session.SessionCommand("shop.grstudios.music.TOGGLE_LIKE",android.os.Bundle.EMPTY)
  private var likeRegistration:com.google.firebase.firestore.ListenerRegistration?=null
  private var authRegistration:com.google.firebase.auth.FirebaseAuth.AuthStateListener?=null
  private var liked=false
  private var likeBusy=false
  private var observedLike=""
  private fun updateLikeButton(){
    val enabled=com.google.firebase.auth.FirebaseAuth.getInstance().currentUser!=null&&!player?.currentMediaItem?.mediaId.isNullOrBlank()&&!likeBusy
    val button=androidx.media3.session.CommandButton.Builder(if(liked)androidx.media3.session.CommandButton.ICON_HEART_FILLED else androidx.media3.session.CommandButton.ICON_HEART_UNFILLED)
      .setDisplayName(if(liked)"Unlike" else "Like").setSessionCommand(likeCommand).setEnabled(enabled)
      .setSlots(androidx.media3.session.CommandButton.SLOT_BACK_SECONDARY).build()
    mediaSession?.setMediaButtonPreferences(listOf(button))
  }
  private fun observeLike(){
    val uid=com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid
    val id=player?.currentMediaItem?.mediaId.orEmpty();val key="$uid:$id"
    if(key==observedLike){updateLikeButton();return}
    observedLike=key;likeRegistration?.remove();likeRegistration=null;liked=false;updateLikeButton()
    if(uid!=null&&id.isNotBlank())likeRegistration=com.google.firebase.firestore.FirebaseFirestore.getInstance(com.google.firebase.FirebaseApp.getInstance(),"ai-studio-8349bbd4-3061-4218-980a-665d78fe8355").collection("users").document(uid).collection("library").document(id).addSnapshotListener{value,_->if(observedLike==key){liked=value?.exists()==true;updateLikeButton()}}
  }
  private val sessionCallback = object : MediaSession.Callback {
    override fun onConnect(session:MediaSession,controller:MediaSession.ControllerInfo):MediaSession.ConnectionResult {
      val result=super.onConnect(session,controller)
      if(!result.isAccepted||(!controller.isTrusted&&controller.packageName!=packageName))return result
      return MediaSession.ConnectionResult.AcceptedResultBuilder(session).setAvailableSessionCommands(result.availableSessionCommands.buildUpon().add(likeCommand).build()).build()
    }
    override fun onCustomCommand(session:MediaSession,controller:MediaSession.ControllerInfo,command:androidx.media3.session.SessionCommand,args:android.os.Bundle):ListenableFuture<androidx.media3.session.SessionResult>{
      if(command.customAction!=likeCommand.customAction)return super.onCustomCommand(session,controller,command,args)
      val user=com.google.firebase.auth.FirebaseAuth.getInstance().currentUser
      val id=player?.currentMediaItem?.mediaId.orEmpty()
      if(user==null||id.isBlank()||likeBusy)return Futures.immediateFuture(androidx.media3.session.SessionResult(androidx.media3.session.SessionResult.RESULT_ERROR_INVALID_STATE))
      val result=com.google.common.util.concurrent.SettableFuture.create<androidx.media3.session.SessionResult>()
      val save=!liked;likeBusy=true;updateLikeButton()
      serviceScope.launch {
        try{com.example.network.MemberApi.request(user,"library",org.json.JSONObject().put("trackId",id).put("save",save));if(player?.currentMediaItem?.mediaId==id&&com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid==user.uid)liked=save;result.set(androidx.media3.session.SessionResult(androidx.media3.session.SessionResult.RESULT_SUCCESS))}
        catch(e:Exception){result.set(androidx.media3.session.SessionResult(androidx.media3.session.SessionResult.RESULT_ERROR_UNKNOWN))}
        finally{likeBusy=false;updateLikeButton()}
      }
      return result
    }

    override fun onSetMediaItems(
      mediaSession: MediaSession,
      controller: MediaSession.ControllerInfo,
      mediaItems: MutableList<MediaItem>,
      startIndex: Int,
      startPositionMs: Long
    ): ListenableFuture<MediaSession.MediaItemsWithStartPosition> {
      val resolvedItems = mediaItems.map { resolveMediaItem(it) }
      return Futures.immediateFuture(MediaSession.MediaItemsWithStartPosition(resolvedItems, startIndex, startPositionMs))
    }

    override fun onAddMediaItems(
      mediaSession: MediaSession,
      controller: MediaSession.ControllerInfo,
      mediaItems: MutableList<MediaItem>
    ): ListenableFuture<MutableList<MediaItem>> {
      val resolvedItems = mediaItems.map { resolveMediaItem(it) }.toMutableList()
      return Futures.immediateFuture(resolvedItems)
    }
  }

  private fun resolveMediaItem(item: MediaItem): MediaItem {
    if (item.localConfiguration != null) return item
    val uri = item.requestMetadata.mediaUri ?: return item
    val uriStr = uri.toString()
    val isVideo = item.mediaMetadata.mediaType == MediaMetadata.MEDIA_TYPE_VIDEO ||
      uriStr.contains("video", ignoreCase = true) ||
      uriStr.contains(".mp4", ignoreCase = true) ||
      uriStr.contains(".webm", ignoreCase = true) ||
      uriStr.contains(".m3u8", ignoreCase = true)
    val mimeType = when {
      isVideo -> when {
        uriStr.contains(".m3u8", ignoreCase = true) -> MimeTypes.APPLICATION_M3U8
        uriStr.contains(".webm", ignoreCase = true) -> MimeTypes.VIDEO_WEBM
        else -> MimeTypes.VIDEO_MP4
      }
      else -> when {
        uriStr.contains(".flac", ignoreCase = true) -> MimeTypes.AUDIO_FLAC
        uriStr.contains(".wav", ignoreCase = true) -> MimeTypes.AUDIO_WAV
        uriStr.contains(".ogg", ignoreCase = true) -> MimeTypes.AUDIO_OGG
        uriStr.contains(".aac", ignoreCase = true) -> MimeTypes.AUDIO_AAC
        uriStr.contains(".m4a", ignoreCase = true) -> MimeTypes.AUDIO_MP4
        else -> MimeTypes.AUDIO_MPEG
      }
    }
    return item.buildUpon()
      .setUri(uri)
      .setMimeType(mimeType)
      .build()
  }

  override fun onCreate() {
    super.onCreate()
    val exoPlayer = ExoPlayer.Builder(this).build().apply {
      setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(C.USAGE_MEDIA)
          .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
          .build(),
        true
      )
      setWakeMode(C.WAKE_MODE_NETWORK)
      setHandleAudioBecomingNoisy(true)
    }
    player = exoPlayer
    mediaSession = MediaSession.Builder(this, exoPlayer)
      .setCallback(sessionCallback)
      .setSessionActivity(android.app.PendingIntent.getActivity(this,0,android.content.Intent(this,com.example.MainActivity::class.java),android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE))
      .build()
    exoPlayer.addListener(object:androidx.media3.common.Player.Listener{override fun onEvents(player:androidx.media3.common.Player,events:androidx.media3.common.Player.Events){observeLike()}})
    authRegistration=com.google.firebase.auth.FirebaseAuth.AuthStateListener{observeLike()}.also{com.google.firebase.auth.FirebaseAuth.getInstance().addAuthStateListener(it)}
    observeLike()
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = mediaSession

  override fun onTaskRemoved(rootIntent: android.content.Intent?) {
    val activePlayer = player
    if (activePlayer == null || !activePlayer.isPlaying) stopSelf()
  }

  override fun onDestroy() {
    likeRegistration?.remove()
    authRegistration?.let{com.google.firebase.auth.FirebaseAuth.getInstance().removeAuthStateListener(it)}
    serviceScope.cancel()
    player?.release()
    mediaSession?.release()
    mediaSession = null
    player = null
    super.onDestroy()
  }
}
