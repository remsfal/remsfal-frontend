import { afterEach, describe, it, expect, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import {isNativePlatform, isDevMode, shouldShowDevLogin, shouldUseNativeLogin} from '@/features/common/authentication/platform';

describe('Platform Helper', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe('isNativePlatform', () => {
    it('should return false when running in web/test environment', () => {
      // In test environment (jsdom), we're always on web platform
      const result = isNativePlatform();
      expect(result).toBe(false);
    });

    it('should return a boolean value', () => {
      const result = isNativePlatform();
      expect(typeof result).toBe('boolean');
    });
  });

  describe('isDevMode', () => {
    it('should return true in test/development environment', () => {
      // DEV is true during vitest run
      const result = isDevMode();
      expect(result).toBe(true);
    });

    it('should return a boolean value', () => {
      const result = isDevMode();
      expect(typeof result).toBe('boolean');
    });
  });

  describe('shouldShowDevLogin', () => {
    it('should return false when on web platform (test environment)', () => {
      // In test environment (web), Dev Login should not be shown
      const result = shouldShowDevLogin();
      expect(result).toBe(false);
    });

    it('should return a boolean value', () => {
      const result = shouldShowDevLogin();
      expect(typeof result).toBe('boolean');
    });

    it('should only return true on native platforms', () => {
      // Since we're in web/test environment, this should always be false
      // This tests the function's behavior, not the implementation
      const result = shouldShowDevLogin();
      expect(result).toBe(isNativePlatform());
    });

    it('should return true in a development build of the native app', () => {
      vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
      vi.stubEnv('DEV', true);
      expect(shouldShowDevLogin()).toBe(true);
    });

    it('should return false in a production build of the native app', () => {
      vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
      vi.stubEnv('DEV', false);
      expect(shouldShowDevLogin()).toBe(false);
    });
  });

  describe('shouldUseNativeLogin', () => {
    it('should return false when on web platform (test environment)', () => {
      expect(shouldUseNativeLogin()).toBe(false);
    });

    it('should only return true on native platforms', () => {
      expect(shouldUseNativeLogin()).toBe(isNativePlatform());
    });
  });
});
