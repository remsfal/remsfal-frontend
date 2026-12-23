import { defineStore } from 'pinia';
// NOTE: imports the service module directly, not the `@/features/common/users` barrel —
// this store is loaded eagerly at app boot (see main.ts), and the barrel also re-exports
// route-level view components, which would otherwise stay in their own lazy chunks.
import { userService, type UserJson } from '@/features/common/users/services/UserService';
import { authService, type EmailLoginVerifyResult } from '@/services/AuthService';
import i18n, { toSupportedLocale } from '@/i18n/i18n';
import { nativeGoogleAuthService } from '@/services/NativeGoogleAuth';
import { createNonce, sha256Hex } from '@/helper/nonce';

export type User = UserJson;

/**
 * Outcome of a native Google login, so that the UI can react differently:
 * CANCELLED is a deliberate user action (no message), all other failures are shown to the user.
 */
export type NativeLoginResult =
  | 'SUCCESS'
  | 'CANCELLED'
  | 'NO_ACCOUNT'
  | 'BACKEND_ERROR'
  | 'NOT_CONFIGURED'
  | 'FAILED';

/**
 * Maps the error code of the native plugin to a login result. Both plugins use the same codes:
 * NativeGoogleAuthPlugin.java (Android) and NativeGoogleAuthPlugin.swift (iOS).
 */
function toNativeLoginResult(error: unknown): NativeLoginResult {
  const code = typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;
  if (code === 'CANCELLED') return 'CANCELLED';
  if (code === 'NO_CREDENTIAL') return 'NO_ACCOUNT';
  // iOS: the iOS OAuth client ID (GoogleSignIn.xcconfig) is missing in the app build
  if (code === 'MISSING_CLIENT_ID') return 'NOT_CONFIGURED';
  return 'FAILED';
}

export const useUserSessionStore = defineStore('user-session', {
  state: () => ({ user: null as User | null, sessionInitialized: false }),

  /**
   * The user contexts are determined by the backend when the session is loaded:
   * MANAGER = member of a project, CONTRACTOR = employee of an organization, TENANT = has a rental agreement.
   */
  getters: {
    isManager: (state): boolean => state.user?.userContexts?.includes('MANAGER') ?? false,
    isTenant: (state): boolean => state.user?.userContexts?.includes('TENANT') ?? false,
    isContractor: (state): boolean => state.user?.userContexts?.includes('CONTRACTOR') ?? false,
  },

  actions: {
    /**
     * Stores the given user as the active session user and applies the user's preferred locale.
     * Call this whenever fresh user data arrives from the backend (e.g. after saving the profile),
     * so the session never holds stale data.
     */
    setUser(user: User) {
      this.user = user;
      if (user.locale) {
        i18n.global.locale.value = toSupportedLocale(user.locale);
      }
    },

    async refreshSessionState() {
      try {
        const user = await userService.getUser();
        console.log('Active user session:', user);
        this.setUser(user);
      } catch (error: unknown) {
        console.log('Invalid user session:', error);
        if (
          typeof error === 'object' &&
          error !== null &&
          'response' in error &&
          (error as { response?: { status: number } }).response?.status === 401
        ) {
          this.user = null;
        }
      } finally {
        this.sessionInitialized = true;
      }
    },

    async loginDev(): Promise<boolean> {
      const params = new URLSearchParams();
      params.append('app_id', 'dev');
      params.append('app_token', 'dev');
      params.append('dev_services', 'true');

      try {
        const response = await fetch('/api/v1/authentication/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          credentials: 'include',
          body: params,
        });

        if (response.ok) {
          console.log('Dev Login successful!');
          await this.refreshSessionState();
          return true;
        } else {
          console.error('Dev Login failed:', response.status, response.statusText);
          return false;
        }
      } catch (error) {
        console.error('Dev Login error:', error);
        return false;
      }
    },

    async loginWithEmailCode(email: string, code: string): Promise<EmailLoginVerifyResult> {
      const result = await authService.verifyEmailLoginCode(email, code);
      if (result.status === 'success') {
        await this.refreshSessionState();
      }
      return result;
    },

    /**
     * Exchanges a Google ID token (obtained natively) for a REMSFAL session.
     * The backend verifies the token (signature, issuer, expiry, audience, nonce)
     * and sets the session cookies (204 No Content).
     *
     * @param idToken the Google ID token
     * @param nonce the raw nonce; the ID token carries its SHA-256 hash
     */
    async loginWithToken(idToken: string, nonce: string) {
      const params = new URLSearchParams();
      params.append('app_id', 'google');
      params.append('app_token', idToken);
      params.append('nonce', nonce);

      try {
        const response = await fetch('/api/v1/authentication/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          credentials: 'include',
          body: params,
        });

        if (!response.ok) {
          throw new Error(`Token login failed with status ${response.status}`);
        }

        await this.refreshSessionState();
      } catch (error: unknown) {
        console.error('Token-based login failed:', error);
        throw error;
      }
    },

    /**
     * Native Google login (Capacitor app): asks the operating system for a Google ID token
     * and exchanges it at the backend. Returns 'SUCCESS' if a session was established,
     * otherwise the reason of the failure.
     */
    async loginWithNativeGoogle(): Promise<NativeLoginResult> {
      const serverClientId = nativeGoogleAuthService.getServerClientId();
      if (!serverClientId) {
        console.error('Native Google login not configured: VITE_GOOGLE_WEB_CLIENT_ID is missing');
        return 'NOT_CONFIGURED';
      }

      // Binds the ID token to this sign-in: Google gets the hash, the backend the raw nonce.
      const nonce = createNonce();
      let idToken: string;
      try {
        ({ idToken } = await nativeGoogleAuthService.signIn(serverClientId, await sha256Hex(nonce)));
      } catch (error: unknown) {
        console.error('Native Google login failed:', error);
        return toNativeLoginResult(error);
      }

      try {
        await this.loginWithToken(idToken, nonce);
        return 'SUCCESS';
      } catch {
        // already logged by loginWithToken (backend rejected the token or is not reachable)
        return 'BACKEND_ERROR';
      }
    },
  },
});
