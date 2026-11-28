package com.example.data

import android.content.Context
import android.os.StatFs
import android.util.Log
import com.example.Track
import com.example.data.DownloadMetadata
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

data class DownloadedTrack(
    val id: String,
    val title: String,
    val artist: String,
    val album: String,
    val duration: String,
    val localFilePath: String,
    val fileSizeBytes: Long,
    val downloadedAt: Long,
    val quality: String,
    val coverUrl: String? = null,
    val isVideo: Boolean = false
)

class OfflineDownloadManager(private val context: Context, private val db: FirebaseFirestore) {
    private val auth = FirebaseAuth.getInstance()
    private val downloadRequests=java.util.concurrent.ConcurrentHashMap<String,String>()

    private val downloadsDir: File get() = File(context.filesDir, "offline_tracks/${auth.currentUser?.uid ?: "signed_out"}").apply { mkdirs() }
    private val metaFile: File get() = File(downloadsDir, "metadata.json")

    private val _downloadedTracks = MutableStateFlow<List<DownloadedTrack>>(emptyList())
    val downloadedTracks: StateFlow<List<DownloadedTrack>> = _downloadedTracks.asStateFlow()

    private val _downloadingIds = MutableStateFlow<Set<String>>(emptySet())
    val downloadingIds: StateFlow<Set<String>> = _downloadingIds.asStateFlow()

    private val _totalBytesUsed = MutableStateFlow<Long>(0L)
    val totalBytesUsed: StateFlow<Long> = _totalBytesUsed.asStateFlow()

    private val _availableBytes = MutableStateFlow<Long>(0L)
    val availableBytes: StateFlow<Long> = _availableBytes.asStateFlow()

    init {
        auth.addAuthStateListener { _downloadedTracks.value = emptyList(); loadMetadata(); updateStorageStats() }
        loadMetadata()
        updateStorageStats()
    }

    fun isDownloaded(trackId: String): Boolean {
        return _downloadedTracks.value.any { it.id == trackId && !it.isVideo }
    }

    fun getDownloadedTrack(trackId: String): DownloadedTrack? {
        return _downloadedTracks.value.find { it.id == trackId && !it.isVideo }
    }

    fun getLocalFile(trackId: String): File? {
        val dt = getDownloadedTrack(trackId) ?: return null
        val file = File(dt.localFilePath)
        return if (file.exists() && file.length() > 0) file else null
    }

    private fun loadMetadata() {
        val list = mutableListOf<DownloadedTrack>()
        try {
            if (metaFile.exists()) {
                val jsonStr = metaFile.readText()
                val array = JSONArray(jsonStr)
                for (i in 0 until array.length()) {
                    val obj = array.getJSONObject(i)
                    val path = obj.getString("localFilePath")
                    val file = File(path)
                    // Only keep if the actual media file is physically present on disk
                    if (file.exists() && file.length() > 0) {
                        list.add(
                            DownloadedTrack(
                                id = obj.getString("id"),
                                title = obj.getString("title"),
                                artist = obj.optString("artist", "GR Studios AI"),
                                album = obj.optString("album", "Master Release"),
                                duration = obj.optString("duration", "—"),
                                localFilePath = path,
                                fileSizeBytes = file.length(),
                                downloadedAt = obj.optLong("downloadedAt", System.currentTimeMillis()),
                                quality = obj.optString("quality", "FLAC (Lossless)"),
                                coverUrl = obj.optString("coverUrl").takeIf { it.isNotBlank() },
                                isVideo = obj.optBoolean("isVideo", false)
                            )
                        )
                    }
                }
            }
        } catch (e: Exception) {
            Log.w("OfflineDownloadManager", "Failed to load download metadata: ${e.message}")
        }
        _downloadedTracks.value = list
        saveMetadataInternal(list)
    }

    private fun saveMetadataInternal(list: List<DownloadedTrack>) {
        try {
            val array = JSONArray()
            for (t in list) {
                val obj = JSONObject().apply {
                    put("id", t.id)
                    put("title", t.title)
                    put("artist", t.artist)
                    put("album", t.album)
                    put("duration", t.duration)
                    put("localFilePath", t.localFilePath)
                    put("fileSizeBytes", t.fileSizeBytes)
                    put("downloadedAt", t.downloadedAt)
                    put("quality", t.quality)
                    put("coverUrl", t.coverUrl ?: "")
                    put("isVideo", t.isVideo)
                }
                array.put(obj)
            }
            metaFile.writeText(array.toString(2))
        } catch (e: Exception) {
            Log.w("OfflineDownloadManager", "Failed to save metadata: ${e.message}")
        }
    }

    fun updateStorageStats() {
        try {
            val files = downloadsDir.listFiles() ?: emptyArray()
            val used = files.sumOf { it.length() }
            _totalBytesUsed.value = used

            val stat = StatFs(downloadsDir.path)
            _availableBytes.value = stat.availableBytes
        } catch (e: Exception) {
            Log.w("OfflineDownloadManager", "Error calculating storage: ${e.message}")
        }
    }

    suspend fun downloadTrack(
        track: Track,
        quality: String = "FLAC (Lossless)",
        r2Config: R2ConfigManager? = null,
        useCredits: Boolean = false,
        onProgress: (Int) -> Unit = {}
    ): Result<DownloadedTrack> = withContext(Dispatchers.IO) {
        if (track.isVideo || !track.videoUrl.isNullOrBlank()) return@withContext Result.failure(IllegalArgumentException("Videos are streaming only and cannot be downloaded."))
        val account = auth.currentUser ?: return@withContext Result.failure(IllegalStateException("Sign in required."))
        val downloadingUid = account.uid
        val requestKey="${account.uid}:${track.id}"
        val requestId=downloadRequests.computeIfAbsent(requestKey){java.util.UUID.randomUUID().toString()}
        val rawUrl = try { com.example.network.MemberApi.request(account,"downloads/artist_catalog/${track.id}?requestId=$requestId&useCredits=$useCredits").getString("url") }
          catch(e:Exception){return@withContext Result.failure(e)}
        if (rawUrl.isNullOrBlank()) {
            return@withContext Result.failure(IllegalArgumentException("No valid media URL for ${track.title}"))
        }
        val targetUrl = rawUrl

        val trackId = track.id
        _downloadingIds.value = _downloadingIds.value + trackId

        try {
            val ext = android.net.Uri.parse(rawUrl).lastPathSegment?.substringAfterLast('.', if(track.isVideo)"mp4" else "mp3")?.takeIf{it.length in 2..5} ?: if(track.isVideo)"mp4" else "mp3"
            val safeName = "${track.id}_${System.currentTimeMillis()}.$ext"
            val destFile = File(downloadsDir, safeName)

            val url = URL(targetUrl)
            val connection = (url.openConnection() as HttpURLConnection).apply {
                connectTimeout = 15000
                readTimeout = 30000
                setRequestProperty("User-Agent", "GRStudiosMusic-Android/1.0")
                instanceFollowRedirects = true
            }

            val responseCode = connection.responseCode
            if (responseCode !in 200..299) {
                throw IllegalStateException("Server returned HTTP $responseCode for download")
            }

            val contentLength = connection.contentLength
            val inputStream = connection.inputStream
            val outputStream = FileOutputStream(destFile)

            val buffer = ByteArray(8192)
            var bytesRead: Int
            var totalRead: Long = 0

            inputStream.use { input ->
                outputStream.use { output ->
                    while (input.read(buffer).also { bytesRead = it } != -1) {
                        output.write(buffer, 0, bytesRead)
                        totalRead += bytesRead
                        if (contentLength > 0) {
                            val percent = ((totalRead * 100) / contentLength).toInt().coerceIn(0, 100)
                            onProgress(percent)
                        }
                    }
                }
            }

            if (auth.currentUser?.uid != downloadingUid) return@withContext Result.failure(IllegalStateException("Account changed during download."))
            val downloadedTrack = DownloadedTrack(
                id = track.id,
                title = track.title,
                artist = track.artist,
                album = track.album,
                duration = track.duration,
                localFilePath = destFile.absolutePath,
                fileSizeBytes = destFile.length(),
                downloadedAt = System.currentTimeMillis(),
                quality = quality,
                coverUrl = track.coverUrl,
                isVideo = track.isVideo
            )

            val updatedList = _downloadedTracks.value.filter { it.id != track.id } + downloadedTrack
            _downloadedTracks.value = updatedList
            saveMetadataInternal(updatedList)
            syncWithFirestore(downloadedTrack)
            updateStorageStats()
            
            downloadRequests.remove(requestKey)
            Result.success(downloadedTrack)
        } catch (e: Exception) {
            Log.e("OfflineDownloadManager", "Failed to download track ${track.title}", e)
            Result.failure(e)
        } finally {
            _downloadingIds.value = _downloadingIds.value - trackId
        }
    }

    private fun syncWithFirestore(track: DownloadedTrack) {
        val uid = auth.currentUser?.uid ?: return
        val downloadDoc = DownloadMetadata(
            id = track.id,
            userId = uid,
            trackId = track.id,
            title = track.title,
            artist = track.artist,
            album = track.album,
            duration = track.duration,
            quality = track.quality,
            isVideo = track.isVideo,
            coverUrl = track.coverUrl
        )
        db.collection("users").document(uid).collection("downloads").document(track.id)
            .set(downloadDoc)
            .addOnFailureListener { e -> Log.e("OfflineDownloadManager", "Sync to Firestore failed", e) }
    }

    suspend fun deleteDownloadedTrack(trackId: String): Boolean = withContext(Dispatchers.IO) {
        val dt = getDownloadedTrack(trackId) ?: return@withContext false
        val file = File(dt.localFilePath)
        if (file.exists()) {
            file.delete()
        }
        val updated = _downloadedTracks.value.filter { it.id != trackId }
        _downloadedTracks.value = updated
        saveMetadataInternal(updated)
        updateStorageStats()
        true
    }
}
