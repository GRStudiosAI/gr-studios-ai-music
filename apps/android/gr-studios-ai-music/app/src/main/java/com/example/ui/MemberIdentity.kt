package com.example.ui
import androidx.compose.runtime.*
import com.google.firebase.firestore.FirebaseFirestore
@Composable
fun rememberMemberIdentity(db:FirebaseFirestore?,uid:String):Map<String,Any>{
 var profile by remember(uid){mutableStateOf<Map<String,Any>>(emptyMap())}
 DisposableEffect(db,uid){val registration=if(db!=null&&uid.isNotBlank())db.collection("public_profiles").document(uid).addSnapshotListener{snapshot,_->profile=snapshot?.data.orEmpty()}else null;onDispose{registration?.remove()}}
 return profile
}
