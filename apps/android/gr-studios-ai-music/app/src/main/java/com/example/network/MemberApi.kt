package com.example.network
import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import com.google.android.gms.tasks.Task
import com.google.firebase.auth.FirebaseUser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import okhttp3.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import okio.BufferedSink
import okio.source
import org.json.JSONObject
suspend fun <T> Task<T>.awaitMusic(): T = suspendCancellableCoroutine { continuation ->
 addOnSuccessListener { if(continuation.isActive) continuation.resume(it) }
 addOnFailureListener { if(continuation.isActive) continuation.resumeWithException(it) }
}
object MemberApi {
 private val client=OkHttpClient.Builder().callTimeout(20,java.util.concurrent.TimeUnit.MINUTES).writeTimeout(15,java.util.concurrent.TimeUnit.MINUTES).readTimeout(60,java.util.concurrent.TimeUnit.SECONDS).build()
 suspend fun request(user:FirebaseUser,path:String,body:JSONObject?=null):JSONObject {
  val token=user.getIdToken(false).awaitMusic().token ?: error("Sign in again.")
  return withContext(Dispatchers.IO){
   val builder=Request.Builder().url(GrStudiosApiClient.API_BASE_URL+"api/member/"+path).header("Authorization","Bearer $token")
   if(body!=null)builder.post(body.toString().toRequestBody("application/json".toMediaType()))
   client.newCall(builder.build()).execute().use{ response ->
    val data=JSONObject(response.body?.string()?:"{}");if(!response.isSuccessful)error(data.optString("error","Request failed."));data
   }
  }
 }
 suspend fun upload(context:Context,user:FirebaseUser,uri:Uri,video:Boolean,recordId:String?=null,artwork:Boolean=false,reel:Boolean=false,onProgress:(Int)->Unit={}):JSONObject {
  val source=withContext(Dispatchers.IO){prepareUpload(context,uri,video,artwork)}
  var reservation:JSONObject?=null
  try {
   reservation=request(user,"uploads/reserve",JSONObject().put("kind",if(reel)"reel" else if(artwork)"artwork" else if(video)"video" else "audio").put("recordId",recordId).put("filename",source.name).put("size",source.size).put("mimeType",source.mime))
   val target=reservation.getString("url")
   withContext(Dispatchers.IO){
    val body=object:RequestBody(){override fun contentType()=source.mime.toMediaType();override fun contentLength()=source.size
     override fun writeTo(sink:BufferedSink){
      source.open(context).use{input->val buffer=ByteArray(64*1024);var sent=0L;var previous=-1
       while(true){val count=input.read(buffer);if(count<0)break;sink.write(buffer,0,count);sent+=count;val percent=(sent*100/source.size).coerceIn(0,100).toInt();if(percent!=previous){previous=percent;onProgress(percent)}}
       check(sent==source.size){"The selected file changed. Choose it again."}
      }
     }}
    client.newCall(Request.Builder().url(target).put(body).build()).execute().use{if(!it.isSuccessful)error("File upload failed (${it.code}). Please retry.")}
   }
   return reservation
  } catch(e:Exception) {
   reservation?.optString("uploadId")?.takeIf{it.isNotBlank()}?.let{id->withContext(kotlinx.coroutines.NonCancellable){runCatching{request(user,"uploads/cancel",JSONObject().put("uploadId",id))}}}
   throw e
  } finally { source.temporary?.delete() }
 }
}

internal data class UploadSource(val uri:Uri,val name:String,val mime:String,val size:Long,val temporary:java.io.File?=null){
 fun open(context:Context):java.io.InputStream=temporary?.inputStream()?:context.contentResolver.openInputStream(uri)?:error("The selected file cannot be opened. Choose it again.")
}
internal fun uploadMime(reported:String?,name:String,video:Boolean,artwork:Boolean):String {
 val prefix=if(artwork)"image/" else if(video)"video/" else "audio/"
 val supplied=reported?.substringBefore(';')?.lowercase()?.trim().orEmpty()
 if(supplied.startsWith(prefix))return supplied
 val extension=name.substringAfterLast('.',"").lowercase()
 val inferred=when(extension){"mp3"->"audio/mpeg";"flac"->"audio/flac";"wav"->"audio/wav";"m4a"->"audio/mp4";"aac"->"audio/aac";"ogg","opus"->"audio/ogg";"mp4","m4v"->if(video)"video/mp4" else "audio/mp4";"webm"->"video/webm";"mov"->"video/quicktime";"mkv"->"video/x-matroska";"jpg","jpeg"->"image/jpeg";"png"->"image/png";"webp"->"image/webp";"gif"->"image/gif";else->""}
 require(inferred.startsWith(prefix)){"Choose a valid ${if(artwork)"cover image" else if(video)"video" else "audio"} file."}
 return inferred
}
internal fun prepareUpload(context:Context,uri:Uri,video:Boolean,artwork:Boolean):UploadSource {
 var name=uri.lastPathSegment?.substringAfterLast('/')?.takeIf{it.isNotBlank()}?:"media"
 var size=-1L
 context.contentResolver.query(uri,arrayOf(OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE),null,null,null)?.use{cursor->if(cursor.moveToFirst()){
  val nameIndex=cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);if(nameIndex>=0&&!cursor.isNull(nameIndex))name=cursor.getString(nameIndex)
  val sizeIndex=cursor.getColumnIndex(OpenableColumns.SIZE);if(sizeIndex>=0&&!cursor.isNull(sizeIndex))size=cursor.getLong(sizeIndex)
 }}
 val mime=uploadMime(context.contentResolver.getType(uri),name,video,artwork)
 if(size<=0)size=runCatching{context.contentResolver.openAssetFileDescriptor(uri,"r")?.use{it.length}}.getOrNull()?:-1
 var temporary:java.io.File?=null
 try {
  if(size<=0){
   val cached=java.io.File.createTempFile("studio-upload-",".tmp",context.cacheDir);temporary=cached
   val input=context.contentResolver.openInputStream(uri)?:error("The selected file cannot be opened.")
   input.use{source->cached.outputStream().use{target->source.copyTo(target,64*1024)}};size=cached.length()
  }
  require(size>0){"The selected file is empty."}
  return UploadSource(uri,name,mime,size,temporary)
 }catch(e:Exception){temporary?.delete();throw e}
}
