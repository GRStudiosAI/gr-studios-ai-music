package com.example.ui
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.formatUserTag
import com.example.Album
import com.example.Track
import com.example.data.FirebaseManager
import com.example.viewmodel.GrStudiosMusicViewModel
private fun coverOf(data:Map<String,Any>)=listOf("coverArtwork","coverUrl","imageUrl","artworkUrl","posterUrl","thumbnailUrl").firstNotNullOfOrNull{(data[it] as?String)?.takeIf{url->url.isNotBlank()}}
private fun profileTrack(data:Map<String,Any>,id:String,video:Boolean=false)=Track(
 id=id,title=(data["songTitle"]?:data["title"]?:data["name"]?:"Untitled").toString(),artist=(data["artistName"]?:data["artist"]?:data["credits"]?:"").toString(),album=data["album"]?.toString().orEmpty(),duration=data["duration"]?.toString().orEmpty(),coverColor=Color(0xFF06B6D4),audioUrl=data["audioUrl"]?.toString(),videoUrl=data["videoUrl"]?.toString(),coverUrl=coverOf(data),isVideo=video,ownerUid=(data["ownerUid"]?:data["userId"])?.toString())
@Composable
fun ProfileDisplayScreen(initialTab:Int=0,profileUid:String?=null,firebaseManager:FirebaseManager?,catalogViewModel:GrStudiosMusicViewModel?=null,onEditProfile:()->Unit,onOpenStudio:()->Unit={},onPlayTrack:(Track)->Unit={},onPlayAlbum:(Album,List<Track>)->Unit={_,_->},onOpenAlbum:(Album,List<Track>)->Unit=onPlayAlbum){
 val user=firebaseManager?.getCurrentUser();val db=firebaseManager?.db
 val targetUid=profileUid?:user?.uid;val own=targetUid==user?.uid;val scope=rememberCoroutineScope();var following by remember(targetUid){mutableStateOf(false)}
 DisposableEffect(targetUid,user?.uid){val reg=if(db!=null&&user!=null&&targetUid!=null&&!own)db.collection("follows").document("${user.uid}_$targetUid").addSnapshotListener{snap,_->following=snap?.exists()==true}else null;onDispose{reg?.remove()}}
 val entitlements by firebaseManager?.userEntitlements?.collectAsStateWithLifecycle()?:remember{mutableStateOf(null)}
 var profile by remember(targetUid){mutableStateOf<Map<String,Any>>(emptyMap())};var records by remember(targetUid){mutableStateOf<Map<String,List<Map<String,Any>>>>(emptyMap())}
 var selected by remember(targetUid,initialTab){mutableIntStateOf(initialTab.coerceIn(0,5))};var expanded by remember(targetUid){mutableStateOf(false)};var error by remember{mutableStateOf<String?>(null)}
 val sections=listOf("artist_catalog" to "Tracks","albums" to "Albums","playlists" to "Playlists","movies" to "Videos","posts" to "Posts","reels" to "Reels");val icons=listOf(Icons.Default.MusicNote,Icons.Default.Album,Icons.Default.QueueMusic,Icons.Default.VideoLibrary,Icons.Default.Forum,Icons.Default.Movie)
 DisposableEffect(targetUid){val registrations=mutableListOf<com.google.firebase.firestore.ListenerRegistration>();if(user!=null&&db!=null){registrations+=db.collection(if(own)"users"else"public_profiles").document(targetUid!!).addSnapshotListener{snap,e->if(e!=null)error=e.localizedMessage else profile=snap?.data.orEmpty()};sections.take(4).forEach{(name,_)->registrations+=(if(own)db.collection(name).whereEqualTo("ownerUid",targetUid)else db.collection(name).whereEqualTo("ownerUid",targetUid).whereEqualTo("published",true)).addSnapshotListener{snap,e->if(e!=null)error=e.localizedMessage else if(snap!=null)records=records+(name to snap.documents.map{mapOf("id" to it.id)+it.data.orEmpty()})}}};onDispose{registrations.forEach{it.remove()}}}
 if(user==null){Text("Sign in to view your profile.",color=Color.White);return}
 val founder=targetUid=="To3u7iFmjIQ0adPbSrOqHGLDcor1"
 LazyColumn(Modifier.fillMaxSize().padding(horizontal=16.dp),verticalArrangement=Arrangement.spacedBy(12.dp),contentPadding=PaddingValues(vertical=16.dp)){
  item{val banner=(profile["coverUrl"]?:profile["coverURL"]?:profile["profileBannerUrl"])?.toString();if(!banner.isNullOrBlank())ArtworkImage(banner,"Profile banner",Modifier.fillMaxWidth().height(130.dp).clip(RoundedCornerShape(12.dp)))
   Row(Modifier.fillMaxWidth().padding(top=8.dp),horizontalArrangement=Arrangement.spacedBy(12.dp),verticalAlignment=Alignment.CenterVertically){ArtworkImage((profile["photoURL"]?:if(own)user.photoUrl else null)?.toString(),"Profile picture",Modifier.size(64.dp).clip(RoundedCornerShape(32.dp)));Column(Modifier.weight(1f)){Text((profile["displayName"]?:(if(own)user.displayName else null)?:"Member").toString(),color=Color.White,style=MaterialTheme.typography.titleLarge,maxLines=1,overflow=TextOverflow.Ellipsis);Text(formatUserTag(profile["username"] as?String),color=Color.LightGray,maxLines=1);if(founder)Text("Founder",color=Color(0xFF06B6D4))else if(own&&entitlements?.isArtistPro==true)Text(if(entitlements?.isArtistVip==true)"Artist VIP"else"Artist",color=Color(0xFFFFD700))}}
   val bio=profile["bio"]?.toString().orEmpty().replace("**","");val about=(profile["about"]?:profile["aboutMe"])?.toString().orEmpty().replace("**","")
   if(bio.isNotBlank())Text(bio,color=Color.White,maxLines=if(expanded)Int.MAX_VALUE else 3,overflow=TextOverflow.Ellipsis,modifier=Modifier.padding(top=8.dp))
   if(expanded&&about.isNotBlank()&&about!=bio)Text(about,color=Color.LightGray,modifier=Modifier.padding(top=8.dp))
   if(about.isNotBlank()||bio.length>140)TextButton(onClick={expanded=!expanded}){Text(if(expanded)"Show less"else"About · Show more")}
   if(own)Row{IconButton(onClick=onEditProfile){Icon(Icons.Default.Edit,contentDescription="Edit profile",tint=Color.Cyan)};if(entitlements?.canAccessStudio==true)IconButton(onClick=onOpenStudio){Icon(Icons.Default.GraphicEq,contentDescription="Studio",tint=Color.Cyan)}}
   if(!own)Button(onClick={scope.launch{runCatching{com.example.network.MemberApi.request(user,"activity",org.json.JSONObject().put("action",if(following)"unfollow"else"follow").put("targetUid",targetUid))}.onFailure{error=it.localizedMessage}}}){Text(if(following)"Following"else"Follow")}
   TabRow(selectedTabIndex=selected,containerColor=Color(0xFF111A2B),contentColor=Color.Cyan){sections.forEachIndexed{i,pair->Tab(selected==i,onClick={selected=i},icon={Icon(icons[i],contentDescription=pair.second)})}}
   error?.let{Text(it,color=MaterialTheme.colorScheme.error)}
  }
  if(selected>=4){item{Box(Modifier.fillParentMaxHeight()){SocialFeedScreen(user=user,db=db,firebaseManager=firebaseManager,onTrackSelect=onPlayTrack,ownerUid=targetUid,reelsOnly=selected==5)}};return@LazyColumn}
  val displayed=records[sections[selected].first].orEmpty().filter{it["contentType"]!="reel" && it["type"]!="reel"}.filter{selected!=0||(it["mediaType"]!="video"&&(it["tracks"]as?List<*>)?.isNotEmpty()!=true)}
  if(displayed.isEmpty())item{Text("No ${sections[selected].second.lowercase()} yet.",color=Color.LightGray)}
  items(displayed,key={it["id"].toString()}){record->
   val title=(record["title"]?:record["songTitle"]?:record["name"]?:"Untitled").toString();val id=record["id"].toString();val video=selected==3
   @Suppress("UNCHECKED_CAST") val embedded=(record["tracks"]as?List<*>)?.mapNotNull{entry->(entry as?Map<String,Any>)?.let{profileTrack(it,it["id"]?.toString()?:"$id-${entry.hashCode()}")}}.orEmpty()
   val ids=(record["trackIds"]as?List<*>)?.map{it.toString()}.orEmpty();val grouped=if(embedded.isNotEmpty())embedded else records["artist_catalog"].orEmpty().filter{it["id"]in ids}.map{profileTrack(it,it["id"].toString())}
   val cover=coverOf(record)?:grouped.firstOrNull()?.coverUrl
   val play={if(selected==0||video)onPlayTrack(profileTrack(record,id,video))else{val album=Album(id,title,(record["artistName"]?:profile["displayName"]?:if(own)user.displayName else "Member"?:"").toString(),"",Color(0xFF06B6D4),coverUrl=cover,tracks=grouped,ownerUid=targetUid);onOpenAlbum(album,grouped)}}
   Card(onClick=play,modifier=Modifier.fillMaxWidth(),colors=CardDefaults.cardColors(containerColor=Color(0xFF141E2C))){
    if(video){CatalogMediaArtwork(cover,title,Modifier.fillMaxWidth().aspectRatio(16f/9f),videoUrl=record["videoUrl"]?.toString());Row(Modifier.padding(12.dp),verticalAlignment=Alignment.CenterVertically){Text(title,Modifier.weight(1f),color=Color.White,maxLines=2,overflow=TextOverflow.Ellipsis);Icon(Icons.Default.PlayArrow,contentDescription="Play video",tint=Color.Cyan)}}
    else Row(Modifier.padding(12.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(12.dp)){CatalogMediaArtwork(cover,title,Modifier.size(76.dp).clip(RoundedCornerShape(8.dp)),isAlbum=selected==1);Column(Modifier.weight(1f)){Text(title,color=Color.White,maxLines=2,overflow=TextOverflow.Ellipsis,style=MaterialTheme.typography.titleSmall);Text(if(selected==1||selected==2)"${grouped.size} tracks"else(record["artistName"]?:profile["displayName"]?:"").toString(),color=Color.LightGray,style=MaterialTheme.typography.bodySmall,maxLines=1);if(record["published"]!=true)Text("Draft",color=Color.LightGray,style=MaterialTheme.typography.labelSmall)};Icon(Icons.Default.PlayArrow,contentDescription="Play $title",tint=Color.Cyan)}
   }
  }
 }
}
