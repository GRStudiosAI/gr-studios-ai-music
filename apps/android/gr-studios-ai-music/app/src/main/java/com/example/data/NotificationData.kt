package com.example.data

import com.google.firebase.Timestamp

data class Notification(
    val id: String = "",
    val recipientUid: String = "",
    val eventType: String = "",
    val actorUid: String? = null,
    val message: String = "",
    val timestamp: Timestamp = Timestamp.now(),
    val isRead: Boolean = false,
    val relatedContentType: String? = null,
    val relatedContentId: String? = null,
    val destinationRoute: String? = null
)
