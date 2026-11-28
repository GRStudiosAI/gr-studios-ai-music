package com.example

import android.content.Context
import android.net.Uri
import androidx.test.core.app.ApplicationProvider
import com.example.data.R2ConfigManager
import com.example.network.AlbumDto
import com.example.network.TrackDto
import com.example.repository.toAlbum
import com.example.repository.toTrack
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ArtworkResolutionTest {
  private val context = ApplicationProvider.getApplicationContext<Context>()

  @Test
  fun `relative album key uses configured albums bucket without leading slash duplication`() {
    val config = R2ConfigManager(context)
    val resolved = Uri.parse(config.resolveArtworkUrl("/albums/artwork/cover art.jpg", isAlbumArtwork = true))

    assertEquals("api/media-proxy", resolved.pathSegments.takeLast(2).joinToString("/"))
    assertEquals("https://albums.grstudios.shop/albums/artwork/cover%20art.jpg", resolved.getQueryParameter("url"))
  }

  @Test
  fun `unprefixed track key uses configured music bucket`() {
    val config = R2ConfigManager(context)
    val resolved = Uri.parse(config.resolveArtworkUrl("music/artwork/song.png", isAlbumArtwork = false))

    assertEquals("https://music-assets.grstudios.shop/music/artwork/song.png", resolved.getQueryParameter("url"))
  }

  @Test
  fun `absolute real track cover keeps its actual albums bucket`() {
    val config = R2ConfigManager(context)
    val source = "https://albums.grstudios.shop/albums/artwork/real-cover.jpg"
    val resolved = Uri.parse(config.resolveArtworkUrl(source, isAlbumArtwork = false))

    assertEquals(source, resolved.getQueryParameter("url"))
  }

  @Test
  fun `absolute R2 audio uses the existing byte range media proxy`() {
    val config = R2ConfigManager(context)
    val source = "https://albums.grstudios.shop/albums/audio/real-track.mp3"
    val resolved = Uri.parse(config.resolvePlaybackUrl(source, isVideo = false))

    assertEquals("api/media-proxy", resolved.pathSegments.takeLast(2).joinToString("/"))
    assertEquals(source, resolved.getQueryParameter("url"))
  }

  @Test
  fun `track uses its own cover before its parent album and inherits only when absent`() {
    val parentArtwork = "https://albums.grstudios.shop/albums/artwork/album.jpg"
    val ownArtwork = "https://music-assets.grstudios.shop/music/artwork/song.png"

    assertEquals(ownArtwork, TrackDto(coverArtwork = ownArtwork).toTrack(parentAlbumArtwork = parentArtwork).coverUrl)
    assertEquals(ownArtwork, TrackDto(coverUrl = ownArtwork).toTrack(parentAlbumArtwork = parentArtwork).coverUrl)
    assertEquals(parentArtwork, TrackDto(album = "Elite Swagger").toTrack(parentAlbumArtwork = parentArtwork).coverUrl)
    assertEquals(parentArtwork, AlbumDto(name = "Elite Swagger", imageUrl = parentArtwork).toAlbum().coverUrl)
  }

  @Test
  fun `movie poster key resolves to configured movies bucket`() {
    val config = R2ConfigManager(context)
    val resolved = Uri.parse(config.resolveArtworkUrl("poster/movie_poster.png", isAlbumArtwork = false, isVideoArtwork = true))

    assertEquals("https://movies.grstudios.shop/poster/movie_poster.png", resolved.getQueryParameter("url"))
  }

  @Test
  fun `album without explicit cover artwork inherits artwork from its first track`() {
    val songCover = "https://music-assets.grstudios.shop/music/artwork/track1.png"
    val track = TrackDto(id = "t1", title = "Track 1", coverUrl = songCover)
    val album = AlbumDto(name = "Test Album", tracks = listOf(track)).toAlbum()

    assertEquals(songCover, album.coverUrl)
  }

  @Test
  fun `proxied artwork URLs extract target url query parameter for unique cache keys`() {
    val url1 = "https://gr-studios-ai-music.vercel.app/api/media-proxy?url=https%3A%2F%2Falbums.grstudios.shop%2Fcover1.jpg"
    val url2 = "https://gr-studios-ai-music.vercel.app/api/media-proxy?url=https%3A%2F%2Falbums.grstudios.shop%2Fcover2.jpg"

    val uri1 = Uri.parse(url1)
    val uri2 = Uri.parse(url2)

    val key1 = uri1.getQueryParameter("url") ?: url1
    val key2 = uri2.getQueryParameter("url") ?: url2

    assertTrue(key1 != key2)
    assertEquals("https://albums.grstudios.shop/cover1.jpg", key1)
    assertEquals("https://albums.grstudios.shop/cover2.jpg", key2)
  }
}
