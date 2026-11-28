package com.example.repository

import android.graphics.Color as AndroidColor
import android.util.Log
import androidx.compose.ui.graphics.Color
import com.example.Album
import com.example.FeedPost
import com.example.Track
import com.example.network.AlbumDto
import com.example.network.GrStudiosApiClient
import com.example.network.TrackDto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

sealed class ResultState<out T> {
  object Loading : ResultState<Nothing>()
  data class Success<out T>(val data: T) : ResultState<T>()
  data class Error(val message: String) : ResultState<Nothing>()
  object Empty : ResultState<Nothing>()
}

class GrStudiosRepository {
  private val primaryApi = GrStudiosApiClient.primaryService

  suspend fun fetchCatalog(): ResultState<Pair<List<Track>, List<Album>>> = withContext(Dispatchers.IO) {
    try {
      val response = primaryApi.getCatalog()
      if (!response.isSuccessful) {
        return@withContext ResultState.Error("Catalog request failed (HTTP ${response.code()}).")
      }
      val catalog = response.body()
        ?: return@withContext ResultState.Error("Catalog response was empty.")
      val defaultArtist = catalog.artist?.artistBrand
        ?: catalog.artist?.artistName
        ?: "GR Studios Artist"
      val defaultArtistAvatar = sequenceOf(
        catalog.artist?.photoUrl,
        catalog.artist?.avatarUrl,
        catalog.artist?.profileImageUrl
      ).firstOrNull { !it.isNullOrBlank() }
      val trackIdToAlbumArtworkMap = catalog.albums.orEmpty().flatMap { album -> 
        album.tracks.orEmpty().map { it.id to (album.imageUrl ?: album.coverUrl) } 
      }.toMap()
      val tracks = catalog.tracks.orEmpty().map { track ->
        track.toTrack(defaultArtist, trackIdToAlbumArtworkMap[track.id], defaultArtistAvatar)
      }
      val albums = catalog.albums.orEmpty().map { it.toAlbum(defaultArtist, tracks, defaultArtistAvatar) }
      Log.d("GrStudiosData", "HTTP catalog query succeeded. Tracks count: ${tracks.size}, Albums count: ${albums.size}")
      if (tracks.isEmpty() && albums.isEmpty()) ResultState.Empty
      else ResultState.Success(Pair(tracks, albums))
    } catch (e: Exception) {
      Log.w("GrStudiosData", "HTTP catalog query failed: ${e.message}")
      ResultState.Error("Catalog request failed: ${e.localizedMessage ?: "network error"}")
    }
  }

  suspend fun fetchFeed(): ResultState<List<com.example.FeedPost>> = withContext(Dispatchers.IO) {
    try {
      val response = primaryApi.getFeed()
      if (response.isSuccessful) {
        val payload = response.body()
        val posts = payload?.feed.orEmpty().mapNotNull { post ->
          val dto = post.track ?: return@mapNotNull null
          val avatar = sequenceOf(post.artistAvatarUrl, post.avatarUrl, dto.artistAvatarUrl, dto.uploaderAvatarUrl, dto.photoUrl, dto.avatarUrl).firstOrNull { !it.isNullOrBlank() }
          FeedPost(
            id = post.id ?: dto.id ?: return@mapNotNull null,
            artistName = post.artistName ?: dto.artistName ?: dto.artist ?: "GR Studios AI",
            timestamp = post.timestamp ?: "",
            content = post.content ?: "Published a new studio release",
            track = dto.toTrack(post.artistName, defaultArtistAvatar = avatar),
            likesCount = post.likesCount ?: 0,
            commentsCount = post.commentsCount ?: 0,
            contentType = post.contentType ?: "track",
            artistAvatarUrl = avatar
          )
        }
        if (posts.isNotEmpty()) return@withContext ResultState.Success(posts)
      }
    } catch (e: Exception) {
      Log.w("GrStudiosData", "HTTP feed query failed: ${e.message}")
    }

    ResultState.Empty
  }

  suspend fun fetchVideos(): ResultState<List<Track>> = withContext(Dispatchers.IO) {
    try {
      val response = primaryApi.getVideos()
      if (response.isSuccessful) {
        val payload = response.body()
        val videos = payload?.videos.orEmpty().map { it.toTrack() }
        if (videos.isNotEmpty()) return@withContext ResultState.Success(videos)
      }
    } catch (e: Exception) {
      Log.w("GrStudiosData", "HTTP video catalog query failed: ${e.message}")
    }

    // Graceful catalog fallback if deployed server endpoint /api/sync/videos returns 404
    try {
      val catalogResponse = primaryApi.getCatalog()
      if (catalogResponse.isSuccessful) {
        val catalog = catalogResponse.body()
        val defaultArtist = catalog?.artist?.artistBrand ?: catalog?.artist?.artistName ?: "GR Studios AI"
        val catalogVideos = catalog?.tracks.orEmpty().map { it.toTrack(defaultArtist) }.filter { it.isVideo }
        if (catalogVideos.isNotEmpty()) return@withContext ResultState.Success(catalogVideos)
      }
    } catch (e: Exception) {
      Log.w("GrStudiosData", "Catalog fallback for videos failed: ${e.message}")
    }

    ResultState.Empty
  }

  suspend fun searchMusic(query: String, genre: String?): ResultState<List<Track>> = withContext(Dispatchers.IO) {
    try {
      val response = primaryApi.getCatalog()
      if (!response.isSuccessful) {
        return@withContext ResultState.Error("Search catalog request failed (HTTP ${response.code()}).")
      }
      val catalog = response.body()
        ?: return@withContext ResultState.Error("Search catalog response was empty.")
      val defaultArtist = catalog.artist?.artistBrand
        ?: catalog.artist?.artistName
        ?: "GR Studios Artist"
      val albumArtworkByName = catalog.albums.orEmpty().associate { album ->
        val name = (album.name ?: album.title).orEmpty().trim().lowercase()
        val artwork = sequenceOf(album.imageUrl, album.coverUrl).firstOrNull { !it.isNullOrBlank() }
        name to artwork
      }.filterKeys { it.isNotBlank() }
      val tracks = catalog.tracks.orEmpty().map { track ->
        track.toTrack(defaultArtist, null) // In search, we might not have the full album-id lookup map easily
      }.filter { track ->
        val matchesText = query.isBlank() || track.title.contains(query, ignoreCase = true) ||
          track.artist.contains(query, ignoreCase = true) || track.genre.contains(query, ignoreCase = true)
        val matchesGenre = genre.isNullOrBlank() || genre == "All" || track.genre.equals(genre, ignoreCase = true)
        matchesText && matchesGenre
      }
      if (tracks.isEmpty()) ResultState.Empty else ResultState.Success(tracks)
    } catch (e: Exception) {
      Log.w("GrStudiosData", "Catalog-backed search failed: ${e.message}")
      ResultState.Error("Search request failed: ${e.localizedMessage ?: "network error"}")
    }
  }

  suspend fun fetchUserLibrary(): ResultState<List<Track>> = withContext(Dispatchers.IO) {
    ResultState.Error("Library is unavailable: the backend does not currently expose a user library endpoint.")
  }
}

// Extension converters mapping API DTOs to UI models
fun TrackDto.toTrack(defaultArtist: String? = null, parentAlbumArtwork: String? = null, defaultArtistAvatar: String? = null): Track {
  val defaultColor = Color(0xFF06B6D4)
  val parsedColor = parseHexColor(coverColor) ?: defaultColor
  val resolvedVideoUrl = videoUrl
  val tNum = trackNumber ?: displayOrder ?: 0
  val resolvedAvatar = sequenceOf(
    artistAvatarUrl,
    uploaderAvatarUrl,
    artistImageUrl,
    avatarUrl,
    photoUrl,
    profileImageUrl,
    defaultArtistAvatar
  ).firstOrNull { !it.isNullOrBlank() }

  return Track(
    id = id ?: "track_${System.currentTimeMillis()}",
    title = songTitle ?: title ?: "Untitled Track",
    artist = artist ?: artistName ?: defaultArtist ?: "GR Studios Artist",
    album = album ?: "Studio Release",
    duration = duration ?: "—",
    coverColor = parsedColor,
    genre = genre ?: "Synthwave",
    audioUrl = audioUrl ?: streamUrl,
    videoUrl = resolvedVideoUrl,
    coverUrl = sequenceOf(coverUrl, coverArtwork, imageUrl, parentAlbumArtwork)
      .firstOrNull { !it.isNullOrBlank() },
    artistAvatarUrl = resolvedAvatar,
    isVideo = !resolvedVideoUrl.isNullOrBlank(),
    ownerUid = ownerUid ?: userId,
    parentAlbumId = parentAlbumId,
    trackNumber = tNum
  )
}

fun AlbumDto.toAlbum(defaultArtist: String? = null, catalogTracks: List<Track> = emptyList(), defaultArtistAvatar: String? = null): Album {
  val defaultColor = Color(0xFF8B5CF6)
  val parsedColor = parseHexColor(coverColor) ?: defaultColor
  val albumTitle = title ?: name ?: "Untitled Album"
  val resolvedAvatar = sequenceOf(artistAvatarUrl, defaultArtistAvatar).firstOrNull { !it.isNullOrBlank() }
  val initialArtwork = sequenceOf(imageUrl, coverUrl).firstOrNull { !it.isNullOrBlank() }
  val dtoTracks = tracks.orEmpty().map { it.toTrack(artist ?: artistName ?: defaultArtist, initialArtwork, resolvedAvatar) }
  val matchedCatalogTracks = catalogTracks.filter {
    it.ownerUid == (ownerUid ?: userId) && (it.parentAlbumId == id || it.album.trim().equals(albumTitle.trim(), ignoreCase=true))
  }
  val combinedTracks = (dtoTracks + matchedCatalogTracks)
    .distinctBy { it.id }
    .sortedWith(compareBy({ if (it.trackNumber > 0) it.trackNumber else Int.MAX_VALUE }, { it.title }))
  val albumArtwork = initialArtwork
    ?: combinedTracks.firstNotNullOfOrNull { it.coverUrl?.takeIf { url -> url.isNotBlank() } }

  return Album(
    id = id ?: "album_${System.currentTimeMillis()}",
    title = albumTitle,
    artist = artist ?: artistName ?: defaultArtist ?: "GR Studios Artist",
    year = year ?: releaseYear ?: releaseDate?.take(4) ?: "",
    coverColor = parsedColor,
    coverUrl = albumArtwork,
    artistAvatarUrl = resolvedAvatar,
    ownerUid = ownerUid ?: userId,
    tracks = combinedTracks
  )
}

private fun parseHexColor(hex: String?): Color? {
  if (hex == null || hex.trim().isEmpty()) return null
  return try {
    val cleanHex = if (!hex.startsWith("#")) "#$hex" else hex
    Color(AndroidColor.parseColor(cleanHex))
  } catch (e: Exception) {
    null
  }
}
