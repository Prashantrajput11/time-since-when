package expo.modules.googleaccount

import android.accounts.Account
import android.content.Context
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.AuthorizationResult
import com.google.android.gms.auth.api.identity.ClearTokenRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Scope
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.UUID

private const val REQUEST_CODE = 4817

/** The app's side: src/services/google/index.ts. */
class GoogleAccountModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  /** The sign-in on screen now, if any. */
  private var signIn: Promise? = null
  private var requested: List<String> = emptyList()

  override fun definition() = ModuleDefinition {
    Name("GoogleAccount")

    /**
     * Shows Google's account picker and, the first time, its permission screen.
     * Resolves to an access token, or null if the user backs out.
     */
    AsyncFunction("signIn") { scopes: List<String>, promise: Promise ->
      if (signIn != null) {
        promise.resolve(null)
        return@AsyncFunction
      }
      val activity = appContext.throwingActivity
      signIn = promise
      requested = scopes
      val request = request(scopes).setPrompt(AuthorizationRequest.Prompt.SELECT_ACCOUNT).build()
      Identity.getAuthorizationClient(activity).authorize(request)
        .addOnSuccessListener { result ->
          val screen = result.pendingIntent
          if (screen == null) {
            finishSignIn { settle(it, result) }
          } else {
            try {
              activity.startIntentSenderForResult(screen.intentSender, REQUEST_CODE, null, 0, 0, 0)
            } catch (error: Exception) {
              finishSignIn { it.reject(failure(error)) }
            }
          }
        }
        .addOnFailureListener { error -> finishSignIn { it.reject(failure(error)) } }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != REQUEST_CODE) return@OnActivityResult
      val data = payload.data
      finishSignIn { promise ->
        if (data == null) {
          promise.resolve(null)
        } else {
          try {
            settle(promise, Identity.getAuthorizationClient(context).getAuthorizationResultFromIntent(data))
          } catch (error: ApiException) {
            if (error.statusCode == CommonStatusCodes.CANCELED) promise.resolve(null) else promise.reject(failure(error))
          }
        }
      }
    }

    /** An access token for an account that signed in before, without showing anything. Null when it has to sign in again. */
    AsyncFunction("getToken") { scopes: List<String>, email: String, promise: Promise ->
      val request = request(scopes).setAccount(Account(email, "com.google")).build()
      Identity.getAuthorizationClient(context).authorize(request)
        .addOnSuccessListener { promise.resolve(if (it.hasResolution()) null else tokenOf(it, scopes)) }
        .addOnFailureListener { error ->
          val code = (error as? ApiException)?.statusCode
          // For example, the account was removed from the phone.
          if (code == CommonStatusCodes.SIGN_IN_REQUIRED || code == CommonStatusCodes.INVALID_ACCOUNT) {
            promise.resolve(null)
          } else {
            promise.reject(failure(error))
          }
        }
    }

    /** Forgets a token that Google no longer accepts, so the next one is new. */
    AsyncFunction("clearToken") { token: String, promise: Promise ->
      Identity.getAuthorizationClient(context).clearToken(ClearTokenRequest.builder().setToken(token).build())
        .addOnCompleteListener { promise.resolve(null) }
    }

    /**
     * A random name for this installation. Kept where Android's own backup
     * doesn't look, so a phone set up from another phone's backup gets its own.
     */
    Function("getInstallId") {
      val file = File(context.noBackupFilesDir, "install-id")
      if (!file.exists()) file.writeText(UUID.randomUUID().toString())
      file.readText()
    }
  }

  private fun request(scopes: List<String>) = AuthorizationRequest.builder().setRequestedScopes(scopes.map { Scope(it) })

  private fun finishSignIn(settle: (Promise) -> Unit) {
    val promise = signIn ?: return
    signIn = null
    settle(promise)
  }

  private fun settle(promise: Promise, result: AuthorizationResult) {
    val token = tokenOf(result, requested)
    if (token != null) {
      promise.resolve(token)
    } else {
      promise.reject(CodedException("ERR_GOOGLE_PERMISSION", "The user signed in without giving the permission", null))
    }
  }

  /** Null when the user left out a permission we need. */
  private fun tokenOf(result: AuthorizationResult, scopes: List<String>): String? =
    if (result.grantedScopes.containsAll(scopes)) result.accessToken else null

  private fun failure(error: Exception): CodedException {
    val status = (error as? ApiException)?.statusCode
    val code = when (status) {
      CommonStatusCodes.NETWORK_ERROR, CommonStatusCodes.TIMEOUT -> "ERR_GOOGLE_OFFLINE"
      else -> "ERR_GOOGLE_SIGN_IN"
    }
    return CodedException(code, "Google sign-in failed (${status?.let(CommonStatusCodes::getStatusCodeString) ?: error.message})", error)
  }
}
