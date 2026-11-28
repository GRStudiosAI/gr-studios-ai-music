package com.example

import com.example.network.awaitMusic
import android.os.Bundle
import android.net.Uri
import android.app.Activity
import android.content.pm.ActivityInfo
import androidx.fragment.app.FragmentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.*
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import com.google.firebase.auth.UserProfileChangeRequest
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.launch
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.data.FirebaseManager
import com.example.data.BiometricUnlockManager
import com.example.data.AuthState
import com.example.data.PlayerManager
import com.example.data.PlaybackMode
import com.example.data.R2ConfigManager
import com.example.data.StripeConfigManager
import com.example.repository.ResultState
import com.example.ui.VideoPlayerView
import com.example.ui.ArtworkImage
import com.example.ui.ProfileDisplayScreen
import com.example.ui.BugReportScreen
import com.example.ui.DownloadsScreen
import com.example.ui.SupportInboxScreen
import com.example.ui.SupportChatScreen
import com.example.ui.NotificationCenterScreen
import com.example.data.OfflineDownloadManager
import com.example.ui.theme.*
import com.example.viewmodel.GrStudiosMusicViewModel

class MainActivity : FragmentActivity() {
  private lateinit var r2ConfigManager: R2ConfigManager
  private lateinit var stripeConfigManager: StripeConfigManager
  private lateinit var firebaseManager: FirebaseManager

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    r2ConfigManager = R2ConfigManager(this)
    stripeConfigManager = StripeConfigManager(this)
    firebaseManager = FirebaseManager(this)

    enableEdgeToEdge()
    setContent {
      MyApplicationTheme {
        GrStudiosMusicApp(
          activity = this@MainActivity,
          r2Config = r2ConfigManager,
          stripeConfig = stripeConfigManager,
          firebaseManager = firebaseManager
        )
      }
    }
  }
}

// Data models
data class Track(
  val id: String,
  val title: String,
  val artist: String,
  val album: String,
  val duration: String,
  val coverColor: Color,
  val genre: String = "Synthwave",
  val audioUrl: String? = null,
  val videoUrl: String? = null,
  val coverUrl: String? = null,
  val artistAvatarUrl: String? = null,
  val isVideo: Boolean = false,
  val trackNumber: Int = 0,
  val ownerUid: String? = null,
  val parentAlbumId: String? = null
)

data class Album(
  val id: String,
  val title: String,
  val artist: String,
  val year: String,
  val coverColor: Color,
  val coverUrl: String? = null,
  val artistAvatarUrl: String? = null,
  val tracks: List<Track> = emptyList(),
  val ownerUid: String? = null
)

data class FeedPost(
  val id: String,
  val artistName: String,
  val timestamp: String,
  val content: String,
  val track: Track,
  val likesCount: Int,
  val commentsCount: Int,
  val isLiked: Boolean = false,
  val contentType: String = "track",
  val artistAvatarUrl: String? = null
)

sealed class FooterTab(val route: String, val title: String, val icon: androidx.compose.ui.graphics.vector.ImageVector) {
  object Home : FooterTab("home", "Home", Icons.Default.Home)
  object Feed : FooterTab("feed", "Feed", Icons.Default.RssFeed)
  object Videos : FooterTab("videos", "Videos", Icons.Default.OndemandVideo)
  object Library : FooterTab("library", "Library", Icons.Default.LibraryMusic)
  object Downloads : FooterTab("downloads", "Downloads", Icons.Default.Download)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GrStudiosMusicApp(
  activity: FragmentActivity,
  r2Config: R2ConfigManager? = null,
  stripeConfig: StripeConfigManager? = null,
  firebaseManager: FirebaseManager? = null
) {
  val context = LocalContext.current
  val biometricUnlockManager = remember(context) { BiometricUnlockManager(context) }
  var biometricEnabled by remember { mutableStateOf(biometricUnlockManager.isEnabled) }
  var sessionUnlocked by remember { mutableStateOf(false) }
  var unlockError by remember { mutableStateOf<String?>(null) }
  var unlockAttempt by remember { mutableIntStateOf(0) }
  val playerManager = remember { PlayerManager(context, r2Config) }
  val catalogViewModel: GrStudiosMusicViewModel = viewModel()
  val catalogState by catalogViewModel.catalogState.collectAsStateWithLifecycle()
  val catalogTracks = (catalogState as? ResultState.Success)?.data?.first.orEmpty()
  val videoState by catalogViewModel.videoState.collectAsStateWithLifecycle()

  var selectedVideo by remember { mutableStateOf<Track?>(null) }
  fun playCatalogTrack(track: Track, customQueue: List<Track>? = null) {
    if (track.isVideo) {
      if (playerManager.isPlaying.value) playerManager.togglePlayPause()
      selectedVideo = track
      return
    }
    val queue = customQueue?.takeIf { it.isNotEmpty() } ?: run {
      if (!track.isVideo && track.album.isNotBlank() && track.album != "Studio Release") {
        val albumMatches = catalogTracks.filter { 
          it.ownerUid == track.ownerUid && it.album.equals(track.album, ignoreCase = true)
        }.sortedWith(compareBy({ if (it.trackNumber > 0) it.trackNumber else Int.MAX_VALUE }, { it.title }))
        if (albumMatches.size > 1) {
          albumMatches
        } else {
          catalogTracks.filter { !it.isVideo }
        }
      } else {
        val videoTracks = (videoState as? ResultState.Success)?.data.orEmpty()
        val combined = (catalogTracks + videoTracks).distinctBy { it.id }
        combined.filter { it.isVideo == track.isVideo }
      }
    }
    val startIndex = queue.indexOfFirst { it.id == track.id }.coerceAtLeast(0)
    playerManager.setQueueAndPlay(queue, startIndex)
  }

  var selectedTab by remember { mutableStateOf<FooterTab>(FooterTab.Home) }
  var isSearchActive by remember { mutableStateOf(false) }

  val currentTrack by playerManager.currentTrack.collectAsStateWithLifecycle()
  val isPlaying by playerManager.isPlaying.collectAsStateWithLifecycle()
  val progress by playerManager.progress.collectAsStateWithLifecycle()
  val volume by playerManager.volume.collectAsStateWithLifecycle()
  val errorMessage by playerManager.errorMessage.collectAsStateWithLifecycle()
  val mediaController by playerManager.mediaController.collectAsStateWithLifecycle()
  val positionMs by playerManager.currentPositionMs.collectAsStateWithLifecycle()
  val durationMs by playerManager.durationMs.collectAsStateWithLifecycle()
  val shuffleEnabled by playerManager.shuffleEnabled.collectAsStateWithLifecycle()
  val musicRepeatMode by playerManager.repeatMode.collectAsStateWithLifecycle()
  val activeMode by playerManager.activeMode.collectAsStateWithLifecycle()

  var isPlayerExpanded by remember { mutableStateOf(false) }
  var isLikedCurrentTrack by remember { mutableStateOf(false) }
  var activeDetailAlbum by remember { mutableStateOf<Pair<Album, List<Track>>?>(null) }

  // Header Dialogs & Dropdown state
  var showSupportSheet by remember { mutableStateOf(false) }

  var showProfileMenu by remember { mutableStateOf(false) }
  var activeSnackbarMsg by remember { mutableStateOf<String?>(null) }
  val authState by (firebaseManager?.authState ?: remember { kotlinx.coroutines.flow.MutableStateFlow<AuthState>(AuthState.SignedOut) }).collectAsStateWithLifecycle()
  var showLoginDialog by remember { mutableStateOf(false) }
  var profileInitialTab by remember { mutableIntStateOf(0) }
  var nativeDestination by remember { mutableStateOf<NativeDestination?>(null) }
  val currentFirebaseUser = firebaseManager?.getCurrentUser()
  val userEntitlements by (firebaseManager?.userEntitlements ?: remember { kotlinx.coroutines.flow.MutableStateFlow(null) }).collectAsStateWithLifecycle()
  val isFounderOrOwner = userEntitlements?.canAccessStudio == true
  val downloadManager = remember(context, firebaseManager?.db) { 
    OfflineDownloadManager(context, firebaseManager?.db ?: FirebaseManager.getFirestoreDb(context)) 
  }
  var userPhotoUrl by remember { mutableStateOf<String?>(currentFirebaseUser?.photoUrl?.toString()) }

  DisposableEffect(currentFirebaseUser?.uid) {
    userPhotoUrl = currentFirebaseUser?.photoUrl?.toString()
    val db = firebaseManager?.db
    val uid = currentFirebaseUser?.uid
    val profileRegistration = if (db != null && uid != null) {
      db.collection("users").document(uid).addSnapshotListener { snap, _ ->
        if (snap != null && snap.exists()) {
          val pUrl = snap.getString("photoURL") ?: snap.getString("photoUrl")
          userPhotoUrl = pUrl.takeIf { !it.isNullOrBlank() } ?: currentFirebaseUser?.photoUrl?.toString()
        } else {
          userPhotoUrl = currentFirebaseUser?.photoUrl?.toString()
        }
      }
    } else {
      userPhotoUrl = null
      null
    }
    onDispose { profileRegistration?.remove() }
  }

  DisposableEffect(currentFirebaseUser?.uid, currentTrack?.id) {
    isLikedCurrentTrack = false
    val uid = currentFirebaseUser?.uid
    val trackId = currentTrack?.id
    val registration = if (uid != null && trackId != null) {
      firebaseManager?.db?.collection("users")?.document(uid)?.collection("library")?.document(trackId)
        ?.addSnapshotListener { snapshot, _ -> isLikedCurrentTrack = snapshot?.exists() == true }
    } else null
    onDispose { registration?.remove() }
  }

  selectedVideo?.let { com.example.ui.DedicatedVideoDialog(it) { selectedVideo = null } }
  val notificationPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
  LaunchedEffect(currentFirebaseUser?.uid) {
    val account = currentFirebaseUser
    if (account != null) {
      if (android.os.Build.VERSION.SDK_INT >= 33) notificationPermission.launch(android.Manifest.permission.POST_NOTIFICATIONS)
      try {
        val token = com.google.firebase.messaging.FirebaseMessaging.getInstance().token.awaitMusic()
        com.example.network.MemberApi.request(account,"devices",org.json.JSONObject().put("token",token))
      } catch (_: Exception) { }
    }
  }
  val snackbarHostState = remember { SnackbarHostState() }
  val lifecycleOwner = LocalLifecycleOwner.current
  val coroutineScope = rememberCoroutineScope()

  DisposableEffect(lifecycleOwner, playerManager) {
    val observer = LifecycleEventObserver { _, event ->
      if (event == Lifecycle.Event.ON_STOP) {
        playerManager.pauseVideoIfNeeded()
        if (biometricUnlockManager.isEnabled) sessionUnlocked = false
      }
      if (event == Lifecycle.Event.ON_START) unlockAttempt++
      if (event == Lifecycle.Event.ON_RESUME) {
          catalogViewModel.refreshCatalog()
          catalogViewModel.refreshFeed()
          catalogViewModel.refreshVideos()
      }
    }
    lifecycleOwner.lifecycle.addObserver(observer)
    onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
  }

  LaunchedEffect(authState, biometricEnabled, unlockAttempt) {
    biometricEnabled = biometricUnlockManager.isEnabled
    when (authState) {
      AuthState.SignedOut -> {
        sessionUnlocked = false
        biometricEnabled = biometricUnlockManager.isEnabled
        unlockError = null
      }
      is AuthState.SignedIn -> {
        if (!biometricEnabled) {
          sessionUnlocked = true
          unlockError = null
        } else if (!sessionUnlocked) {
          biometricUnlockManager.unlock(activity) { success, message ->
            if (success) {
              sessionUnlocked = true
              unlockError = null
            } else {
              biometricEnabled = biometricUnlockManager.isEnabled
              unlockError = message
              if (!biometricEnabled) {
                firebaseManager?.signOut()
                showLoginDialog = true
              }
            }
          }
        }
      }
      AuthState.Loading -> Unit
    }
  }

  LaunchedEffect(authState) {
    // No account-scoped library cache is held in this app; clear transient account UI state on switches.
    isLikedCurrentTrack = false
  }

  LaunchedEffect(errorMessage) {
    errorMessage?.let {
      snackbarHostState.showSnackbar(it)
      playerManager.clearErrorMessage()
    }
  }

  LaunchedEffect(activeSnackbarMsg) {
    activeSnackbarMsg?.let {
      snackbarHostState.showSnackbar(it)
      activeSnackbarMsg = null
    }
  }

  DisposableEffect(Unit) {
    onDispose {
      playerManager.release()
    }
  }

  androidx.activity.compose.BackHandler(isPlayerExpanded) { isPlayerExpanded = false }
  androidx.activity.compose.BackHandler(activeDetailAlbum != null && !isPlayerExpanded) { activeDetailAlbum = null }

  Scaffold(
    modifier = Modifier.fillMaxSize(),
    containerColor = BlackBackground,
    snackbarHost = { SnackbarHost(snackbarHostState) },
    topBar = {
      if (!isPlayerExpanded) GrStudiosHeader(
        isPlaying = isPlaying,
        onSearchClick = { activeDetailAlbum = null; nativeDestination = null; isSearchActive = true },
        onMessagesClick = { activeDetailAlbum=null; nativeDestination=NativeDestination.Messages },
        onNotificationsClick = { activeDetailAlbum=null; nativeDestination=NativeDestination.Notifications },
        onProfileClick = { showProfileMenu = true },
        showProfileMenu = showProfileMenu,
        onDismissProfileMenu = { showProfileMenu = false },
        authState = (authState as? AuthState.SignedIn)?.copy(displayName=userEntitlements?.displayName ?: (authState as? AuthState.SignedIn)?.displayName) ?: authState,
        lastLogin = (authState as? AuthState.SignedIn)?.lastLogin,
        isArtistStudioAuthorized = isFounderOrOwner,
        userPhotoUrl = userPhotoUrl,
        onProfileOptionSelected = { option ->
          activeDetailAlbum = null
          showProfileMenu = false
          when (option) {
            "Login" -> showLoginDialog = true
            "Logout" -> {
              firebaseManager?.signOut()
              isLikedCurrentTrack = false
              activeSnackbarMsg = "Signed out"
            }
            "Artist Studio" -> nativeDestination = NativeDestination.Studio
            "Upload" -> nativeDestination = NativeDestination.BasicUpload
            "Profile" -> { profileInitialTab=0; nativeDestination=NativeDestination.Profile }
            "Likes" -> { nativeDestination=null; selectedTab=FooterTab.Library }
            "Playlists" -> { profileInitialTab=2; nativeDestination=NativeDestination.Profile }
            "Albums" -> { profileInitialTab=1; nativeDestination=NativeDestination.Profile }
            "Stations" -> nativeDestination = NativeDestination.Stations
            "Settings" -> nativeDestination = NativeDestination.Settings
            "Support Messages" -> {
              if (authState is AuthState.SignedIn) showSupportSheet = true
              else showLoginDialog = true
            }
            "Report a Bug" -> {
              if (authState is AuthState.SignedIn) nativeDestination = NativeDestination.ReportBug
              else showLoginDialog = true
            }
            "Terms of Service" -> nativeDestination = NativeDestination.Terms
            "Refund Policy" -> nativeDestination = NativeDestination.Refund
            "Privacy Policy" -> nativeDestination = NativeDestination.Privacy
            else -> Unit
          }
        }
      )
    },
    bottomBar = {
      if (!isPlayerExpanded) Column(
        modifier = Modifier
          .fillMaxWidth()
          .background(DarkNavySurface)
      ) {
        // Persistent Bottom Mini Player Bar
        if (activeMode == com.example.data.PlaybackMode.MUSIC) {
            currentTrack?.let { activeTrack ->
                MiniPlayerBar(
                    track = activeTrack,
                    r2Config = r2Config,
                    isPlaying = isPlaying,
                    isLiked = isLikedCurrentTrack,
                    shuffleEnabled = shuffleEnabled,
                    musicRepeatMode = musicRepeatMode,
                    onPlayPauseToggle = { playerManager.togglePlayPause() },
                    onExpandPlayer = { isPlayerExpanded = true },
                    onPrevTrack = { playerManager.playPrevTrack() },
                    onNextTrack = { playerManager.playNextTrack() }
                )
                HorizontalDivider(color = BorderDark, thickness = 0.5.dp)
            }
        }

        GrStudiosFooterNav(
          selectedTab = selectedTab,
          downloadsAvailable = true,
          onTabSelected = {
            activeDetailAlbum = null
            isPlayerExpanded = false
            playerManager.pauseVideoIfNeeded()
            isSearchActive = false
            nativeDestination = null
            selectedTab = it
          }
        )
      }
    }
  ) { innerPadding ->
    Box(
      modifier = Modifier
        .fillMaxSize()
        .padding(innerPadding)
    ) {
      if (isSearchActive) {
        SearchScreen(
          r2Config = r2Config,
          onTrackSelect = { track ->
            playCatalogTrack(track)
          },
          onBackClick = { isSearchActive = false }
        )
      } else {
        when (selectedTab) {
          is FooterTab.Home -> HomeScreen(
            r2Config = r2Config,
            onTrackSelect = { track ->
              playCatalogTrack(track)
            },
            onAlbumSelect = { album, albumTracks ->
              if (albumTracks.isNotEmpty()) {
                activeDetailAlbum = album to albumTracks
              }
            },
            onPlayPauseToggle = { playerManager.togglePlayPause() },
            currentTrackId = currentTrack?.id ?: "",
            isPlaying = isPlaying
          )
          is FooterTab.Feed -> com.example.ui.SocialFeedScreen(
            user = currentFirebaseUser, db = firebaseManager?.db, firebaseManager = firebaseManager,
            r2Config = r2Config, onTrackSelect = { playCatalogTrack(it) }
          )
          is FooterTab.Videos -> VideosScreen(
            r2Config = r2Config,
            onVideoSelect = { videoTrack ->
              playCatalogTrack(videoTrack)
            },
            currentVideoId = currentTrack?.id ?: "",
            isPlaying = isPlaying
          )
          is FooterTab.Library -> LibraryScreen(
            firebaseManager = firebaseManager,
            catalogViewModel = catalogViewModel,
            r2Config = r2Config,
            onPlayTrack = { track -> playCatalogTrack(track) }
          )
          is FooterTab.Downloads -> DownloadsScreen(
            firebaseManager = firebaseManager,
            catalogViewModel = catalogViewModel,
            downloadManager = downloadManager,
            onPlayTrack = { track -> playCatalogTrack(track) }
          )
        }
      }

      nativeDestination?.let { destination ->
        BackHandler(activeDetailAlbum == null && !isPlayerExpanded) { nativeDestination = null }
        Surface(Modifier.fillMaxSize(), color = BlackBackground) {
          when (destination) {
            NativeDestination.Profile -> ProfileDisplayScreen(
              initialTab = profileInitialTab,
              firebaseManager = firebaseManager,
              catalogViewModel = catalogViewModel,
              onEditProfile = { nativeDestination = NativeDestination.EditProfile },
              onOpenStudio = { nativeDestination = NativeDestination.Studio },
              onPlayTrack = { track -> playCatalogTrack(track) },
              onPlayAlbum = { album, tracks -> if (tracks.isNotEmpty()) playCatalogTrack(tracks.first(), customQueue = tracks) },
              onOpenAlbum = { album, tracks -> if (tracks.isNotEmpty()) activeDetailAlbum = album to tracks }
            )
            NativeDestination.Messages -> MessagesSheetContent(firebaseManager=firebaseManager,onDismiss={nativeDestination=null})
            NativeDestination.Notifications -> NotificationsSheetContent(firebaseManager=firebaseManager,onDismiss={nativeDestination=null})
            NativeDestination.EditProfile -> NativeEditProfileScreen(firebaseManager) { nativeDestination=NativeDestination.Profile }
            NativeDestination.Studio,NativeDestination.BasicUpload -> com.example.ui.ArtistStudioScreen(
              basic=destination==NativeDestination.BasicUpload,firebaseManager=firebaseManager,catalogViewModel=catalogViewModel,
              onBack={nativeDestination=null},onPlayTrack={playCatalogTrack(it)},onPlayVideo={playCatalogTrack(it)}
            )
            NativeDestination.ReportBug -> BugReportScreen(
                user = currentFirebaseUser!!,
                db = firebaseManager!!.db!!,
                firebaseManager = firebaseManager,
                onBack = { nativeDestination = null }
            )
            else -> NativeDestinationScreen(
              destination = destination,
              firebaseManager = firebaseManager,
              onBack = { nativeDestination = null },
              onSignOut = {
                firebaseManager?.signOut()
                nativeDestination = null
                activeSnackbarMsg = "Signed out"
              },
              onLogin = {
                nativeDestination = null
                showLoginDialog = true
              },
              biometricUnlockManager = biometricUnlockManager,
              onBiometricEnabledChanged = { biometricEnabled = it },
              onShowMessages = { nativeDestination = NativeDestination.Messages },
              onShowSupport = { showSupportSheet = true },
              onNavigate = { nativeDestination = it }
            )
          }
        }
      }

      activeDetailAlbum?.let { (album, albumTracks) ->
        AlbumPlaylistDetailSheet(
          title = album.title,
          subtitle = "${album.artist} • ${album.year}".trimEnd(' ', '•'),
          coverUrl = album.coverUrl,
          coverColor = album.coverColor,
          tracks = albumTracks,
          currentTrackId = currentTrack?.id.orEmpty(),
          isPlaying = isPlaying,
          r2Config = r2Config,
          playerManager = playerManager,
          onDismiss = { activeDetailAlbum = null },
          onPlaybackStarted = { isPlayerExpanded = false }
        )
      }


      // EXPANDED FULLSCREEN PLAYER OVERLAY
      currentTrack?.let { activeTrack ->
        AnimatedVisibility(
          visible = isPlayerExpanded,
          enter = fadeIn(animationSpec = tween(150)),
          exit = fadeOut(animationSpec = tween(150))
        ) {
          ExpandedPlayerOverlay(
            track = activeTrack,
            mediaController = mediaController,
            isPlaying = isPlaying,
            progress = progress,
            positionMs = positionMs,
            durationMs = durationMs,
            volume = volume,
            shuffleEnabled = shuffleEnabled,
            musicRepeatMode = musicRepeatMode,
            isLiked = isLikedCurrentTrack,
            r2Config = r2Config,
            playerManager = playerManager,
            onLikeToggle = {
              val uid = currentFirebaseUser?.uid
              if (uid == null) showLoginDialog = true
              else {
                coroutineScope.launch {
                  try{com.example.network.MemberApi.request(currentFirebaseUser!!,"library",org.json.JSONObject().put("trackId",activeTrack.id).put("save",!isLikedCurrentTrack))}
                  catch(e:Exception){activeSnackbarMsg=e.localizedMessage}
                }
              }
            },
            onProgressChange = { playerManager.seekTo(it) },
            onVolumeChange = { playerManager.setVolume(it) },
            onClosePlayer = {
              isPlayerExpanded = false
            },
            onCyclePlaybackMode = { playerManager.cyclePlaybackMode() }
          )
        }
      }

      // Support Sheet
      if (showSupportSheet) {
        ModalBottomSheet(
          onDismissRequest = { showSupportSheet = false },
          containerColor = DarkNavySurface
        ) {
          SupportSheetContent(firebaseManager = firebaseManager, onDismiss = { showSupportSheet = false })
        }
      }




    }
  }

  if (showLoginDialog) {
    NativeAuthDialog(
      activity = activity,
      firebaseManager = firebaseManager,
      onDismiss = { showLoginDialog = false },
      onAuthenticated = {
        showLoginDialog = false
        nativeDestination = NativeDestination.Profile
      }
    )
  }

  if (authState is AuthState.SignedIn && biometricEnabled && !sessionUnlocked) {
    Dialog(
      onDismissRequest = {},
      properties = DialogProperties(
        dismissOnBackPress = false,
        dismissOnClickOutside = false,
        usePlatformDefaultWidth = false
      )
    ) {
      Surface(Modifier.fillMaxSize(), color = BlackBackground) {
        Column(
          Modifier.fillMaxSize().padding(28.dp),
          verticalArrangement = Arrangement.Center,
          horizontalAlignment = Alignment.CenterHorizontally
        ) {
          Icon(Icons.Default.Fingerprint, contentDescription = null, tint = CyanAccent, modifier = Modifier.size(56.dp))
          Spacer(Modifier.height(20.dp))
          Text("Unlock GR Studios Music", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 22.sp)
          Spacer(Modifier.height(8.dp))
          Text(unlockError ?: "Authenticate to continue to your Firebase account.", color = TextSecondary)
          Spacer(Modifier.height(20.dp))
          Button(onClick = {
            unlockError = null
            activity?.let { host ->
              biometricUnlockManager.unlock(host) { success, message ->
                if (success) sessionUnlocked = true else unlockError = message
              }
            }
          }) { Text("Try again") }
          TextButton(onClick = {
            biometricUnlockManager.clear()
            biometricEnabled = false
            sessionUnlocked = false
            firebaseManager?.signOut()
            showLoginDialog = true
          }) { Text("Sign in with Firebase", color = CyanAccent) }
        }
      }
    }
  }
}

private enum class NativeDestination(val title: String) {
  Messages("Direct messages"),
  Notifications("Notifications"),
  Profile("Profile"),
  EditProfile("Edit Profile"),
  Studio("Artist Studio"),
  BasicUpload("Upload"),
  Likes("Likes"),
  Playlists("Playlists"),
  Albums("Albums"),
  Stations("Stations"),
  Settings("Settings"),
  Terms("Terms of Service"),
  Refund("Refund Policy"),
  Privacy("Privacy Policy"),
  ReportBug("Report a Bug")
}

private data class PolicyLoadResult(val text: String? = null, val error: String? = null)

@Composable
private fun NativeDestinationScreen(
  destination: NativeDestination,
  firebaseManager: FirebaseManager?,
  onBack: () -> Unit,
  onSignOut: () -> Unit,
  onLogin: () -> Unit,
  biometricUnlockManager: BiometricUnlockManager,
  onBiometricEnabledChanged: (Boolean) -> Unit,
  onShowMessages: () -> Unit,
  onShowSupport: () -> Unit,
  onNavigate: (NativeDestination) -> Unit
) {
  val context = LocalContext.current
  val activity = context as? FragmentActivity
  val user = firebaseManager?.getCurrentUser()
  var biometricEnabled by remember(user?.uid) { mutableStateOf(biometricUnlockManager.isEnabled) }
  var biometricError by remember { mutableStateOf<String?>(null) }
  var biometricBusy by remember { mutableStateOf(false) }
  val policyResource = when (destination) {
    NativeDestination.Terms -> R.raw.terms_of_service
    NativeDestination.Refund -> R.raw.refund_policy
    NativeDestination.Privacy -> R.raw.privacy_policy
    else -> null
  }
  var policyLoadAttempt by remember { mutableIntStateOf(0) }
  val policyText by produceState<PolicyLoadResult?>(null, policyResource, policyLoadAttempt) {
    value = if (policyResource == null) null else withContext(Dispatchers.IO) {
      runCatching {
        context.resources.openRawResource(policyResource).bufferedReader().use { it.readText() }
      }.fold(
        onSuccess = { PolicyLoadResult(text = it) },
        onFailure = { PolicyLoadResult(error = it.localizedMessage ?: "Policy resource is unavailable.") }
      )
    }
  }
  val loadedPolicyText = policyText?.text

  Surface(Modifier.fillMaxSize(), color = BlackBackground) {
    Column(Modifier.fillMaxSize()) {
      Row(
        modifier = Modifier.fillMaxWidth().background(DarkNavySurface).padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        TextButton(onClick = onBack) { Text("‹ Back") }
        Text(destination.title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 20.sp)
      }
      when {
        policyResource != null && policyText == null -> CircularProgressIndicator(Modifier.padding(24.dp), color = CyanAccent)
        policyResource != null && loadedPolicyText != null -> Column(Modifier.fillMaxSize().padding(20.dp).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(16.dp)){
          val path=when(destination){NativeDestination.Terms->"terms";NativeDestination.Privacy->"privacy";else->"refund"}
          TextButton(onClick={context.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW,android.net.Uri.parse("https://legal.grstudios.shop/music/$path")))}){Text("Open published policy")}
          if(destination==NativeDestination.Refund)Button(onClick={context.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW,android.net.Uri.parse("https://legal.grstudios.shop/music/refund-request")))}){Text("Request a refund")}
          Text(text=loadedPolicyText,color=TextSecondary,style=MaterialTheme.typography.bodyMedium)
        }
        policyResource != null -> Column(
          Modifier.fillMaxSize().padding(24.dp),
          verticalArrangement = Arrangement.spacedBy(12.dp),
          horizontalAlignment = Alignment.Start
        ) {
          Text("This policy could not be loaded.", color = MaterialTheme.colorScheme.error, fontWeight = FontWeight.Bold)
          Text(policyText?.error ?: "The policy resource is unavailable.", color = TextSecondary)
          Button(onClick = { policyLoadAttempt++ }) { Text("Try again") }
        }
        destination == NativeDestination.Settings -> {
          val SuccessGreen = Color(0xFF10B981)
          val entitlements by firebaseManager?.userEntitlements?.collectAsStateWithLifecycle() ?: remember {
              mutableStateOf(null)
          }
          Column(
            Modifier.fillMaxSize().padding(24.dp).verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(12.dp)
          ) {
            Text("Account", color = CyanAccent, fontWeight = FontWeight.Bold)
            Text(user?.displayName ?: "Signed out", color = Color.White)
            Text(user?.email ?: "No signed-in account", color = TextSecondary)
            HorizontalDivider(color = BorderDark)
            Text("Subscriptions", color = CyanAccent, fontWeight = FontWeight.Bold)
            val tier = entitlements?.subscriptionTier ?: "Free"
            Text("Plan: ${tier.replaceFirstChar { it.uppercase() }}", color = Color.White)
            if (entitlements?.isPaidSubscriber == true) {
                Text("Status: Active", color = SuccessGreen)
            } else {
                Text("Status: Free Tier", color = TextSecondary)
            }
            Button(onClick = {
                val intent = android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse("https://music.grstudios.shop/membership"))
                context.startActivity(intent)
            }) { Text("Artist plans, download add-on and credits") }
            HorizontalDivider(color = BorderDark)
            TextButton(onClick={context.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW,android.net.Uri.parse("https://legal.grstudios.shop/music/data-deletion")))}){Icon(Icons.Default.DeleteOutline,contentDescription=null);Spacer(Modifier.width(8.dp));Text("Request account or data deletion")}
            Text("Account deletion: 90-day hold after ownership verification. A documented legal hold may require longer retention. Studio delete buttons remove individual items separately.",color=TextSecondary)
            Text("Communication and Support", color = CyanAccent, fontWeight = FontWeight.Bold)
            Row(
                modifier = Modifier.fillMaxWidth().clickable { onShowSupport() },
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Default.Support, contentDescription = null, tint = TextSecondary)
                Spacer(modifier = Modifier.width(8.dp))
                Text("Support Messages", color = Color.White)
            }
            Row(
                modifier = Modifier.fillMaxWidth().clickable { onNavigate(NativeDestination.ReportBug) },
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Default.BugReport, contentDescription = null, tint = TextSecondary)
                Spacer(modifier = Modifier.width(8.dp))
                Text("Report a Bug", color = Color.White)
            }
            HorizontalDivider(color = BorderDark)
            Text("Notification Preferences", color = CyanAccent, fontWeight = FontWeight.Bold)
            com.example.ui.SharedAccountPreferences(firebaseManager)
            HorizontalDivider(color = BorderDark)
            if (user != null) Button(onClick = onSignOut) { Text("Sign out") }
            else Button(onClick = onLogin) { Text("Sign in") }
          }
        }
        else -> {
          val explanation = when (destination) {
            NativeDestination.Likes -> "Shared likes are unavailable because the backend has no user-likes endpoint yet. No local or simulated likes are shown."
            NativeDestination.Playlists -> "Shared playlists are unavailable because the backend has no user-playlists endpoint yet."
            NativeDestination.Albums -> "Saved albums are unavailable because the backend has no user-library endpoint yet. Catalog albums remain available from Home."
            NativeDestination.Stations -> "Saved stations are unavailable because the backend has no user-stations endpoint yet."
            else -> "This destination is not available."
          }
          Column(
            Modifier.fillMaxSize().padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
          ) {
            Text(explanation, color = TextSecondary)
            if (user == null) Button(onClick = onLogin) { Text("Sign in") }
          }
        }
      }
    }
  }
}

@Composable
private fun NativeEditProfileScreen(firebaseManager: FirebaseManager?, onBack: () -> Unit) {
  val user = firebaseManager?.getCurrentUser()
  val database = firebaseManager?.db
  var loading by remember(user?.uid) { mutableStateOf(user != null) }
  var saving by remember { mutableStateOf(false) }
  var error by remember { mutableStateOf<String?>(null) }
  var displayName by remember(user?.uid) { mutableStateOf(user?.displayName.orEmpty()) }
  var username by remember { mutableStateOf("") }
  var profileSlug by remember { mutableStateOf("") }
  var bio by remember { mutableStateOf("") }
  var about by remember { mutableStateOf("") }
  var websiteUrl by remember { mutableStateOf("") }
  var photoUrl by remember(user?.uid) { mutableStateOf(user?.photoUrl?.toString().orEmpty()) }
  var removePhoto by remember(user?.uid) { mutableStateOf(false) }
  var removeBanner by remember(user?.uid) { mutableStateOf(false) }
  var existingBannerUrl by remember(user?.uid) { mutableStateOf("") }
  var profilePicUri by remember { mutableStateOf<Uri?>(null) }
  var profileBannerUri by remember { mutableStateOf<Uri?>(null) }
  var savedMessage by remember { mutableStateOf<String?>(null) }

  val context = LocalContext.current
  val picPicker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
    profilePicUri = uri
    if(uri!=null)removePhoto=false
  }
  val bannerPicker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
    profileBannerUri = uri
    if(uri!=null)removeBanner=false
  }

  DisposableEffect(user?.uid, database) {
    if (user == null || database == null) {
      loading = false
      onDispose { }
    } else {
      val registration = database.collection("users").document(user.uid)
        .addSnapshotListener { snapshot, exception ->
          loading = false
          if (exception != null) {
            error = exception.localizedMessage ?: "Could not load your profile."
          } else if (snapshot != null && snapshot.exists()) {
            val data = snapshot.data.orEmpty()
            displayName = (data["displayName"] as? String).orEmpty().ifBlank { user.displayName.orEmpty() }
            photoUrl = (data["photoURL"] as? String) ?: (data["photoUrl"] as? String) ?: user.photoUrl?.toString().orEmpty()
            username = data["username"] as? String ?: ""
            profileSlug = data["profileSlug"] as? String ?: ""
            bio = data["bio"] as? String ?: ""
            about = (data["about"] as? String) ?: (data["aboutMe"] as? String) ?: ""
            websiteUrl = data["websiteUrl"] as? String ?: ""
            ((data["coverUrl"] as? String) ?: (data["coverURL"] as? String) ?: (data["profileBannerUrl"] as? String))?.let { existingBannerUrl = it }
          }
        }
      onDispose { registration.remove() }
    }
  }

  Surface(
    modifier = Modifier.fillMaxSize(),
    color = BlackBackground
  ) {
    Column(Modifier.fillMaxSize()) {
      Row(
        modifier = Modifier.fillMaxWidth().background(DarkNavySurface).padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        TextButton(onClick = onBack) { Text("‹ Back") }
        Text("Your Profile", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 20.sp)
      }
      when {
        firebaseManager?.isFirebaseInitialized != true -> Text(
          firebaseManager?.initializationError ?: "Firebase is unavailable.",
          color = MaterialTheme.colorScheme.error,
          modifier = Modifier.padding(24.dp)
        )
        user == null -> Text("Sign in to view your profile.", color = TextSecondary, modifier = Modifier.padding(24.dp))
        loading -> CircularProgressIndicator(Modifier.padding(24.dp), color = CyanAccent)
        else -> Column(
          modifier = Modifier.fillMaxSize().padding(20.dp).imePadding().verticalScroll(rememberScrollState()),
          verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
          // Profile Image Upload
          Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            val previewUri = if(removePhoto)null else profilePicUri ?: photoUrl.takeIf { it.isNotBlank() }?.let { Uri.parse(it) }
            if (previewUri != null) {
              AsyncImage(model = previewUri, contentDescription = "Profile Picture", modifier = Modifier.size(64.dp).clip(CircleShape))
            }
            Button(onClick = { picPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }) { Text("Upload Profile Picture") }
            if (profilePicUri != null || photoUrl.isNotBlank()) TextButton(enabled=!saving,onClick={profilePicUri=null;removePhoto=true}){Icon(Icons.Default.Delete,contentDescription=null);Text("Remove")}
          }
          // Profile Banner Upload
          Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            val bannerPreviewUri = if(removeBanner)null else profileBannerUri ?: existingBannerUrl.takeIf{it.isNotBlank()}?.let{Uri.parse(it)}
            if (bannerPreviewUri != null) {
              AsyncImage(model = bannerPreviewUri, contentDescription = "Profile Banner", modifier = Modifier.size(64.dp, 36.dp).clip(RoundedCornerShape(4.dp)))
            }
            Button(onClick = { bannerPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }) { Text("Upload Profile Banner") }
            if(profileBannerUri!=null||existingBannerUrl.isNotBlank())TextButton(enabled=!saving,onClick={profileBannerUri=null;removeBanner=true}){Icon(Icons.Default.Delete,contentDescription=null);Text("Remove")}
          }
          
          OutlinedTextField(displayName, { displayName = it }, label = { Text("Display name") }, singleLine = true)
          OutlinedTextField(username, { username = it }, label = { Text("User tag") }, singleLine = true)
          OutlinedTextField(bio, { bio = it }, label = { Text("Bio") }, minLines = 2)
          OutlinedTextField(about, { about = it }, label = { Text("About") }, minLines = 3)
          OutlinedTextField(websiteUrl, { websiteUrl = it }, label = { Text("Website") }, singleLine = true)
          error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
          savedMessage?.let { Text(it, color = CyanAccent) }
          Button(
            enabled = !saving,
            onClick = {
              val uid = user.uid
              saving = true
              error = null
              savedMessage = null
              
              val scope = CoroutineScope(Dispatchers.Main)
              scope.launch {
                  var picUrl: String? = null
                  var bannerUrl: String? = null

                  if (profilePicUri != null) {
                      val bytes = context.contentResolver.openInputStream(profilePicUri!!)?.readBytes()
                      if (bytes != null) {
                        val res = firebaseManager?.uploadImage(uid, "profilePic", bytes) ?: Result.failure(Exception("No manager"))
                        if (res.isSuccess) picUrl = res.getOrNull()
                        else { saving = false; error = "Pic upload failed: ${res.exceptionOrNull()?.message}"; return@launch }
                      } else { saving = false; error = "Could not read image."; return@launch }
                  }
                  
                  if (profileBannerUri != null) {
                      val bytes = context.contentResolver.openInputStream(profileBannerUri!!)?.readBytes()
                      if (bytes != null) {
                        val res = firebaseManager?.uploadImage(uid, "profileBanner", bytes) ?: Result.failure(Exception("No manager"))
                        if (res.isSuccess) bannerUrl = res.getOrNull()
                        else { saving = false; error = "Banner upload failed: ${res.exceptionOrNull()?.message}"; return@launch }
                      } else { saving = false; error = "Could not read banner."; return@launch }
                  }
                  
                  val identity = try {
                    com.example.network.MemberApi.request(user,"profile",org.json.JSONObject().put("displayName",displayName.trim()).put("username",username).put("profileSlug",profileSlug.ifBlank{username.trim().trimStart('@').lowercase()}))
                  } catch(e:Exception){saving=false;error=e.localizedMessage;return@launch}
                  username=identity.getString("username")
                  profileSlug=identity.getString("profileSlug")
                  val changes = mutableMapOf<String, Any>(
                    "uid" to uid,
                    "displayName" to displayName.trim(),
                    "username" to username.trim(),
                    "bio" to bio.trim(),
                    "about" to about.trim(),
                    "aboutMe" to about.trim(),
                    "websiteUrl" to websiteUrl.trim(),
                    "updatedAt" to com.google.firebase.Timestamp.now()
                  )
                  if(removePhoto){changes["photoURL"]="";changes["photoUrl"]=""}
                  else if (picUrl != null) {
                      changes["photoURL"] = picUrl
                      changes["photoUrl"] = picUrl
                  } else if (photoUrl.isNotBlank()) {
                      changes["photoURL"] = photoUrl.trim()
                      changes["photoUrl"] = photoUrl.trim()
                  }
                  if(removeBanner){changes["coverUrl"]="";changes["coverURL"]=""}
                  else if (bannerUrl != null) {
                    changes["coverUrl"] = bannerUrl
                    changes["coverURL"] = bannerUrl
                  }
                  
                  database?.collection("users")?.document(uid)
                    ?.update(changes)
                    ?.addOnSuccessListener {
                      val finalPicUrl = if(removePhoto)"" else picUrl ?: photoUrl.trim()
                      val finalBannerUrl=if(removeBanner)"" else bannerUrl ?: existingBannerUrl
                      database!!.collection("public_profiles").document(uid).set(
                        mapOf(
                          "uid" to uid,
                          "displayName" to displayName.trim().take(120),
                          "username" to username,
                          "photoURL" to finalPicUrl.take(1000),
                          "coverUrl" to finalBannerUrl,
                          "bio" to bio.trim(),
                          "about" to about.trim(),
                          "websiteUrl" to websiteUrl.trim(),
                          "updatedAt" to com.google.firebase.firestore.FieldValue.serverTimestamp()
                        ),
                        com.google.firebase.firestore.SetOptions.merge()
                      ).addOnSuccessListener {
                        val requestBuilder = UserProfileChangeRequest.Builder().setDisplayName(displayName.trim())
                        requestBuilder.setPhotoUri(finalPicUrl.takeIf{it.startsWith("https://",ignoreCase=true)}?.let{Uri.parse(it)})
                        user.updateProfile(requestBuilder.build()).addOnCompleteListener { task ->
                          saving = false
                          if (task.isSuccessful) {
                            savedMessage = "Profile saved and synchronized."
                            profilePicUri = null
                            profileBannerUri = null
                            removePhoto=false;removeBanner=false
                          } else error = task.exception?.localizedMessage ?: "Profile saved, but display name did not update."
                        }
                      }.addOnFailureListener { exception ->
                        saving = false
                        error = "Profile saved, but member directory sync failed: ${exception.localizedMessage ?: "Please try again."}"
                      }
                    }
                    ?.addOnFailureListener { exception ->
                      saving = false
                      error = exception.localizedMessage ?: "Could not save your profile."
                    }
                    ?: run { saving = false; error = "Profile storage is unavailable." }
              }
            }
          ) { Text(if (saving) "Saving…" else "Save profile") }
        }
      }
    }
  }
}

// Official disk artwork in the playback-synchronized header logo.
@Composable
fun HeaderSpinningCd(
  isPlaying: Boolean,
  modifier: Modifier = Modifier
) {
  val rotation = remember { Animatable(0f) }
  LaunchedEffect(isPlaying) {
    if (isPlaying) {
      while (true) {
        rotation.animateTo(
          targetValue = rotation.value + 360f,
          animationSpec = tween(durationMillis = 3000, easing = LinearEasing)
        )
        rotation.snapTo(rotation.value % 360f)
      }
    }
  }

  Box(
    modifier = modifier
      .size(38.dp)
      .graphicsLayer {
        rotationZ = rotation.value
      }
      .testTag("header_logo_cd"),
    contentAlignment = Alignment.Center
  ) {
    Image(
      painter = painterResource(id = R.drawable.gr_music_disk_source),
      contentDescription = "Official GR Music disk",
      contentScale = ContentScale.Crop,
      modifier = Modifier.fillMaxSize().clip(CircleShape)
    )
  }
}

// HEADER COMPONENT (Spinning CD logo on left, Right controls: Search, Messages, Notifications, Profile)
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GrStudiosHeader(
  isPlaying: Boolean,
  onSearchClick: () -> Unit,
  onMessagesClick: () -> Unit,
  onNotificationsClick: () -> Unit,
  onProfileClick: () -> Unit,
  showProfileMenu: Boolean,
  onDismissProfileMenu: () -> Unit,
  authState: AuthState,
  lastLogin: String?,
  isArtistStudioAuthorized: Boolean = false,
  userPhotoUrl: String? = null,
  onProfileOptionSelected: (String) -> Unit
) {
  Surface(
    modifier = Modifier.fillMaxWidth(),
    color = DarkNavySurface,
    tonalElevation = 4.dp
  ) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .statusBarsPadding()
        .padding(horizontal = 16.dp, vertical = 10.dp),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically
    ) {
      // Left: Spinning CD Icon Only (NO text branding)
      HeaderSpinningCd(
        isPlaying = isPlaying
      )

      // Right: 4 Separate Controls (Search, Messages, Notifications, Profile Dropdown)
      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
      ) {
        // Control 1: Search
        IconButton(
          onClick = onSearchClick,
          modifier = Modifier.testTag("search_header_button")
        ) {
          Icon(
            imageVector = Icons.Default.Search,
            contentDescription = "Search",
            tint = Color.White
          )
        }

        // Control 2: Messages
        IconButton(
          onClick = onMessagesClick,
          modifier = Modifier.testTag("messages_button")
        ) {
          Icon(
            imageVector = Icons.Default.Mail,
            contentDescription = "Messages",
            tint = Color.White
          )
          }

        // Control 3: Notifications Bell
        IconButton(
          onClick = onNotificationsClick,
          modifier = Modifier.testTag("notifications_button")
        ) {
          Icon(
            imageVector = Icons.Default.Notifications,
            contentDescription = "Notifications",
            tint = Color.White
          )
          }

        // Control 4: Profile Icon with Dropdown Menu
        Box {
          IconButton(
            onClick = onProfileClick,
            modifier = Modifier.testTag("profile_avatar_button")
          ) {
            Box(
              modifier = Modifier
                .size(32.dp)
                .clip(CircleShape)
                .border(1.5.dp, CyanAccent, CircleShape)
                .background(PurpleHighlight),
              contentAlignment = Alignment.Center
            ) {
              if (!userPhotoUrl.isNullOrBlank()) {
                AsyncImage(
                  model = userPhotoUrl,
                  contentDescription = "Profile Avatar",
                  contentScale = ContentScale.Crop,
                  modifier = Modifier.fillMaxSize()
                )
              } else {
                Icon(
                  imageVector = Icons.Default.Person,
                  contentDescription = "Profile",
                  tint = Color.White,
                  modifier = Modifier.size(20.dp)
                )
              }
            }
          }

          // Dropdown Account Menu
          DropdownMenu(
            expanded = showProfileMenu,
            onDismissRequest = onDismissProfileMenu,
            modifier = Modifier
              .background(CardNavyBackground)
              .testTag("account_dropdown_menu")
          ) {
            val context = androidx.compose.ui.platform.LocalContext.current
            DropdownMenuItem(text = { Text("Profile", color = Color.White) }, leadingIcon = { Icon(Icons.Default.Person, contentDescription = null, tint = CyanAccent) }, onClick = { onProfileOptionSelected("Profile") })
            DropdownMenuItem(text={Text("Upload",color=Color.White)},leadingIcon={Icon(Icons.Default.CloudUpload,contentDescription=null,tint=CyanAccent)},onClick={onProfileOptionSelected("Upload")})
            if(isArtistStudioAuthorized)DropdownMenuItem(text={Text("Artist Studio",color=Color.White)},leadingIcon={Icon(Icons.Default.Tune,contentDescription=null,tint=PurpleHighlight)},onClick={onProfileOptionSelected("Artist Studio")})
            DropdownMenuItem(text = { Text("Likes", color = Color.White) }, leadingIcon = { Icon(Icons.Default.Favorite, contentDescription = null, tint = MagentaHighlight) }, onClick = { onProfileOptionSelected("Likes") })
            DropdownMenuItem(text = { Text("Playlists", color = Color.White) }, leadingIcon = { Icon(Icons.Default.QueueMusic, contentDescription = null, tint = PurpleHighlight) }, onClick = { onProfileOptionSelected("Playlists") })
            DropdownMenuItem(text = { Text("Albums", color = Color.White) }, leadingIcon = { Icon(Icons.Default.Album, contentDescription = null, tint = CyanAccent) }, onClick = { onProfileOptionSelected("Albums") })
            DropdownMenuItem(text = { Text("Settings", color = Color.White) }, leadingIcon = { Icon(Icons.Default.Settings, contentDescription = null, tint = TextSecondary) }, onClick = { onProfileOptionSelected("Settings") })
            HorizontalDivider(color = BorderDark)
            DropdownMenuItem(text = { Text("Terms of Service", color = Color.White) }, onClick = { onProfileOptionSelected("Terms of Service") })
            DropdownMenuItem(text = { Text("Privacy Policy", color = Color.White) }, onClick = { onProfileOptionSelected("Privacy Policy") })
            DropdownMenuItem(text = { Text("Refund Policy", color = Color.White) }, onClick = { onProfileOptionSelected("Refund Policy") })
            HorizontalDivider(color = BorderDark)
            when (authState) {
              AuthState.Loading -> DropdownMenuItem(text = { Text("Checking account…", color = TextSecondary) }, enabled = false, onClick = {})
              AuthState.SignedOut -> DropdownMenuItem(text = { Text("Login", color = CyanAccent) }, leadingIcon = { Icon(Icons.Default.Login, contentDescription = null, tint = CyanAccent) }, onClick = { onProfileOptionSelected("Login") })
              is AuthState.SignedIn -> {
                val account = authState as AuthState.SignedIn
                account.displayName?.takeIf { it.isNotBlank() }?.let {
                  Text(it, color = Color.White, modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp), fontSize = 12.sp)
                }
                account.email?.let {
                  Text(it, color = TextSecondary, modifier = Modifier.padding(horizontal = 16.dp, vertical = 2.dp), fontSize = 11.sp)
                }
                if (!lastLogin.isNullOrBlank()) Text("Last login: $lastLogin", color = TextSecondary, modifier = Modifier.padding(horizontal = 16.dp, vertical = 2.dp), fontSize = 10.sp)
                DropdownMenuItem(text = { Text("Logout", color = MagentaHighlight) }, leadingIcon = { Icon(Icons.Default.ExitToApp, contentDescription = null, tint = MagentaHighlight) }, onClick = { onProfileOptionSelected("Logout") })
              }
            }
          }
        }
      }
    }
  }
}

// FOOTER COMPONENT (Exactly 5 items: Home, Feed, Videos, Library, Downloads)
@Composable
fun GrStudiosFooterNav(
  selectedTab: FooterTab,
  downloadsAvailable: Boolean = false,
  onTabSelected: (FooterTab) -> Unit
) {
  val tabs = listOf(
    FooterTab.Home,
    FooterTab.Feed,
    FooterTab.Videos,
    FooterTab.Library,
  ) + if (downloadsAvailable) listOf(FooterTab.Downloads) else emptyList()

  NavigationBar(
    modifier = Modifier
      .navigationBarsPadding()
      .testTag("bottom_navigation_bar"),
    containerColor = DarkNavySurface,
    contentColor = TextPrimary
  ) {
    tabs.forEach { tab ->
      val isSelected = selectedTab == tab
      NavigationBarItem(
        selected = isSelected,
        onClick = { onTabSelected(tab) },
        icon = {
          Icon(
            imageVector = tab.icon,
            contentDescription = tab.title,
            tint = if (isSelected) CyanAccent else TextSecondary
          )
        },
        label = null,
        colors = NavigationBarItemDefaults.colors(
          indicatorColor = CardNavyBackground
        ),
        modifier = Modifier.testTag("nav_item_${tab.route}")
      )
    }
  }
}

// MINI PLAYER BAR (Pinned at bottom above footer)
@Composable
fun MiniPlayerBar(
  track: Track,
  r2Config: R2ConfigManager?,
  isPlaying: Boolean,
  isLiked: Boolean,
  shuffleEnabled: Boolean,
  musicRepeatMode: com.example.data.MusicRepeatMode,
  onPlayPauseToggle: () -> Unit,
  onExpandPlayer: () -> Unit,
  onPrevTrack: () -> Unit,
  onNextTrack: () -> Unit
) {
  Row(
    modifier = Modifier
      .fillMaxWidth()
      .padding(horizontal = 8.dp, vertical = 5.dp)
      .height(64.dp)
      .clip(RoundedCornerShape(36.dp))
      .border(1.dp, Color(0xFF475569), RoundedCornerShape(36.dp))
      .background(DarkNavySurface)
      .clickable { onExpandPlayer() }
      .padding(horizontal = 8.dp),
    verticalAlignment = Alignment.CenterVertically
  ) {
    // Left: Artwork and Track Title
    Row(
      verticalAlignment = Alignment.CenterVertically,
      modifier = Modifier.weight(1f)
    ) {
      Box(modifier = Modifier.size(44.dp).clip(RoundedCornerShape(8.dp)).background(track.coverColor)) {
        ArtworkImage(
          imageUrl = r2Config?.resolveArtworkUrl(track.coverUrl, isAlbumArtwork = false, isVideoArtwork = track.isVideo),
          contentDescription = "${track.title} cover artwork",
          modifier = Modifier.fillMaxSize()
        )
      }
      Spacer(modifier = Modifier.width(8.dp))
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = track.title,
          style = MaterialTheme.typography.bodyMedium,
          fontWeight = FontWeight.Bold,
          color = Color.White,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis
        )
        Text(
          text = track.artist,
          style = MaterialTheme.typography.bodySmall,
          color = TextSecondary,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis
        )
      }
    }

    // Right Controls
    Row(verticalAlignment = Alignment.CenterVertically) {
        
      IconButton(onClick = onPrevTrack, modifier = Modifier.size(36.dp)) {
          Icon(Icons.Default.SkipPrevious, contentDescription = "Previous", tint = Color.White, modifier = Modifier.size(24.dp))
      }

      IconButton(onClick = onPlayPauseToggle, modifier = Modifier.testTag("play_pause_button").size(40.dp)) {
        Icon(
          imageVector = if (isPlaying) Icons.Default.PauseCircle else Icons.Default.PlayCircle,
          contentDescription = "Play/Pause",
          tint = CyanAccent,
          modifier = Modifier.size(36.dp)
        )
      }
      
      IconButton(onClick = onNextTrack, modifier = Modifier.size(36.dp)) {
          Icon(Icons.Default.SkipNext, contentDescription = "Next", tint = Color.White, modifier = Modifier.size(24.dp))
      }
      
      IconButton(
        onClick = onExpandPlayer,
        modifier = Modifier.testTag("expand_player_button").size(36.dp)
      ) {
        Icon(
          imageVector = Icons.Default.OpenInFull,
          contentDescription = "Expand Player",
          tint = TextSecondary,
          modifier = Modifier.size(20.dp)
        )
      }
    }
  }
}

// SPINNING VINYL RECORD COMPOSABLE
@Composable
fun SpinningVinylRecord(
  isPlaying: Boolean,
  coverColor: Color,
  artworkUrl: String?,
  modifier: Modifier = Modifier
) {
  val animatedRotation = remember { Animatable(0f) }

  LaunchedEffect(isPlaying) {
    if (isPlaying) {
      while (true) {
        val target = animatedRotation.value + 360f
        animatedRotation.animateTo(
          targetValue = target,
          animationSpec = tween(durationMillis = 3500, easing = LinearEasing)
        )
      }
    } else {
      animatedRotation.stop()
    }
  }

  Box(
    modifier = modifier
      .graphicsLayer {
        rotationZ = animatedRotation.value % 360f
      },
    contentAlignment = Alignment.Center
  ) {
    Canvas(modifier = Modifier.fillMaxSize()) {
      val diameter = size.minDimension
      val radius = diameter / 2f
      val center = this.center

      // Outer Vinyl Record
      drawCircle(
        color = Color(0xFF111115),
        radius = radius,
        center = center
      )

      // Outer Gloss Rim
      drawCircle(
        color = Color(0xFF2E2E38),
        radius = radius * 0.98f,
        center = center,
        style = Stroke(width = 2.dp.toPx())
      )

      // Concentric Grooves
      val grooveCount = 9
      for (i in 1..grooveCount) {
        val grooveRadius = radius * (0.35f + (i.toFloat() / grooveCount) * 0.58f)
        drawCircle(
          color = Color(0xFF22222B).copy(alpha = 0.9f),
          radius = grooveRadius,
          center = center,
          style = Stroke(width = 1.2.dp.toPx())
        )
      }

      // Center Label Outer Ring
      drawCircle(
        color = Color(0xFF383848),
        radius = radius * 0.38f,
        center = center
      )

      // Center Spindle Hole Silver Ring
      drawCircle(
        color = Color(0xFFDDDDDD),
        radius = radius * 0.08f,
        center = center
      )

      // Center Hole
      drawCircle(
        color = Color(0xFF0A0C10),
        radius = radius * 0.05f,
        center = center
      )
    }

    // Vinyl Center Label
    Box(
      modifier = Modifier
        .fillMaxSize(0.34f)
        .clip(CircleShape)
        .background(coverColor)
        .border(1.5.dp, Color.White.copy(alpha = 0.7f), CircleShape)
    ) {
      ArtworkImage(
        imageUrl = artworkUrl,
        contentDescription = "Track cover artwork",
        modifier = Modifier.fillMaxSize()
      )
    }
  }
}

@Composable
fun ArtistAvatarImage(
  avatarUrl: String?,
  artistName: String,
  r2Config: R2ConfigManager?,
  modifier: Modifier = Modifier,
  sizeDp: androidx.compose.ui.unit.Dp = 36.dp
) {
  val defaultZephyrisAvatar = "https://account-images.grstudios.shop/avatars/To3u7iFmjIQ0adPbSrOqHGLDcor1/To3u7iFmjIQ0adPbSrOqHGLDcor1_1792036881456_8hil3.jpg"
  val effectiveUrl = avatarUrl.takeIf { !it.isNullOrBlank() } ?: run {
    if (artistName.equals("Zephyris", true) || artistName.equals("ZPHRIS", true)) {
      defaultZephyrisAvatar
    } else {
      null
    }
  }
  val resolvedUrl = r2Config?.resolveAvatarUrl(effectiveUrl) ?: effectiveUrl
  if (!resolvedUrl.isNullOrBlank()) {
    AsyncImage(
      model = resolvedUrl,
      contentDescription = "$artistName profile picture",
      contentScale = ContentScale.Crop,
      modifier = modifier.size(sizeDp).clip(CircleShape)
    )
  } else {
    Box(
      modifier = modifier.size(sizeDp).clip(CircleShape).background(PurpleHighlight),
      contentAlignment = Alignment.Center
    ) {
      Text(text = artistName.take(1).uppercase(), color = Color.White, fontWeight = FontWeight.Bold, fontSize = (sizeDp.value * 0.42f).sp)
    }
  }
}

// EXPANDED FULLSCREEN PLAYER OVERLAY
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ExpandedPlayerOverlay(
  track: Track,
  mediaController: androidx.media3.session.MediaController?,
  isPlaying: Boolean,
  progress: Float,
  positionMs: Long,
  durationMs: Long,
  volume: Float,
  shuffleEnabled: Boolean,
  musicRepeatMode: com.example.data.MusicRepeatMode,
  isLiked: Boolean,
  r2Config: R2ConfigManager?,
  playerManager: PlayerManager,
  onLikeToggle: () -> Unit,
  onProgressChange: (Float) -> Unit,
  onVolumeChange: (Float) -> Unit,
  onClosePlayer: () -> Unit,
  onCyclePlaybackMode: () -> Unit
) {
  var isVideoFullscreen by rememberSaveable(track.id) { mutableStateOf(false) }
  val activity = LocalActivity.current

  LaunchedEffect(isVideoFullscreen) {
    if (activity != null) {
      activity.requestedOrientation = if (isVideoFullscreen) {
        ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
      } else {
        ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
      }
      val insets = WindowCompat.getInsetsController(activity.window, activity.window.decorView)
      if (isVideoFullscreen) insets.hide(WindowInsetsCompat.Type.systemBars())
      else insets.show(WindowInsetsCompat.Type.systemBars())
    }
  }
  DisposableEffect(activity) {
    onDispose {
      if (activity != null && !activity.isChangingConfigurations) {
        activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        WindowCompat.getInsetsController(activity.window, activity.window.decorView).show(WindowInsetsCompat.Type.systemBars())
      }
    }
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(
        Brush.verticalGradient(
          colors = listOf(DarkNavySurface, BlackBackground)
        )
      )
      .statusBarsPadding()
      .navigationBarsPadding()
      .testTag("expanded_player_overlay")
  ) {
    if (track.isVideo && isVideoFullscreen) {
      Box(Modifier.fillMaxSize().background(Color.Black)) {
        VideoPlayerView(player = mediaController, useController = false, modifier = Modifier.fillMaxSize())
        IconButton(
          onClick = { isVideoFullscreen = false },
          modifier = Modifier.align(Alignment.TopEnd).statusBarsPadding().padding(10.dp)
        ) {
          Icon(Icons.Default.FullscreenExit, contentDescription = "Exit full screen", tint = Color.White)
        }
      }
    } else Column(
      modifier = Modifier
        .fillMaxSize()
        .verticalScroll(rememberScrollState())
        .padding(horizontal = 20.dp, vertical = 16.dp),
      horizontalAlignment = Alignment.CenterHorizontally
    ) {
      // 1. Compact Header
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
      ) {
        // Icon-only Close / Minimize control (NO visible text)
        IconButton(
          onClick = onClosePlayer,
          modifier = Modifier.testTag("close_player_button")
        ) {
          Icon(
            imageVector = Icons.Default.KeyboardArrowDown,
            contentDescription = "Collapse Player",
            tint = Color.White,
            modifier = Modifier.size(32.dp)
          )
        }

      }

      Spacer(modifier = Modifier.height(16.dp))

      // 2. Artwork or Video Display
      Box(
        modifier = Modifier
          .fillMaxWidth()
          .aspectRatio(if (track.isVideo) 16f/9f else 1f),
        contentAlignment = Alignment.Center
      ) {
          if (track.isVideo) {
            Box(
              modifier = Modifier
                .fillMaxSize()
                .clip(RoundedCornerShape(16.dp))
                .background(Color.Black)
                .border(2.dp, Brush.linearGradient(listOf(CyanAccent, MagentaHighlight)), RoundedCornerShape(16.dp)),
              contentAlignment = Alignment.Center
            ) {
              if (playerManager.resolveVideoUrl(track).isBlank()) {
                Text("Video URL is unavailable for this catalog item.", color = TextSecondary)
              } else {
                VideoPlayerView(player = mediaController, useController = false, modifier = Modifier.fillMaxSize())
              }
              IconButton(onClick = { isVideoFullscreen = true }, modifier = Modifier.align(Alignment.TopEnd)) {
                Icon(Icons.Default.Fullscreen, contentDescription = "Enter full screen", tint = Color.White)
              }
            }
          } else {
            ArtworkImage(
              imageUrl = r2Config?.resolveArtworkUrl(track.coverUrl, isAlbumArtwork = false, isVideoArtwork = false),
              contentDescription = "${track.title} cover artwork",
              modifier = Modifier.fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(12.dp))
            )
          }
      }

      // 3. Track Title & Artist
      Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.Start
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically
        ) {
          Row(
            modifier = Modifier.weight(1f),
            verticalAlignment = Alignment.CenterVertically
          ) {
            Column(modifier = Modifier.weight(1f)) {
              Text(
                text = track.title,
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = Color.White,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
              )
              Spacer(modifier = Modifier.height(2.dp))
              Text(
                text = "${track.artist} • ${track.album}",
                style = MaterialTheme.typography.titleMedium,
                color = TextSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
              )
            }
          }

          IconButton(onClick = onLikeToggle) {
            Icon(
              imageVector = if (isLiked) Icons.Default.Favorite else Icons.Default.FavoriteBorder,
              contentDescription = "Like Track",
              tint = if (isLiked) MagentaHighlight else Color.White,
              modifier = Modifier.size(28.dp)
            )
          }
        }
      }

      // 4. Playback Progress Slider (Clean direct progress bar layout with ample vertical padding to prevent timestamp clipping)
      Column(
        modifier = Modifier
          .fillMaxWidth()
          .padding(vertical = 2.dp)
      ) {
        Slider(
          value = progress,
          onValueChange = onProgressChange,
          colors = SliderDefaults.colors(
            thumbColor = CyanAccent,
            activeTrackColor = CyanAccent,
            inactiveTrackColor = BorderDark
          )
        )
        Spacer(modifier = Modifier.height(2.dp))
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 6.dp, vertical = 2.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically
        ) {
          Text(
            text = formatPlaybackTime(positionMs),
            style = MaterialTheme.typography.labelMedium,
            color = TextSecondary
          )
          Text(
            text = formatPlaybackTime(durationMs.takeIf { it > 0L } ?: parseTrackDuration(track.duration)),
            style = MaterialTheme.typography.labelMedium,
            color = TextSecondary
          )
        }
      }

      Spacer(modifier = Modifier.height(8.dp))

      // 5. Main Playback Controls
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
        verticalAlignment = Alignment.CenterVertically
      ) {
        IconButton(
          onClick = { playerManager.toggleShuffle() },
          enabled = !track.isVideo
        ) {
          Icon(
            imageVector = Icons.Default.Shuffle,
            contentDescription = "Shuffle",
            tint = if (shuffleEnabled && !track.isVideo) CyanAccent else TextSecondary,
            modifier = Modifier.size(24.dp)
          )
        }

        IconButton(
          onClick = { playerManager.playPrevTrack() },
          modifier = Modifier.size(48.dp)
        ) {
          Icon(
            imageVector = Icons.Default.SkipPrevious,
            contentDescription = "Previous Track",
            tint = Color.White,
            modifier = Modifier.size(32.dp)
          )
        }

        IconButton(
          onClick = { playerManager.togglePlayPause() },
          modifier = Modifier
            .size(60.dp)
            .clip(CircleShape)
            .background(CyanAccent)
            .testTag("expanded_play_pause_button")
        ) {
          Icon(
            imageVector = if (isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
            contentDescription = if (isPlaying) "Pause" else "Play",
            tint = Color.Black,
            modifier = Modifier.size(36.dp)
          )
        }

        IconButton(
          onClick = { playerManager.playNextTrack() },
          modifier = Modifier.size(48.dp)
        ) {
          Icon(
            imageVector = Icons.Default.SkipNext,
            contentDescription = "Next Track",
            tint = Color.White,
            modifier = Modifier.size(32.dp)
          )
        }

        val repeatIcon = when (musicRepeatMode) {
          com.example.data.MusicRepeatMode.ONE -> Icons.Default.RepeatOne
          else -> Icons.Default.Repeat
        }
        val repeatTint = if (musicRepeatMode != com.example.data.MusicRepeatMode.OFF && !track.isVideo) CyanAccent else TextSecondary
        IconButton(
          onClick = { playerManager.cycleRepeatMode() },
          enabled = !track.isVideo
        ) {
          Icon(
            imageVector = repeatIcon,
            contentDescription = "Repeat Mode",
            tint = repeatTint,
            modifier = Modifier.size(24.dp)
          )
        }
      }

    }
  }
}

// ALBUM AND PLAYLIST DETAIL SHEET
@Composable
fun AlbumPlaylistDetailSheet(
  title:String,subtitle:String,description:String?=null,coverUrl:String?,coverColor:Color,isAlbum:Boolean=true,
  tracks:List<Track>,currentTrackId:String,isPlaying:Boolean,r2Config:R2ConfigManager?,playerManager:PlayerManager,
  onDismiss:()->Unit,onPlaybackStarted:()->Unit={}
) {
 Surface(Modifier.fillMaxSize(),color=BlackBackground) {
  LazyColumn(Modifier.fillMaxSize(),contentPadding=PaddingValues(horizontal=20.dp,vertical=8.dp)) {
   item {
    Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
     IconButton(onClick=onDismiss){Icon(Icons.Default.ArrowBack,"Back",tint=Color.White)}
     Text(if(isAlbum)"Album"else"Playlist",color=Color.White,style=MaterialTheme.typography.titleLarge)
    }
    Column(Modifier.fillMaxWidth().padding(vertical=14.dp),horizontalAlignment=Alignment.CenterHorizontally) {
     BoxWithConstraints(Modifier.fillMaxWidth().height(230.dp),contentAlignment=Alignment.Center) {
      val coverSize=(maxWidth/1.4f).coerceAtMost(230.dp)
      val reveal by animateFloatAsState(if(isPlaying&&tracks.any{it.id==currentTrackId}) .4f else .35f,label="album_record_reveal")
      Box(Modifier.width(coverSize*1.4f).height(coverSize)) {
       if(isAlbum)SpinningVinylRecord(isPlaying=isPlaying&&tracks.any{it.id==currentTrackId},coverColor=coverColor,artworkUrl=r2Config?.resolveArtworkUrl(coverUrl,isAlbumArtwork=true,isVideoArtwork=false),modifier=Modifier.size(coverSize).offset(x=coverSize*reveal))
       ArtworkImage(imageUrl=r2Config?.resolveArtworkUrl(coverUrl,isAlbumArtwork=isAlbum,isVideoArtwork=false),contentDescription="$title cover",isAlbumArtwork=isAlbum,modifier=Modifier.size(coverSize).clip(RoundedCornerShape(10.dp)))
      }
     }
     Text(title,color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.headlineSmall,textAlign=TextAlign.Center,modifier=Modifier.padding(top=18.dp))
     Text("${if(isAlbum)"Album"else"Playlist"} · ${tracks.size} tracks",color=TextSecondary,modifier=Modifier.padding(top=6.dp))
     Text(subtitle,color=TextSecondary,maxLines=2,textAlign=TextAlign.Center,modifier=Modifier.padding(top=6.dp))
     if(!description.isNullOrBlank())Text(description,color=TextSecondary,maxLines=3,overflow=TextOverflow.Ellipsis,modifier=Modifier.padding(top=8.dp))
    }
    Row(Modifier.fillMaxWidth().padding(bottom=16.dp),horizontalArrangement=Arrangement.End,verticalAlignment=Alignment.CenterVertically) {
     IconButton(onClick={if(tracks.isNotEmpty()){playerManager.setQueueAndPlay(tracks.shuffled(),0);onPlaybackStarted()}}){Icon(Icons.Default.Shuffle,"Shuffle",tint=Color.White)}
     IconButton(onClick={if(tracks.isNotEmpty()){if(tracks.any{it.id==currentTrackId})playerManager.togglePlayPause()else playerManager.setQueueAndPlay(tracks,0);onPlaybackStarted()}},modifier=Modifier.size(60.dp).background(Color.White,CircleShape)) {
      Icon(if(isPlaying&&tracks.any{it.id==currentTrackId})Icons.Default.Pause else Icons.Default.PlayArrow,"Play or pause collection",tint=Color.Black,modifier=Modifier.size(36.dp))
     }
    }
   }
   itemsIndexed(tracks,key={index,track->"${track.id}-$index"}){index,track->
    val current=track.id==currentTrackId
    Row(Modifier.fillMaxWidth().clickable{if(current)playerManager.togglePlayPause()else playerManager.setQueueAndPlay(tracks,index);onPlaybackStarted()}.padding(vertical=10.dp),verticalAlignment=Alignment.CenterVertically) {
     ArtworkImage(imageUrl=r2Config?.resolveArtworkUrl(track.coverUrl?:coverUrl,isAlbumArtwork=isAlbum,isVideoArtwork=false),contentDescription="${track.title} cover",modifier=Modifier.size(56.dp).clip(RoundedCornerShape(6.dp)))
     Column(Modifier.weight(1f).padding(horizontal=12.dp)) {
      Text(track.title,color=Color.White,fontWeight=FontWeight.SemiBold,maxLines=2,overflow=TextOverflow.Ellipsis)
      Text(track.artist,color=TextSecondary,maxLines=1,overflow=TextOverflow.Ellipsis,style=MaterialTheme.typography.bodySmall)
      if(current)Text(if(isPlaying)"Now playing"else"Paused",color=CyanAccent,style=MaterialTheme.typography.labelSmall)
     }
     if(!current)Text(track.duration,color=TextSecondary,style=MaterialTheme.typography.labelSmall)
     else Icon(if(isPlaying)Icons.Default.VolumeUp else Icons.Default.Pause,"Current track",tint=CyanAccent)
    }
   }
  }
 }
}


private fun formatPlaybackTime(milliseconds: Long): String {
  val seconds = (milliseconds.coerceAtLeast(0L) / 1000L)
  return "${seconds / 60}:${(seconds % 60).toString().padStart(2, '0')}"
}

private fun parseTrackDuration(duration: String): Long {
  val parts = duration.split(":")
  val seconds = when (parts.size) {
    2 -> (parts[0].toLongOrNull() ?: 0L) * 60 + (parts[1].toLongOrNull() ?: 0L)
    3 -> (parts[0].toLongOrNull() ?: 0L) * 3600 + (parts[1].toLongOrNull() ?: 0L) * 60 + (parts[2].toLongOrNull() ?: 0L)
    else -> 0L
  }
  return seconds * 1000L
}

// 1. HOME SCREEN
@Composable
fun HomeScreen(
  viewModel: GrStudiosMusicViewModel = viewModel(),
  r2Config: R2ConfigManager? = null,
  onTrackSelect: (Track) -> Unit,
  onAlbumSelect: ((Album, List<Track>) -> Unit)? = null,
  onPlayPauseToggle: (() -> Unit)? = null,
  currentTrackId: String,
  isPlaying: Boolean
) {
  val catalogState by viewModel.catalogState.collectAsStateWithLifecycle()
  var albumFeedbackMessage by remember { mutableStateOf<String?>(null) }

  when (val state = catalogState) {
    is ResultState.Loading -> {
      Box(
        modifier = Modifier.fillMaxSize(),
        contentAlignment = Alignment.Center
      ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
          CircularProgressIndicator(color = CyanAccent)
          Spacer(modifier = Modifier.height(12.dp))
          Text("Connecting to GR Studios Backend...", color = TextSecondary)
        }
      }
    }
    is ResultState.Error -> {
      Box(
        modifier = Modifier
          .fillMaxSize()
          .padding(24.dp),
        contentAlignment = Alignment.Center
      ) {
        Card(colors = CardDefaults.cardColors(containerColor = CardNavyBackground)) {
          Column(
            modifier = Modifier.padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
          ) {
            Icon(Icons.Default.CloudOff, contentDescription = null, tint = MagentaHighlight, modifier = Modifier.size(40.dp))
            Spacer(modifier = Modifier.height(12.dp))
            Text("Backend Connection Notice", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = Color.White)
            Spacer(modifier = Modifier.height(6.dp))
            Text(state.message, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
            Spacer(modifier = Modifier.height(16.dp))
            Button(
              onClick = { viewModel.loadCatalog() },
              colors = ButtonDefaults.buttonColors(containerColor = CyanAccent, contentColor = Color.Black)
            ) {
              Text("Retry Connection")
            }
          }
        }
      }
    }
    is ResultState.Empty -> {
      Box(
        modifier = Modifier.fillMaxSize(),
        contentAlignment = Alignment.Center
      ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
          Icon(Icons.Default.MusicNote, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(48.dp))
          Spacer(modifier = Modifier.height(12.dp))
          Text("No music tracks found in GR Studios catalog.", color = Color.White, fontWeight = FontWeight.Bold)
          Spacer(modifier = Modifier.height(8.dp))
          OutlinedButton(onClick = { viewModel.loadCatalog() }) {
            Text("Refresh Catalog", color = CyanAccent)
          }
        }
      }
    }
    is ResultState.Success -> {
      val (tracks, albums) = state.data
      val displayTracks = tracks

      LazyColumn(
        modifier = Modifier
          .fillMaxSize()
          .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp)
      ) {

        if (albums.isNotEmpty()) {
          item {
            Column {
               Text(
                text = "Live Albums & Releases",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
                color = Color.White
              )
              Spacer(modifier = Modifier.height(8.dp))

              albumFeedbackMessage?.let { msg ->
                Surface(
                  color = CardNavyBackground,
                  shape = RoundedCornerShape(8.dp),
                  border = BorderStroke(1.dp, MagentaHighlight),
                  modifier = Modifier.fillMaxWidth().padding(bottom = 10.dp)
                ) {
                  Row(
                    modifier = Modifier.padding(10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                  ) {
                    Text(msg, style = MaterialTheme.typography.bodySmall, color = Color.White)
                    IconButton(onClick = { albumFeedbackMessage = null }, modifier = Modifier.size(20.dp)) {
                      Icon(Icons.Default.Close, contentDescription = "Dismiss", tint = Color.White)
                    }
                  }
                }
              }

              LazyRow(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                items(albums) { album ->
                  val albumTracks = if (album.tracks.isNotEmpty()) {
                    album.tracks
                  } else {
                    displayTracks.filter { it.album.equals(album.title, ignoreCase = true) }
                      .sortedWith(compareBy({ if (it.trackNumber > 0) it.trackNumber else Int.MAX_VALUE }, { it.title }))
                  }
                  val hasTracks = albumTracks.isNotEmpty()
                  val isAlbumActive = currentTrackId.isNotBlank() && albumTracks.any { it.id == currentTrackId }
                  val isAlbumPlaying = isAlbumActive && isPlaying

                  Card(
                    modifier = Modifier
                      .width(160.dp)
                      .clip(RoundedCornerShape(12.dp))
                      .clickable(enabled = hasTracks) {
                        if (!hasTracks) {
                          albumFeedbackMessage = "Album '${album.title}' has no playable tracks in catalog."
                        } else {
                          onAlbumSelect?.invoke(album, albumTracks)
                        }
                      }
                      .testTag("album_card_${album.id}"),
                    colors = CardDefaults.cardColors(containerColor = CardNavyBackground),
                    shape = RoundedCornerShape(12.dp)
                  ) {
                    Column(modifier = Modifier.padding(10.dp)) {
                      Box(
                        modifier = Modifier
                          .size(140.dp)
                          .clip(RoundedCornerShape(8.dp))
                          .background(album.coverColor)
                      ) {
                        ArtworkImage(
                          imageUrl = r2Config?.resolveArtworkUrl(album.coverUrl, isAlbumArtwork = true),
                          contentDescription = "${album.title} album artwork",
                          modifier = Modifier.fillMaxSize()
                        )
                      }

                      Spacer(modifier = Modifier.height(8.dp))

                      Text(
                        text = album.title,
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                      )
                      Text(
                        text = "${album.artist} • ${album.year}",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                      )

                      Spacer(modifier = Modifier.height(8.dp))

                      Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                      ) {
                        Box(
                          contentAlignment = Alignment.Center,
                          modifier = Modifier
                            .width(100.dp)
                            .height(28.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(
                                if (isAlbumActive) MagentaHighlight else if (hasTracks) CyanAccent else Color.Gray.copy(alpha = 0.5f)
                            )
                            .clickable(enabled = hasTracks) {
                              if (!hasTracks) {
                                albumFeedbackMessage = "Album '${album.title}' has no playable tracks in catalog."
                              } else if (isAlbumActive) {
                                onPlayPauseToggle?.invoke()
                              } else {
                                onAlbumSelect?.invoke(album, albumTracks)
                              }
                            }
                            .testTag("play_album_button_${album.id}")
                        ) {
                          Icon(
                            imageVector = if (isAlbumPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                            contentDescription = "Play/Pause",
                            tint = if (hasTracks) Color.Black else Color.White,
                            modifier = Modifier.size(16.dp)
                          )
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }

        item {
          Text(
            text = "Live Catalog Tracks (${displayTracks.size})",
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.Bold,
            color = Color.White
          )
        }

        items(displayTracks) { track ->
          val isSelected = track.id == currentTrackId
          Surface(
            modifier = Modifier
              .fillMaxWidth()
              .clip(RoundedCornerShape(10.dp))
              .clickable { onTrackSelect(track) },
            color = if (isSelected) CardNavyBackground else DarkNavySurface
          ) {
            Row(
              modifier = Modifier.padding(12.dp),
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.SpaceBetween
            ) {
              Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                  modifier = Modifier
                    .size(42.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(track.coverColor)
                ) {
                  ArtworkImage(
                    imageUrl = r2Config?.resolveArtworkUrl(track.coverUrl, isAlbumArtwork = false),
                    contentDescription = "${track.title} cover artwork",
                    modifier = Modifier.fillMaxSize()
                  )
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                  Text(
                    text = track.title,
                    style = MaterialTheme.typography.bodyLarge,
                    fontWeight = FontWeight.Bold,
                    color = if (isSelected) CyanAccent else Color.White
                  )
                  Text(
                    text = "${track.artist} • ${track.album}",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary
                  )
                }
              }

              IconButton(onClick = { onTrackSelect(track) }) {
                Icon(
                  imageVector = if (isSelected && isPlaying) Icons.Default.PauseCircle else Icons.Default.PlayCircle,
                  contentDescription = "Play",
                  tint = if (isSelected) CyanAccent else TextSecondary
                )
              }
            }
          }
        }
      }
    }
  }
}

// 2. FEED SCREEN
@Composable
fun FeedScreen(
  firebaseManager: FirebaseManager? = null,
  r2Config: R2ConfigManager? = null,
  onTrackSelect: (Track) -> Unit
) {
  val context = LocalContext.current
  val user = firebaseManager?.getCurrentUser()
  val db = firebaseManager?.db ?: com.example.data.FirebaseManager.getFirestoreDb(context)

  com.example.ui.SocialFeedScreen(
    user = user,
    db = db,
    firebaseManager = firebaseManager,
    r2Config = r2Config,
    onTrackSelect = onTrackSelect
  )
}

// 3. VIDEOS SCREEN
@Composable
fun VideosScreen(
  viewModel: GrStudiosMusicViewModel = viewModel(),
  r2Config: R2ConfigManager? = null,
  onVideoSelect: (Track) -> Unit,
  currentVideoId: String,
  isPlaying: Boolean
) {
  val videoState by viewModel.videoState.collectAsStateWithLifecycle()

  LazyColumn(
    modifier = Modifier
      .fillMaxSize()
      .padding(16.dp),
    verticalArrangement = Arrangement.spacedBy(16.dp)
  ) {
    item {
      Text(
        text = "",
        style = MaterialTheme.typography.titleLarge,
        fontWeight = FontWeight.Bold,
        color = Color.White
      )
      Spacer(modifier = Modifier.height(2.dp))
      Text(
        text = "Stream studio sessions and music video releases",
        style = MaterialTheme.typography.bodySmall,
        color = TextSecondary
      )
    }

    when (val state = videoState) {
      is ResultState.Loading -> item {
        Box(Modifier.fillMaxWidth().padding(28.dp), contentAlignment = Alignment.Center) {
          CircularProgressIndicator(color = CyanAccent)
        }
      }
      is ResultState.Error -> item {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
          Text("Videos are unavailable: ${state.message}", color = TextSecondary)
          OutlinedButton(onClick = { viewModel.loadVideos() }) {
            Text("Retry video catalog", color = CyanAccent)
          }
        }
      }
      is ResultState.Empty -> item {
        Text("No videos are available in the catalog.", color = TextSecondary)
      }
      is ResultState.Success -> {
        val videos = state.data
        if (videos.isEmpty()) item {
          Text("No videos are available in the catalog.", color = TextSecondary)
        } else items(videos) { video ->
      val isSelected = video.id == currentVideoId
      Card(
        modifier = Modifier
          .fillMaxWidth()
          .clip(RoundedCornerShape(12.dp))
          .clickable { onVideoSelect(video) },
        colors = CardDefaults.cardColors(containerColor = CardNavyBackground)
      ) {
        Column(modifier = Modifier.padding(12.dp)) {
          Box(
            modifier = Modifier
              .fillMaxWidth()
              .height(160.dp)
              .clip(RoundedCornerShape(8.dp))
              .background(video.coverColor)
          ) {
            ArtworkImage(
              imageUrl = r2Config?.resolveArtworkUrl(video.coverUrl, isAlbumArtwork = false, isVideoArtwork = true),
              contentDescription = "${video.title} artwork",
              modifier = Modifier.fillMaxSize()
            )

            Surface(
              modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(8.dp),
              color = Color.Black.copy(alpha = 0.75f),
              shape = RoundedCornerShape(4.dp)
            ) {
              Text(
                text = video.duration,
                style = MaterialTheme.typography.labelSmall,
                color = Color.White,
                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
              )
            }
          }

          Spacer(modifier = Modifier.height(10.dp))

          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
          ) {
            Row(
              modifier = Modifier.weight(1f),
              verticalAlignment = Alignment.CenterVertically
            ) {
              ArtistAvatarImage(
                avatarUrl = video.artistAvatarUrl,
                artistName = video.artist,
                r2Config = r2Config,
                sizeDp = 38.dp
              )
              Spacer(modifier = Modifier.width(10.dp))
              Column(modifier = Modifier.weight(1f)) {
                Text(
                  text = video.title,
                  style = MaterialTheme.typography.bodyLarge,
                  fontWeight = FontWeight.Bold,
                  color = if (isSelected) CyanAccent else Color.White,
                  maxLines = 1,
                  overflow = TextOverflow.Ellipsis
                )
                Text(
                  text = "${video.artist} • ${video.album}",
                  style = MaterialTheme.typography.bodySmall,
                  color = TextSecondary,
                  maxLines = 1,
                  overflow = TextOverflow.Ellipsis
                )
              }
            }

            IconButton(onClick = { onVideoSelect(video) }) {
              Icon(
                imageVector = if (isSelected && isPlaying) Icons.Default.PauseCircle else Icons.Default.PlayCircle,
                contentDescription = "Play Video",
                tint = CyanAccent,
                modifier = Modifier.size(36.dp)
              )
            }
          }
        }
      }
    }
      }
    }
  }
}

// 4. SEARCH OVERLAY / SCREEN
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SearchScreen(
  viewModel: GrStudiosMusicViewModel = viewModel(),
  r2Config: R2ConfigManager? = null,
  onTrackSelect: (Track) -> Unit,
  onBackClick: (() -> Unit)? = null
) {
  var searchQuery by remember { mutableStateOf("") }
  var selectedGenre by remember { mutableStateOf("All") }
  val genres = listOf("All", "Cyberpunk", "Synthwave", "Ambient", "EDM", "Lo-Fi")

  val searchState by viewModel.searchState.collectAsStateWithLifecycle()

  LaunchedEffect(searchQuery, selectedGenre) {
    viewModel.performSearch(searchQuery, selectedGenre)
  }

  LazyColumn(
    modifier = Modifier
      .fillMaxSize()
      .padding(16.dp),
    verticalArrangement = Arrangement.spacedBy(16.dp)
  ) {
    item {
      Row(verticalAlignment = Alignment.CenterVertically) {
        if (onBackClick != null) {
          IconButton(onClick = onBackClick) {
            Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = Color.White)
          }
          Spacer(modifier = Modifier.width(8.dp))
        }
        Text(
          text = "Search & Discovery",
          style = MaterialTheme.typography.titleLarge,
          fontWeight = FontWeight.Bold,
          color = Color.White
        )
      }
    }

    item {
      OutlinedTextField(
        value = searchQuery,
        onValueChange = { searchQuery = it },
        placeholder = { Text("Search live catalog tracks, artists, genres...", color = TextSecondary) },
        leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = CyanAccent) },
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        colors = OutlinedTextFieldDefaults.colors(
          focusedContainerColor = DarkNavySurface,
          unfocusedContainerColor = DarkNavySurface,
          focusedBorderColor = CyanAccent,
          unfocusedBorderColor = BorderDark
        )
      )
    }

    item {
      LazyRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        contentPadding = PaddingValues(horizontal = 2.dp)
      ) {
        items(genres) { genre ->
          val isSelected = selectedGenre == genre
          val genreIcon = when (genre) {
            "All" -> Icons.Default.GridView
            "Cyberpunk" -> Icons.Default.Memory
            "Synthwave" -> Icons.Default.GraphicEq
            "Ambient" -> Icons.Default.Cloud
            "EDM" -> Icons.Default.Equalizer
            "Lo-Fi" -> Icons.Default.Album
            else -> Icons.Default.MusicNote
          }
          FilterChip(
            selected = isSelected,
            onClick = { selectedGenre = genre },
            label = {
              Icon(
                imageVector = genreIcon,
                contentDescription = "Genre: $genre",
                tint = if (isSelected) Color.Black else Color.White,
                modifier = Modifier.size(20.dp)
              )
            },
            colors = FilterChipDefaults.filterChipColors(
              selectedContainerColor = CyanAccent,
              containerColor = DarkNavySurface
            ),
            border = FilterChipDefaults.filterChipBorder(
              enabled = true,
              selected = isSelected,
              borderColor = BorderDark,
              selectedBorderColor = CyanAccent
            ),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.testTag("genre_filter_$genre")
          )
        }
      }
    }

    when (val state = searchState) {
      is ResultState.Loading -> {
        item {
          Box(modifier = Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(color = CyanAccent)
          }
        }
      }
      is ResultState.Empty -> {
        item {
          Box(modifier = Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
            Text("Enter a search query or filter to discover GR Studios tracks.", color = TextSecondary)
          }
        }
      }
      is ResultState.Error -> {
        item {
          Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
            Text(state.message, color = MagentaHighlight, style = MaterialTheme.typography.bodySmall)
          }
        }
      }
      is ResultState.Success -> {
        items(state.data) { track ->
          Surface(
            modifier = Modifier
              .fillMaxWidth()
              .clip(RoundedCornerShape(10.dp))
              .clickable { onTrackSelect(track) },
            color = CardNavyBackground
          ) {
            Row(
              modifier = Modifier.padding(12.dp),
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.SpaceBetween
            ) {
              Row(verticalAlignment = Alignment.CenterVertically) {
                Box(modifier = Modifier.size(40.dp).clip(RoundedCornerShape(6.dp)).background(track.coverColor)) {
                  ArtworkImage(
                    imageUrl = r2Config?.resolveArtworkUrl(track.coverUrl, isAlbumArtwork = false),
                    contentDescription = "${track.title} cover artwork",
                    modifier = Modifier.fillMaxSize()
                  )
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                  Text(text = track.title, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Bold, color = Color.White)
                  Text(text = "${track.artist} • ${track.genre}", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                }
              }
              Icon(Icons.Default.PlayCircle, contentDescription = "Play", tint = CyanAccent)
            }
          }
        }
      }
    }
  }
}

// 5. LIBRARY SCREEN
@Composable
fun LibraryScreen(
  firebaseManager: FirebaseManager?,
  catalogViewModel: GrStudiosMusicViewModel?,
  r2Config: R2ConfigManager? = null,
  onPlayTrack: (Track) -> Unit
) {
  val context = LocalContext.current
  val user = firebaseManager?.getCurrentUser()
  val db = firebaseManager?.db
  
  var savedTracks by remember(user?.uid) { mutableStateOf<List<Track>>(emptyList()) }
  var loading by remember { mutableStateOf(true) }

  val catalogState = catalogViewModel?.catalogState?.collectAsStateWithLifecycle()?.value ?: ResultState.Empty
  val catalogTracks = when (val s = catalogState) {
    is ResultState.Success -> s.data.first
    else -> emptyList()
  }

  DisposableEffect(user?.uid, db) {
    savedTracks = emptyList()
    if (user == null || db == null) {
      loading = false
      onDispose {}
    } else {
      val reg = db.collection("users").document(user.uid).collection("library")
        .addSnapshotListener { snapshot, _ ->
          loading = false
          if (snapshot != null) {
            val list = snapshot.documents.mapNotNull { doc ->
              val data = doc.data ?: return@mapNotNull null
              val trackId = doc.id
              val matched = catalogTracks.find { it.id == trackId }
              matched ?: Track(
                id = trackId,
                title = data["title"] as? String ?: "Untitled",
                artist = data["artist"] as? String ?: "GR Studios",
                album = data["album"] as? String ?: "Studio Master",
                duration = data["duration"] as? String ?: "3:30",
                audioUrl = data["audioUrl"] as? String ?: "",
                coverUrl = (data["coverUrl"] as? String ?: data["imageUrl"] as? String ?: data["coverArtwork"] as? String)?.takeIf { it.isNotBlank() },
                genre = data["genre"] as? String ?: "Electronic",
                coverColor = CyanAccent
              )
            }
            savedTracks = list
          }
        }
      onDispose { reg.remove() }
    }
  }

  LazyColumn(
    modifier = Modifier
      .fillMaxSize()
      .padding(16.dp),
    verticalArrangement = Arrangement.spacedBy(16.dp)
  ) {
    item {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
      ) {
        Text(
          text = "",
          style = MaterialTheme.typography.titleLarge,
          fontWeight = FontWeight.Bold,
          color = Color.White
        )
      }
    }

    item {
      Text(
        text = "Saved Tracks & Library (${savedTracks.size})",
        style = MaterialTheme.typography.titleMedium,
        fontWeight = FontWeight.Bold,
        color = Color.White
      )
    }

    if (savedTracks.isEmpty()) {
      item {
        Card(
          colors = CardDefaults.cardColors(containerColor = CardNavyBackground.copy(alpha = 0.5f)),
          shape = RoundedCornerShape(10.dp),
          modifier = Modifier.fillMaxWidth()
        ) {
          Column(
            modifier = Modifier.padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp)
          ) {
            Icon(Icons.Default.LibraryMusic, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(32.dp))
            Text(
              text = if (user == null) "Sign in to view and synchronize your GR Studios Music library." else "Your saved tracks from the website and app will appear here.",
              style = MaterialTheme.typography.bodyMedium,
              color = TextSecondary,
              fontWeight = FontWeight.Medium
            )
          }
        }
      }
    } else {
      items(savedTracks) { track ->
        Card(
          colors = CardDefaults.cardColors(containerColor = CardNavyBackground),
          shape = RoundedCornerShape(8.dp),
          modifier = Modifier
            .fillMaxWidth()
            .clickable { onPlayTrack(track) }
        ) {
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .padding(10.dp),
            verticalAlignment = Alignment.CenterVertically
          ) {
            ArtworkImage(
              imageUrl = track.coverUrl,
              contentDescription = track.title,
              r2Config = r2Config,
              isVideoArtwork = track.isVideo,
              modifier = Modifier
                .size(44.dp)
                .clip(RoundedCornerShape(6.dp))
            )
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
              Text(
                track.title,
                color = Color.White,
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
              )
              Text(
                "${track.artist} • ${track.album}",
                color = TextSecondary,
                fontSize = 11.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
              )
            }
            IconButton(
              onClick = { onPlayTrack(track) },
              modifier = Modifier
                .size(34.dp)
                .clip(CircleShape)
                .background(CyanAccent)
            ) {
              Icon(Icons.Default.PlayArrow, contentDescription = "Play", tint = Color.Black, modifier = Modifier.size(18.dp))
            }
          }
        }
      }
    }
  }
}

// MESSAGES SHEET
@Composable
fun MessagesSheetContent(
  firebaseManager: FirebaseManager?,
  onDismiss: () -> Unit
) {
  val user = firebaseManager?.getCurrentUser()
  val db = firebaseManager?.db
  
  var currentConversationId by remember { mutableStateOf<String?>(null) }
  var currentParticipantName by remember { mutableStateOf<String?>(null) }
  BackHandler(currentConversationId!=null){currentConversationId=null}


  if (user == null || db == null) {
    Box(modifier = Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
      Text("Sign in to view messages.", color = TextSecondary)
    }
    return
  }

  if (currentConversationId == null) {
    ConversationInboxScreen(
      user = user,
      db = db,
      onOpenConversation = { id, name ->
        currentConversationId = id
        currentParticipantName = name
      },
      onDismiss = onDismiss
    )
  } else {
    ChatScreen(
      user = user,
      db = db,
      conversationId = currentConversationId!!,
      participantName = currentParticipantName ?: "Chat",
      onBack = { currentConversationId = null }
    )
  }
}

@Composable
fun SupportSheetContent(
  firebaseManager: FirebaseManager?,
  onDismiss: () -> Unit
) {
  val user = firebaseManager?.getCurrentUser()
  val db = firebaseManager?.db
  
  var currentTicketId by remember { mutableStateOf<String?>(null) }

  if (user == null || db == null) {
    Box(modifier = Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
      Text("Sign in to view support.", color = TextSecondary)
    }
    return
  }

  if (currentTicketId == null) {
    SupportInboxScreen(
      user = user,
      db = db,
      firebaseManager = firebaseManager,
      onOpenTicket = { currentTicketId = it },
      onDismiss = onDismiss
    )
  } else {
    SupportChatScreen(
      user = user,
      db = db,
      ticketId = currentTicketId!!,
      onBack = { currentTicketId = null }
    )
  }
}


@Composable
fun ConversationInboxScreen(
  user: com.google.firebase.auth.FirebaseUser,
  db: com.google.firebase.firestore.FirebaseFirestore,
  onOpenConversation: (String, String) -> Unit,
  onDismiss: () -> Unit
) {
  val conversationScope=rememberCoroutineScope()
  var conversations by remember(user.uid) { mutableStateOf<List<Map<String, Any>>>(emptyList()) }
  var people by remember { mutableStateOf<List<Map<String, Any>>>(emptyList()) }
  var selectedTab by remember { mutableStateOf(false) }
  var searchText by remember { mutableStateOf("") }
  var loadError by remember { mutableStateOf<String?>(null) }
  var isLoadingPeople by remember { mutableStateOf(true) }
  val zephyrisUid = "To3u7iFmjIQ0adPbSrOqHGLDcor1"
  val zephyrisAvatar = "https://account-images.grstudios.shop/avatars/To3u7iFmjIQ0adPbSrOqHGLDcor1/To3u7iFmjIQ0adPbSrOqHGLDcor1_1792036881456_8hil3.jpg"

  DisposableEffect(user.uid) {
    val conversationReg = db.collection("direct_conversations")
      .whereArrayContains("participants", user.uid)
      .addSnapshotListener { snapshot, error ->
        if (error != null) {
          loadError = "Messages could not load: ${error.localizedMessage ?: "Check your connection and try again."}"
          return@addSnapshotListener
        }
        if (snapshot != null) {
          conversations = snapshot.documents.mapNotNull { doc ->
            val participants = doc.get("participants") as? List<*> ?: return@mapNotNull null
            val otherUid = participants.filterIsInstance<String>().firstOrNull { it != user.uid } ?: return@mapNotNull null
            val names = doc.get("participantNames") as? Map<*, *>
            mapOf(
              "id" to doc.id,
              "latestMessage" to (doc.getString("lastMessage") ?: ""),
              "timestamp" to (doc.get("updatedAt") as? com.google.firebase.Timestamp ?: com.google.firebase.Timestamp.now()),
              "participantName" to (names?.get(otherUid) as? String ?: "GR Studios Member"),
              "participantUid" to otherUid
            )
          }.sortedByDescending { (it["timestamp"] as? com.google.firebase.Timestamp)?.toDate()?.time ?: 0L }
          loadError = null
        }
      }
    val peopleReg = db.collection("public_profiles")
      .addSnapshotListener { snapshot, error ->
        isLoadingPeople = false
        if (error != null) {
          loadError = "Member list could not load: ${error.localizedMessage ?: "Check your connection and try again."}"
          return@addSnapshotListener
        }
        if (snapshot != null) {
          people = snapshot.documents.mapNotNull { doc ->
            if (doc.id == user.uid) return@mapNotNull null
            mapOf(
              "uid" to doc.id,
              "displayName" to (doc.getString("displayName")?.takeIf { it.isNotBlank() } ?: "GR Studios Member"),
              "username" to (doc.getString("username") ?: ""),
              "photoURL" to (doc.getString("photoURL") ?: "")
            )
          }.sortedBy { it["displayName"].toString().lowercase() }
          loadError = null
        }
      }
    onDispose {
      conversationReg.remove()
      peopleReg.remove()
    }
  }

  Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 16.dp)) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
      Column {
        Text("Direct Messages", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = Color.White)
        Text("Private conversations between members", color = TextSecondary, style = MaterialTheme.typography.bodySmall)
      }
      IconButton(onClick = onDismiss) { Icon(Icons.Default.Close, contentDescription = "Close", tint = Color.White) }
    }

    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
      FilterChip(selected = !selectedTab, onClick = { selectedTab = false }, label = { Text("Chats") })
      FilterChip(selected = selectedTab, onClick = { selectedTab = true }, label = { Text("Find people") })
    }
    loadError?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(vertical = 8.dp)) }

    if (selectedTab) {
      OutlinedTextField(
        value = searchText,
        onValueChange = { searchText = it },
        modifier = Modifier.fillMaxWidth(),
        singleLine = true,
        label = { Text("Search members") }
      )
      val directoryPeople = people.map { person ->
        if (person["uid"] == zephyrisUid) person + ("searchTerms" to listOf("Zephyris", "ZPHRIS")) else person
      }.let { loadedPeople ->
        if (user.uid != zephyrisUid && loadedPeople.none { it["uid"] == zephyrisUid }) {
          loadedPeople + mapOf(
            "uid" to zephyrisUid,
            "displayName" to "Zephyris",
            "username" to "ZPHRIS",
            "photoURL" to zephyrisAvatar,
            "searchTerms" to listOf("Zephyris", "ZPHRIS")
          )
        } else loadedPeople
      }
      val filteredPeople = directoryPeople.filter {
        val query = searchText.trim().removePrefix("@").lowercase()
        query.isBlank() || it["displayName"].toString().lowercase().contains(query) ||
          it["username"].toString().lowercase().contains(query) ||
          (it["searchTerms"] as? List<*>)?.any { term -> term.toString().lowercase().contains(query) } == true
      }
      if (isLoadingPeople) {
        CircularProgressIndicator(color = CyanAccent, modifier = Modifier.align(Alignment.CenterHorizontally).padding(16.dp))
      } else if (filteredPeople.isEmpty()) {
        Text("No members found yet. Members appear here after they open the app.", color = TextSecondary, modifier = Modifier.padding(16.dp))
      } else {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          items(filteredPeople, key = { it["uid"].toString() }) { person ->
            val personUid = person["uid"].toString()
            Row(
              modifier = Modifier.fillMaxWidth().clickable {
                conversationScope.launch {
                  try{val response=com.example.network.MemberApi.request(user,"conversations",org.json.JSONObject().put("targetUid",personUid));onOpenConversation(response.getString("conversationId"),person["displayName"].toString())}
                  catch(e:Exception){loadError=e.localizedMessage}
                }
              },
              verticalAlignment = Alignment.CenterVertically
            ) {
              val photo = person["photoURL"].toString()
              if (photo.isNotBlank()) {
                coil.compose.AsyncImage(model = photo, contentDescription = null, modifier = Modifier.size(44.dp).clip(CircleShape))
              } else {
                Box(Modifier.size(44.dp).clip(CircleShape).background(PurpleHighlight), contentAlignment = Alignment.Center) {
                  Text(person["displayName"].toString().take(1).uppercase(), color = Color.White, fontWeight = FontWeight.Bold)
                }
              }
              Column(Modifier.weight(1f).padding(start = 12.dp)) {
                Text(person["displayName"].toString(), color = Color.White, fontWeight = FontWeight.SemiBold)
                val username = person["username"].toString()
                if (username.isNotBlank()) Text(formatUserTag(username), color = TextSecondary, style = MaterialTheme.typography.bodySmall)
              }
              Text("Message", color = CyanAccent, style = MaterialTheme.typography.labelLarge)
            }
          }
        }
      }
    } else if (conversations.isEmpty()) {
      Text("No chats yet. Choose Find people to message a member.", color = TextSecondary, modifier = Modifier.padding(16.dp))
    } else {
      LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        items(conversations, key = { it["id"].toString() }) { conv ->
          Card(
            colors = CardDefaults.cardColors(containerColor = CardNavyBackground),
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier.fillMaxWidth().clickable { onOpenConversation(conv["id"] as String, people.find { it["uid"] == conv["participantUid"] }?.get("displayName")?.toString() ?: conv["participantName"] as String) }
          ) {
            Column(modifier = Modifier.padding(12.dp)) {
              Text(people.find { it["uid"] == conv["participantUid"] }?.get("displayName")?.toString() ?: conv["participantName"] as String, color = Color.White, fontWeight = FontWeight.Bold)
              Text(conv["latestMessage"] as String, color = TextSecondary, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
          }
        }
      }
    }
  }
}

@Composable
fun ChatScreen(
  user: com.google.firebase.auth.FirebaseUser,
  db: com.google.firebase.firestore.FirebaseFirestore,
  conversationId: String,
  participantName: String,
  onBack: () -> Unit
) {
  var messages by remember { mutableStateOf<List<Map<String, Any>>>(emptyList()) }
  var messageText by remember { mutableStateOf("") }
  var errorMessage by remember { mutableStateOf<String?>(null) }
  var isSending by remember { mutableStateOf(false) }
  val chatScope = rememberCoroutineScope()

  DisposableEffect(conversationId) {
    val reg = db.collection("direct_conversations").document(conversationId).collection("messages")
      .orderBy("createdAt")
      .addSnapshotListener { snapshot, error ->
        if (error != null) {
          errorMessage = "Messages could not load: ${error.localizedMessage ?: "Please retry."}"
          return@addSnapshotListener
        }
        if (snapshot != null) {
          errorMessage = null
          messages = snapshot.documents.map { doc ->
            mutableMapOf<String, Any>("id" to doc.id).apply { putAll(doc.data.orEmpty()) }
          }.sortedBy { (it["createdAt"] as? com.google.firebase.Timestamp)?.toDate()?.time ?: 0L }
        }
      }
    onDispose { reg.remove() }
  }

  Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 16.dp).imePadding()) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
      IconButton(onClick = onBack) { Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = Color.White) }
      Column {
        Text("DIRECT MESSAGE", style = MaterialTheme.typography.labelSmall, color = CyanAccent, fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp)
        Text(participantName, style = MaterialTheme.typography.titleMedium, color = Color.White, fontWeight = FontWeight.Bold)
      }
    }
    LazyColumn(modifier = Modifier.weight(1f)) {
      items(messages) { msg ->
        val isMe = (msg["senderUid"] as? String) == user.uid
        Card(
          colors = CardDefaults.cardColors(containerColor = if (isMe) CyanAccent else CardNavyBackground),
          modifier = Modifier.padding(vertical = 4.dp).align(if (isMe) Alignment.End else Alignment.Start)
        ) {
          Text(msg["content"] as String, modifier = Modifier.padding(8.dp), color = if (isMe) Color.Black else Color.White)
        }
      }
    }
    Row(verticalAlignment = Alignment.CenterVertically) {
      OutlinedTextField(value = messageText, onValueChange = { messageText = it }, modifier = Modifier.weight(1f), enabled = !isSending, placeholder = { Text("Write a message") })
      IconButton(enabled = messageText.isNotBlank() && !isSending, onClick = {
        val content = messageText.trim()
        isSending = true
        errorMessage = null
        chatScope.launch {
          try { com.example.network.MemberApi.request(user,"messages",org.json.JSONObject().put("conversationId",conversationId).put("content",content));messageText="" }
          catch(e:Exception){errorMessage=e.localizedMessage}finally{isSending=false}
        }
      }) { Icon(Icons.Default.Send, contentDescription = "Send message", tint = if (messageText.isNotBlank()) CyanAccent else TextSecondary) }
    }
    errorMessage?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
  }
}

// NOTIFICATIONS SHEET
@Composable
fun NotificationsSheetContent(
  firebaseManager: FirebaseManager?,
  onDismiss: () -> Unit
) {
  val user = firebaseManager?.getCurrentUser()
  val db = firebaseManager?.db
  if (user != null && db != null) {
      NotificationCenterScreen(user = user, db = db, onDismiss = onDismiss)
  } else {
      Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
          Text("Sign in to view notifications.", color = Color.White)
      }
  }
}


@Composable
private fun NotificationItemCard(
  title: String,
  desc: String,
  time: String,
  badge: String,
  tint: Color
) {
  Card(
    colors = CardDefaults.cardColors(containerColor = CardNavyBackground),
    shape = RoundedCornerShape(10.dp),
    modifier = Modifier.fillMaxWidth()
  ) {
    Column(modifier = Modifier.padding(12.dp)) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
      ) {
        Text(title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
        Box(
          modifier = Modifier
            .clip(RoundedCornerShape(4.dp))
            .background(tint.copy(alpha = 0.2f))
            .border(1.dp, tint, RoundedCornerShape(4.dp))
            .padding(horizontal = 6.dp, vertical = 2.dp)
        ) {
          Text(badge, color = tint, fontSize = 10.sp, fontWeight = FontWeight.Bold)
        }
      }
      Spacer(modifier = Modifier.height(4.dp))
      Text(desc, color = TextSecondary, fontSize = 12.sp)
      Spacer(modifier = Modifier.height(4.dp))
      Text(time, color = Color(0xFF64748B), fontSize = 11.sp)
    }
  }
}

// BUG REPORT DIALOG



// 6. DOWNLOADS SCREEN
private enum class NativeAuthPage { SignIn, Register, ForgotPassword, CompleteReset }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun NativeAuthDialog(
  activity: FragmentActivity,
  firebaseManager: FirebaseManager?,
  onDismiss: () -> Unit,
  onAuthenticated: () -> Unit
) {
  val context = LocalContext.current
  val nativeGoogleSignInConfigured = remember { context.resources.getBoolean(R.bool.native_google_sign_in_configured) }
  var page by rememberSaveable { mutableStateOf(NativeAuthPage.SignIn) }
  var email by rememberSaveable { mutableStateOf("") }
  var password by rememberSaveable { mutableStateOf("") }
  var confirmPassword by rememberSaveable { mutableStateOf("") }
  var resetCode by rememberSaveable { mutableStateOf("") }
  var busy by remember { mutableStateOf(false) }
  var errorMessage by remember { mutableStateOf<String?>(null) }
  var successMessage by remember { mutableStateOf<String?>(null) }
  var resetSent by remember { mutableStateOf(false) }

  fun validEmail(): Boolean {
    if (!android.util.Patterns.EMAIL_ADDRESS.matcher(email.trim()).matches()) {
      errorMessage = "Enter a valid email address."
      return false
    }
    return true
  }

  Dialog(
    onDismissRequest = { if (!busy) onDismiss() },
    properties = DialogProperties(usePlatformDefaultWidth = false)
  ) {
    Box(
      modifier = Modifier.fillMaxSize().background(Color(0xCC000000)),
      contentAlignment = Alignment.Center
    ) {
      Column(
        modifier = Modifier
          .fillMaxWidth(0.92f)
          .widthIn(max = 440.dp)
          .heightIn(max = 680.dp)
          .clip(RoundedCornerShape(24.dp))
          .background(BlackBackground)
          .border(1.dp, CyanAccent.copy(alpha = 0.28f), RoundedCornerShape(24.dp))
          .verticalScroll(rememberScrollState())
          .padding(horizontal = 24.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.Top
        ) {
          Column {
            Text("GR STUDIOS", color = CyanAccent, fontWeight = FontWeight.Bold, letterSpacing = 2.sp, fontSize = 12.sp)
            Text("MUSIC", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 27.sp, letterSpacing = 1.sp)
            Text(
              when (page) {
                NativeAuthPage.SignIn -> "Sign in to your account"
                NativeAuthPage.Register -> "Create your account"
                NativeAuthPage.ForgotPassword -> "Reset your password"
                NativeAuthPage.CompleteReset -> "Enter reset code & new password"
              },
              color = TextSecondary,
              fontSize = 14.sp
            )
          }
          IconButton(onClick = onDismiss, enabled = !busy) {
            Icon(Icons.Default.Close, contentDescription = "Close sign in", tint = TextSecondary)
          }
        }

        firebaseManager?.initializationError?.let {
          Text("Authentication is temporarily unavailable: $it", color = MaterialTheme.colorScheme.error, fontSize = 13.sp)
        }

        if (page == NativeAuthPage.SignIn || page == NativeAuthPage.Register) {
          Row(
            modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(DarkNavySurface).padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
          ) {
            listOf(NativeAuthPage.SignIn to "Sign In", NativeAuthPage.Register to "Register").forEach { (item, label) ->
              val selected = page == item
              TextButton(
                onClick = { page = item; errorMessage = null; successMessage = null },
                modifier = Modifier.weight(1f),
                colors = ButtonDefaults.textButtonColors(
                  containerColor = if (selected) CardNavyBackground else Color.Transparent,
                  contentColor = if (selected) CyanAccent else TextSecondary
                )
              ) { Text(label, fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium) }
            }
          }
        }

        if (page == NativeAuthPage.SignIn && nativeGoogleSignInConfigured) {
          Button(
            onClick = {
              if (busy) return@Button
              if (activity.isFinishing || activity.isDestroyed) {
                errorMessage = "Google sign-in is unavailable because the app is closing. Please try again."
              } else {
                busy = true
                errorMessage = null
                successMessage = null
                activity.lifecycleScope.launch {
                  try {
                    val result = firebaseManager?.signInWithGoogle(activity)
                      ?: Result.failure(IllegalStateException("Firebase Authentication is unavailable."))
                    result.onSuccess { onAuthenticated() }
                      .onFailure { errorMessage = it.localizedMessage ?: "Google sign-in failed. Please try again." }
                  } finally {
                    busy = false
                  }
                }
              }
            },
            enabled = !busy,
            colors = ButtonDefaults.buttonColors(containerColor = CyanAccent, contentColor = Color.Black),
            modifier = Modifier.fillMaxWidth().height(48.dp),
            shape = RoundedCornerShape(14.dp)
          ) {
            if (busy) CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = Color.Black)
            else Icon(Icons.Default.AccountCircle, contentDescription = null)
            Spacer(Modifier.width(8.dp))
            Text("Continue with Google", fontWeight = FontWeight.Bold)
          }
        } else if (page == NativeAuthPage.SignIn) {
          Text(
            "Google sign-in is configured for shop.grstudios.music. Email and password sign-in remain available.",
            color = TextSecondary,
            fontSize = 13.sp
          )
        }

        if (page == NativeAuthPage.CompleteReset) {
          OutlinedTextField(
            value = resetCode,
            onValueChange = { resetCode = it; errorMessage = null; successMessage = null },
            modifier = Modifier.fillMaxWidth(),
            label = { Text("Reset Code / Link Action Code") },
            placeholder = { Text("Paste reset code from email") },
            leadingIcon = { Icon(Icons.Default.VpnKey, contentDescription = null) },
            singleLine = true,
            enabled = !busy
          )

          OutlinedTextField(
            value = password,
            onValueChange = { password = it; errorMessage = null; successMessage = null },
            modifier = Modifier.fillMaxWidth(),
            label = { Text("New Password") },
            leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
            visualTransformation = PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
            singleLine = true,
            enabled = !busy
          )
        } else {
          OutlinedTextField(
            value = email,
            onValueChange = { email = it; errorMessage = null; successMessage = null; resetSent = false },
            modifier = Modifier.fillMaxWidth(),
            label = { Text(if(page==NativeAuthPage.SignIn)"Email or reviewer username"else"Email address") },
            placeholder = { Text("you@example.com") },
            leadingIcon = { Icon(Icons.Default.Email, contentDescription = null) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
            singleLine = true,
            enabled = !busy
          )

          if (page != NativeAuthPage.ForgotPassword) {
            OutlinedTextField(
              value = password,
              onValueChange = { password = it; errorMessage = null; successMessage = null },
              modifier = Modifier.fillMaxWidth(),
              label = { Text("Password") },
              leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
              visualTransformation = PasswordVisualTransformation(),
              keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
              singleLine = true,
              enabled = !busy
            )
          }

          if (page == NativeAuthPage.Register) {
            OutlinedTextField(
              value = confirmPassword,
              onValueChange = { confirmPassword = it; errorMessage = null; successMessage = null },
              modifier = Modifier.fillMaxWidth(),
              label = { Text("Confirm password") },
              leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
              visualTransformation = PasswordVisualTransformation(),
              keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
              singleLine = true,
              enabled = !busy
            )
          }
        }

        if (page == NativeAuthPage.SignIn) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
          ) {
            TextButton(
              onClick = { page = NativeAuthPage.CompleteReset; errorMessage = null; successMessage = null },
              enabled = !busy
            ) { Text("Have a reset code?", color = TextSecondary, fontSize = 12.sp) }

            TextButton(
              onClick = { page = NativeAuthPage.ForgotPassword; errorMessage = null; successMessage = null; resetSent = false },
              enabled = !busy
            ) { Text("Forgot password?", color = CyanAccent) }
          }
        }

        errorMessage?.let { Text(it, color = MaterialTheme.colorScheme.error, fontSize = 13.sp) }
        successMessage?.let { Text(it, color = CyanAccent, fontSize = 13.sp) }
        if (resetSent) {
          Text(
            "If an account exists for this email, a password reset message will be sent with a link/code.",
            color = CyanAccent,
            fontSize = 13.sp
          )
        }

        Button(
          onClick = {
            errorMessage = null
            successMessage = null
            when (page) {
              NativeAuthPage.ForgotPassword -> {
                if (!validEmail()) return@Button
                val cleanEmail = email.trim()
                busy = true
                firebaseManager?.sendPasswordResetEmail(cleanEmail) { ok, error ->
                  busy = false
                  if (ok) resetSent = true else errorMessage = error ?: "We couldn't send the reset email. Please try again."
                } ?: run { busy = false; errorMessage = "Firebase Authentication is unavailable." }
              }
              NativeAuthPage.CompleteReset -> {
                if (resetCode.isBlank()) { errorMessage = "Enter your reset code."; return@Button }
                if (password.length < 6) { errorMessage = "Choose a new password with at least 6 characters."; return@Button }
                busy = true
                firebaseManager?.confirmPasswordReset(resetCode.trim(), password) { ok, error ->
                  busy = false
                  if (ok) {
                    successMessage = "Password reset successfully! You can now sign in with your new password."
                    page = NativeAuthPage.SignIn
                    password = ""
                    resetCode = ""
                  } else {
                    errorMessage = error ?: "Unable to reset password. Check your reset code and try again."
                  }
                } ?: run { busy = false; errorMessage = "Firebase Authentication is unavailable." }
              }
              NativeAuthPage.SignIn -> {
                if (!email.trim().trimStart('@').equals("beta_test",ignoreCase=true) && !validEmail()) return@Button
                val cleanEmail = email.trim()
                if (password.isBlank()) { errorMessage = "Enter your password."; return@Button }
                busy = true
                firebaseManager?.signInWithEmail(cleanEmail, password) { ok, error ->
                  busy = false
                  if (ok) onAuthenticated() else errorMessage = error ?: "Sign in failed. Please try again."
                } ?: run { busy = false; errorMessage = "Firebase Authentication is unavailable." }
              }
              NativeAuthPage.Register -> {
                if (!validEmail()) return@Button
                val cleanEmail = email.trim()
                if (password.length < 6) { errorMessage = "Use a password with at least 6 characters."; return@Button }
                if (password != confirmPassword) { errorMessage = "The passwords don't match."; return@Button }
                busy = true
                firebaseManager?.signUpWithEmail(cleanEmail, password) { ok, error ->
                  busy = false
                  if (ok) onAuthenticated() else errorMessage = error ?: "Account creation failed. Please try again."
                } ?: run { busy = false; errorMessage = "Firebase Authentication is unavailable." }
              }
            }
          },
          enabled = !busy &&
            (page == NativeAuthPage.CompleteReset || email.isNotBlank()) &&
            (page == NativeAuthPage.ForgotPassword || password.isNotBlank()) &&
            (page != NativeAuthPage.Register || confirmPassword.isNotBlank()) &&
            (page != NativeAuthPage.CompleteReset || resetCode.isNotBlank()),
          modifier = Modifier.fillMaxWidth().height(52.dp),
          shape = RoundedCornerShape(14.dp),
          colors = ButtonDefaults.buttonColors(containerColor = CyanAccent, contentColor = Color(0xFF00151A))
        ) {
          if (busy) {
            CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = Color.White)
            Spacer(Modifier.width(10.dp))
          }
          Text(
            when {
              busy && page == NativeAuthPage.ForgotPassword -> "Sending…"
              busy && page == NativeAuthPage.CompleteReset -> "Resetting password…"
              busy && page == NativeAuthPage.Register -> "Creating account…"
              busy -> "Signing in…"
              page == NativeAuthPage.ForgotPassword -> "Send reset email"
              page == NativeAuthPage.CompleteReset -> "Submit new password"
              page == NativeAuthPage.Register -> "Create account"
              else -> "Sign In"
            },
            fontWeight = FontWeight.Bold
          )
        }

        if (page == NativeAuthPage.ForgotPassword || page == NativeAuthPage.CompleteReset) {
          TextButton(onClick = { page = NativeAuthPage.SignIn; resetSent = false; errorMessage = null; successMessage = null }, enabled = !busy, modifier = Modifier.align(Alignment.CenterHorizontally)) {
            Text("Back to sign in", color = TextSecondary)
          }
        } else {
          Text(
            "Your GR Studios Music account uses Firebase Authentication.",
            color = TextSecondary,
            fontSize = 12.sp,
            modifier = Modifier.align(Alignment.CenterHorizontally)
          )
        }
      }
    }
  }
}
