package com.example.ui
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.example.data.FirebaseManager
import com.google.firebase.firestore.SetOptions
import com.google.firebase.firestore.FieldValue
import com.google.firebase.messaging.FirebaseMessaging
@Composable
fun SharedAccountPreferences(manager:FirebaseManager?){
 val user=manager?.getCurrentUser();val db=manager?.db;var values by remember(user?.uid){mutableStateOf<Map<String,Any>>(emptyMap())};var error by remember{mutableStateOf<String?>(null)}
 DisposableEffect(user?.uid){val reg=if(user!=null)db?.collection("users")?.document(user.uid)?.collection("preferences")?.document("account")?.addSnapshotListener{snap,e->values=snap?.data.orEmpty();if(e!=null)error=e.localizedMessage}else null;onDispose{reg?.remove()}}
 if(user==null||db==null)return
 Column(verticalArrangement=Arrangement.spacedBy(6.dp)){
  listOf("socialNotifications" to "Social activity","pushNotifications" to "Push notifications","releaseNotifications" to "New uploads","patchNotifications" to "Patch notices").forEach{(key,label)->
   Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){Text(label,color=Color.White);Switch(values[key]!=false,onCheckedChange={value->db.collection("users").document(user.uid).collection("preferences").document("account").set(mapOf(key to value,"updatedAt" to FieldValue.serverTimestamp()),SetOptions.merge()).addOnFailureListener{error=it.localizedMessage}})}
  };error?.let{Text(it,color=MaterialTheme.colorScheme.error)}
 }
 LaunchedEffect(values["pushNotifications"],values["patchNotifications"]){
  if(values["pushNotifications"]!=false&&values["patchNotifications"]!=false)FirebaseMessaging.getInstance().subscribeToTopic("music-patches")else FirebaseMessaging.getInstance().unsubscribeFromTopic("music-patches")
 }
}
