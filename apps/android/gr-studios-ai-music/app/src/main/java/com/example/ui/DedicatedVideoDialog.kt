package com.example.ui

import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.view.WindowManager
import android.view.Gravity
import android.graphics.drawable.ColorDrawable
import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.FullscreenExit
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import com.example.Track

@Composable
fun DedicatedVideoDialog(video:Track,onClose:()->Unit){
 val context=LocalContext.current
 val activity=LocalActivity.current
 val landscape=LocalConfiguration.current.orientation==Configuration.ORIENTATION_LANDSCAPE
 // The activity handles orientation changes: keep one player and its position.
 val mediaUrl=remember(video.id){com.example.data.R2ConfigManager(context).resolvePlaybackUrl(video.videoUrl?:video.audioUrl,true).orEmpty()}
 val player=remember(video.id){ExoPlayer.Builder(context.applicationContext).build().apply{
  setAudioAttributes(androidx.media3.common.AudioAttributes.DEFAULT,true)
  setHandleAudioBecomingNoisy(true)
  setMediaItem(MediaItem.fromUri(mediaUrl));prepare();playWhenReady=true
 }}
 DisposableEffect(player){onDispose{player.release()}}
 DisposableEffect(activity){
  val previous=activity?.requestedOrientation
  val activityWindow=activity?.window
  val systemBars=activityWindow?.let{WindowInsetsControllerCompat(it,it.decorView)}
  val wereBarsVisible=activityWindow?.decorView?.let{WindowCompat.getInsetsController(activityWindow,it)}
  systemBars?.hide(WindowInsetsCompat.Type.systemBars())
  activity?.requestedOrientation=ActivityInfo.SCREEN_ORIENTATION_FULL_USER
  onDispose{systemBars?.show(WindowInsetsCompat.Type.systemBars());if(previous!=null)activity?.requestedOrientation=previous}
 }
 Dialog(onDismissRequest=onClose,properties=DialogProperties(usePlatformDefaultWidth=false,decorFitsSystemWindows=false)){
  val view=LocalView.current
  val window=(view.parent as? DialogWindowProvider)?.window
  DisposableEffect(window,landscape){
   window?.let{
    WindowCompat.setDecorFitsSystemWindows(it,false)
    it.setBackgroundDrawable(ColorDrawable(android.graphics.Color.BLACK))
    it.setGravity(Gravity.CENTER)
    it.addFlags(WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN)
    if(android.os.Build.VERSION.SDK_INT>=30)it.attributes=it.attributes.apply{layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS}
    it.setLayout(WindowManager.LayoutParams.MATCH_PARENT,WindowManager.LayoutParams.MATCH_PARENT)
    val bars=WindowInsetsControllerCompat(it,view)
    bars.systemBarsBehavior=WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    bars.hide(WindowInsetsCompat.Type.systemBars())
    it.decorView.requestLayout()
   }
   onDispose{}
  }
  Box(Modifier.fillMaxSize().background(Color.Black)){
   Column(Modifier.fillMaxSize().then(if(landscape)Modifier else Modifier.safeDrawingPadding())){
    if(!landscape)Row(Modifier.fillMaxWidth().padding(horizontal=8.dp),verticalAlignment=Alignment.CenterVertically){
     IconButton(onClick=onClose){Icon(Icons.Default.Close,"Close video",tint=Color.White)}
     Text(video.title,color=Color.White,maxLines=1,overflow=TextOverflow.Ellipsis,modifier=Modifier.weight(1f))
     IconButton(onClick={activity?.requestedOrientation=ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE}){Icon(Icons.Default.Fullscreen,"Fullscreen video",tint=Color.White)}
    }
    VideoPlayerView(player=player,useController=true,modifier=Modifier.fillMaxWidth().weight(1f))
   }
   if(landscape)Row(Modifier.align(Alignment.TopCenter).fillMaxWidth().safeDrawingPadding().padding(4.dp),horizontalArrangement=Arrangement.SpaceBetween){
    IconButton(onClick=onClose){Icon(Icons.Default.Close,"Close video",tint=Color.White)}
    IconButton(onClick={activity?.requestedOrientation=ActivityInfo.SCREEN_ORIENTATION_FULL_USER}){Icon(Icons.Default.FullscreenExit,"Use device rotation",tint=Color.White)}
   }
  }
 }
}
