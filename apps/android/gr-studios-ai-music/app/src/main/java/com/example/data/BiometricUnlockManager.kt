package com.example.data

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Local, device-bound gate for an already authenticated Firebase session. */
class BiometricUnlockManager(context: Context) {
  private val preferences = context.applicationContext.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)

  val isEnabled: Boolean
    get() = preferences.contains(CIPHERTEXT) && preferences.contains(IV)

  fun isBiometricAvailable(context: Context): Boolean =
    BiometricManager.from(context).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) ==
      BiometricManager.BIOMETRIC_SUCCESS

  fun enable(activity: FragmentActivity, onResult: (Boolean, String?) -> Unit) {
    if (!isBiometricAvailable(activity)) {
      onResult(false, "Set up a supported biometric on this device before enabling biometric unlock.")
      return
    }
    try {
      val cipher = Cipher.getInstance(TRANSFORMATION)
      cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
      authenticate(activity, cipher, "Enable biometric unlock", "Confirm your identity to enable biometric unlock") { result ->
        result.onSuccess { authenticatedCipher ->
          try {
            val encrypted = authenticatedCipher.doFinal(PROOF)
            val saved = preferences.edit()
              .putString(IV, android.util.Base64.encodeToString(authenticatedCipher.iv, android.util.Base64.NO_WRAP))
              .putString(CIPHERTEXT, android.util.Base64.encodeToString(encrypted, android.util.Base64.NO_WRAP))
              .commit()
            onResult(saved, if (saved) null else "Biometric unlock could not be saved securely.")
          } catch (_: Exception) {
            clear()
            onResult(false, "Biometric unlock could not be enabled. Please try again.")
          }
        }.onFailure { error -> onResult(false, error.message ?: "Biometric authentication was not completed.") }
      }
    } catch (_: Exception) {
      clear()
      onResult(false, "Secure biometric storage is unavailable on this device.")
    }
  }

  fun unlock(activity: FragmentActivity, onResult: (Boolean, String?) -> Unit) {
    try {
      val encrypted = preferences.getString(CIPHERTEXT, null)
      val encodedIv = preferences.getString(IV, null)
      if (encrypted == null || encodedIv == null) {
        clear()
        onResult(false, "Biometric unlock is no longer configured. Sign in to continue.")
        return
      }
      val cipher = Cipher.getInstance(TRANSFORMATION)
      cipher.init(
        Cipher.DECRYPT_MODE,
        getOrCreateKey(),
        GCMParameterSpec(128, android.util.Base64.decode(encodedIv, android.util.Base64.NO_WRAP))
      )
      authenticate(activity, cipher, "Unlock GR Studios Music", "Authenticate to unlock your Firebase session") { result ->
        result.onSuccess { authenticatedCipher ->
          try {
            val valid = authenticatedCipher.doFinal(android.util.Base64.decode(encrypted, android.util.Base64.NO_WRAP))
              .contentEquals(PROOF)
            if (!valid) clear()
            onResult(valid, if (valid) null else "Biometric unlock is invalid. Sign in to continue.")
          } catch (_: Exception) {
            clear()
            onResult(false, "Biometric unlock is no longer available. Sign in to continue.")
          }
        }.onFailure { error -> onResult(false, error.message ?: "Biometric authentication was not completed.") }
      }
    } catch (_: Exception) {
      // Enrollment changes invalidate the key. Remove the stale local enrollment and require
      // ordinary Firebase authentication rather than treating biometric failure as a sign-in.
      clear()
      onResult(false, "Biometric unlock is no longer available. Sign in to continue.")
    }
  }

  fun clear() {
    preferences.edit().remove(CIPHERTEXT).remove(IV).commit()
    runCatching {
      val keyStore = KeyStore.getInstance(ANDROID_KEY_STORE).apply { load(null) }
      keyStore.deleteEntry(KEY_ALIAS)
    }
  }

  private fun authenticate(
    activity: FragmentActivity,
    cipher: Cipher,
    title: String,
    subtitle: String,
    onResult: (Result<Cipher>) -> Unit
  ) {
    val executor = ContextCompat.getMainExecutor(activity)
    val prompt = BiometricPrompt(activity, executor, object : BiometricPrompt.AuthenticationCallback() {
      override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
        val authenticatedCipher = result.cryptoObject?.cipher
        if (authenticatedCipher == null) onResult(Result.failure(IllegalStateException("Secure authentication did not complete.")))
        else onResult(Result.success(authenticatedCipher))
      }

      override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
        onResult(Result.failure(IllegalStateException(errString.toString())))
      }
    })
    val authenticators = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.DEVICE_CREDENTIAL
    } else {
      BiometricManager.Authenticators.BIOMETRIC_STRONG
    }
    val promptInfo = BiometricPrompt.PromptInfo.Builder()
      .setTitle(title)
      .setSubtitle(subtitle)
      .setAllowedAuthenticators(authenticators)
      .setConfirmationRequired(false)
      .build()
    prompt.authenticate(promptInfo, BiometricPrompt.CryptoObject(cipher))
  }

  private fun getOrCreateKey(): SecretKey {
    val keyStore = KeyStore.getInstance(ANDROID_KEY_STORE).apply { load(null) }
    (keyStore.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEY_STORE)
    val builder = KeyGenParameterSpec.Builder(
      KEY_ALIAS,
      KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
    )
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setUserAuthenticationRequired(true)
      .setInvalidatedByBiometricEnrollment(true)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      builder.setUserAuthenticationParameters(
        0,
        KeyProperties.AUTH_BIOMETRIC_STRONG or KeyProperties.AUTH_DEVICE_CREDENTIAL
      )
    } else {
      @Suppress("DEPRECATION")
      builder.setUserAuthenticationValidityDurationSeconds(-1)
    }
    generator.init(builder.build())
    return generator.generateKey()
  }

  private companion object {
    const val PREFERENCES = "gr_music_biometric_unlock"
    const val CIPHERTEXT = "unlock_proof_ciphertext"
    const val IV = "unlock_proof_iv"
    const val KEY_ALIAS = "gr_music_biometric_unlock_key"
    const val ANDROID_KEY_STORE = "AndroidKeyStore"
    const val TRANSFORMATION = "AES/GCM/NoPadding"
    val PROOF = "gr-studios-music-session-unlock-v1".toByteArray(Charsets.UTF_8)
  }
}
