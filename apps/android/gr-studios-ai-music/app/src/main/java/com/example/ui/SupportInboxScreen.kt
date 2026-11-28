package com.example.ui

import android.net.Uri
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AddPhotoAlternate
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudUpload
import androidx.compose.material.icons.filled.ConfirmationNumber
import androidx.compose.material.icons.filled.InsertDriveFile
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.data.FirebaseManager
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.launch

private val DarkNavySurface = Color(0xFF0F172A)
private val CardNavyBackground = Color(0xFF1E293B)
private val CyanAccent = Color(0xFF06B6D4)
private val TextSecondary = Color(0xFF94A3B8)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SupportInboxScreen(
    user: FirebaseUser,
    db: FirebaseFirestore,
    firebaseManager: FirebaseManager? = null,
    onOpenTicket: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()

    var tickets by remember { mutableStateOf<List<Map<String, Any>>>(emptyList()) }
    var isCreatingNew by remember { mutableStateOf(false) }

    // New Ticket Form State
    var subject by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("General Support") }
    var description by remember { mutableStateOf("") }
    val selectedAttachments = remember { mutableStateListOf<SelectedAttachment>() }

    var isSubmitting by remember { mutableStateOf(false) }
    var uploadStatusText by remember { mutableStateOf("") }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var createdTicketId by remember { mutableStateOf<String?>(null) }

    val filePickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetMultipleContents()
    ) { uris: List<Uri> ->
        uris.forEach { uri ->
            val info = resolveUriDetails(context, uri)
            if (info != null) {
                if (info.sizeBytes > 10 * 1024 * 1024) {
                    errorMessage = "File ${info.fileName} exceeds 10 MB limit."
                } else if (selectedAttachments.none { it.uri == uri }) {
                    if (selectedAttachments.size < 5) {
                        selectedAttachments.add(info)
                        errorMessage = null
                    } else {
                        errorMessage = "Maximum 5 attachments allowed per ticket."
                    }
                }
            }
        }
    }

    DisposableEffect(user.uid) {
        val ticketQuery = if(user.isEmailVerified && user.email?.lowercase()=="batmanbeyond349@gmail.com") db.collection("support_tickets") else db.collection("support_tickets").whereEqualTo("ownerUid", user.uid)
        val reg = ticketQuery
            .addSnapshotListener { snapshot, _ ->
                if (snapshot != null) {
                    tickets = snapshot.documents.map { doc ->
                        mutableMapOf<String, Any>("id" to doc.id).apply { putAll(doc.data.orEmpty()) }
                    }.sortedByDescending { (it["timestamp"] as? Timestamp)?.toDate()?.time ?: 0L }
                }
            }
        onDispose { reg.remove() }
    }

    Column(modifier = Modifier.fillMaxSize().background(DarkNavySurface).padding(16.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (isCreatingNew) {
                    IconButton(onClick = { isCreatingNew = false; errorMessage = null }) {
                        Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = Color.White)
                    }
                }
                Text(
                    if (isCreatingNew) "New Support Ticket" else "Support Inbox",
                    style = MaterialTheme.typography.titleLarge,
                    color = Color.White,
                    fontWeight = FontWeight.Bold
                )
            }
            IconButton(onClick = onDismiss) {
                Icon(Icons.Default.Close, contentDescription = "Close", tint = Color.White)
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        if (isCreatingNew) {
            if (createdTicketId != null) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = CardNavyBackground),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth().padding(vertical = 20.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(Icons.Default.CheckCircle, contentDescription = null, tint = CyanAccent, modifier = Modifier.size(60.dp))
                        Spacer(modifier = Modifier.height(12.dp))
                        Text("Support Ticket Created", style = MaterialTheme.typography.titleMedium, color = Color.White, fontWeight = FontWeight.Bold)
                        Spacer(modifier = Modifier.height(6.dp))
                        Text("Ticket Reference: $createdTicketId", color = CyanAccent, fontWeight = FontWeight.Bold)
                        Spacer(modifier = Modifier.height(10.dp))
                        Text("Your ticket is saved in the shared support inbox. You can track it and reply directly in your ticket thread.", color = TextSecondary, fontSize = 13.sp)
                        Spacer(modifier = Modifier.height(20.dp))
                        Button(
                            onClick = {
                                val ticketToOpen = createdTicketId!!
                                createdTicketId = null
                                isCreatingNew = false
                                onOpenTicket(ticketToOpen)
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = CyanAccent),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Open Ticket Chat", color = Color.Black, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            } else {
                LazyColumn(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    item {
                        OutlinedTextField(
                            value = subject,
                            onValueChange = { subject = it; errorMessage = null },
                            label = { Text("Subject *") },
                            placeholder = { Text("Short summary of your issue") },
                            singleLine = true,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = CyanAccent,
                                unfocusedBorderColor = Color(0xFF334155),
                                focusedLabelColor = CyanAccent,
                                unfocusedLabelColor = TextSecondary,
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White
                            ),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    item {
                        Text("Support Category", color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                        Spacer(modifier = Modifier.height(6.dp))
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            listOf("General Support", "Billing", "Playback", "Artist Tools").forEach { cat ->
                                FilterChip(
                                    selected = category == cat,
                                    onClick = { category = cat },
                                    label = { Text(cat, color = if (category == cat) Color.Black else Color.White, fontSize = 12.sp) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = CyanAccent,
                                        containerColor = CardNavyBackground
                                    )
                                )
                            }
                        }
                    }

                    item {
                        OutlinedTextField(
                            value = description,
                            onValueChange = { description = it; errorMessage = null },
                            label = { Text("Detailed Description *") },
                            placeholder = { Text("Please explain what you need help with...") },
                            minLines = 4,
                            maxLines = 6,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = CyanAccent,
                                unfocusedBorderColor = Color(0xFF334155),
                                focusedLabelColor = CyanAccent,
                                unfocusedLabelColor = TextSecondary,
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White
                            ),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    item {
                        Card(
                            colors = CardDefaults.cardColors(containerColor = CardNavyBackground),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text("Attachments (${selectedAttachments.size}/5)", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                    OutlinedButton(
                                        onClick = { filePickerLauncher.launch("image/*") },
                                        colors = ButtonDefaults.outlinedButtonColors(contentColor = CyanAccent),
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                                    ) {
                                        Icon(Icons.Default.AddPhotoAlternate, contentDescription = null, modifier = Modifier.size(16.dp))
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text("Add Screenshot", fontSize = 12.sp)
                                    }
                                }

                                if (selectedAttachments.isNotEmpty()) {
                                    Spacer(modifier = Modifier.height(8.dp))
                                    selectedAttachments.forEachIndexed { index, item ->
                                        Row(
                                            modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(6.dp)).background(DarkNavySurface).padding(8.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            if (item.mimeType.startsWith("image/")) {
                                                AsyncImage(
                                                    model = item.uri,
                                                    contentDescription = null,
                                                    contentScale = ContentScale.Crop,
                                                    modifier = Modifier.size(40.dp).clip(RoundedCornerShape(4.dp))
                                                )
                                            } else {
                                                Icon(Icons.Default.InsertDriveFile, contentDescription = null, tint = CyanAccent)
                                            }
                                            Spacer(modifier = Modifier.width(10.dp))
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(item.fileName, color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                                                Text(formatFileSize(item.sizeBytes), color = TextSecondary, fontSize = 10.sp)
                                            }
                                            IconButton(onClick = { selectedAttachments.removeAt(index) }) {
                                                Icon(Icons.Default.Close, contentDescription = "Remove", tint = Color.Red, modifier = Modifier.size(16.dp))
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    item {
                        if (isSubmitting) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp),
                                horizontalArrangement = Arrangement.Center,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                CircularProgressIndicator(color = CyanAccent, modifier = Modifier.size(22.dp))
                                Spacer(modifier = Modifier.width(10.dp))
                                Text(uploadStatusText.ifBlank { "Submitting ticket..." }, color = CyanAccent, fontSize = 13.sp)
                            }
                        } else {
                            Button(
                                onClick = {
                                    if (subject.isBlank() || description.isBlank()) {
                                        errorMessage = "Subject and Description are required."
                                        return@Button
                                    }

                                    isSubmitting = true
                                    errorMessage = null
                                    uploadStatusText = "Preparing ticket..."

                                    coroutineScope.launch {
                                        try {
                                            val ticketDocId = "ST-${System.currentTimeMillis().toString().takeLast(6)}"
                                            val uploadedUrls = mutableListOf<String>()

                                            if (selectedAttachments.isNotEmpty() && firebaseManager != null) {
                                                selectedAttachments.forEachIndexed { idx, item ->
                                                    uploadStatusText = "Uploading attachment ${idx + 1} of ${selectedAttachments.size}..."
                                                    val bytes = context.contentResolver.openInputStream(item.uri)?.use { it.readBytes() }
                                                    if (bytes != null && bytes.isNotEmpty()) {
                                                        val uploadRes = firebaseManager.uploadSupportAttachment(
                                                            uid = user.uid,
                                                            submissionId = ticketDocId,
                                                            fileName = item.fileName,
                                                            mimeType = item.mimeType,
                                                            bytes = bytes
                                                        )
                                                        if (uploadRes.isSuccess) {
                                                            uploadedUrls.add(uploadRes.getOrThrow())
                                                        } else {
                                                            Log.w("SupportTicket", "Attachment upload warning: ${uploadRes.exceptionOrNull()?.message}")
                                                        }
                                                    }
                                                }
                                            }

                                            uploadStatusText = "Saving support ticket..."
                                            val ticketPayload = mapOf(
                                                "ticketId" to ticketDocId,
                                                "ownerUid" to user.uid,
                                                "userEmail" to (user.email ?: "Unknown User"),
                                                "title" to subject.trim(),
                                                "category" to category,
                                                "description" to description.trim(),
                                                "attachmentUrls" to uploadedUrls,
                                                "status" to "Open",
                                                "timestamp" to Timestamp.now(),
                                                "participants" to listOf(user.uid, "support_team")
                                            )

                                            db.collection("support_tickets").document(ticketDocId).set(ticketPayload)
                                                .addOnSuccessListener {
                                                    // Add initial description as first chat message
                                                    val firstMsg = mapOf(
                                                        "senderUid" to user.uid,
                                                        "senderEmail" to (user.email ?: user.uid),
                                                        "content" to description.trim(),
                                                        "attachmentUrls" to uploadedUrls,
                                                        "timestamp" to Timestamp.now()
                                                    )
                                                    db.collection("support_tickets").document(ticketDocId)
                                                        .collection("messages").add(firstMsg)

                                                    // Dispatch email notification trigger
                                                    val mailTrigger = mapOf(
                                                        "to" to listOf("support@grstudios.shop", "noreply@grstudios.shop"),
                                                        "message" to mapOf(
                                                            "subject" to "[Support Ticket #$ticketDocId] $category: $subject",
                                                            "text" to "New Support Ticket #$ticketDocId from ${user.email}:\n\nCategory: $category\nSubject: $subject\nDescription: $description\n\nAttachments: ${uploadedUrls.joinToString()}"
                                                        ),
                                                        "createdAt" to Timestamp.now()
                                                    )
                                                    db.collection("mail").add(mailTrigger)

                                                    isSubmitting = false
                                                    createdTicketId = ticketDocId
                                                }
                                                .addOnFailureListener { ex ->
                                                    isSubmitting = false
                                                    errorMessage = "Database submission failed: ${ex.localizedMessage}"
                                                }
                                        } catch (e: Exception) {
                                            isSubmitting = false
                                            errorMessage = "Submission error: ${e.localizedMessage}"
                                        }
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = CyanAccent),
                                modifier = Modifier.fillMaxWidth().height(48.dp)
                            ) {
                                Icon(Icons.Default.CloudUpload, contentDescription = null, tint = Color.Black)
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Submit Ticket", color = Color.Black, fontWeight = FontWeight.Bold)
                            }
                        }

                        errorMessage?.let { err ->
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(err, color = Color.Red, fontSize = 12.sp)
                        }
                    }
                }
            }
        } else {
            Button(
                onClick = {
                    subject = ""
                    description = ""
                    selectedAttachments.clear()
                    createdTicketId = null
                    errorMessage = null
                    isCreatingNew = true
                },
                colors = ButtonDefaults.buttonColors(containerColor = CyanAccent),
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Default.Add, contentDescription = null, tint = Color.Black)
                Spacer(modifier = Modifier.width(8.dp))
                Text("Create New Support Ticket", color = Color.Black, fontWeight = FontWeight.Bold)
            }

            Spacer(modifier = Modifier.height(16.dp))

            if (tickets.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("No support tickets found.", color = TextSecondary, fontSize = 14.sp)
                }
            } else {
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(tickets) { ticket ->
                        val ticketId = ticket["id"] as? String ?: ticket["ticketId"] as? String ?: ""
                        Card(
                            colors = CardDefaults.cardColors(containerColor = CardNavyBackground),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth().clickable { onOpenTicket(ticketId) }
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = (ticket["title"] as? String) ?: "Support Request",
                                        color = Color.White,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 15.sp,
                                        modifier = Modifier.weight(1f)
                                    )
                                    Text(
                                        text = "#${ticketId.takeLast(6)}",
                                        color = TextSecondary,
                                        fontSize = 11.sp
                                    )
                                }
                                Spacer(modifier = Modifier.height(4.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = "Category: ${(ticket["category"] as? String) ?: "General"}",
                                        color = TextSecondary,
                                        fontSize = 12.sp
                                    )
                                    Text(
                                        text = "Status: ${(ticket["status"] as? String) ?: "Open"}",
                                        color = CyanAccent,
                                        fontWeight = FontWeight.SemiBold,
                                        fontSize = 12.sp
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
