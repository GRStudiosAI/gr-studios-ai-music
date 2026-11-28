package com.example.ui
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.Track
import com.example.data.FirebaseManager
import com.example.data.OfflineDownloadManager
import com.example.data.R2ConfigManager
import com.example.network.MemberApi
import com.example.repository.ResultState
import com.example.viewmodel.GrStudiosMusicViewModel
import kotlinx.coroutines.launch
import org.json.JSONObject
@Composable
fun DownloadsScreen(firebaseManager:FirebaseManager?,catalogViewModel:GrStudiosMusicViewModel?,downloadManager:OfflineDownloadManager,r2Config:R2ConfigManager?=null,onPlayTrack:(Track)->Unit={}){
 val user=firebaseManager?.getCurrentUser();val db=firebaseManager?.db;val context=LocalContext.current;val scope=rememberCoroutineScope()
 val catalogState=catalogViewModel?.catalogState?.collectAsStateWithLifecycle()?.value
 val tracks=(catalogState as? ResultState.Success)?.data?.first.orEmpty().filter{!it.isVideo&&it.videoUrl.isNullOrBlank()}
 val downloaded by downloadManager.downloadedTracks.collectAsStateWithLifecycle();val downloading by downloadManager.downloadingIds.collectAsStateWithLifecycle()
 var summary by remember(user?.uid){mutableStateOf<JSONObject?>(null)};var message by remember(user?.uid){mutableStateOf<String?>(null)}
 var removeLocal by remember{mutableStateOf<String?>(null)}
 if(removeLocal!=null)AlertDialog(onDismissRequest={removeLocal=null},title={Text("Remove downloaded audio?")},text={Text("This removes the local file from this device only. It keeps the published track and your account. Downloading it again may use your allowance or credits.")},confirmButton={TextButton(onClick={val id=removeLocal ?: return@TextButton;scope.launch{val removed=downloadManager.deleteDownloadedTrack(id);message=if(removed)"Local download removed."else"Could not remove the local file.";removeLocal=null}}){Text("Remove")}},dismissButton={TextButton(onClick={removeLocal=null}){Text("Cancel")}})
 fun reload(){if(user!=null)scope.launch{try{val value=MemberApi.request(user,"download-account");if(firebaseManager?.getCurrentUser()?.uid==user.uid)summary=value}catch(e:Exception){message=e.localizedMessage}}}
 DisposableEffect(user?.uid){
  val registrations=mutableListOf<com.google.firebase.firestore.ListenerRegistration>()
  if(user!=null&&db!=null){
   registrations+=db.collection("download_wallets").document(user.uid).addSnapshotListener{_,_->reload()}
   registrations+=db.collection("user_subscriptions").document(user.uid).addSnapshotListener{_,_->reload()}
   registrations+=db.collection("download_usage").whereEqualTo("uid",user.uid).addSnapshotListener{_,_->reload()}
  };reload();onDispose{registrations.forEach{it.remove()}}
 }
 LazyColumn(Modifier.fillMaxSize().padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
  item{
   if(user==null)Text("Sign in to manage downloads.",color=Color.White)
   else if(summary?.optBoolean("founder")==true)Text("Founder access",color=Color(0xFF06B6D4))
   else{
    Text("Monthly downloads remaining: ${summary?.optInt("includedRemaining")?:0} / ${summary?.optInt("includedLimit")?:0}",color=Color.White)
    Text("Download credits: ${summary?.optLong("creditBalance")?:0}",color=Color.White)
    Text("Tracks: 160 credits · Videos are streaming only",color=Color.LightGray)
    TextButton(onClick={context.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse("https://music.grstudios.shop/membership")))}){Text("Add download subscription or buy credits")}
   };message?.let{Text(it,color=Color(0xFF06B6D4))}
  }
  if(downloaded.any{!it.isVideo})item{Text("On this device",color=Color.White,style=MaterialTheme.typography.titleMedium)}
  items(downloaded.filter{!it.isVideo},key={"offline_"+it.id}){file->Card(Modifier.fillMaxWidth()){Row(Modifier.padding(12.dp),horizontalArrangement=Arrangement.spacedBy(12.dp),verticalAlignment=Alignment.CenterVertically){CatalogMediaArtwork(file.coverUrl?:tracks.find{it.id==file.id}?.coverUrl,file.title,Modifier.size(64.dp).clip(RoundedCornerShape(8.dp)),videoUrl=if(file.isVideo)file.localFilePath else null);Text(file.title,modifier=Modifier.weight(1f));TextButton(onClick={onPlayTrack(Track(file.id,file.title,file.artist,file.album,file.duration,Color(0xFF06B6D4),audioUrl=if(!file.isVideo)file.localFilePath else null,videoUrl=if(file.isVideo)file.localFilePath else null,coverUrl=file.coverUrl,isVideo=file.isVideo))}){Text("Play")};TextButton(onClick={removeLocal=file.id}){Text("Remove")}}}}
  item{Text("Available files",color=Color.White,style=MaterialTheme.typography.titleMedium)}
  items(tracks.distinctBy{it.id},key={"available_"+it.id}){track->
   val cost=160;val founder=summary?.optBoolean("founder")==true
   val included=(summary?.optInt("includedRemaining")?:0)>0;val useCredits=!founder&&!included
   val can=summary!=null&&(founder||included||(summary?.optLong("creditBalance")?:0)>=cost)
   Card(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp)){
    Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(12.dp)){CatalogMediaArtwork(track.coverUrl,track.title,Modifier.size(72.dp).clip(RoundedCornerShape(8.dp)),videoUrl=track.videoUrl.takeIf{track.isVideo});Column(Modifier.weight(1f)){Text(track.title);Text(if(track.isVideo)"Video" else track.artist)}}
    Button(enabled=can&&track.id !in downloading,onClick={scope.launch{
     val result=downloadManager.downloadTrack(track,"Original file",r2Config,useCredits=useCredits)
     message=if(result.isSuccess)"Downloaded." else result.exceptionOrNull()?.localizedMessage
     reload()
    }}){Text(if(track.id in downloading)"Downloading…" else if(useCredits)"Download · $cost credits" else "Download")}
   }}
  }
 }
}
