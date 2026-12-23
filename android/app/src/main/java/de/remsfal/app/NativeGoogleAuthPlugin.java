package de.remsfal.app;

import android.os.CancellationSignal;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CredentialOption;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/**
 * Capacitor plugin that obtains a Google ID token natively via the Android
 * Credential Manager (Google Identity Services), i.e. from the Google accounts
 * already registered on the device - without a browser redirect.
 *
 * JavaScript: NativeGoogleAuth.signIn({ serverClientId, nonce }) -> { idToken, email, displayName }
 *             NativeGoogleAuth.signOut() -> clears the Credential Manager state (on logout)
 *
 * Step 1: bottom sheet with the Google accounts on the device (GetGoogleIdOption).
 * Step 2 (fallback): if the device has no Google account (NoCredentialException), the
 * "Sign in with Google" flow (GetSignInWithGoogleOption) is started, which lets the user
 * add a Google account (e-mail, password, possibly 2FA - handled entirely by Google).
 *
 * The serverClientId is the OAuth client ID of the REMSFAL backend (web client).
 * Google issues the ID token for this audience; the Android OAuth client
 * (package name + SHA-1) only identifies this app towards Google.
 *
 * The nonce is the SHA-256 hash of a random value created in JavaScript. Google writes it into the
 * nonce claim of the ID token; the backend compares it with the hash of the raw nonce (replay protection).
 */
@CapacitorPlugin(name = "NativeGoogleAuth")
public class NativeGoogleAuthPlugin extends Plugin {

    private static final String TAG = "NativeGoogleAuth";

    @PluginMethod
    public void signIn(PluginCall call) {
        final String serverClientId = call.getString("serverClientId");
        if (serverClientId == null || serverClientId.isEmpty()) {
            call.reject("serverClientId is required", "MISSING_CLIENT_ID");
            return;
        }
        final String nonce = call.getString("nonce");
        if (nonce == null || nonce.isEmpty()) {
            call.reject("nonce is required", "MISSING_NONCE");
            return;
        }

        final GetGoogleIdOption googleIdOption = new GetGoogleIdOption.Builder()
            // false: show all Google accounts on the device, not only accounts that used this app before
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(serverClientId)
            .setAutoSelectEnabled(false)
            .setNonce(nonce)                          // binds the ID token to this sign-in
            .build();

        requestCredential(call, googleIdOption, serverClientId, nonce, true);
    }

    /**
     * Clears the credential state of all credential providers for this app (logout parity):
     * a previously chosen Google account is no longer pre-selected or signed in automatically.
     */
    @PluginMethod
    public void signOut(PluginCall call) {
        final CredentialManager credentialManager = CredentialManager.create(getContext());
        credentialManager.clearCredentialStateAsync(
            new ClearCredentialStateRequest(),
            new CancellationSignal(),
            ContextCompat.getMainExecutor(getContext()),
            new CredentialManagerCallback<Void, ClearCredentialException>() {
                @Override
                public void onResult(Void result) {
                    call.resolve();
                }

                @Override
                public void onError(@NonNull ClearCredentialException e) {
                    Log.w(TAG, "Clearing the credential state failed: " + e.getType(), e);
                    call.reject("Google sign-out failed: " + e.getMessage(), "SIGN_OUT_FAILED", e);
                }
            });
    }

    /**
     * Requests a Google ID token credential with the given option.
     *
     * @param fallbackToSignInWithGoogle if true and no Google account is available on the device,
     *                                   the "Sign in with Google" flow is started as a second attempt
     */
    private void requestCredential(PluginCall call, CredentialOption option, String serverClientId,
                                   String nonce, boolean fallbackToSignInWithGoogle) {
        final GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(option)
            .build();

        final CredentialManager credentialManager = CredentialManager.create(getContext());
        credentialManager.getCredentialAsync(
            getActivity(),
            request,
            new CancellationSignal(),
            ContextCompat.getMainExecutor(getContext()),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse result) {
                    handleCredential(call, result.getCredential());
                }

                @Override
                public void onError(@NonNull GetCredentialException e) {
                    Log.w(TAG, "Google sign-in failed: " + e.getType(), e);
                    if (e instanceof GetCredentialCancellationException) {
                        call.reject("Sign-in cancelled by user", "CANCELLED", e);
                    } else if (e instanceof NoCredentialException && fallbackToSignInWithGoogle) {
                        Log.i(TAG, "No Google account on device - falling back to Sign in with Google");
                        final GetSignInWithGoogleOption signInWithGoogleOption =
                            new GetSignInWithGoogleOption.Builder(serverClientId).setNonce(nonce).build();
                        requestCredential(call, signInWithGoogleOption, serverClientId, nonce, false);
                    } else if (e instanceof NoCredentialException) {
                        call.reject("No Google account available on this device", "NO_CREDENTIAL", e);
                    } else {
                        call.reject("Google sign-in failed: " + e.getMessage(), "SIGN_IN_FAILED", e);
                    }
                }
            });
    }

    private void handleCredential(PluginCall call, Credential credential) {
        if (credential instanceof CustomCredential
            && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
            try {
                final GoogleIdTokenCredential googleCredential =
                    GoogleIdTokenCredential.createFrom(credential.getData());
                final JSObject ret = new JSObject();
                ret.put("idToken", googleCredential.getIdToken());
                ret.put("email", googleCredential.getId());
                ret.put("displayName", googleCredential.getDisplayName());
                call.resolve(ret);
            } catch (Exception e) {
                Log.e(TAG, "Invalid Google ID token credential", e);
                call.reject("Invalid Google ID token credential", "INVALID_CREDENTIAL", e);
            }
        } else {
            call.reject("Unexpected credential type: " + credential.getType(), "UNEXPECTED_CREDENTIAL");
        }
    }
}
