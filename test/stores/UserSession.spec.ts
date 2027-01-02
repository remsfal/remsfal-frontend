import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useUserSessionStore, type User } from '@/stores/UserSession';
import { apiClient } from '@/services/ApiClient';
import { authService } from '@/services/AuthService';
import { nativeGoogleAuthService } from '@/services/NativeGoogleAuth';
import i18n from '@/i18n/i18n';
import { createHash } from 'node:crypto';

describe('UserSession Store', () => {
  let store: ReturnType<typeof useUserSessionStore>;
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    setActivePinia(createPinia());
    store = useUserSessionStore();
    // Save original fetch
    originalFetch = globalThis.fetch;
    // Mock fetch for login tests
    globalThis.fetch = vi.fn();

    // Mock apiClient.get
    vi.spyOn(apiClient, 'get');
  });

  afterEach(() => {
    // Restore original fetch
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  describe('initial state', () => {
    it('should have null user initially', () => {
      expect(store.user).toBeNull();
    });

    it('should have sessionInitialized as false initially', () => {
      expect(store.sessionInitialized).toBe(false);
    });
  });

  describe('user context getters', () => {
    it('are all false without a user', () => {
      expect(store.isManager).toBe(false);
      expect(store.isTenant).toBe(false);
      expect(store.isContractor).toBe(false);
    });

    it('are all false for a user without contexts', () => {
      store.user = { id: 'user-1', email: 'test@example.com' } as User;
      expect(store.isManager).toBe(false);
      expect(store.isTenant).toBe(false);
      expect(store.isContractor).toBe(false);
    });

    it('reflect the contexts of the user', () => {
      store.user = {
        id: 'user-1', email: 'test@example.com', userContexts: ['MANAGER', 'TENANT'] 
      } as User;
      expect(store.isManager).toBe(true);
      expect(store.isTenant).toBe(true);
      expect(store.isContractor).toBe(false);

      store.user = {
        id: 'user-1', email: 'test@example.com', userContexts: ['CONTRACTOR'] 
      } as User;
      expect(store.isManager).toBe(false);
      expect(store.isTenant).toBe(false);
      expect(store.isContractor).toBe(true);
    });
  });

  describe('refreshSessionState', () => {
    it('should update user on successful fetch', async () => {
      const mockUser = { email: 'test@example.com' };
      vi.mocked(apiClient.get).mockResolvedValue(mockUser);

      await store.refreshSessionState();

      expect(store.user).toEqual(mockUser);
    });

    it('should set sessionInitialized to true on successful fetch', async () => {
      const mockUser = { email: 'test@example.com' };
      vi.mocked(apiClient.get).mockResolvedValue(mockUser);

      await store.refreshSessionState();

      expect(store.sessionInitialized).toBe(true);
    });

    it('should set user to null on 401 error', async () => {
      // Simulate 401 error structure
      const error401 = { response: { status: 401 } };
      vi.mocked(apiClient.get).mockRejectedValue(error401);

      // Set user initially to something
      store.user = { email: 'old@example.com' } as User;

      await store.refreshSessionState();

      expect(store.user).toBeNull();
    });

    it('should set sessionInitialized to true even on 401 error', async () => {
      const error401 = { response: { status: 401 } };
      vi.mocked(apiClient.get).mockRejectedValue(error401);

      await store.refreshSessionState();

      expect(store.sessionInitialized).toBe(true);
    });

    it('should log error but keep user for other errors', async () => {
      const error500 = { response: { status: 500 } };
      vi.mocked(apiClient.get).mockRejectedValue(error500);
      const consoleSpy = vi.spyOn(console, 'log');

      store.user = { email: 'existing@example.com' } as User;

      await store.refreshSessionState();

      expect(store.user).not.toBeNull();
      expect(consoleSpy).toHaveBeenCalledWith('Invalid user session:', error500);
    });

    it('should keep user when the token refresh is unavailable (error without response)', async () => {
      // Shape of the error ApiClient throws when the refresh endpoint is not reachable
      vi.mocked(apiClient.get).mockRejectedValue(new Error('Token refresh unavailable'));
      store.user = { email: 'existing@example.com' } as User;

      await store.refreshSessionState();

      expect(store.user).not.toBeNull();
    });

    it('should set sessionInitialized to true even on non-401 errors', async () => {
      const error500 = { response: { status: 500 } };
      vi.mocked(apiClient.get).mockRejectedValue(error500);

      await store.refreshSessionState();

      expect(store.sessionInitialized).toBe(true);
    });
  });

  describe('setUser', () => {
    afterEach(() => {
      i18n.global.locale.value = 'de';
    });

    it('stores the user and applies a supported locale', () => {
      i18n.global.locale.value = 'de';
      const user = { email: 'test@example.com', locale: 'en' } as User;

      store.setUser(user);

      expect(store.user).toEqual(user);
      expect(i18n.global.locale.value).toBe('en');
    });

    it('falls back to English for an unsupported locale', () => {
      i18n.global.locale.value = 'de';

      store.setUser({ email: 'test@example.com', locale: 'fr' } as User);

      expect(i18n.global.locale.value).toBe('en');
    });

    it('keeps the current locale when the user has none', () => {
      i18n.global.locale.value = 'de';

      store.setUser({ email: 'test@example.com' } as User);

      expect(i18n.global.locale.value).toBe('de');
    });
  });

  describe('loginDev', () => {
    it('should return true on successful login', async () => {
      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        status: 200,
      } as Response);

      const result = await store.loginDev();

      expect(result).toBe(true);
      expect(globalThis.fetch).toHaveBeenCalledWith('/api/v1/authentication/token', expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        credentials: 'include',
      }));
    });

    it('should send correct dev parameters in request body', async () => {
      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        status: 200,
      } as Response);

      await store.loginDev();

      const callArgs = vi.mocked(globalThis.fetch).mock.calls[0]!;
      const body = callArgs[1]?.body as URLSearchParams;
      expect(body.get('app_id')).toBe('dev');
      expect(body.get('app_token')).toBe('dev');
      expect(body.get('dev_services')).toBe('true');
    });

    it('should return false on failed login response', async () => {
      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
      } as Response);

      const result = await store.loginDev();

      expect(result).toBe(false);
    });

    it('should return false on 403 forbidden', async () => {
      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: false,
        status: 403,
        statusText: 'Forbidden',
      } as Response);

      const result = await store.loginDev();

      expect(result).toBe(false);
    });

    it('should return false on network error', async () => {
      vi.mocked(globalThis.fetch).mockRejectedValue(new Error('Network error'));

      const result = await store.loginDev();

      expect(result).toBe(false);
    });

    it('should return false on connection timeout', async () => {
      vi.mocked(globalThis.fetch).mockRejectedValue(new Error('Connection timeout'));

      const result = await store.loginDev();

      expect(result).toBe(false);
    });
  });

  describe('loginWithEmailCode', () => {
    it('should verify the code and refresh the session on success', async () => {
      const verifySpy = vi.spyOn(authService, 'verifyEmailLoginCode').mockResolvedValue({ status: 'success' });
      const mockUser = { email: 'user@example.com' };
      vi.mocked(apiClient.get).mockResolvedValue(mockUser);

      const result = await store.loginWithEmailCode('user@example.com', '12345678');

      expect(result).toEqual({ status: 'success' });
      expect(verifySpy).toHaveBeenCalledWith('user@example.com', '12345678');
      expect(store.user).toEqual(mockUser);
    });

    it('should return the failure without refreshing the session', async () => {
      vi.spyOn(authService, 'verifyEmailLoginCode').mockResolvedValue({ status: 'invalidCode' });

      const result = await store.loginWithEmailCode('user@example.com', '00000000');

      expect(result).toEqual({ status: 'invalidCode' });
      expect(apiClient.get).not.toHaveBeenCalled();
      expect(store.user).toBeNull();
    });
  });

  describe('loginWithToken', () => {
    it('should call authentication endpoint with token', async () => {
      const testToken = 'test-jwt-token-12345';

      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        status: 200,
      } as Response);

      await store.loginWithToken(testToken, 'raw-nonce');

      expect(globalThis.fetch).toHaveBeenCalledWith('/api/v1/authentication/token', expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        credentials: 'include',
      }));
    });

    it('should send app_id=google and the ID token as app_token', async () => {
      const testToken = 'test-jwt-token-12345';

      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        status: 200,
      } as Response);

      await store.loginWithToken(testToken, 'raw-nonce');

      const callArgs = vi.mocked(globalThis.fetch).mock.calls[0]!;
      const body = callArgs[1]?.body as URLSearchParams;
      expect(body.get('app_id')).toBe('google');
      expect(body.get('app_token')).toBe(testToken);
    });

    it('should send the raw nonce along with the ID token', async () => {
      vi.mocked(globalThis.fetch).mockResolvedValue({ ok: true, status: 204 } as Response);

      await store.loginWithToken('test-jwt-token-12345', 'raw-nonce');

      const body = vi.mocked(globalThis.fetch).mock.calls[0]![1]?.body as URLSearchParams;
      expect(body.get('nonce')).toBe('raw-nonce');
    });

    it('should throw error on failed token login with status 401', async () => {
      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: false,
        status: 401,
      } as Response);

      await expect(store.loginWithToken('invalid-token', 'raw-nonce')).rejects.toThrow(
        'Token login failed with status 401'
      );
    });

    it('should throw error on failed token login with status 500', async () => {
      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: false,
        status: 500,
      } as Response);

      await expect(store.loginWithToken('test-token', 'raw-nonce')).rejects.toThrow(
        'Token login failed with status 500'
      );
    });

    it('should throw error on network failure', async () => {
      vi.mocked(globalThis.fetch).mockRejectedValue(new Error('Network error'));

      await expect(store.loginWithToken('test-token', 'raw-nonce')).rejects.toThrow();
    });

    it('should throw error on connection refused', async () => {
      vi.mocked(globalThis.fetch).mockRejectedValue(new Error('Connection refused'));

      await expect(store.loginWithToken('test-token', 'raw-nonce')).rejects.toThrow('Connection refused');
    });
  });

  describe('loginWithNativeGoogle', () => {
    const CLIENT_ID = 'web-client-id.apps.googleusercontent.com';
    let signIn: MockInstance<typeof nativeGoogleAuthService.signIn>;

    beforeEach(() => {
      vi.spyOn(nativeGoogleAuthService, 'getServerClientId').mockReturnValue(CLIENT_ID);
      signIn = vi.spyOn(nativeGoogleAuthService, 'signIn');
    });

    it('should request the ID token for the server client id and exchange it', async () => {
      signIn.mockResolvedValue({ idToken: 'native-id-token' });
      vi.mocked(globalThis.fetch).mockResolvedValue({ ok: true, status: 204 } as Response);

      const result = await store.loginWithNativeGoogle();

      expect(result).toBe('SUCCESS');
      const body = vi.mocked(globalThis.fetch).mock.calls[0]![1]?.body as URLSearchParams;
      expect(body.get('app_id')).toBe('google');
      expect(body.get('app_token')).toBe('native-id-token');
      // the backend gets the raw nonce, Google (native side) only its SHA-256 hash
      const rawNonce = body.get('nonce')!;
      expect(rawNonce).toMatch(/^[A-Za-z0-9_-]{43}$/);
      const hashedNonce = createHash('sha256').update(rawNonce, 'utf8').digest('hex');
      expect(signIn).toHaveBeenCalledWith(CLIENT_ID, hashedNonce);
    });

    it('should return CANCELLED if the user cancels the native dialog', async () => {
      signIn.mockRejectedValue(Object.assign(new Error('Sign-in cancelled by user'), { code: 'CANCELLED' }));

      const result = await store.loginWithNativeGoogle();

      expect(result).toBe('CANCELLED');
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    it('should return NO_ACCOUNT if no Google account is available on the device', async () => {
      signIn.mockRejectedValue(
        Object.assign(new Error('No Google account available on this device'), { code: 'NO_CREDENTIAL' }),
      );

      const result = await store.loginWithNativeGoogle();

      expect(result).toBe('NO_ACCOUNT');
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    it('should return FAILED for other native errors', async () => {
      signIn.mockRejectedValue(new Error('Google sign-in failed'));

      const result = await store.loginWithNativeGoogle();

      expect(result).toBe('FAILED');
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    // error codes of NativeGoogleAuthPlugin.java (Android) and NativeGoogleAuthPlugin.swift (iOS)
    it.each(['SIGN_IN_FAILED', 'INVALID_CREDENTIAL', 'UNEXPECTED_CREDENTIAL', 'MISSING_NONCE'])(
      'should return FAILED for the plugin error code %s',
      async (code) => {
        signIn.mockRejectedValue(Object.assign(new Error('native error'), { code }));

        const result = await store.loginWithNativeGoogle();

        expect(result).toBe('FAILED');
        expect(globalThis.fetch).not.toHaveBeenCalled();
      },
    );

    it('should return NOT_CONFIGURED if the native app lacks its OAuth client id (iOS)', async () => {
      signIn.mockRejectedValue(
        Object.assign(new Error('iOS client ID (GIDClientID) is not configured'), { code: 'MISSING_CLIENT_ID' }),
      );

      const result = await store.loginWithNativeGoogle();

      expect(result).toBe('NOT_CONFIGURED');
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    it('should return BACKEND_ERROR if the backend rejects the token', async () => {
      signIn.mockResolvedValue({ idToken: 'foreign-token' });
      vi.mocked(globalThis.fetch).mockResolvedValue({ ok: false, status: 401 } as Response);

      const result = await store.loginWithNativeGoogle();

      expect(result).toBe('BACKEND_ERROR');
    });

    it('should return NOT_CONFIGURED if no server client id is configured', async () => {
      vi.mocked(nativeGoogleAuthService.getServerClientId).mockReturnValue('');

      const result = await store.loginWithNativeGoogle();

      expect(result).toBe('NOT_CONFIGURED');
      expect(signIn).not.toHaveBeenCalled();
    });
  });
});
