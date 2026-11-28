package com.example.network

import android.content.ContentProvider
import android.content.ContentValues
import android.content.pm.ProviderInfo
import android.database.Cursor
import android.database.MatrixCursor
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowContentResolver

@RunWith(RobolectricTestRunner::class)
@Config(sdk=[36])
class StudioUploadTest {
 private class CloudProvider:ContentProvider(){
  var filename="recording.MP3";var bytes="sample audio bytes".toByteArray();var mime="application/octet-stream";var knownSize=false
  override fun onCreate()=true
  override fun getType(uri:Uri)=mime
  override fun query(uri:Uri,projection:Array<out String>?,selection:String?,args:Array<out String>?,order:String?):Cursor=if(knownSize)MatrixCursor(arrayOf(OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE)).apply{addRow(arrayOf(filename,bytes.size.toLong()))}else MatrixCursor(arrayOf(OpenableColumns.DISPLAY_NAME)).apply{addRow(arrayOf(filename))}
  override fun openAssetFile(uri:Uri,mode:String):android.content.res.AssetFileDescriptor{if(!knownSize)throw java.io.FileNotFoundException("Streaming provider exposes no size descriptor");return android.content.res.AssetFileDescriptor(openFile(uri,mode),0,bytes.size.toLong())}
  override fun openFile(uri:Uri,mode:String):ParcelFileDescriptor {val pipe=ParcelFileDescriptor.createPipe();ParcelFileDescriptor.AutoCloseOutputStream(pipe[1]).use{it.write(bytes)};return pipe[0]}
  override fun insert(uri:Uri,values:ContentValues?):Uri?=null
  override fun delete(uri:Uri,selection:String?,args:Array<out String>?)=0
  override fun update(uri:Uri,values:ContentValues?,selection:String?,args:Array<out String>?)=0
 }
 private fun fixture():Pair<android.content.Context,CloudProvider>{
  val context=RuntimeEnvironment.getApplication();val provider=CloudProvider()
  provider.attachInfo(context,ProviderInfo().apply{authority="studio-upload.test"})
  ShadowContentResolver.registerProviderInternal("studio-upload.test",provider)
  val resolver=org.robolectric.Shadows.shadowOf(context.contentResolver)
  for(path in listOf("song","empty"))resolver.registerInputStreamSupplier(Uri.parse("content://studio-upload.test/$path")){provider.bytes.inputStream()}
  return context to provider
 }
 @Test fun cloudFileWithoutSizeGetsExactUploadLengthAndKeepsItsBytes(){
  val(context,provider)=fixture();val source=prepareUpload(context,Uri.parse("content://studio-upload.test/song"),false,false)
  try{assertEquals(provider.bytes.size.toLong(),source.size);assertEquals("audio/mpeg",source.mime);assertNotNull(source.temporary);assertArrayEquals(provider.bytes,source.open(context).use{it.readBytes()})}finally{source.temporary?.delete()}
 }
 @Test fun knownFileSizeStreamsWithoutCreatingAnotherCopy(){
  val(context,provider)=fixture();provider.knownSize=true
  val source=prepareUpload(context,Uri.parse("content://studio-upload.test/song"),false,false)
  assertNull(source.temporary);assertEquals(provider.bytes.size.toLong(),source.size);assertArrayEquals(provider.bytes,source.open(context).use{it.readBytes()})
 }
 @Test fun genericImageTypeIsRecognizedAsArtwork(){assertEquals("image/png",uploadMime("application/octet-stream","Cover.PNG",false,true))}
 @Test fun emptyCloudFileIsRejectedBeforeReservingAnUpload(){
  val(context,provider)=fixture();provider.bytes=byteArrayOf()
  try{prepareUpload(context,Uri.parse("content://studio-upload.test/empty"),false,false);fail("Empty file accepted")}catch(expected:IllegalArgumentException){assertTrue(expected.message!!.contains("empty"))}
 }
 @Test fun wrongMediaTypeCannotBeUploadedAsAnAudioTrack(){
  try{uploadMime("video/mp4","movie.mp4",false,true);fail("Video accepted as artwork")}catch(expected:IllegalArgumentException){assertTrue(expected.message!!.contains("cover image"))}
 }
}
