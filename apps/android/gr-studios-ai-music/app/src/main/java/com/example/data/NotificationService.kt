package com.example.data

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import com.example.MainActivity
import com.example.R
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class NotificationService : FirebaseMessagingService() {

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        val user = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser ?: return
        val recipient = remoteMessage.data["recipientUid"]
        if (!recipient.isNullOrBlank() && recipient != user.uid) return
        val title = remoteMessage.data["title"] ?: "GR Studios Music"
        val message = remoteMessage.data["body"] ?: "New activity."
        FirebaseManager.getFirestoreDb(this).collection("users").document(user.uid).collection("preferences").document("account").get().addOnSuccessListener { settings ->
            if (com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid != user.uid) return@addOnSuccessListener
            val type=remoteMessage.data["eventType"]
            if(settings.getBoolean("pushNotifications")==false || (type=="patch"&&settings.getBoolean("patchNotifications")==false) || (type=="release"&&settings.getBoolean("releaseNotifications")==false) || (type in listOf("like","follow")&&settings.getBoolean("socialNotifications")==false))return@addOnSuccessListener
            sendNotification(title,message)
        }
    }

    private fun sendNotification(title: String, message: String) {
        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            this, 0, intent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val channelId = "Social"
        val builder = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(message)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId, "Social Notifications", NotificationManager.IMPORTANCE_DEFAULT
            )
            manager.createNotificationChannel(channel)
        }
        manager.notify((System.currentTimeMillis() % Int.MAX_VALUE).toInt(), builder.build())
    }
}

