package com.example.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.firestore.FirebaseFirestore
import java.text.SimpleDateFormat
import java.util.Locale

private val DarkNavySurface = Color(0xFF0F172A)
private val CardNavyBackground = Color(0xFF1E293B)
private val CyanAccent = Color(0xFF06B6D4)
private val TextSecondary = Color(0xFF94A3B8)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SupportChatScreen(
    user: FirebaseUser,
    db: FirebaseFirestore,
    ticketId: String,
    onBack: () -> Unit
) {
    var messages by remember { mutableStateOf<List<Map<String, Any>>>(emptyList()) }
    var messageText by remember { mutableStateOf("") }
    var ticketTitle by remember { mutableStateOf("Support Ticket #$ticketId") }

    LaunchedEffect(ticketId) {
        db.collection("support_tickets").document(ticketId).get().addOnSuccessListener { doc ->
            if (doc != null && doc.exists()) {
                ticketTitle = doc.getString("title") ?: "Support Ticket #$ticketId"
            }
        }
    }

    DisposableEffect(ticketId) {
        val reg = db.collection("support_tickets").document(ticketId).collection("messages")
            .addSnapshotListener { snapshot, _ ->
                if (snapshot != null) {
                    messages = snapshot.documents.map { doc ->
                        mutableMapOf<String, Any>("id" to doc.id).apply { putAll(doc.data.orEmpty()) }
                    }.sortedBy { (it["timestamp"] as? Timestamp)?.toDate()?.time ?: 0L }
                }
            }
        onDispose { reg.remove() }
    }

    Column(modifier = Modifier.fillMaxSize().background(DarkNavySurface).padding(16.dp).imePadding()) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(bottom = 12.dp)
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = Color.White)
            }
            Spacer(modifier = Modifier.width(8.dp))
            Column {
                Text(
                    text = ticketTitle,
                    style = MaterialTheme.typography.titleMedium,
                    color = Color.White,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1
                )
                Text(
                    text = "Ticket Ref: #$ticketId",
                    color = CyanAccent,
                    fontSize = 11.sp
                )
            }
        }

        LazyColumn(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(8.dp),
            contentPadding = PaddingValues(vertical = 8.dp)
        ) {
            items(messages) { msg ->
                val senderUid = (msg["senderUid"] as? String).orEmpty()
                val isUserMsg = senderUid == user.uid
                val content = (msg["content"] as? String).orEmpty()
                val timestamp = (msg["timestamp"] as? Timestamp)?.toDate()
                val attachments = (msg["attachmentUrls"] as? List<*>)?.mapNotNull { it as? String }.orEmpty()

                val timeStr = remember(timestamp) {
                    if (timestamp != null) {
                        SimpleDateFormat("MMM d, h:mm a", Locale.getDefault()).format(timestamp)
                    } else ""
                }

                Box(
                    modifier = Modifier.fillMaxWidth(),
                    contentAlignment = if (isUserMsg) Alignment.CenterEnd else Alignment.CenterStart
                ) {
                    Card(
                        colors = CardDefaults.cardColors(
                            containerColor = if (isUserMsg) CardNavyBackground else Color(0xFF1E293B)
                        ),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.widthIn(max = 280.dp)
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(
                                text = if (isUserMsg) "You" else "GR Support Team",
                                color = if (isUserMsg) CyanAccent else Color(0xFF8B5CF6),
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = content,
                                color = Color.White,
                                fontSize = 14.sp
                            )

                            if (attachments.isNotEmpty()) {
                                Spacer(modifier = Modifier.height(8.dp))
                                attachments.forEach { url ->
                                    SharedSupportImage(
                                        reference = url,
                                        user = user,
                                        contentDescription = "Attachment",
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(140.dp)
                                            .clip(RoundedCornerShape(8.dp))
                                    )
                                    Spacer(modifier = Modifier.height(4.dp))
                                }
                            }

                            if (timeStr.isNotBlank()) {
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = timeStr,
                                    color = TextSecondary,
                                    fontSize = 10.sp,
                                    modifier = Modifier.align(Alignment.End)
                                )
                            }
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(8.dp))

        Row(verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = messageText,
                onValueChange = { messageText = it },
                placeholder = { Text("Type a message...") },
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = CyanAccent,
                    unfocusedBorderColor = Color(0xFF334155),
                    focusedTextColor = Color.White,
                    unfocusedTextColor = Color.White
                ),
                modifier = Modifier.weight(1f)
            )
            Spacer(modifier = Modifier.width(8.dp))
            IconButton(
                onClick = {
                    if (messageText.isNotBlank()) {
                        val text = messageText.trim()
                        messageText = ""
                        db.collection("support_tickets").document(ticketId).collection("messages").add(
                            mapOf(
                                "senderUid" to user.uid,
                                "senderEmail" to (user.email ?: user.uid),
                                "content" to text,
                                "timestamp" to Timestamp.now()
                            )
                        )
                    }
                },
                modifier = Modifier.size(48.dp).background(CyanAccent, RoundedCornerShape(12.dp))
            ) {
                Icon(Icons.Default.Send, contentDescription = "Send", tint = Color.Black)
            }
        }
    }
}
