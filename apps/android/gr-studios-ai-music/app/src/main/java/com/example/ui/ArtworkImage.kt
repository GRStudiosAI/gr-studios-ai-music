package com.example.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BrokenImage
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import coil.compose.SubcomposeAsyncImage
import coil.compose.SubcomposeAsyncImageContent
import coil.request.ImageRequest

import com.example.data.R2ConfigManager

/** Displays a catalog artwork URL with Coil's shared memory/disk caching and visible failure state. */
@Composable
fun ArtworkImage(
  imageUrl: String?,
  contentDescription: String?,
  modifier: Modifier = Modifier,
  contentScale: ContentScale = ContentScale.Crop,
  r2Config: R2ConfigManager? = null,
  isAlbumArtwork: Boolean = false,
  isVideoArtwork: Boolean = false
) {
  val context = LocalContext.current
  val resolvedUrl = remember(imageUrl, isAlbumArtwork, isVideoArtwork) {
    if (imageUrl.isNullOrBlank()) null
    else r2Config?.resolveArtworkUrl(imageUrl, isAlbumArtwork, isVideoArtwork)
      ?: resolveFallbackArtworkUrl(context, imageUrl, isAlbumArtwork, isVideoArtwork)
  }

  val request = remember(resolvedUrl) {
    resolvedUrl?.takeIf { it.isNotBlank() }?.let {
      val uri = android.net.Uri.parse(it)
      val key = uri.getQueryParameter("url") ?: it
      ImageRequest.Builder(context)
        .data(it)
        .crossfade(true)
        .memoryCacheKey("catalog-artwork:$key")
        .diskCacheKey("catalog-artwork:$key")
        .build()
    }
  }

  if (request == null) {
    ArtworkStatus(modifier, isLoading = false)
  } else {
    SubcomposeAsyncImage(
      model = request,
      contentDescription = contentDescription,
      modifier = modifier,
      contentScale = contentScale,
      loading = { ArtworkStatus(Modifier.fillMaxSize(), isLoading = true) },
      error = { ArtworkStatus(Modifier.fillMaxSize(), isLoading = false) },
      success = { SubcomposeAsyncImageContent() }
    )
  }
}

private fun resolveFallbackArtworkUrl(
  context: android.content.Context,
  rawUrl: String,
  isAlbumArtwork: Boolean,
  isVideoArtwork: Boolean
): String {
  val mgr = R2ConfigManager(context)
  return mgr.resolveArtworkUrl(rawUrl, isAlbumArtwork, isVideoArtwork) ?: rawUrl
}

@Composable
private fun ArtworkStatus(modifier: Modifier, isLoading: Boolean) {
  Box(
    modifier = modifier.background(Color(0xFF171923)),
    contentAlignment = Alignment.Center
  ) {
    if (isLoading) {
      CircularProgressIndicator(
        modifier = Modifier.size(20.dp),
        color = Color(0xFF9AA3B2),
        strokeWidth = 2.dp
      )
    } else {
      Icon(
        imageVector = Icons.Default.BrokenImage,
        contentDescription = "Artwork unavailable",
        tint = Color(0xFF727B8A),
        modifier = Modifier.size(24.dp)
      )
    }
  }
}
