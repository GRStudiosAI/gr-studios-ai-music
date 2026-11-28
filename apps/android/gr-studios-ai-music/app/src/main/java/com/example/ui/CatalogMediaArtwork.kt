package com.example.ui
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.os.Build
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.Icon
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.example.data.R2ConfigManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
private val videoFrames=object:android.util.LruCache<String,Bitmap>(8*1024*1024){override fun sizeOf(key:String,value:Bitmap)=value.allocationByteCount}
private val frameSlots=Semaphore(2)
@Composable
fun CatalogMediaArtwork(cover:String?,title:String,modifier:Modifier=Modifier,videoUrl:String?=null,isAlbum:Boolean=false){
 if(videoUrl.isNullOrBlank()){ArtworkImage(cover,title,modifier,isAlbumArtwork=isAlbum,isVideoArtwork=!videoUrl.isNullOrBlank());return}
 val context=LocalContext.current
 val source=remember(videoUrl){R2ConfigManager(context).resolvePlaybackUrl(videoUrl,true)?:videoUrl}
 var loading by remember(source){mutableStateOf(true)}
 val frame by produceState<Bitmap?>(initialValue=videoFrames.get(source),key1=source){
  if(value==null)value=withContext(Dispatchers.IO){frameSlots.withPermit{runCatching{val retriever=MediaMetadataRetriever();try{if(source.startsWith("http"))retriever.setDataSource(source,emptyMap())else retriever.setDataSource(source.removePrefix("file://"));val bitmap=if(Build.VERSION.SDK_INT>=27)retriever.getScaledFrameAtTime(0,MediaMetadataRetriever.OPTION_CLOSEST_SYNC,480,270)else retriever.getFrameAtTime(0,MediaMetadataRetriever.OPTION_CLOSEST_SYNC);bitmap?.also{videoFrames.put(source,it)}}finally{retriever.release()}}.getOrNull()}}
  loading=false
 }
 Box(modifier.background(Color(0xFF172333)),contentAlignment=Alignment.Center){
  if(frame!=null)Image(frame!!.asImageBitmap(),contentDescription=title,modifier=Modifier.fillMaxSize(),contentScale=ContentScale.Crop)
  if(!loading&&frame==null&&!cover.isNullOrBlank())ArtworkImage(cover,title,Modifier.fillMaxSize(),isVideoArtwork=true)
  if(loading&&frame==null)CircularProgressIndicator(Modifier.size(24.dp),color=Color.Cyan,strokeWidth=2.dp)else Icon(Icons.Default.PlayArrow,contentDescription="Play video",tint=Color.White,modifier=Modifier.size(38.dp))
 }
}
