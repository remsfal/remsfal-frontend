/**
 * Nonce for the native Google login (same scheme as the native Apple login of the backend):
 * the app creates a random nonce per sign-in, passes its SHA-256 hash to Google (it ends up in the
 * `nonce` claim of the ID token) and sends the raw nonce together with the ID token to
 * `POST /api/v1/authentication/token`. The backend checks `nonce claim == sha256Hex(raw nonce)`
 * (OAuthStateManager.hash). An ID token alone, e.g. leaked through a debug log, is not enough to sign in.
 */

const NONCE_BYTES = 32;

/** Random nonce, 32 bytes, base64url without padding (like SecureTokens.randomBase64Url in the backend). */
export function createNonce(): string {
  const bytes = new Uint8Array(NONCE_BYTES);
  globalThis.crypto.getRandomValues(bytes);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCodePoint(byte);
  });
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** SHA-256 hash of a value as lowercase hex string (like SecureTokens.sha256Hex in the backend). */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
