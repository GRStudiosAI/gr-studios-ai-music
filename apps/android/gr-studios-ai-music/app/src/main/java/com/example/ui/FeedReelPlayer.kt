package com.example.ui
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import kotlinx.coroutines.delay
@Composable
fun FeedReelPlayer(url:String,modifier:Modifier=Modifier){
 val context=LocalContext.current;val view=LocalView.current
 var visible by remember(url){mutableStateOf(false)};var muted by remember(url){mutableStateOf(true)}
 var failure by remember(url){mutableStateOf<String?>(null)};var buffering by remember(url){mutableStateOf(false)};var playing by remember(url){mutableStateOf(false)}
 var resumePosition by remember(url){mutableLongStateOf(0)};var position by remember(url){mutableLongStateOf(0)};var duration by remember(url){mutableLongStateOf(0)};var retry by remember(url){mutableIntStateOf(0)}
 val lifecycle by LocalLifecycleOwner.current.lifecycle.currentStateFlow.collectAsStateWithLifecycle()
 val active=visible&&lifecycle==Lifecycle.State.RESUMED
 val playbackUrl=remember(url){com.example.data.R2ConfigManager(context).resolvePlaybackUrl(url,true)?:url}
 var player by remember(url){mutableStateOf<ExoPlayer?>(null)}
 DisposableEffect(playbackUrl,active,retry){
  if(!active)return@DisposableEffect onDispose{}
  failure=null;buffering=true
  val http=androidx.media3.datasource.DefaultHttpDataSource.Factory().setUserAgent("GRMusic-Reels").setConnectTimeoutMs(30000).setReadTimeoutMs(30000)
  val source=androidx.media3.exoplayer.source.DefaultMediaSourceFactory(context).setDataSourceFactory(http)
  val media=ExoPlayer.Builder(context.applicationContext).setMediaSourceFactory(source).build().apply{
   volume=if(muted)0f else 1f;repeatMode=Player.REPEAT_MODE_ONE;setMediaItem(MediaItem.fromUri(playbackUrl));seekTo(resumePosition)
   addListener(object:Player.Listener{
    override fun onPlaybackStateChanged(state:Int){buffering=state==Player.STATE_BUFFERING;if(state==Player.STATE_READY){failure=null}}
    override fun onIsPlayingChanged(value:Boolean){playing=value}
    override fun onPlayerError(e:androidx.media3.common.PlaybackException){buffering=false;failure=e.errorCodeName;android.util.Log.w("GRMusicReel",e.errorCodeName)}
   });prepare();playWhenReady=true
  };player=media
  onDispose{resumePosition=media.currentPosition.coerceAtLeast(0);player=null;playing=false;buffering=false;media.release()}
 }
 LaunchedEffect(muted,player){player?.volume=if(muted)0f else 1f}
 LaunchedEffect(player,active){while(active){player?.let{position=it.currentPosition.coerceAtLeast(0);duration=it.duration.coerceAtLeast(0)};delay(500)}}
 Box(modifier.background(Color.Black).onGloballyPositioned{c->val top=c.positionInWindow().y;val height=c.size.height.toFloat();val clipped=(minOf(top+height,view.height.toFloat())-maxOf(top,0f)).coerceAtLeast(0f);visible=height>0&&clipped/height>.55f}){
  VideoPlayerView(player,useController=false,modifier=Modifier.fillMaxSize())
  Box(Modifier.fillMaxSize().clickable{player?.let{if(it.isPlaying)it.pause()else it.play()}},contentAlignment=Alignment.Center){if(buffering)CircularProgressIndicator(color=Color.Cyan)else if(!playing&&failure==null)Icon(Icons.Default.PlayArrow,"Play Reel",tint=Color.White,modifier=Modifier.size(44.dp))}
  if(failure!=null)Column(Modifier.align(Alignment.Center).background(Color.Black.copy(alpha=.8f)).padding(16.dp),horizontalAlignment=Alignment.CenterHorizontally){Text("Reel playback interrupted",color=Color.White);Text(failure.orEmpty(),style=MaterialTheme.typography.labelSmall,color=Color.LightGray);TextButton(onClick={retry++}){Text("Retry")}}
  IconButton(onClick={muted=!muted},modifier=Modifier.align(Alignment.BottomEnd).padding(bottom=28.dp)){Icon(if(muted)Icons.Default.VolumeOff else Icons.Default.VolumeUp,if(muted)"Enable sound"else"Mute",tint=Color.White)}
  if(duration>0)Slider(value=(position.toFloat()/duration).coerceIn(0f,1f),onValueChange={player?.seekTo((it*duration).toLong())},modifier=Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(horizontal=12.dp))
 }
}
