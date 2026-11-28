package com.example.data

import android.content.Context
import android.util.Log
import org.json.JSONObject

class StripeConfigManager(private val context: Context) {
  var mode: String = "test"
    private set
  var artistProPriceId: String? = null
    private set
  var musicDownloadPriceId: String? = null
    private set
  var webhooksEnabled: Boolean = false
    private set

  var isLoaded: Boolean = false
    private set

  init {
    loadConfig()
  }

  fun loadConfig() {
    try {
      val jsonString = context.assets.open("config/stripe-config.json").bufferedReader().use { it.readText() }
      val jsonObject = JSONObject(jsonString)

      mode = jsonObject.optString("mode", "test")

      val pricesObj = jsonObject.optJSONObject("prices")
      if (pricesObj != null) {
        artistProPriceId = pricesObj.optString("STRIPE_ARTIST_PRO_PRICE_ID")
        musicDownloadPriceId = pricesObj.optString("STRIPE_MUSIC_DOWNLOAD_PRICE_ID")
      }

      val webhooksObj = jsonObject.optJSONObject("webhooks")
      if (webhooksObj != null) {
        webhooksEnabled = webhooksObj.optBoolean("enabled", false)
      }

      isLoaded = true
      Log.d("StripeConfigManager", "Stripe configuration loaded successfully. Mode: $mode, ArtistProPrice: $artistProPriceId")
    } catch (e: Exception) {
      Log.e("StripeConfigManager", "Failed to load stripe-config.json from assets", e)
      isLoaded = false
    }
  }

  fun initiateArtistProCheckout(onSuccess: (String) -> Unit, onError: (String) -> Unit) {
    if (artistProPriceId.isNull_or_empty()) {
      onError("Artist Pro Price ID unconfigured.")
      return
    }
    // Perform server-side checkout session initiation (simulated client token call to backend)
    onSuccess("Checkout session initialized for Price ID: $artistProPriceId")
  }

  fun initiateDownloadPurchase(trackId: String, onSuccess: (String) -> Unit, onError: (String) -> Unit) {
    if (musicDownloadPriceId.isNull_or_empty()) {
      onError("Download Price ID unconfigured.")
      return
    }
    onSuccess("Download checkout initiated for track $trackId via Price ID $musicDownloadPriceId")
  }
}

private fun String?.isNull_or_empty(): Boolean = this == null || this.trim().isEmpty()
