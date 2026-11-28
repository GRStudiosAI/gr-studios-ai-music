package com.example.data

import com.example.Track
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.Exclude
import com.google.firebase.firestore.ServerTimestamp

data class DownloadMetadata(
    @DocumentId val id: String = "",
    val userId: String = "",
    val trackId: String = "",
    val title: String = "",
    val artist: String = "",
    val album: String = "",
    val duration: String = "",
    val quality: String = "",
    val isVideo: Boolean = false,
    val coverUrl: String? = null,
    @ServerTimestamp val downloadedAt: Timestamp? = null
) {
    @get:Exclude
    val downloadedAtMillis: Long
        get() = downloadedAt?.toDate()?.time ?: System.currentTimeMillis()
}
