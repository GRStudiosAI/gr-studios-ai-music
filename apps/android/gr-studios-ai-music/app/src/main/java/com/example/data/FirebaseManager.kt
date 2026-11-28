
package com.example.data

import android.content.Context
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialProviderConfigurationException
import androidx.credentials.exceptions.GetCredentialUnknownException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseNetworkException
import com.google.firebase.FirebaseTooManyRequestsException
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseAuthException
import com.google.firebase.auth.FirebaseAuthInvalidCredentialsException
import com.google.firebase.auth.FirebaseAuthUserCollisionException
import com.google.firebase.auth.FirebaseAuthWeakPasswordException
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.storage.FirebaseStorage
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

sealed class AuthState {
    object Loading : AuthState()
    object SignedOut : AuthState()

    data class SignedIn(
        val uid: String,
        val email: String?,
        val displayName: String?,
        val lastLogin: String? = null
    ) : AuthState()
}

data class UserEntitlements(
    val uid: String,
    val isFounder: Boolean = false,
    val isOwner: Boolean = false,
    val isAdmin: Boolean = false,
    val isArtistPro: Boolean = false,
    val isArtistVip: Boolean = false,
    val isPaidSubscriber: Boolean = false,
    val downloadCredits: Long = 0,
    val isCreditCustomer: Boolean = false,
    val hasDownloadSubscription: Boolean = false,
    val role: String? = null,
    val subscriptionTier: String? = null,
    val artistBrand: String? = null,
    val artistName: String? = null,
    val displayName: String? = null
) {
    val canAccessStudio: Boolean
        get() = isFounder || isArtistPro || isArtistVip

    val canDownloadMasters: Boolean
        get() = isFounder || hasDownloadSubscription || isCreditCustomer
}

class FirebaseManager(private val context: Context) {

    var isFirebaseInitialized: Boolean = false
        private set

    var initializationError: String? = null
        private set

    var auth: FirebaseAuth? = null
        private set

    var db: FirebaseFirestore? = null
        private set

    var storage: FirebaseStorage? = null
        private set

    private val _authState = MutableStateFlow<AuthState>(AuthState.Loading)
    val authState: StateFlow<AuthState> = _authState.asStateFlow()

    private val _userEntitlements = MutableStateFlow<UserEntitlements?>(null)
    val userEntitlements: StateFlow<UserEntitlements?> = _userEntitlements.asStateFlow()

    private var authStateListener: FirebaseAuth.AuthStateListener? = null
    private var walletRegistration: com.google.firebase.firestore.ListenerRegistration? = null
    private var subscriptionRegistration: com.google.firebase.firestore.ListenerRegistration? = null
    private var entitlementsRegistration: com.google.firebase.firestore.ListenerRegistration? = null

    init {
        initializeFirebase()
    }

    fun initializeFirebase() {
        try {
            if (FirebaseApp.getApps(context).isEmpty()) {
                FirebaseApp.initializeApp(context)
            }

            val app = FirebaseApp.getInstance()
            val firebaseAuth = FirebaseAuth.getInstance()

            auth = firebaseAuth

            // Preserve the named Firestore database used by the music website.
            db = FirebaseFirestore.getInstance(app, NAMED_FIRESTORE_DB_ID)
            storage = FirebaseStorage.getInstance(app)

            isFirebaseInitialized = true
            initializationError = null

            Log.d(
                "FirebaseManager",
                "Firebase initialized. Project ID: ${app.options.projectId}, " +
                    "App ID: ${app.options.applicationId}"
            )

            authStateListener?.let { existing ->
                firebaseAuth.removeAuthStateListener(existing)
            }

            authStateListener = FirebaseAuth.AuthStateListener { firebase ->
                val user = firebase.currentUser

                if (user != null) {
                    Log.d(
                        "FirebaseManager",
                        "Auth state changed: signed in, UID=${user.uid}"
                    )

                    _authState.value = AuthState.SignedIn(
                        uid = user.uid,
                        email = user.email,
                        displayName = user.displayName
                            ?: user.email?.substringBefore("@")
                            ?: "GR Studios Member",
                        lastLogin = user.metadata
                            ?.lastSignInTimestamp
                            ?.takeIf { it > 0L }
                            ?.let {
                                java.text.DateFormat
                                    .getDateTimeInstance()
                                    .format(java.util.Date(it))
                            }
                    )
                    syncPublicProfile(user)
                    listenToUserEntitlements(user.uid)
                } else {
                    Log.d("FirebaseManager", "Auth state changed: signed out")
                    entitlementsRegistration?.remove()
                    entitlementsRegistration = null
                    subscriptionRegistration?.remove()
                    subscriptionRegistration = null
                    walletRegistration?.remove()
                    walletRegistration=null
                    _userEntitlements.value = null
                    _authState.value = AuthState.SignedOut
                }
            }

            firebaseAuth.addAuthStateListener(authStateListener!!)

        } catch (e: Exception) {
            Log.e("FirebaseManager", "Firebase initialization failed", e)

            isFirebaseInitialized = false
            initializationError =
                e.localizedMessage ?: "Firebase could not be initialized"

            auth = null
            db = null
            _authState.value = AuthState.SignedOut
        }
    }

    fun listenToUserEntitlements(uid: String) {
        val database = db ?: return
        entitlementsRegistration?.remove()
        subscriptionRegistration?.remove()
        walletRegistration?.remove()
        _userEntitlements.value = null
        var profile: Map<String, Any> = emptyMap()
        var subscriptions: Map<String, Any> = emptyMap()
        var wallet: Map<String, Any> = emptyMap()
        fun publish() {
            val user = auth?.currentUser ?: return
            if (user.uid != uid) return
            val founder = user.isEmailVerified && user.email?.lowercase() == "batmanbeyond349@gmail.com"
            val vip = (subscriptions["artistVip"] as? Map<*, *>)?.get("status") == "active"
            val artist = vip || (subscriptions["artistPro"] as? Map<*, *>)?.get("status") == "active"
            val paid = artist || (subscriptions["download"] as? Map<*, *>)?.get("status") == "active"
            _userEntitlements.value = UserEntitlements(uid=uid,isFounder=founder,isOwner=founder,isAdmin=founder,
                isArtistPro=artist && !founder,isArtistVip=vip && !founder,hasDownloadSubscription=(subscriptions["download"] as? Map<*,*>)?.get("status")=="active",isPaidSubscriber=paid || founder,downloadCredits=(wallet["balance"] as? Number)?.toLong()?:0,isCreditCustomer=((wallet["totalPurchasedCredits"] as? Number)?.toLong()?:0)>0,
                role=if(founder)"founder" else if(vip)"artist_vip" else if(artist)"artist_pro" else "member",
                subscriptionTier=if(founder)"founder" else if(vip)"artist_vip" else if(artist)"artist_pro" else if(paid)"pro" else "free",
                artistBrand=profile["artistBrand"] as? String,artistName=profile["artistName"] as? String,
                displayName=profile["displayName"] as? String)
        }
        entitlementsRegistration = database.collection("users").document(uid).addSnapshotListener { snapshot, _ ->
            profile = snapshot?.data.orEmpty(); publish()
        }
        subscriptionRegistration = database.collection("user_subscriptions").document(uid).addSnapshotListener { snapshot, _ ->
            subscriptions = snapshot?.data.orEmpty(); publish()
        }
        walletRegistration=database.collection("download_wallets").document(uid).addSnapshotListener { snapshot,_ -> wallet=snapshot?.data.orEmpty();publish() }
    }

    private fun syncPublicProfile(user: FirebaseUser) {
        val database = db ?: return
        val displayName = user.displayName?.takeIf { it.isNotBlank() }
            ?: user.email?.substringBefore("@")
            ?: "GR Studios Member"
        val username = user.email?.substringBefore("@")?.take(60).orEmpty()
        val photoUrl = user.photoUrl?.toString().orEmpty()
        database.collection("users").document(user.uid).get().addOnSuccessListener { snapshot ->
            if (auth?.currentUser?.uid != user.uid) return@addOnSuccessListener
            val data = snapshot.data.orEmpty()
            val profile = mapOf(
                "uid" to user.uid,
                "displayName" to ((data["displayName"] as? String) ?: displayName).take(120),
                "username" to ((data["username"] as? String) ?: username).take(60),
                "photoURL" to ((data["photoURL"] as? String) ?: (data["photoUrl"] as? String) ?: photoUrl).take(1000),
                "updatedAt" to com.google.firebase.firestore.FieldValue.serverTimestamp()
            )
            if (!snapshot.exists()) {
                database.collection("users").document(user.uid).set(profile,
                    com.google.firebase.firestore.SetOptions.merge())
            }
            database.collection("public_profiles").document(user.uid).set(profile,
                com.google.firebase.firestore.SetOptions.merge()).addOnFailureListener { error ->
                Log.w("FirebaseManager", "Could not sync member profile: ${error.message}")
            }
        }
    }

    fun signInWithEmail(
        email: String,
        pass: String,
        onResult: (Boolean, String?) -> Unit
    ) {
        val firebaseAuth = auth

        if (firebaseAuth == null) {
            onResult(false, "Firebase Authentication is not initialized.")
            return
        }

        firebaseAuth.signInWithEmailAndPassword(if(email.trim().trimStart('@').equals("beta_test",ignoreCase=true))"beta_test@example.invalid" else email.trim(), pass)
            .addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    Log.d(
                        "FirebaseManager",
                        "Email sign-in succeeded. UID=${task.result?.user?.uid}"
                    )
                    onResult(true, null)
                } else {
                    Log.w(
                        "FirebaseManager",
                        "Email sign-in failed: " +
                            "${task.exception?.javaClass?.simpleName}",
                        task.exception
                    )
                    onResult(
                        false,
                        authErrorMessage(task.exception, "Sign-in failed.")
                    )
                }
            }
    }

    /**
     * Explicit Google sign-in for the installed Android application.
     *
     * Uses one Credential Manager request. It deliberately does not launch
     * a second credential request after a provider/configuration failure.
     */
    suspend fun signInWithGoogle(
        activity: ComponentActivity
    ): Result<Unit> {
        val firebaseAuth = auth
            ?: return Result.failure(
                IllegalStateException(
                    "Firebase Authentication is not initialized."
                )
            )

        return try {
            val serverClientId = try {
                activity.getString(
                    com.example.R.string.default_web_client_id
                ).takeIf { it.isNotBlank() }
            } catch (e: Exception) {
                Log.e(
                    "FirebaseManager",
                    "Could not read default_web_client_id.",
                    e
                )
                null
            } ?: throw IllegalStateException(
                "Google Web OAuth client ID is missing from the installed app."
            )

            Log.d(
                "FirebaseManager",
                "Google Sign-In Stage 1: Initializing request. Client ID suffix: ...${serverClientId.takeLast(25)}"
            )

            val credentialManager = CredentialManager.create(activity)

            val googleOption =
                GetSignInWithGoogleOption.Builder(serverClientId).build()

            val request = GetCredentialRequest.Builder()
                .addCredentialOption(googleOption)
                .build()

            Log.d("FirebaseManager", "Google Sign-In Stage 2: Invoking credentialManager.getCredential")
            val response = credentialManager.getCredential(
                activity,
                request
            )

            val credential = response.credential
            Log.d(
                "FirebaseManager",
                "Google Sign-In Stage 3: Credential received (class=${credential.javaClass.simpleName}, type=${credential.type})"
            )

            if (credential !is CustomCredential ||
                credential.type !=
                GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
            ) {
                throw IllegalStateException(
                    "Google returned an unexpected credential type: ${credential.type}"
                )
            }

            val googleCredential =
                GoogleIdTokenCredential.createFrom(credential.data)

            val idToken = googleCredential.idToken

            if (idToken.isBlank()) {
                throw IllegalStateException(
                    "Google returned an empty ID token."
                )
            }

            Log.d(
                "FirebaseManager",
                "Google Sign-In Stage 4: Extracted valid ID token (length=${idToken.length})"
            )

            val firebaseCredential =
                GoogleAuthProvider.getCredential(idToken, null)

            Log.d("FirebaseManager", "Google Sign-In Stage 5: Created Firebase GoogleAuthProvider credential")

            val signedInUser = suspendCancellableCoroutine<FirebaseUser> { continuation ->
                Log.d("FirebaseManager", "Google Sign-In Stage 6: Calling firebaseAuth.signInWithCredential")
                firebaseAuth.signInWithCredential(firebaseCredential)
                    .addOnCompleteListener { task ->
                        if (!continuation.isActive) {
                            return@addOnCompleteListener
                        }

                        if (task.isSuccessful) {
                            val user = task.result?.user

                            if (user != null) {
                                continuation.resume(user)
                            } else {
                                continuation.resumeWithException(
                                    IllegalStateException(
                                        "Firebase sign-in completed without an authenticated user."
                                    )
                                )
                            }
                        } else {
                            continuation.resumeWithException(
                                task.exception
                                    ?: IllegalStateException(
                                        "Firebase rejected the Google credential."
                                    )
                            )
                        }
                    }
            }

            Log.i(
                "FirebaseManager",
                "Google Sign-In Stage 7: Firebase sign-in successful. UID=${signedInUser.uid}"
            )

            // AuthStateListener updates the shared authentication state.
            Result.success(Unit)

        } catch (e: GetCredentialCancellationException) {
            val msg = e.message
            Log.w(
                "FirebaseManager",
                "Google Sign-In: Credential chooser was cancelled or dismissed. Detail: $msg",
                e
            )

            val isExplicitUserDismiss = msg == null ||
                msg.contains("user cancel", ignoreCase = true) ||
                msg.contains("activity was cancelled by the user", ignoreCase = true) ||
                msg.contains("16: ", ignoreCase = false) // Common Play Services CANCELED code

            val userFacingMessage = if (!isExplicitUserDismiss && !msg.isNullOrBlank()) {
                "Google sign-in was cancelled: $msg"
            } else {
                "Google sign-in was cancelled."
            }

            Result.failure(
                Exception(userFacingMessage, e)
            )

        } catch (e: NoCredentialException) {
            Log.w(
                "FirebaseManager",
                "Google Sign-In: Credential Manager returned no eligible credential: ${e.message}",
                e
            )

            Result.failure(
                Exception(
                    "No Google account found on this device. Please add a Google account in system settings.",
                    e
                )
            )

        } catch (e: GetCredentialProviderConfigurationException) {
            Log.e(
                "FirebaseManager",
                "Google Sign-In: Credential provider configuration failure: ${e.message}",
                e
            )

            Result.failure(
                Exception(
                    "Sign-in configuration error. Please ensure Google Play Services is up to date.",
                    e
                )
            )

        } catch (e: androidx.credentials.exceptions.GetCredentialCustomException) {
            Log.e(
                "FirebaseManager",
                "Google Sign-In: Google credential provider error (type=${e.type}, message=${e.message})",
                e
            )

            Result.failure(
                Exception(
                    "Sign-in provider error (Code: ${e.type}): ${e.message ?: "Please try again."}",
                    e
                )
            )

        } catch (e: GetCredentialUnknownException) {
            Log.e(
                "FirebaseManager",
                "Google Sign-In: Unknown Credential Manager failure: ${e.message}",
                e
            )

            Result.failure(
                Exception(
                    "An unknown sign-in error occurred: ${e.message ?: "Please try again."}",
                    e
                )
            )

        } catch (e: FirebaseNetworkException) {
            Log.e(
                "FirebaseManager",
                "Google Sign-In: Network failure during Google sign-in: ${e.message}",
                e
            )

            Result.failure(
                Exception(
                    "Network connection failure. Please check your internet connection.",
                    e
                )
            )

        } catch (e: FirebaseAuthException) {
            Log.e(
                "FirebaseManager",
                "Google Sign-In: Firebase rejected Google authentication (code=${e.errorCode}, message=${e.message})",
                e
            )

            Result.failure(
                Exception(
                    "Firebase authentication failed (${e.errorCode}): ${e.localizedMessage ?: "Please try again later."}",
                    e
                )
            )

        } catch (e: CancellationException) {
            // Do not turn coroutine cancellation into an authentication error.
            throw e

        } catch (e: Exception) {
            Log.e(
                "FirebaseManager",
                "Google Sign-In: Failed with ${e.javaClass.name}: ${e.message}",
                e
            )

            Result.failure(
                Exception(
                    "Google sign-in failed (${e.javaClass.simpleName}): ${e.localizedMessage ?: "Please try again."}",
                    e
                )
            )
        }
    }

    fun signUpWithEmail(
        email: String,
        pass: String,
        onResult: (Boolean, String?) -> Unit
    ) {
        val firebaseAuth = auth

        if (firebaseAuth == null) {
            onResult(false, "Firebase Authentication is not initialized.")
            return
        }

        firebaseAuth.createUserWithEmailAndPassword(email.trim(), pass)
            .addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    Log.d(
                        "FirebaseManager",
                        "Email account created. UID=${task.result?.user?.uid}"
                    )
                    onResult(true, null)
                } else {
                    Log.w(
                        "FirebaseManager",
                        "Email registration failed: " +
                            "${task.exception?.javaClass?.simpleName}",
                        task.exception
                    )

                    onResult(
                        false,
                        authErrorMessage(
                            task.exception,
                            "Account creation failed."
                        )
                    )
                }
            }
    }

    fun sendPasswordResetEmail(
        email: String,
        onResult: (Boolean, String?) -> Unit
    ) {
        val firebaseAuth = auth

        if (firebaseAuth == null) {
            onResult(
                false,
                "Firebase Authentication is unavailable. Please try again later."
            )
            return
        }

        firebaseAuth.sendPasswordResetEmail(email.trim())
            .addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    onResult(true, null)
                } else {
                    val error = task.exception

                    Log.w(
                        "FirebaseManager",
                        "Password reset request failed: " +
                            "${error?.javaClass?.simpleName}",
                        error
                    )

                    // Do not disclose whether an email address has an account.
                    if (
                        error is FirebaseAuthException &&
                        error.errorCode == "ERROR_USER_NOT_FOUND"
                    ) {
                        onResult(true, null)
                    } else {
                        onResult(
                            false,
                            authErrorMessage(
                                error,
                                "We couldn't send the reset email. Please try again."
                            )
                        )
                    }
                }
            }
    }

    fun confirmPasswordReset(
        code: String,
        newPass: String,
        onResult: (Boolean, String?) -> Unit
    ) {
        val firebaseAuth = auth

        if (firebaseAuth == null) {
            onResult(
                false,
                "Firebase Authentication is unavailable."
            )
            return
        }

        firebaseAuth.confirmPasswordReset(code, newPass)
            .addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    Log.d(
                        "FirebaseManager",
                        "Password reset completed successfully."
                    )
                    onResult(true, null)
                } else {
                    val error = task.exception

                    Log.w(
                        "FirebaseManager",
                        "Password reset completion failed: " +
                            "${error?.javaClass?.simpleName}",
                        error
                    )

                    val message = when {
                        error is FirebaseAuthWeakPasswordException ->
                            "Choose a stronger password (at least 6 characters)."

                        error is FirebaseAuthException &&
                            error.errorCode in setOf(
                                "ERROR_INVALID_ACTION_CODE",
                                "ERROR_EXPIRED_ACTION_CODE"
                            ) ->
                            "This password reset link or code is invalid, expired, " +
                                "or already used. Request a new reset email."

                        error is FirebaseAuthException &&
                            error.errorCode == "ERROR_USER_DISABLED" ->
                            "This user account has been disabled."

                        error is FirebaseNetworkException ->
                            "Network error during password reset. Check your connection."

                        else ->
                            authErrorMessage(
                                error,
                                "Unable to reset the password. Please request a new reset email."
                            )
                    }

                    onResult(false, message)
                }
            }
    }

    fun verifyPasswordResetCode(
        code: String,
        onResult: (Boolean, String?, String?) -> Unit
    ) {
        val firebaseAuth = auth

        if (firebaseAuth == null) {
            onResult(
                false,
                null,
                "Firebase Authentication is unavailable."
            )
            return
        }

        firebaseAuth.verifyPasswordResetCode(code)
            .addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    onResult(true, task.result, null)
                } else {
                    val error = task.exception

                    Log.w(
                        "FirebaseManager",
                        "Reset code verification failed: " +
                            "${error?.javaClass?.simpleName}",
                        error
                    )

                    val message = when {
                        error is FirebaseAuthException &&
                            error.errorCode in setOf(
                                "ERROR_INVALID_ACTION_CODE",
                                "ERROR_EXPIRED_ACTION_CODE"
                            ) ->
                            "This password reset link or code is invalid, expired, " +
                                "or already used."

                        error is FirebaseNetworkException ->
                            "Network error. Check your connection and try again."

                        else ->
                            authErrorMessage(
                                error,
                                "Invalid password reset code."
                            )
                    }

                    onResult(false, null, message)
                }
            }
    }

    private fun authErrorMessage(
        error: Exception?,
        fallback: String
    ): String = when (error) {
        is FirebaseAuthWeakPasswordException ->
            "Choose a stronger password (at least 6 characters)."

        is FirebaseAuthUserCollisionException ->
            "An account already exists for this email. Sign in or reset your password."

        is FirebaseAuthInvalidCredentialsException ->
            "The email, password, or supplied credential is invalid. Check your details."

        is FirebaseNetworkException ->
            "Network connection failed. Check your connection and try again."

        is FirebaseTooManyRequestsException ->
            "Too many attempts. Wait a little and try again."

        is FirebaseAuthException -> when (error.errorCode) {
            "ERROR_USER_NOT_FOUND",
            "ERROR_WRONG_PASSWORD",
            "ERROR_INVALID_LOGIN_CREDENTIALS" ->
                "The email or password is invalid. Check your details and try again."

            "ERROR_EMAIL_ALREADY_IN_USE" ->
                "An account already exists for this email. Sign in or reset your password."

            "ERROR_INVALID_EMAIL" ->
                "Enter a valid email address."

            "ERROR_WEAK_PASSWORD" ->
                "Choose a stronger password."

            "ERROR_USER_DISABLED" ->
                "This user account has been disabled."

            else -> fallback
        }

        else -> fallback
    }

    fun signInAnonymously(
        onResult: (Boolean, String?) -> Unit
    ) {
        val firebaseAuth = auth

        if (firebaseAuth == null) {
            onResult(false, "Firebase Authentication is not initialized.")
            return
        }

        firebaseAuth.signInAnonymously()
            .addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    Log.d(
                        "FirebaseManager",
                        "Anonymous sign-in succeeded. UID=${task.result?.user?.uid}"
                    )
                    onResult(true, null)
                } else {
                    Log.e(
                        "FirebaseManager",
                        "Anonymous sign-in failed.",
                        task.exception
                    )
                    onResult(
                        false,
                        authErrorMessage(
                            task.exception,
                            "Anonymous sign-in failed."
                        )
                    )
                }
            }
    }

    fun signOut() {
        try {
            BiometricUnlockManager(context).clear()
            auth?.signOut()
            _authState.value = AuthState.SignedOut
            Log.d("FirebaseManager", "User signed out.")
        } catch (e: Exception) {
            Log.e("FirebaseManager", "Sign-out failed.", e)
        }
    }

    private suspend fun uploadSharedImage(uid: String, purpose: String, mimeType: String, bytes: ByteArray): Result<String> = runCatching {
        val user = auth?.currentUser ?: error("Sign in first.")
        require(user.uid == uid) { "This image belongs to another account." }
        com.example.network.MemberApi.request(user, "images", org.json.JSONObject()
            .put("purpose", purpose).put("mimeType", mimeType)
            .put("dataBase64", android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP))).getString("publicUrl")
    }
    suspend fun uploadImage(uid: String, type: String, bytes: ByteArray): Result<String> =
        uploadSharedImage(uid, if (type == "profilePic") "profile" else "banner", "image/jpeg", bytes)
    suspend fun uploadSupportAttachment(uid: String, submissionId: String, fileName: String, mimeType: String, bytes: ByteArray): Result<String> =
        uploadSharedImage(uid, "support", mimeType.ifBlank { "image/png" }, bytes)
    suspend fun uploadPostMedia(uid: String, postId: String, fileName: String, mimeType: String, bytes: ByteArray): Result<String> =
        uploadSharedImage(uid, "post", mimeType.ifBlank { "image/png" }, bytes)

    fun getCurrentUser(): FirebaseUser? = auth?.currentUser

    fun getCurrentUserEmail(): String? {
        val user = auth?.currentUser
        return user?.email
            ?: if (user != null) "Guest (${user.uid.take(6)})" else null
    }

    fun isUserSignedIn(): Boolean = auth?.currentUser != null

    fun cleanup() {
        authStateListener?.let { listener ->
            auth?.removeAuthStateListener(listener)
        }
        authStateListener = null
    }

    companion object {
        const val NAMED_FIRESTORE_DB_ID = "ai-studio-8349bbd4-3061-4218-980a-665d78fe8355"

        fun getFirestoreDb(context: Context): FirebaseFirestore {
            val app = if (FirebaseApp.getApps(context).isEmpty()) FirebaseApp.initializeApp(context)!! else FirebaseApp.getInstance()
            return FirebaseFirestore.getInstance(app, NAMED_FIRESTORE_DB_ID)
        }
    }
}
