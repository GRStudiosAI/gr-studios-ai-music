package com.example.data

import android.content.Context
import android.net.Uri
import android.util.Log
import com.example.network.GrStudiosApiClient
import org.json.JSONObject

data class R2BucketConfig(
  val bucketName: String,
  val publicBaseUrl: String,
  val purpose: String
)

class R2ConfigManager(private val context: Context) {
  var albumsBucket: R2BucketConfig? = null
    private set
  var musicBucket: R2BucketConfig? = null
    private set
  var moviesBucket: R2BucketConfig? = null
    private set
  var userAccountsBucket: R2BucketConfig? = null
    private set

  var isLoaded: Boolean = false
    private set

  init {
    loadConfig()
  }

  fun loadConfig() {
    try {
      val jsonString = context.assets.open("config/r2-buckets.json").bufferedReader().use { it.readText() }
      val jsonObject = JSONObject(jsonString)
      val bucketsObj = jsonObject.optJSONObject("buckets")

      if (bucketsObj != null) {
        bucketsObj.optJSONObject("albums")?.let {
          albumsBucket = R2BucketConfig(
            bucketName = it.optString("bucketName"),
            publicBaseUrl = it.optString("publicBaseUrl"),
            purpose = it.optString("purpose")
          )
        }

        bucketsObj.optJSONObject("music")?.let {
          musicBucket = R2BucketConfig(
            bucketName = it.optString("bucketName"),
            publicBaseUrl = it.optString("publicBaseUrl"),
            purpose = it.optString("purpose")
          )
        }

        bucketsObj.optJSONObject("movies")?.let {
          moviesBucket = R2BucketConfig(
            bucketName = it.optString("bucketName"),
            publicBaseUrl = it.optString("publicBaseUrl"),
            purpose = it.optString("purpose")
          )
        }

        bucketsObj.optJSONObject("userAccounts")?.let {
          userAccountsBucket = R2BucketConfig(
            bucketName = it.optString("bucketName"),
            publicBaseUrl = it.optString("publicBaseUrl"),
            purpose = it.optString("purpose")
          )
        }
      }
    } catch (e: Exception) {
      Log.e("R2ConfigManager", "Failed to load r2-buckets.json from assets", e)
    }

    // Default fallbacks to prevent null buckets
    if (albumsBucket == null) albumsBucket = R2BucketConfig("albums", "https://albums.grstudios.shop", "album-artwork")
    if (musicBucket == null) musicBucket = R2BucketConfig("music", "https://music-assets.grstudios.shop", "music-audio-streaming")
    if (moviesBucket == null) moviesBucket = R2BucketConfig("movies", "https://movies.grstudios.shop", "movie-media")
    if (userAccountsBucket == null) userAccountsBucket = R2BucketConfig("grstudios-user-accounts", "https://user-accounts.grstudios.shop", "user-account-assets")

    isLoaded = true
    Log.d("R2ConfigManager", "R2 configuration ready. Music URL: ${musicBucket?.publicBaseUrl}")
  }

  fun getMusicStreamUrl(trackKey: String): String {
    val baseUrl = musicBucket?.publicBaseUrl ?: "https://music-assets.grstudios.shop"
    return "$baseUrl/$trackKey"
  }

  fun getAlbumArtworkUrl(albumKey: String): String {
    return resolveArtworkUrl(albumKey, isAlbumArtwork = true).orEmpty()
  }

  /** Resolves catalog artwork using its configured R2 bucket and the backend's private-object proxy. */
  fun resolveArtworkUrl(rawUrl: String?, isAlbumArtwork: Boolean = false, isVideoArtwork: Boolean = false): String? {
    val raw = rawUrl?.trim()?.takeIf { it.isNotEmpty() } ?: return null
    if (raw.startsWith("data:", ignoreCase = true) ||
        raw.startsWith("blob:", ignoreCase = true) ||
        raw.startsWith("file:", ignoreCase = true) ||
        raw.startsWith("content:", ignoreCase = true) ||
        raw.startsWith("android.resource:", ignoreCase = true)) return raw

    val parsed = Uri.parse(raw)
    val isAbsoluteHttp = parsed.scheme.equals("https", ignoreCase = true) || parsed.scheme.equals("http", ignoreCase = true)
    if (isAbsoluteHttp) {
      if (parsed.path.orEmpty().startsWith("/api/media-proxy")) return raw
      val host = parsed.host?.lowercase().orEmpty()
      val isR2Domain = host.endsWith("grstudios.shop") || host == "grstudios.shop" ||
        host.contains("r2.cloudflarestorage.com") || host.contains("r2.dev")
      val configuredHosts = listOfNotNull(albumsBucket, musicBucket, moviesBucket, userAccountsBucket).mapNotNull {
        Uri.parse(it.publicBaseUrl).host?.lowercase()
      }.toSet()
      if (isR2Domain || host in configuredHosts) {
        return mediaProxyUrl(parsed.buildUpon().scheme("https").build().toString())
      }
      return raw
    }

    if (raw.startsWith("/assets/") || raw.startsWith("/uploads/")) return mediaProxyUrl(raw)

    val objectKey = raw.removePrefix("./").trimStart('/')
    val segments = objectKey.split('/').filter { it.isNotEmpty() }
    if (segments.isEmpty()) return null
    val firstSeg = segments.first().lowercase()
    val bucket = when {
      firstSeg == "albums" -> albumsBucket
      firstSeg == "music" -> musicBucket
      firstSeg == "movies" || firstSeg == "poster" || firstSeg == "posters" || firstSeg == "video" || firstSeg == "videos" -> moviesBucket
      isVideoArtwork -> moviesBucket
      isAlbumArtwork -> albumsBucket
      else -> musicBucket
    } ?: musicBucket!!
    val baseUri = Uri.parse(bucket.publicBaseUrl.trimEnd('/'))
    val basePath = baseUri.encodedPath.orEmpty().trim('/')
    val keyPath = if (basePath.isNotEmpty() && objectKey.startsWith("$basePath/")) {
      objectKey.removePrefix("$basePath/")
    } else objectKey
    val encodedKey = keyPath.split('/').filter { it.isNotEmpty() }
      .joinToString("/") { Uri.encode(Uri.decode(it)) }
    return mediaProxyUrl("${bucket.publicBaseUrl.trimEnd('/')}/$encodedKey")
  }

  private fun mediaProxyUrl(target: String): String = Uri.parse(GrStudiosApiClient.API_BASE_URL)
    .buildUpon()
    .appendPath("api")
    .appendPath("media-proxy")
    .appendQueryParameter("url", target)
    .build()
    .toString()

  fun getMovieMediaUrl(movieKey: String): String {
    val baseUrl = moviesBucket?.publicBaseUrl ?: "https://movies.grstudios.shop"
    return "$baseUrl/$movieKey"
  }

  /** Resolves catalog media through local raw resources or byte-range proxy. */
  fun resolvePlaybackUrl(rawUrl: String?, isVideo: Boolean): String? {
    val raw = rawUrl?.trim()?.takeIf { it.isNotEmpty() } ?: return null
    if (raw.startsWith("android.resource:", ignoreCase = true) ||
        raw.startsWith("content:", ignoreCase = true) ||
        raw.startsWith("file:", ignoreCase = true) ||
        raw.startsWith("/")) {
      return if (raw.startsWith("/")) "file://$raw" else raw
    }

    val cleanName = raw.substringAfterLast('/').substringBeforeLast('.').lowercase()
    if (cleanName.isNotBlank()) {
      val resId = context.resources.getIdentifier(cleanName, "raw", context.packageName)
      if (resId != 0) {
        return "android.resource://${context.packageName}/$resId"
      }
    }

    val parsed = Uri.parse(raw)
    val absolute = parsed.scheme.equals("https", true) || parsed.scheme.equals("http", true)
    if (absolute) {
      if (parsed.path.orEmpty().startsWith("/api/media-proxy")) return raw
      val host = parsed.host?.lowercase().orEmpty()
      val isR2Domain = host.endsWith("grstudios.shop") || host == "grstudios.shop" ||
        host.contains("r2.cloudflarestorage.com") || host.contains("r2.dev")
      val knownHosts = listOfNotNull(albumsBucket, musicBucket, moviesBucket)
        .mapNotNull { Uri.parse(it.publicBaseUrl).host?.lowercase() }
      return if (isR2Domain || host in knownHosts) {
        mediaProxyUrl(parsed.buildUpon().scheme("https").build().toString())
      } else raw
    }

    val cleanKey = raw.removePrefix("./").trimStart('/')
    val bucket = when {
      cleanKey.startsWith("albums/", ignoreCase = true) -> albumsBucket ?: musicBucket
      cleanKey.startsWith("movies/", ignoreCase = true) -> moviesBucket
      cleanKey.startsWith("music/", ignoreCase = true) -> musicBucket
      isVideo -> moviesBucket ?: musicBucket
      else -> musicBucket ?: albumsBucket
    } ?: (if (isVideo) moviesBucket else musicBucket)!!

    val objectPath = cleanKey
      .split('/').filter { it.isNotBlank() }
      .joinToString("/") { Uri.encode(Uri.decode(it)) }
    if (objectPath.isBlank()) return null
    return mediaProxyUrl("${bucket.publicBaseUrl.trimEnd('/')}/$objectPath")
  }

  fun getUserAvatarUrl(userKey: String): String {
    val baseUrl = userAccountsBucket?.publicBaseUrl ?: "https://user-accounts.grstudios.shop"
    return "$baseUrl/$userKey"
  }

  fun resolveAvatarUrl(avatarUrl: String?): String? {
    val raw = avatarUrl?.trim()?.takeIf { it.isNotEmpty() } ?: return null
    val parsed = Uri.parse(raw)
    if (parsed.scheme.equals("https", true) || parsed.scheme.equals("http", true)) {
      return resolveArtworkUrl(raw, isAlbumArtwork = false)
    }
    val baseUrl = userAccountsBucket?.publicBaseUrl ?: "https://user-accounts.grstudios.shop"
    val objectPath = raw.removePrefix("./").trimStart('/')
    return mediaProxyUrl("$baseUrl/$objectPath")
  }
}
