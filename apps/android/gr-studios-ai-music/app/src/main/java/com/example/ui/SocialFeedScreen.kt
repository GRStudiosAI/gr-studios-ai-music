package com.example.ui

import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddPhotoAlternate
import androidx.compose.material.icons.filled.ChatBubbleOutline
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.VideoLibrary
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.formatUserTag
import com.example.Track
import com.example.data.FirebaseManager
import com.example.data.R2ConfigManager
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Locale

private val DarkNavySurface = Color(0xFF0F172A)
private val CardNavyBackground = Color(0xFF1E293B)
private val CyanAccent = Color(0xFF06B6D4)
private val TextSecondary = Color(0xFF94A3B8)
private val PurpleHighlight = Color(0xFF8B5CF6)

val SUPPORTED_EMOJIS = listOf("👍", "❤️", "😂", "😮", "😢", "🔥", "🎉")

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SocialFeedScreen(
    user: FirebaseUser?,
    db: FirebaseFirestore?,
    firebaseManager: FirebaseManager? = null,
    r2Config: R2ConfigManager? = null,
    onTrackSelect: ((Track) -> Unit)? = null,
    ownerUid:String?=null, reelsOnly:Boolean=false
) {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    var viewingProfile by remember{mutableStateOf<String?>(null)}
    var profileCollection by remember(viewingProfile){mutableStateOf<Pair<String,List<Track>>?>(null)}
    profileCollection?.let{entry->AlertDialog(onDismissRequest={profileCollection=null},confirmButton={IconButton(onClick={profileCollection=null}){Icon(Icons.Default.Close,contentDescription="Close collection")}},title={Text(entry.first)},text={LazyColumn(Modifier.heightIn(max=360.dp)){items(entry.second,key={it.id}){track->ListItem(headlineContent={Text(track.title)},supportingContent={Text(track.artist)},modifier=Modifier.clickable{onTrackSelect?.invoke(track)})};if(entry.second.isEmpty())item{Text("No playable tracks in this collection.")}}})}

    androidx.activity.compose.BackHandler(viewingProfile!=null){viewingProfile=null}
    if(viewingProfile!=null){Column(Modifier.fillMaxSize()){IconButton(onClick={viewingProfile=null}){Icon(Icons.Default.Close,contentDescription="Back to feed",tint=Color.White)};Box(Modifier.weight(1f)){ProfileDisplayScreen(profileUid=viewingProfile,firebaseManager=firebaseManager,onEditProfile={},onPlayTrack={onTrackSelect?.invoke(it)},onOpenAlbum={album,tracks->profileCollection=album.title to tracks})}};return}


    val authUser = remember(user) {
        user ?: firebaseManager?.getCurrentUser() ?: com.google.firebase.auth.FirebaseAuth.getInstance().currentUser
    }

    var posts by remember { mutableStateOf<List<Map<String, Any>>>(emptyList()) }
    var isLoadingFeed by remember { mutableStateOf(true) }
    var feedLoadError by remember { mutableStateOf<String?>(null) }
    var feedRetry by remember { mutableIntStateOf(0) }

    var followed by remember(authUser?.uid){mutableStateOf<Set<String>>(emptySet())}
    DisposableEffect(db,authUser?.uid){val reg=if(db!=null&&authUser!=null)db.collection("follows").whereEqualTo("actorUid",authUser.uid).addSnapshotListener{snap,_->followed=snap?.documents?.mapNotNull{it.getString("targetUid")}?.toSet().orEmpty()}else null;onDispose{reg?.remove()}}
    var reelUri by remember{mutableStateOf<Uri?>(null)}
    val reelPicker=rememberLauncherForActivityResult(ActivityResultContracts.GetContent()){reelUri=it}
    // Create Post State
    var postText by remember { mutableStateOf("") }
    val selectedMedia = remember { mutableStateListOf<SelectedAttachment>() }
    var isSubmittingPost by remember { mutableStateOf(false) }
    var postUploadStatus by remember { mutableStateOf("") }
    var postErrorMessage by remember { mutableStateOf<String?>(null) }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetMultipleContents()
    ) { uris: List<Uri> ->
        uris.forEach { uri ->
            val info = resolveUriDetails(context, uri)
            if (info != null) {
                if (info.sizeBytes > 10 * 1024 * 1024) {
                    postErrorMessage = "File ${info.fileName} exceeds 10 MB limit."
                } else if (selectedMedia.none { it.uri == uri }) {
                    if (selectedMedia.size < 4) {
                        selectedMedia.add(info)
                        postErrorMessage = null
                    } else {
                        postErrorMessage = "Maximum 4 images per post."
                    }
                }
            }
        }
    }

    // Real-time Firestore Feed Listener
    DisposableEffect(db, feedRetry,ownerUid) {
        if (db == null) {
            isLoadingFeed = false
            return@DisposableEffect onDispose {}
        }

        val source=if(ownerUid!=null)db.collection("posts").whereEqualTo("authorUid",ownerUid).limit(100)else db.collection("posts").orderBy("createdAt",com.google.firebase.firestore.Query.Direction.DESCENDING).limit(100)
        val reg = source.addSnapshotListener { snapshot, error ->
                isLoadingFeed = false
                if (error != null) {
                    feedLoadError = error.localizedMessage ?: "The feed could not be loaded. Please try again."
                    Log.w("SocialFeed", "Feed snapshot error: ${error.message}", error)
                    return@addSnapshotListener
                }
                if (snapshot != null) {
                    feedLoadError = null
                    posts = snapshot.documents.map { doc ->
                        mutableMapOf<String, Any>("postId" to doc.id).apply { putAll(doc.data.orEmpty()) }
                    }.sortedByDescending { (it["createdAt"] as? Timestamp)?.toDate()?.time ?: 0L }
                }
            }
        onDispose { reg.remove() }
    }

    val filtered=posts.filter{!reelsOnly||it["type"]=="reel"}
    val primary=filtered.filter{it["authorUid"]==authUser?.uid||it["authorUid"] in followed}
    val discovery=filtered.filter{it["authorUid"]!=authUser?.uid&&it["authorUid"] !in followed}
    val displayed=if(ownerUid!=null||authUser==null)filtered else if(primary.isEmpty())discovery.take(20)else primary.flatMapIndexed{i,p->listOf(p)+(if(i%4==3)listOfNotNull(discovery.getOrNull(i/4))else emptyList())}
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF07090E))
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Feed Header & Pull-To-Refresh Bar
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "",
                        style = MaterialTheme.typography.titleLarge,
                        color = Color.White,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Real-time updates, music releases & community posts",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                }

            }
        }

        // CREATE POST CARD (Available for signed-in users)
        if (authUser == null) {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = CardNavyBackground),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Join the Community", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            Spacer(modifier = Modifier.height(2.dp))
                            Text("Sign in to publish posts, add comments, and react to music releases.", color = TextSecondary, fontSize = 12.sp)
                        }
                    }
                }
            }
        } else if (db != null && (ownerUid==null||ownerUid==authUser.uid)) {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = CardNavyBackground),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(38.dp)
                                    .clip(CircleShape)
                                    .background(PurpleHighlight)
                                    .border(1.5.dp, CyanAccent, CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                val userPhoto = authUser.photoUrl?.toString()
                                if (!userPhoto.isNullOrBlank()) {
                                    AsyncImage(
                                        model = userPhoto,
                                        contentDescription = "User Avatar",
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                } else {
                                    Icon(Icons.Default.Person, contentDescription = null, tint = Color.White, modifier = Modifier.size(22.dp))
                                }
                            }
                            Spacer(modifier = Modifier.width(10.dp))
                            Text(
                                text = authUser?.displayName?.ifBlank { null } ?: authUser?.email?.substringBefore("@") ?: "Community Member",
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp
                            )
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        OutlinedTextField(
                            value = postText,
                            onValueChange = { postText = it; postErrorMessage = null },
                            placeholder = { Text("What’s on your mind?", color = TextSecondary, fontSize = 13.sp) },
                            minLines = 2,
                            maxLines = 5,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = CyanAccent,
                                unfocusedBorderColor = Color(0xFF334155),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White
                            ),
                            modifier = Modifier.fillMaxWidth()
                        )


                        // MEDIA ATTACHMENT PREVIEW STRIP
                        if (selectedMedia.isNotEmpty()) {
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                selectedMedia.forEachIndexed { index, item ->
                                    Box(
                                        modifier = Modifier
                                            .size(68.dp)
                                            .clip(RoundedCornerShape(8.dp))
                                    ) {
                                        AsyncImage(
                                            model = item.uri,
                                            contentDescription = "Media Preview",
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier.fillMaxSize()
                                        )
                                        Box(
                                            modifier = Modifier
                                                .align(Alignment.TopEnd)
                                                .size(20.dp)
                                                .background(Color.Black.copy(alpha = 0.7f), CircleShape)
                                                .clickable { selectedMedia.removeAt(index) },
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(Icons.Default.Close, contentDescription = "Remove", tint = Color.White, modifier = Modifier.size(12.dp))
                                        }
                                    }
                                }
                            }
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.End,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            IconButton(onClick={photoPickerLauncher.launch("image/*")}){Icon(Icons.Default.AddPhotoAlternate,contentDescription="Upload photos",tint=CyanAccent)}
                            IconButton(onClick={reelPicker.launch("video/*")}){Icon(Icons.Default.VideoLibrary,contentDescription="Upload Reel",tint=if(reelUri!=null)Color.White else CyanAccent)}

                            if (isSubmittingPost) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    CircularProgressIndicator(color = CyanAccent, modifier = Modifier.size(18.dp))
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(postUploadStatus.ifBlank { "Posting..." }, color = CyanAccent, fontSize = 12.sp)
                                }
                            } else {
                                Button(
                                    onClick = {
                                        if (postText.isBlank() && selectedMedia.isEmpty() && reelUri==null) {
                                            postErrorMessage = "Please write a message or attach photos."
                                            return@Button
                                        }

                                        val activeUser = authUser
                                        if (activeUser == null) {
                                            postErrorMessage = "Please sign in to publish a post."
                                            return@Button
                                        }

                                        isSubmittingPost = true
                                        postErrorMessage = null
                                        postUploadStatus = "Uploading media..."

                                        coroutineScope.launch {
                                            try {
                                                val postId = "POST-${System.currentTimeMillis()}"
                                                val mediaUrls = mutableListOf<String>()

                                                if (selectedMedia.isNotEmpty() && firebaseManager != null) {
                                                    selectedMedia.forEachIndexed { idx, item ->
                                                        postUploadStatus = "Uploading image ${idx + 1} of ${selectedMedia.size}..."
                                                        val bytes = context.contentResolver.openInputStream(item.uri)?.use { it.readBytes() }
                                                            ?: throw IllegalStateException("Could not read ${item.fileName}.")
                                                        if (bytes.isEmpty()) throw IllegalStateException("${item.fileName} is empty.")
                                                        val uploadRes = firebaseManager.uploadPostMedia(
                                                            uid = activeUser.uid,
                                                            postId = postId,
                                                            fileName = item.fileName,
                                                            mimeType = item.mimeType,
                                                            bytes = bytes
                                                        )
                                                        mediaUrls.add(uploadRes.getOrThrow())
                                                    }
                                                } else if (selectedMedia.isNotEmpty()) {
                                                    throw IllegalStateException("Photo uploads are unavailable right now. Please retry.")
                                                }

                                                postUploadStatus = "Publishing post..."
                                                val authorName = activeUser.displayName?.ifBlank { null } ?: activeUser.email?.substringBefore("@") ?: "Community Member"
                                                val authorUser = activeUser.email?.substringBefore("@") ?: "user"
                                                val authorPhoto = activeUser.photoUrl?.toString() ?: ""

                                                var reelVideoUrl="";var reelVideoId=""
                                                reelUri?.let{uri->
                                                    val upload=com.example.network.MemberApi.upload(context,activeUser,uri,true,reel=true)
                                                    val result=com.example.network.MemberApi.request(activeUser,"records",org.json.JSONObject().put("collection","reels").put("uploadId",upload.getString("uploadId")).put("record",org.json.JSONObject().put("title",postText.trim().take(200).ifBlank{"Reel"}).put("published",true))).getJSONObject("record")
                                                    reelVideoUrl=result.getString("videoUrl");reelVideoId=result.getString("id")
                                                }
                                                val postPayload = mapOf(
                                                    "postId" to postId,
                                                    "authorUid" to activeUser.uid,
                                                    "authorDisplayName" to authorName,
                                                    "authorUsername" to authorUser,
                                                    "authorPhotoUrl" to authorPhoto,
                                                    "type" to if(reelUri!=null)"reel"else"post",
                                                    "videoUrl" to reelVideoUrl,"videoId" to reelVideoId,
                                                    "content" to postText.trim(),
                                                    "mediaUrls" to mediaUrls,
                                                    "commentCount" to 0,
                                                    "reactionCounts" to mapOf<String, Long>(),
                                                    "createdAt" to Timestamp.now()
                                                )

                                                val targetDb = db ?: FirebaseManager.getFirestoreDb(context)
                                                val projectId = targetDb.app.options.projectId
                                                Log.d("SocialFeed", "Publishing post $postId. Project: $projectId, AuthUID: ${activeUser.uid}")

                                                targetDb.collection("posts").document(postId).set(postPayload)
                                                    .addOnSuccessListener {
                                                        Log.d("SocialFeed", "Post $postId published successfully to $projectId!")
                                                        isSubmittingPost = false
                                                        postText = ""
                                                        selectedMedia.clear();reelUri=null
                                                    }
                                                    .addOnFailureListener { ex ->
                                                        val errCode = (ex as? com.google.firebase.firestore.FirebaseFirestoreException)?.code?.name ?: "UNKNOWN"
                                                        Log.e("SocialFeed", "Post write failed. Project: $projectId, AuthUID: ${activeUser.uid}, Code: $errCode, Error: ${ex.message}")
                                                        isSubmittingPost = false
                                                        postErrorMessage = "Failed to publish post: ${ex.localizedMessage}"
                                                    }
                                            } catch (e: Exception) {
                                                isSubmittingPost = false
                                                postErrorMessage = "Post error: ${e.localizedMessage}"
                                            }
                                        }
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = CyanAccent),
                                    enabled = postText.isNotBlank() || selectedMedia.isNotEmpty() || reelUri!=null
                                ) {
                                    Icon(Icons.Default.Send,contentDescription="Publish post",tint=Color.Black)
                                }
                            }
                        }

                        postErrorMessage?.let { err ->
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(err, color = Color.Red, fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        // FEED LOADING & EMPTY STATES
        if (isLoadingFeed) {
            item {
                Box(modifier = Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = CyanAccent)
                }
            }
        } else if (feedLoadError != null) {
            item {
                Card(colors = CardDefaults.cardColors(containerColor = CardNavyBackground), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("The social feed could not connect.", color = Color.White, fontWeight = FontWeight.Bold)
                        Text(feedLoadError.orEmpty(), color = TextSecondary, fontSize = 12.sp)
                        TextButton(onClick = { isLoadingFeed = true; feedRetry++ }) { Text("Try again", color = CyanAccent) }
                    }
                }
            }
        } else if (displayed.isEmpty()) {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = CardNavyBackground),
                    modifier = Modifier.fillMaxWidth().padding(vertical = 16.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text("No feed posts available yet.", color = Color.White, fontWeight = FontWeight.Bold)
                        Spacer(modifier = Modifier.height(6.dp))
                        Text("Be the first to publish a post or update on GR Studios AI!", color = TextSecondary, fontSize = 13.sp)
                    }
                }
            }
        } else {
            // RENDER SOCIAL FEED POSTS
            items(displayed, key = { (it["postId"] as? String) ?: it.hashCode().toString() }) { postMap ->

                SocialPostCard(
                    onAuthorClick={uid->if(uid!=authUser?.uid)viewingProfile=uid},
                    onTrackSelect=onTrackSelect,
                    postMap = postMap,
                    currentUser = user,
                    db = db,
                    onShareClick = { text ->
                        val shareIntent = Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(Intent.EXTRA_SUBJECT, "GR Studios AI Post")
                            putExtra(Intent.EXTRA_TEXT, text)
                        }
                        context.startActivity(Intent.createChooser(shareIntent, "Share Post"))
                    }
                )
            }
        }
    }
}

@Composable
fun SocialPostCard(
    postMap: Map<String, Any>,
    currentUser: FirebaseUser?,
    db: FirebaseFirestore?,
    onShareClick: (String) -> Unit,
    onTrackSelect:((Track)->Unit)?=null,
    onAuthorClick:(String)->Unit={}
) {
    val coroutineScope = rememberCoroutineScope()
    val postId = (postMap["postId"] as? String).orEmpty()
    val authorUid = (postMap["authorUid"] as? String).orEmpty()
    val identity=rememberMemberIdentity(db,authorUid)
    val authorDisplayName = (identity["displayName"] as? String) ?: (postMap["authorDisplayName"] as? String) ?: "GR Studios Member"
    val authorUsername = (identity["username"] as? String) ?: (postMap["authorUsername"] as? String) ?: "user"
    val authorPhotoUrl = ((identity["photoURL"] as? String) ?: (postMap["authorPhotoUrl"] as? String)).orEmpty()
    val content = (postMap["content"] as? String).orEmpty()
    val mediaUrls = (postMap["mediaUrls"] as? List<*>)?.mapNotNull { it as? String }.orEmpty()
    val timestamp = (postMap["createdAt"] as? Timestamp)?.toDate()
    val commentCount = (postMap["commentCount"] as? Long) ?: 0L
    val rawReactions = (postMap["reactionCounts"] as? Map<*, *>)?.mapNotNull { (k, v) ->
        if (k is String && v is Long) k to v else null
    }?.toMap() ?: emptyMap()

    var userReaction by remember { mutableStateOf<String?>(null) }
    var isCommentsExpanded by remember { mutableStateOf(false) }
    var commentsList by remember { mutableStateOf<List<Map<String, Any>>>(emptyList()) }
    var commentInputText by remember { mutableStateOf("") }
    var commentErrorMessage by remember { mutableStateOf<String?>(null) }
    var postActionError by remember { mutableStateOf<String?>(null) }
    var showMenu by remember { mutableStateOf(false) }

    // Listen to user's reaction for this post
    DisposableEffect(postId, currentUser?.uid) {
        if (db == null || currentUser == null || postId.isBlank()) return@DisposableEffect onDispose {}
        val reg = db.collection("posts").document(postId).collection("reactions").document(currentUser.uid)
            .addSnapshotListener { snap, _ ->
                userReaction = snap?.getString("emoji")
            }
        onDispose { reg.remove() }
    }

    // Listen to comments if expanded
    DisposableEffect(postId, isCommentsExpanded) {
        if (!isCommentsExpanded || db == null || postId.isBlank()) return@DisposableEffect onDispose {}
        val reg = db.collection("posts").document(postId).collection("comments")
            .addSnapshotListener { snap, error ->
                if (error != null) {
                    commentErrorMessage = "Comments could not load: ${error.localizedMessage ?: "Please retry."}"
                    return@addSnapshotListener
                }
                if (snap != null) {
                    commentErrorMessage = null
                    commentsList = snap.documents.map { doc ->
                        mutableMapOf<String, Any>("commentId" to doc.id).apply { putAll(doc.data.orEmpty()) }
                    }.sortedBy { (it["createdAt"] as? Timestamp)?.toDate()?.time ?: 0L }
                }
            }
        onDispose { reg.remove() }
    }

    val timeAgoStr = remember(timestamp) {
        if (timestamp == null) "Just now"
        else SimpleDateFormat("MMM d, h:mm a", Locale.getDefault()).format(timestamp)
    }

    Card(
        colors = CardDefaults.cardColors(containerColor = CardNavyBackground),
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            // AUTHOR HEADER & POST ACTIONS MENU
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(modifier=Modifier.clickable{onAuthorClick(authorUid)},verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(PurpleHighlight)
                            .border(1.5.dp, CyanAccent, CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        if (authorPhotoUrl.isNotBlank()) {
                            AsyncImage(
                                model = authorPhotoUrl,
                                contentDescription = "$authorDisplayName Avatar",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        } else {
                            Icon(Icons.Default.Person, contentDescription = null, tint = Color.White, modifier = Modifier.size(24.dp))
                        }
                    }

                    Spacer(modifier = Modifier.width(10.dp))

                    Column {
                        Text(
                            text = authorDisplayName,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Text(
                            text = "${formatUserTag(authorUsername)} • $timeAgoStr",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                    }
                }

                // Delete Menu for Author or Admin
                if (currentUser != null && (currentUser.uid == authorUid || currentUser.uid == "To3u7iFmjIQ0adPbSrOqHGLDcor1")) {
                    Box {
                        IconButton(onClick = { showMenu = true }) {
                            Icon(Icons.Default.MoreVert, contentDescription = "Options", tint = TextSecondary)
                        }
                        DropdownMenu(
                            expanded = showMenu,
                            onDismissRequest = { showMenu = false },
                            modifier = Modifier.background(DarkNavySurface)
                        ) {
                            DropdownMenuItem(
                                text = { Text("Delete Post", color = Color.Red) },
                                leadingIcon = { Icon(Icons.Default.Delete, contentDescription = null, tint = Color.Red) },
                                onClick = {
                                    showMenu = false
                                    db?.collection("posts")?.document(postId)?.delete()
                                }
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // POST TEXT CONTENT
            if (content.isNotBlank()) {
                Text(
                    text = content,
                    style = MaterialTheme.typography.bodyMedium,
                    color = Color.White,
                    fontSize = 14.sp
                )
                Spacer(modifier = Modifier.height(10.dp))
            }

            postActionError?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }

            // POST MEDIA IMAGE GRID
            val videoUrl=postMap["videoUrl"] as?String
            if(!videoUrl.isNullOrBlank())FeedReelPlayer(videoUrl,Modifier.fillMaxWidth().aspectRatio(9f/12f))
            if (mediaUrls.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    mediaUrls.take(4).forEach { url ->
                        ArtworkImage(imageUrl=url,contentDescription="Post image",contentScale=ContentScale.Fit,modifier=Modifier.fillMaxWidth().height(260.dp).clip(RoundedCornerShape(10.dp)))
                    }
                }
                Spacer(modifier = Modifier.height(10.dp))
            }

            HorizontalDivider(color = Color(0xFF334155), thickness = 0.5.dp)
            Spacer(modifier = Modifier.height(8.dp))

            // DISCORD-STYLE EMOJI REACTION BAR
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                listOf("👍").forEach { emoji ->
                    val count = rawReactions.values.sum()
                    val isSelected = userReaction != null

                    Surface(
                        modifier = Modifier
                            .clip(RoundedCornerShape(16.dp))
                            .clickable {
                                    if (currentUser != null && db != null && postId.isNotBlank()) {
                                        postActionError = null
                                    coroutineScope.launch {
                                        try { com.example.network.MemberApi.request(currentUser,"activity",org.json.JSONObject().put("action",if(isSelected)"unlike" else "like").put("postId",postId).put("emoji",emoji)) }
                                        catch(e:Exception){postActionError=e.localizedMessage}
                                    }
                                }
                            },
                        color = if (isSelected) CyanAccent.copy(alpha = 0.25f) else DarkNavySurface,
                        border = if (isSelected) androidx.compose.foundation.BorderStroke(1.dp, CyanAccent) else null,
                        shape = RoundedCornerShape(16.dp)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.ThumbUp,contentDescription=if(isSelected)"Remove like"else"Like post",tint=if(isSelected)CyanAccent else TextSecondary,modifier=Modifier.size(20.dp))
                            if (count > 0) {
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = "$count",
                                    color = if (isSelected) CyanAccent else TextSecondary,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // COMMENTS & SHARE FOOTER CONTROLS
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = Modifier.clickable { isCommentsExpanded = !isCommentsExpanded },
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Default.ChatBubbleOutline, contentDescription = "Comments", tint = CyanAccent, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = if (commentCount > 0) "$commentCount" else "",
                        color = CyanAccent,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }

                Row(
                    modifier = Modifier.clickable {
                        val shareText = "$authorDisplayName on GR Studios AI: \"$content\"\nhttps://grstudios.shop/feed?post=$postId"
                        onShareClick(shareText)
                    },
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Default.Share, contentDescription = "Share", tint = TextSecondary, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(6.dp))

                }
            }

            // EXPANDABLE COMMENTS THREAD
            AnimatedVisibility(visible = isCommentsExpanded) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 12.dp)
                ) {
                    HorizontalDivider(color = Color(0xFF334155), thickness = 0.5.dp)
                    Spacer(modifier = Modifier.height(8.dp))

                    if (commentsList.isEmpty()) {
                        Text("No comments yet. Be the first to reply!", color = TextSecondary, fontSize = 12.sp, modifier = Modifier.padding(vertical = 6.dp))
                    } else {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            commentsList.forEach { cMap ->
                                val commentId = (cMap["commentId"] as? String).orEmpty()
                                val cAuthorUid = (cMap["authorUid"] as? String).orEmpty()
                                val commentIdentity=rememberMemberIdentity(db,cAuthorUid)
                                val cAuthorName = (commentIdentity["displayName"] as? String) ?: (cMap["authorDisplayName"] as? String) ?: "Member"
                                val cAuthorPhoto = ((commentIdentity["photoURL"] as? String) ?: (cMap["authorPhotoUrl"] as? String)).orEmpty()
                                val cContent = (cMap["content"] as? String).orEmpty()

                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(DarkNavySurface)
                                        .padding(8.dp),
                                    verticalAlignment = Alignment.Top
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(28.dp)
                                            .clip(CircleShape)
                                            .background(PurpleHighlight),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        if (cAuthorPhoto.isNotBlank()) {
                                            AsyncImage(
                                                model = cAuthorPhoto,
                                                contentDescription = null,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier.fillMaxSize()
                                            )
                                        } else {
                                            Icon(Icons.Default.Person, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                                        }
                                    }
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(cAuthorName, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                        Text(cContent, color = Color.White, fontSize = 13.sp)
                                    }
                                    if (currentUser != null && (currentUser.uid == cAuthorUid || currentUser.uid == "To3u7iFmjIQ0adPbSrOqHGLDcor1")) {
                                        IconButton(
                                            onClick = {
                                                if (db != null && postId.isNotBlank() && commentId.isNotBlank()) {
                                                    db.collection("posts").document(postId).collection("comments").document(commentId).delete()
                                                    db.collection("posts").document(postId).update("commentCount", (commentCount - 1).coerceAtLeast(0L))
                                                }
                                            },
                                            modifier = Modifier.size(20.dp)
                                        ) {
                                            Icon(Icons.Default.Close, contentDescription = "Delete comment", tint = Color.Red, modifier = Modifier.size(14.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // ADD COMMENT INPUT BOX
                    if (currentUser != null) {
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            OutlinedTextField(
                                value = commentInputText,
                                onValueChange = { commentInputText = it },
                                placeholder = { Text("Write a comment...", fontSize = 12.sp) },
                                singleLine = true,
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = CyanAccent,
                                    unfocusedBorderColor = Color(0xFF334155),
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White
                                ),
                                modifier = Modifier.weight(1f)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            IconButton(
                                onClick = {
                                                    if (commentInputText.isNotBlank() && db != null && postId.isNotBlank() && currentUser != null) {
                                        val cText = commentInputText.trim()
                                        val cId = "CMT-${System.currentTimeMillis()}"
                                        val cName = currentUser.displayName?.ifBlank { null } ?: currentUser.email?.substringBefore("@") ?: "Member"
                                        val cPhoto = currentUser.photoUrl?.toString() ?: ""

                                        val commentPayload = mapOf(
                                            "commentId" to cId,
                                            "postId" to postId,
                                            "authorUid" to currentUser.uid,
                                            "authorDisplayName" to cName,
                                            "authorPhotoUrl" to cPhoto,
                                            "content" to cText,
                                            "createdAt" to Timestamp.now()
                                        )

                                        val postRef = db.collection("posts").document(postId)
                                        val commentRef = postRef.collection("comments").document(cId)
                                        commentErrorMessage = null
                                        coroutineScope.launch{
                                            runCatching{com.example.network.MemberApi.request(currentUser,"comments",org.json.JSONObject().put("postId",postId).put("content",cText))}.onSuccess{commentInputText=""}.onFailure{commentErrorMessage="Comment could not be posted: ${it.localizedMessage}"}
                                        }
                                    }
                                },
                                modifier = Modifier
                                    .size(42.dp)
                                    .background(CyanAccent, RoundedCornerShape(10.dp))
                            ) {
                                Icon(Icons.Default.Send, contentDescription = "Send", tint = Color.Black, modifier = Modifier.size(18.dp))
                            }
                            commentErrorMessage?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
                        }
                    }
                }
            }
        }
    }
}
