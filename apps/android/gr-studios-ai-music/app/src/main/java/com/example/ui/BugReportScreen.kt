package com.example.ui

import android.content.Context
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddPhotoAlternate
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudUpload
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
import android.util.Log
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

data class SelectedAttachment(
    val uri: Uri,
    val fileName: String,
    val mimeType: String,
    val sizeBytes: Long
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BugReportScreen(
    user: FirebaseUser,
    db: FirebaseFirestore,
    firebaseManager: FirebaseManager? = null,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()

    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var stepsToReproduce by remember { mutableStateOf("") }
    var expectedBehavior by remember { mutableStateOf("") }
    var actualBehavior by remember { mutableStateOf("") }
    var severity by remember { mutableStateOf("Medium") }

    val selectedAttachments = remember { mutableStateListOf<SelectedAttachment>() }
    var isSubmitting by remember { mutableStateOf(false) }
    var uploadStatusText by remember { mutableStateOf("") }
    var submittedReportId by remember { mutableStateOf<String?>(null) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    val filePickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetMultipleContents()
    ) { uris: List<Uri> ->
        uris.forEach { uri ->
            val info = resolveUriDetails(context, uri)
            if (info != null) {
                if (info.sizeBytes > 10 * 1024 * 1024) {
                    errorMessage = "File ${info.fileName} exceeds the 10 MB limit."
                } else if (selectedAttachments.none { it.uri == uri }) {
                    if (selectedAttachments.size < 5) {
                        selectedAttachments.add(info)
                        errorMessage = null
                    } else {
                        errorMessage = "Maximum 5 attachments permitted per report."
                    }
                }
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(DarkNavySurface)
            .padding(16.dp)
            .verticalScroll(rememberScrollState())
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(bottom = 12.dp)
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = Color.White)
            }
            Spacer(modifier = Modifier.width(8.dp))
            Text("Report a Bug", style = MaterialTheme.typography.titleLarge, color = Color.White, fontWeight = FontWeight.Bold)
        }

        BugReportHistory(user,db)
        if (submittedReportId != null) {
            Card(
                colors = CardDefaults.cardColors(containerColor = CardNavyBackground),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 24.dp)
            ) {
                Column(
                    modifier = Modifier.padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Icon(
                        imageVector = Icons.Default.CheckCircle,
                        contentDescription = "Success",
                        tint = CyanAccent,
                        modifier = Modifier.size(64.dp)
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                    Text(
                        text = "Bug Report Submitted",
                        style = MaterialTheme.typography.titleLarge,
                        color = Color.White,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Report Reference: $submittedReportId",
                        color = CyanAccent,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 15.sp
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(
                        text = "Your report is saved and available in support on the app and website.",
                        color = TextSecondary,
                        fontSize = 13.sp
                    )
                    Spacer(modifier = Modifier.height(24.dp))
                    Button(
                        onClick = onBack,
                        colors = ButtonDefaults.buttonColors(containerColor = CyanAccent),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Return to App", color = Color.Black, fontWeight = FontWeight.Bold)
                    }
                }
            }
        } else {
            OutlinedTextField(
                value = title,
                onValueChange = { title = it; errorMessage = null },
                label = { Text("Bug Title *") },
                placeholder = { Text("e.g. Video player controls overlap in landscape") },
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
            Spacer(modifier = Modifier.height(12.dp))

            OutlinedTextField(
                value = description,
                onValueChange = { description = it; errorMessage = null },
                label = { Text("Problem Description *") },
                placeholder = { Text("Describe what happened in detail") },
                minLines = 3,
                maxLines = 5,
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
            Spacer(modifier = Modifier.height(12.dp))

            OutlinedTextField(
                value = stepsToReproduce,
                onValueChange = { stepsToReproduce = it; errorMessage = null },
                label = { Text("Steps to Reproduce *") },
                placeholder = { Text("1. Open Videos tab\n2. Tap Fullscreen\n3. Rotate device") },
                minLines = 3,
                maxLines = 5,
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
            Spacer(modifier = Modifier.height(12.dp))

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = expectedBehavior,
                    onValueChange = { expectedBehavior = it },
                    label = { Text("Expected Behavior") },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = CyanAccent,
                        unfocusedBorderColor = Color(0xFF334155),
                        focusedLabelColor = CyanAccent,
                        unfocusedLabelColor = TextSecondary,
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White
                    ),
                    modifier = Modifier.weight(1f)
                )
                OutlinedTextField(
                    value = actualBehavior,
                    onValueChange = { actualBehavior = it },
                    label = { Text("Actual Behavior") },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = CyanAccent,
                        unfocusedBorderColor = Color(0xFF334155),
                        focusedLabelColor = CyanAccent,
                        unfocusedLabelColor = TextSecondary,
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White
                    ),
                    modifier = Modifier.weight(1f)
                )
            }
            Spacer(modifier = Modifier.height(12.dp))

            Text("Severity", color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            Spacer(modifier = Modifier.height(6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("Low", "Medium", "High", "Critical").forEach { s ->
                    FilterChip(
                        selected = severity == s,
                        onClick = { severity = s },
                        label = { Text(s, color = if (severity == s) Color.Black else Color.White) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = CyanAccent,
                            containerColor = CardNavyBackground
                        )
                    )
                }
            }
            Spacer(modifier = Modifier.height(16.dp))

            // ATTACHMENT SECTION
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
                        Text(
                            text = "Attachments & Evidence (${selectedAttachments.size}/5)",
                            color = Color.White,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 14.sp
                        )
                        OutlinedButton(
                            onClick = { filePickerLauncher.launch("image/*") },
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = CyanAccent),
                            border = ButtonDefaults.outlinedButtonBorder.copy(brush = androidx.compose.ui.graphics.SolidColor(CyanAccent)),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                        ) {
                            Icon(Icons.Default.AddPhotoAlternate, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Attach Screenshot", fontSize = 12.sp)
                        }
                    }

                    if (selectedAttachments.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(10.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            selectedAttachments.forEachIndexed { index, item ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(Color(0xFF0F172A))
                                        .padding(8.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    if (item.mimeType.startsWith("image/")) {
                                        AsyncImage(
                                            model = item.uri,
                                            contentDescription = "Preview",
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier
                                                .size(44.dp)
                                                .clip(RoundedCornerShape(6.dp))
                                        )
                                    } else {
                                        Box(
                                            modifier = Modifier
                                                .size(44.dp)
                                                .clip(RoundedCornerShape(6.dp))
                                                .background(CardNavyBackground),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(Icons.Default.InsertDriveFile, contentDescription = null, tint = CyanAccent)
                                        }
                                    }
                                    Spacer(modifier = Modifier.width(10.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(item.fileName, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                        Text(formatFileSize(item.sizeBytes), color = TextSecondary, fontSize = 11.sp)
                                    }
                                    IconButton(onClick = { selectedAttachments.removeAt(index) }) {
                                        Icon(Icons.Default.Close, contentDescription = "Remove", tint = Color.Red, modifier = Modifier.size(18.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(20.dp))

            if (isSubmitting) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CircularProgressIndicator(color = CyanAccent, modifier = Modifier.size(24.dp))
                    Spacer(modifier = Modifier.width(12.dp))
                    Text(uploadStatusText.ifBlank { "Submitting bug report..." }, color = CyanAccent, fontSize = 14.sp)
                }
            } else {
                Button(
                    onClick = {
                        if (title.isBlank() || description.isBlank() || stepsToReproduce.isBlank()) {
                            errorMessage = "Please fill in Bug Title, Description, and Steps to Reproduce."
                            return@Button
                        }

                        isSubmitting = true
                        errorMessage = null
                        uploadStatusText = "Preparing submission..."

                        coroutineScope.launch {
                            try {
                                val reportDocId = "BUG-${System.currentTimeMillis().toString().takeLast(6)}"
                                val uploadedUrls = mutableListOf<String>()

                                if (selectedAttachments.isNotEmpty() && firebaseManager != null) {
                                    selectedAttachments.forEachIndexed { idx, item ->
                                        uploadStatusText = "Uploading attachment ${idx + 1} of ${selectedAttachments.size}..."
                                        val bytes = context.contentResolver.openInputStream(item.uri)?.use { it.readBytes() }
                                        if (bytes != null && bytes.isNotEmpty()) {
                                            val uploadRes = firebaseManager.uploadSupportAttachment(
                                                uid = user.uid,
                                                submissionId = reportDocId,
                                                fileName = item.fileName,
                                                mimeType = item.mimeType,
                                                bytes = bytes
                                            )
                                            if (uploadRes.isSuccess) {
                                                uploadedUrls.add(uploadRes.getOrThrow())
                                            } else {
                                                Log.w("BugReport", "Attachment upload warning: ${uploadRes.exceptionOrNull()?.message}")
                                            }
                                        }
                                    }
                                }

                                uploadStatusText = "Saving bug report..."
                                val reportPayload = mapOf(
                                    "reportId" to reportDocId,
                                    "reporterUid" to user.uid,
                                    "reporterEmail" to (user.email ?: "Unknown User"),
                                    "title" to title.trim(),
                                    "description" to description.trim(),
                                    "stepsToReproduce" to stepsToReproduce.trim(),
                                    "expectedBehavior" to expectedBehavior.trim(),
                                    "actualBehavior" to actualBehavior.trim(),
                                    "severity" to severity,
                                    "deviceModel" to "${Build.MANUFACTURER} ${Build.MODEL}",
                                    "androidVersion" to "Android ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT})",
                                    "appVersion" to "1.0.0-PROD",
                                    "attachmentUrls" to uploadedUrls,
                                    "status" to "Open",
                                    "timestamp" to Timestamp.now()
                                )

                                db.collection("bug_reports").document(reportDocId).set(reportPayload)
                                    .addOnSuccessListener {
                                        // Dispatch support notification trigger to mail inbox
                                        val mailTrigger = mapOf(
                                            "to" to listOf("support@grstudios.shop", "noreply@grstudios.shop"),
                                            "template" to mapOf(
                                                "name" to "bug_report_alert",
                                                "data" to mapOf(
                                                    "reportId" to reportDocId,
                                                    "reporterEmail" to (user.email ?: user.uid),
                                                    "title" to title.trim(),
                                                    "severity" to severity,
                                                    "description" to description.trim(),
                                                    "steps" to stepsToReproduce.trim(),
                                                    "device" to "${Build.MANUFACTURER} ${Build.MODEL} (Android ${Build.VERSION.RELEASE})"
                                                )
                                            ),
                                            "message" to mapOf(
                                                "subject" to "[Bug Report #$reportDocId] $severity: $title",
                                                "text" to "New Bug Report $reportDocId from ${user.email}:\n\nTitle: $title\nSeverity: $severity\nDescription: $description\nSteps: $stepsToReproduce\nDevice: ${Build.MANUFACTURER} ${Build.MODEL}\n\nAttachments: ${uploadedUrls.joinToString()}"
                                            ),
                                            "createdAt" to Timestamp.now()
                                        )
                                        db.collection("mail").add(mailTrigger)

                                        isSubmitting = false
                                        submittedReportId = reportDocId
                                    }
                                    .addOnFailureListener { ex ->
                                        isSubmitting = false
                                        errorMessage = "Database submission failed: ${ex.localizedMessage}"
                                    }
                            } catch (e: Exception) {
                                isSubmitting = false
                                errorMessage = "Submission failed: ${e.localizedMessage}"
                            }
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = CyanAccent),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Icon(Icons.Default.CloudUpload, contentDescription = null, tint = Color.Black)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Submit Bug Report", color = Color.Black, fontWeight = FontWeight.Bold)
                }
            }

            errorMessage?.let { err ->
                Spacer(modifier = Modifier.height(10.dp))
                Text(err, color = Color.Red, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

fun resolveUriDetails(context: Context, uri: Uri): SelectedAttachment? {
    return try {
        val resolver = context.contentResolver
        val mimeType = resolver.getType(uri) ?: "image/png"
        var fileName = "attachment_${System.currentTimeMillis()}"
        var sizeBytes = 0L

        resolver.query(uri, null, null, null, null)?.use { cursor ->
            val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            val sizeIndex = cursor.getColumnIndex(OpenableColumns.SIZE)
            if (cursor.moveToFirst()) {
                if (nameIndex != -1) fileName = cursor.getString(nameIndex) ?: fileName
                if (sizeIndex != -1) sizeBytes = cursor.getLong(sizeIndex)
            }
        }
        SelectedAttachment(uri = uri, fileName = fileName, mimeType = mimeType, sizeBytes = sizeBytes)
    } catch (e: Exception) {
        null
    }
}

fun formatFileSize(bytes: Long): String {
    if (bytes <= 0) return "0 B"
    val kb = bytes / 1024.0
    val mb = kb / 1024.0
    return if (mb >= 1.0) String.format("%.2f MB", mb) else String.format("%.1f KB", kb)
}
