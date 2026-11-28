package com.example.ui
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.automirrored.filled.QueueMusic
import androidx.compose.ui.Alignment
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.activity.compose.BackHandler
import com.google.firebase.firestore.Filter
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.Track
import com.example.data.FirebaseManager
import com.example.network.MemberApi
import com.example.viewmodel.GrStudiosMusicViewModel
import kotlinx.coroutines.launch
import org.json.JSONObject
import org.json.JSONArray
@Composable
fun ArtistStudioScreen(basic:Boolean=false,firebaseManager:FirebaseManager?,catalogViewModel:GrStudiosMusicViewModel?,onBack:()->Unit,onPlayTrack:(Track)->Unit={},onPlayVideo:(Track)->Unit={}) {
 val user=firebaseManager?.getCurrentUser();val db=firebaseManager?.db
 val entitlements by firebaseManager?.userEntitlements?.collectAsStateWithLifecycle() ?: remember{mutableStateOf(null)}
 val context=LocalContext.current;val scope=rememberCoroutineScope()
 val sections=if(basic)listOf("artist_catalog" to "Tracks","movies" to "Videos")else listOf("artist_catalog" to "Tracks","albums" to "Albums","playlists" to "Playlists","movies" to "Videos")
 val listState=rememberLazyListState()
 var selected by remember{mutableIntStateOf(0)}
 var records by remember(user?.uid){mutableStateOf<Map<String,List<Map<String,Any>>>>(emptyMap())}
 var editing by remember(user?.uid){mutableStateOf<Map<String,Any>?>(null)}
 var title by remember{mutableStateOf("")};var description by remember{mutableStateOf("")};var genre by remember{mutableStateOf("")};var album by remember{mutableStateOf("")}
 var published by remember{mutableStateOf(false)};var trackIds by remember{mutableStateOf<List<String>>(emptyList())}
 var coverFile by remember{mutableStateOf<Uri?>(null)}
 var file by remember{mutableStateOf<Uri?>(null)};var busy by remember{mutableStateOf(false)};var error by remember{mutableStateOf<String?>(null)}
 var deleting by remember(user?.uid){mutableStateOf<Map<String,Any>?>(null)}
 var progress by remember{mutableIntStateOf(0)}
 LaunchedEffect(editing?.get("id"),editing!=null,selected){if(editing!=null)listState.animateScrollToItem(0)}
 BackHandler(busy){}
 val coverPicker=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){coverFile=it}
 val picker=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){file=it}
 DisposableEffect(user?.uid){
  val registrations=if(user!=null&&db!=null)sections.map{(name,_)->db.collection(name).where(Filter.or(Filter.equalTo("ownerUid",user.uid),Filter.equalTo("userId",user.uid),Filter.equalTo("artistId",user.uid))).addSnapshotListener{snap,e->
   if(e!=null)error=e.localizedMessage else if(snap!=null)records=records+(name to snap.documents.filter{val data=it.data.orEmpty();data["contentType"]!="reel"&&data["type"]!="reel"&&(data["ownerUid"]?:data["userId"]?:data["artistId"])==user.uid}.map{it.data.orEmpty()+mapOf("id" to it.id)})
  }} else emptyList()
  onDispose{registrations.forEach{it.remove()}}
 }
 if(deleting!=null)AlertDialog(onDismissRequest={if(!busy)deleting=null},title={Text("Delete this item?")},text={Text("This removes the selected ${sections[selected].second.lowercase().removeSuffix("s")} from your shared GR Music catalog on the website and apps. Deleting an album or playlist keeps its separate tracks. This cannot be undone and does not delete your account.")},confirmButton={TextButton(enabled=!busy,onClick={val target=deleting ?: return@TextButton;scope.launch{busy=true;error=null;try{MemberApi.request(user?:throw IllegalStateException("Sign in required."),"records/delete",JSONObject().put("collection",sections[selected].first).put("id",target["id"]).put("confirmed",true));records=records+(sections[selected].first to records[sections[selected].first].orEmpty().filter{it["id"]!=target["id"]});editing=null;deleting=null;catalogViewModel?.refreshCatalog();catalogViewModel?.refreshVideos()}catch(e:Exception){error=e.localizedMessage;deleting=null}finally{busy=false}}}){Text(if(busy)"Deleting…"else"Delete")}},dismissButton={TextButton(enabled=!busy,onClick={deleting=null}){Text("Cancel")}})
 Column(Modifier.fillMaxSize().imePadding().padding(16.dp)){
  TextButton(enabled=!busy,onClick=onBack){Text("Back")}
  if(user!=null&&entitlements==null){CircularProgressIndicator();return@Column}
  if(user==null||(!basic&&entitlements?.canAccessStudio!=true)){Text("An active Artist subscription unlocks your studio.",color=Color.White);return@Column}
  Text(if(basic)"Upload" else if(entitlements?.isFounder==true)"Your Studio · Founder" else if(entitlements?.isArtistVip==true)"Your Studio · Artist VIP" else "Your Studio · Artist Pro",color=Color.White,style=MaterialTheme.typography.titleLarge)
  TabRow(selectedTabIndex=selected){sections.forEachIndexed{i,pair->Tab(selected==i,enabled=!busy,onClick={selected=i;editing=null;file=null;coverFile=null;error=null},icon={Icon(when(pair.first){"albums"->Icons.Default.Album;"playlists"->Icons.AutoMirrored.Filled.QueueMusic;"movies"->Icons.Default.OndemandVideo;else->Icons.Default.MusicNote},contentDescription=pair.second)})}}
  error?.let{Text(it,color=MaterialTheme.colorScheme.error)}
  Button(enabled=!busy,onClick={editing=emptyMap();title="";description="";genre="";album="";error=null;published=false;trackIds=emptyList();file=null;coverFile=null}){Icon(Icons.Default.Add,contentDescription=null);Spacer(Modifier.width(6.dp));Text("Add ${sections[selected].second.removeSuffix("s")}")}
  LazyColumn(Modifier.weight(1f),state=listState,verticalArrangement=Arrangement.spacedBy(12.dp)){
   if(editing!=null)item{
    Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
     OutlinedTextField(title,{title=it.take(200)},enabled=!busy,label={Text("Title")},modifier=Modifier.fillMaxWidth())
     OutlinedTextField(description,{description=it},enabled=!busy,label={Text("Description")},modifier=Modifier.fillMaxWidth())
     OutlinedTextField(genre,{genre=it},enabled=!busy,label={Text("Genre")},modifier=Modifier.fillMaxWidth())
     if(sections[selected].first=="artist_catalog")OutlinedTextField(album,{album=it},enabled=!busy,label={Text("Album (optional)")},modifier=Modifier.fillMaxWidth())
     Row{Checkbox(published,{published=it},enabled=!busy);Text("Published",color=Color.White)}
     if(selected==0||sections[selected].first=="movies"){Button(enabled=!busy,onClick={picker.launch(if(sections[selected].first=="movies")"video/*" else "audio/*")}){Text(if(file==null)"Choose media file" else "File selected")}}
     else records["artist_catalog"].orEmpty().forEach{track->val id=track["id"].toString();Row{Checkbox(id in trackIds,{checked->trackIds=if(checked)trackIds+id else trackIds-id},enabled=!busy);Text((track["songTitle"]?:track["title"]).toString(),color=Color.White)}}
     if(sections[selected].first!="movies")Button(enabled=!busy,onClick={coverPicker.launch("image/*")}){Text(if(coverFile==null)"Choose cover image" else "Cover selected")}
     Button(enabled=!busy&&title.isNotBlank(),onClick={scope.launch{
      busy=true;error=null;progress=0
      val pending=mutableListOf<String>()
      try{
       if(editing?.get("id")==null&&(selected==0||sections[selected].first=="movies")&&file==null)throw IllegalStateException("Choose a media file.")
       val upload=file?.let{MemberApi.upload(context,user,it,sections[selected].first=="movies",editing?.get("id")?.toString(),onProgress={progress=it})}
       upload?.let{pending.add(it.getString("uploadId"))}
       val cover=coverFile?.let{MemberApi.upload(context,user,it,false,artwork=true)}
       cover?.let{pending.add(it.getString("uploadId"))}
       val record=JSONObject().put("title",title).put("description",description).put("genre",genre).put("album",album).put("published",published).put("trackIds",JSONArray(trackIds))
       editing?.get("id")?.let{record.put("id",it)}
       val body=JSONObject().put("collection",sections[selected].first).put("record",record);upload?.let{body.put("uploadId",it.getString("uploadId"))}
       cover?.let{body.put("coverUploadId",it.getString("uploadId"))}
       MemberApi.request(user,"records",body);editing=null;file=null;coverFile=null;catalogViewModel?.refreshCatalog();catalogViewModel?.refreshVideos()
      }catch(e:Exception){kotlinx.coroutines.withContext(kotlinx.coroutines.NonCancellable){pending.forEach{runCatching{MemberApi.request(user,"uploads/cancel",JSONObject().put("uploadId",it))}}};error=e.localizedMessage}finally{busy=false}
     }}){Text(if(busy)"Saving… $progress%" else "Save")}
     TextButton(enabled=!busy,onClick={editing=null;file=null;coverFile=null;error=null}){Text("Cancel")}
    }
   }
   items(records[sections[selected].first].orEmpty(),key={it["id"].toString()}){record->
    Card(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp)){
     Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(12.dp)){
      CatalogMediaArtwork((record["coverArtwork"]?:record["imageUrl"]?:record["coverUrl"]?:record["posterUrl"])?.toString(),(record["title"]?:record["songTitle"]?:record["name"]?:"Untitled").toString(),Modifier.size(64.dp).clip(RoundedCornerShape(8.dp)),videoUrl=record["videoUrl"]?.toString())
      Column(Modifier.weight(1f)){Text((record["title"]?:record["songTitle"]?:record["name"]?:"Untitled").toString());Text(if(record["published"]==true||record["isPublic"]==true||record["publicationStatus"]=="published")"Published" else "Draft")}
     }
     Row{TextButton(enabled=!busy,onClick={editing=record;error=null;coverFile=null;album=record["album"]?.toString().orEmpty();title=(record["title"]?:record["songTitle"]?:record["name"]).toString();description=record["description"]?.toString().orEmpty();genre=(record["genre"]?:record["musicStyle"])?.toString().orEmpty();published=record["published"]==true||record["isPublic"]==true||record["publicationStatus"]=="published";trackIds=(record["trackIds"] as? List<*>)?.filterIsInstance<String>()?:(record["tracks"] as? List<*>)?.mapNotNull{(it as? Map<*,*>)?.get("id") as? String}.orEmpty();file=null}){Icon(Icons.Default.Edit,contentDescription=null);Spacer(Modifier.width(6.dp));Text("Edit")}
     TextButton(enabled=!busy,onClick={deleting=record}){Icon(Icons.Default.Delete,contentDescription=null);Spacer(Modifier.width(6.dp));Text("Delete")} }
    }}
   }
  }
 }
}
