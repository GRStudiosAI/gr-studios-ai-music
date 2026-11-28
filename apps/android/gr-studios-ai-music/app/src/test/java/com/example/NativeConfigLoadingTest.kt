package com.example

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.example.data.R2ConfigManager
import com.example.data.StripeConfigManager
import com.google.firebase.FirebaseApp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class NativeConfigLoadingTest {
  private val context = ApplicationProvider.getApplicationContext<Context>()

  @Test
  fun `r2 manager loads public bucket configuration from packaged asset`() {
    val config = R2ConfigManager(context)

    assertTrue(config.isLoaded)
    assertEquals("https://albums.grstudios.shop", config.albumsBucket?.publicBaseUrl)
    assertEquals("https://music-assets.grstudios.shop", config.musicBucket?.publicBaseUrl)
    assertNotNull(config.moviesBucket?.publicBaseUrl)
    assertNotNull(config.userAccountsBucket?.publicBaseUrl)
  }

  @Test
  fun `stripe manager loads mode and public price configuration from packaged asset`() {
    val config = StripeConfigManager(context)

    assertTrue(config.isLoaded)
    assertTrue(config.mode.isNotBlank())
    assertTrue(config.artistProPriceId?.startsWith("price_") == true)
    assertTrue(config.musicDownloadPriceId?.startsWith("price_") == true)
  }

  @Test
  fun `firebase initializes from the existing google services client configuration`() {
    val app = requireNotNull(
      FirebaseApp.getApps(context).firstOrNull() ?: FirebaseApp.initializeApp(context)
    )

    assertEquals(context.getString(R.string.google_app_id), app.options.applicationId)
    assertEquals(context.getString(R.string.project_id), app.options.projectId)
  }
}
