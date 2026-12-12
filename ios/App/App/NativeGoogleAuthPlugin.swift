import Foundation
import Capacitor
import GoogleSignIn

/**
 * Capacitor plugin that obtains a Google ID token natively on iOS via the
 * Google Sign-In SDK - the iOS counterpart of NativeGoogleAuthPlugin.java (Android).
 *
 * JavaScript: NativeGoogleAuth.signIn({ serverClientId, nonce }) -> { idToken, email, displayName }
 *             NativeGoogleAuth.signOut() -> removes the stored Google user (on logout)
 *
 * Two client IDs are involved:
 * - GIDClientID (Info.plist, from GoogleSignIn.xcconfig): the iOS OAuth client. It only
 *   identifies this app (bundle ID de.remsfal.app) towards Google.
 * - serverClientId (from JavaScript): the OAuth client ID of the REMSFAL backend (web client).
 *   Google issues the ID token for this audience, so the backend accepts the same
 *   audience as for the web and Android login.
 *
 * The nonce is the SHA-256 hash of a random value created in JavaScript. The Google Sign-In SDK
 * (since 9.0) passes it unchanged into the nonce claim of the ID token; the backend compares it with
 * the hash of the raw nonce (replay protection, same scheme as the native Apple login).
 *
 * Error codes are the same as on Android, so the TypeScript side needs no platform switch.
 */
@objc(NativeGoogleAuthPlugin)
public class NativeGoogleAuthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativeGoogleAuthPlugin"
    public let jsName = "NativeGoogleAuth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "signIn", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "signOut", returnType: CAPPluginReturnPromise)
    ]

    @objc func signIn(_ call: CAPPluginCall) {
        guard let serverClientId = call.getString("serverClientId"), !serverClientId.isEmpty else {
            call.reject("serverClientId is required", "MISSING_CLIENT_ID")
            return
        }
        guard let nonce = call.getString("nonce"), !nonce.isEmpty else {
            call.reject("nonce is required", "MISSING_NONCE")
            return
        }
        guard let clientId = Bundle.main.object(forInfoDictionaryKey: "GIDClientID") as? String,
              clientId.hasSuffix(".apps.googleusercontent.com"),
              !clientId.contains("REPLACE_ME") else {
            call.reject("iOS client ID (GIDClientID) is not configured", "MISSING_CLIENT_ID")
            return
        }

        // UI work (presenting the Google sign-in) must run on the main thread.
        DispatchQueue.main.async {
            guard let presenter = self.bridge?.viewController else {
                call.reject("No view controller available to present the sign-in", "SIGN_IN_FAILED")
                return
            }

            GIDSignIn.sharedInstance.configuration =
                GIDConfiguration(clientID: clientId, serverClientID: serverClientId)

            // The nonce binds the ID token to this sign-in.
            GIDSignIn.sharedInstance.signIn(
                withPresenting: presenter, hint: nil, additionalScopes: nil, nonce: nonce
            ) { result, error in
                if let error = error {
                    if let signInError = error as? GIDSignInError, signInError.code == .canceled {
                        call.reject("Sign-in cancelled by user", "CANCELLED", error)
                    } else {
                        call.reject("Google sign-in failed: \(error.localizedDescription)", "SIGN_IN_FAILED", error)
                    }
                    return
                }
                guard let user = result?.user, let idToken = user.idToken?.tokenString else {
                    call.reject("No Google ID token received", "INVALID_CREDENTIAL")
                    return
                }
                call.resolve([
                    "idToken": idToken,
                    "email": user.profile?.email ?? "",
                    "displayName": user.profile?.name ?? ""
                ])
            }
        }
    }

    /// Removes the Google user stored in the keychain by the Google Sign-In SDK (logout parity).
    /// The next sign-in shows the Google account selection again. Never fails.
    @objc func signOut(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            GIDSignIn.sharedInstance.signOut()
            call.resolve()
        }
    }
}
