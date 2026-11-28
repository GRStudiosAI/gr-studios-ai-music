package com.example.ui
import androidx.compose.runtime.*
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import coil.compose.AsyncImage
import com.google.firebase.auth.FirebaseUser
import com.example.network.MemberApi
@Composable
fun SharedSupportImage(reference:String,user:FirebaseUser,contentDescription:String,contentScale:ContentScale,modifier:Modifier=Modifier){
 var url by remember(reference,user.uid){mutableStateOf<String?>(null)}
 var error by remember(reference,user.uid){mutableStateOf(false)}
 LaunchedEffect(reference,user.uid){try{url=if(reference.startsWith("music-attachment:"))MemberApi.request(user,"attachments/"+reference.removePrefix("music-attachment:")).getString("url")else reference.takeIf{it.startsWith("https://")}}catch(_:Exception){error=true}}
 if(error)Text("Attachment unavailable.")else if(url!=null)AsyncImage(model=url,contentDescription=contentDescription,contentScale=contentScale,modifier=modifier)
}
