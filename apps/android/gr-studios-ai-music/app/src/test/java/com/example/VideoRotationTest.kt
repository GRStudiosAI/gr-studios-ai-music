package com.example

import android.view.View
import android.view.ViewGroup
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import com.example.ui.VideoPlayerView
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk=[36])
class VideoRotationTest {
 @get:Rule val compose=createComposeRule()
 @Test fun videoResizeKeepsSurfacePlayerAndPlaybackPosition(){
  val landscape=mutableStateOf(false)
  lateinit var player:ExoPlayer
  lateinit var output:PlayerView
  lateinit var host:View
  compose.setContent {
   host=androidx.compose.ui.platform.LocalView.current
   Box(Modifier.size(if(landscape.value)280.dp else 180.dp,if(landscape.value)160.dp else 280.dp)){
    val context=androidx.compose.ui.platform.LocalContext.current
    player=androidx.compose.runtime.remember{ExoPlayer.Builder(context).build().apply{
     setMediaItem(MediaItem.fromUri("https://example.test/movie.mp4"));seekTo(25000)
    }}
    VideoPlayerView(player,true)
   }
  }
  fun find(view:View):PlayerView? {
   if(view is PlayerView)return view
   if(view is ViewGroup)for(i in 0 until view.childCount)find(view.getChildAt(i))?.let{return it}
   return null
  }
  compose.runOnIdle {output=requireNotNull(find(host.rootView));assertSame(player,output.player)}
  compose.runOnIdle {assertEquals(25000L,player.currentPosition);landscape.value=true}
  compose.waitForIdle()
  compose.runOnIdle {assertSame(output,find(host.rootView));assertSame(player,output.player);assertEquals(25000L,player.currentPosition);assertEquals("https://example.test/movie.mp4",player.currentMediaItem?.localConfiguration?.uri.toString());landscape.value=false}
  compose.waitForIdle()
  compose.runOnIdle {assertEquals(25000L,player.currentPosition);player.release()}
 }
}
