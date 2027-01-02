import { describe, it, expect, vi, afterEach } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { nativeGoogleAuthService } from '@/services/NativeGoogleAuth';

describe('NativeGoogleAuthService', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejects with UNIMPLEMENTED on the web platform', async () => {
    await expect(nativeGoogleAuthService.signIn('any-client-id', 'hashed-nonce'))
      .rejects.toMatchObject({ code: 'UNIMPLEMENTED' });
  });

  it('returns the configured server client id', () => {
    vi.stubEnv('VITE_GOOGLE_WEB_CLIENT_ID', 'web-client-id.apps.googleusercontent.com');
    expect(nativeGoogleAuthService.getServerClientId()).toBe('web-client-id.apps.googleusercontent.com');
  });

  it('returns an empty string if no server client id is configured', () => {
    vi.stubEnv('VITE_GOOGLE_WEB_CLIENT_ID', undefined);
    expect(nativeGoogleAuthService.getServerClientId()).toBe('');
  });

  it('signOut does nothing on the web platform', async () => {
    await expect(nativeGoogleAuthService.signOut()).resolves.toBeUndefined();
  });

  it('signOut calls the native plugin on native platforms', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    // In the test environment only the web implementation exists, so reaching the plugin
    // shows up as UNIMPLEMENTED - proving that the call is forwarded to the plugin.
    await expect(nativeGoogleAuthService.signOut()).rejects.toMatchObject({ code: 'UNIMPLEMENTED' });
  });
});
