package com.example.network

import com.squareup.moshi.Json
import com.squareup.moshi.JsonClass

@JsonClass(generateAdapter = true)
data class TrackDto(
  @Json(name = "id") val id: String? = null,
  @Json(name = "title") val title: String? = null,
  @Json(name = "songTitle") val songTitle: String? = null,
  @Json(name = "artist") val artist: String? = null,
  @Json(name = "artistName") val artistName: String? = null,
  @Json(name = "album") val album: String? = null,
  @Json(name = "duration") val duration: String? = null,
  @Json(name = "coverUrl") val coverUrl: String? = null,
  @Json(name = "coverArtwork") val coverArtwork: String? = null,
  @Json(name = "imageUrl") val imageUrl: String? = null,
  @Json(name = "coverColor") val coverColor: String? = null,
  @Json(name = "genre") val genre: String? = null,
  @Json(name = "audioUrl") val audioUrl: String? = null,
  @Json(name = "streamUrl") val streamUrl: String? = null,
  @Json(name = "videoUrl") val videoUrl: String? = null,
  @Json(name = "description") val description: String? = null,
  @Json(name = "releaseDate") val releaseDate: String? = null,
  @Json(name = "mediaType") val mediaType: String? = null,
  @Json(name = "mimeType") val mimeType: String? = null,
  @Json(name = "trackNumber") val trackNumber: Int? = null,
  @Json(name = "displayOrder") val displayOrder: Int? = null,
  @Json(name = "artistAvatarUrl") val artistAvatarUrl: String? = null,
  @Json(name = "uploaderAvatarUrl") val uploaderAvatarUrl: String? = null,
  @Json(name = "artistImageUrl") val artistImageUrl: String? = null,
  @Json(name = "avatarUrl") val avatarUrl: String? = null,
  @Json(name = "photoUrl") val photoUrl: String? = null,
  @Json(name = "profileImageUrl") val profileImageUrl: String? = null,
  @Json(name = "artistId") val artistId: String? = null,
  @Json(name = "uploaderId") val uploaderId: String? = null,
  @Json(name = "ownerUid") val ownerUid: String? = null,
  @Json(name = "userId") val userId: String? = null,
  @Json(name = "parentAlbumId") val parentAlbumId: String? = null
)

@JsonClass(generateAdapter = true)
data class AlbumDto(
  @Json(name = "ownerUid") val ownerUid: String? = null,
  @Json(name = "userId") val userId: String? = null,
  @Json(name = "id") val id: String? = null,
  @Json(name = "title") val title: String? = null,
  @Json(name = "name") val name: String? = null,
  @Json(name = "artist") val artist: String? = null,
  @Json(name = "artistName") val artistName: String? = null,
  @Json(name = "year") val year: String? = null,
  @Json(name = "releaseYear") val releaseYear: String? = null,
  @Json(name = "releaseDate") val releaseDate: String? = null,
  @Json(name = "coverUrl") val coverUrl: String? = null,
  @Json(name = "imageUrl") val imageUrl: String? = null,
  @Json(name = "coverColor") val coverColor: String? = null,
  @Json(name = "artistAvatarUrl") val artistAvatarUrl: String? = null,
  @Json(name = "tracks") val tracks: List<TrackDto>? = emptyList()
)

@JsonClass(generateAdapter = true)
data class FeedPostDto(
  @Json(name = "id") val id: String? = null,
  @Json(name = "artistName") val artistName: String? = null,
  @Json(name = "timestamp") val timestamp: String? = null,
  @Json(name = "content") val content: String? = null,
  @Json(name = "track") val track: TrackDto? = null,
  @Json(name = "likesCount") val likesCount: Int? = 0,
  @Json(name = "commentsCount") val commentsCount: Int? = 0,
  @Json(name = "contentType") val contentType: String? = null,
  @Json(name = "artistAvatarUrl") val artistAvatarUrl: String? = null,
  @Json(name = "avatarUrl") val avatarUrl: String? = null
)

@JsonClass(generateAdapter = true)
data class FeedResponseDto(
  @Json(name = "success") val success: Boolean = false,
  @Json(name = "feed") val feed: List<FeedPostDto>? = emptyList()
)

@JsonClass(generateAdapter = true)
data class VideosResponseDto(
  @Json(name = "success") val success: Boolean = false,
  @Json(name = "videos") val videos: List<TrackDto>? = emptyList()
)

@JsonClass(generateAdapter = true)
data class CatalogResponseDto(
  @Json(name = "tracks") val tracks: List<TrackDto>? = emptyList(),
  @Json(name = "albums") val albums: List<AlbumDto>? = emptyList(),
  @Json(name = "feed") val feed: List<FeedPostDto>? = emptyList(),
  @Json(name = "artist") val artist: ArtistDto? = null
)

@JsonClass(generateAdapter = true)
data class ArtistDto(
  @Json(name = "artistName") val artistName: String? = null,
  @Json(name = "artistBrand") val artistBrand: String? = null,
  @Json(name = "photoUrl") val photoUrl: String? = null,
  @Json(name = "avatarUrl") val avatarUrl: String? = null,
  @Json(name = "profileImageUrl") val profileImageUrl: String? = null,
  @Json(name = "coverUrl") val coverUrl: String? = null,
  @Json(name = "updatedBy") val updatedBy: String? = null
)
