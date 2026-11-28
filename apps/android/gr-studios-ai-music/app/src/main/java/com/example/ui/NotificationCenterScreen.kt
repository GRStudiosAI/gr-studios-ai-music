package com.example.ui
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.firestore.FirebaseFirestore
@Composable
fun NotificationCenterScreen(user:FirebaseUser,db:FirebaseFirestore,onDismiss:()->Unit){
 var notifications by remember(user.uid){mutableStateOf<List<Map<String,Any>>>(emptyList())};var patches by remember(user.uid){mutableStateOf<List<Map<String,Any>>>(emptyList())};var preferences by remember(user.uid){mutableStateOf<Map<String,Any>>(emptyMap())};var error by remember{mutableStateOf<String?>(null)}
 DisposableEffect(user.uid){
  val a=db.collection("notifications").whereEqualTo("recipientUid",user.uid).addSnapshotListener{s,e->if(e!=null)error=e.localizedMessage else notifications=s?.documents?.map{mapOf("id" to it.id)+it.data.orEmpty()}.orEmpty()}
  val b=db.collection("system_notifications").addSnapshotListener{s,e->if(e!=null)error=e.localizedMessage else patches=s?.documents?.map{mapOf("id" to it.id,"system" to true)+it.data.orEmpty()}.orEmpty()}
  val c=db.collection("users").document(user.uid).collection("preferences").document("account").addSnapshotListener{s,_->preferences=s?.data.orEmpty()}
  onDispose{a.remove();b.remove();c.remove()}
 }
 Column(Modifier.fillMaxSize().padding(16.dp)){
  TextButton(onClick=onDismiss){Text("Close")};error?.let{Text(it,color=MaterialTheme.colorScheme.error)}
  val all=(notifications+if(preferences["patchNotifications"]==false)emptyList() else patches).sortedByDescending{(it["timestamp"] as? com.google.firebase.Timestamp)?.toDate()?.time?:0L}
  LazyColumn(verticalArrangement=Arrangement.spacedBy(8.dp)){
   if(all.isEmpty())item{Text("No notifications yet.",color=Color.LightGray)}
   items(all,key={it["id"].toString()}){n->Card(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp)){Text(n["message"]?.toString()?:"New activity")
    if(if(n["system"]==true)(preferences["readPatchIds"] as? List<*>)?.contains(n["id"])!=true else n["isRead"]!=true)TextButton(onClick={if(n["system"]==true)db.collection("users").document(user.uid).collection("preferences").document("account").set(mapOf("readPatchIds" to com.google.firebase.firestore.FieldValue.arrayUnion(n["id"])),com.google.firebase.firestore.SetOptions.merge()).addOnFailureListener{error=it.localizedMessage}else db.collection("notifications").document(n["id"].toString()).update(mapOf("isRead" to true,"read" to true)).addOnFailureListener{error=it.localizedMessage}}){Text("Mark as read")}
   }}}
  }
 }
}
