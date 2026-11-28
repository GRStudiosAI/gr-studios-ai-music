package com.example

import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ExampleUnitTest {
  @Test
  fun addition_isCorrect() {
    assertEquals(4, 2 + 2)
  }

  @Test
  fun testMediaItemSerialization() {
    val original = androidx.media3.common.MediaItem.Builder()
      .setMediaId("test_1")
      .setUri("https://example.com/audio.mp3")
      .setRequestMetadata(
        androidx.media3.common.MediaItem.RequestMetadata.Builder()
          .setMediaUri(android.net.Uri.parse("https://example.com/audio.mp3"))
          .build()
      )
      .build()

    val bundle = original.toBundle()
    val restored = androidx.media3.common.MediaItem.fromBundle(bundle)

    println("Original localConfiguration: ${original.localConfiguration?.uri}")
    println("Restored localConfiguration: ${restored.localConfiguration?.uri}")
    println("Restored requestMetadata mediaUri: ${restored.requestMetadata.mediaUri}")
  }
}
