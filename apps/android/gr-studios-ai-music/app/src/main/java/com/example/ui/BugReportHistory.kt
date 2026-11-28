package com.example.ui
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.firestore.FirebaseFirestore
@Composable
fun BugReportHistory(user:FirebaseUser,db:FirebaseFirestore){
 var reports by remember(user.uid){mutableStateOf<List<Map<String,Any>>>(emptyList())};var expanded by remember{mutableStateOf(false)};var error by remember{mutableStateOf<String?>(null)}
 val founder=user.isEmailVerified&&user.email?.lowercase()=="batmanbeyond349@gmail.com"
 DisposableEffect(user.uid){val query=if(founder)db.collection("bug_reports")else db.collection("bug_reports").whereEqualTo("reporterUid",user.uid)
  val reg=query.addSnapshotListener{s,e->if(e!=null)error=e.localizedMessage else reports=s?.documents?.map{mapOf("id" to it.id)+it.data.orEmpty()}.orEmpty()};onDispose{reg.remove()}}
 TextButton(onClick={expanded=!expanded}){Text(if(expanded)"Hide reports" else "${if(founder)"All" else "Your"} bug reports (${reports.size})")}
 if (expanded) {
  Column(verticalArrangement=Arrangement.spacedBy(8.dp)) {
   reports.forEach { report ->
    Card(Modifier.fillMaxWidth()) {
     Column(Modifier.padding(12.dp)) {
      Text(report["title"].toString())
      Text("Status: ${report["status"] ?: "Open"}")
      Text(report["description"].toString())
      if (founder) {
       TextButton(onClick={db.collection("bug_reports").document(report["id"].toString()).update("status","Resolved").addOnFailureListener{error=it.localizedMessage}}) { Text("Mark resolved") }
      }
     }
    }
   }
  }
 }
 error?.let{Text(it,color=Color.Red)}
}
