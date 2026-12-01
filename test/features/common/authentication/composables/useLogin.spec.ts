import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { defineComponent } from 'vue';
import { mount } from '@vue/test-utils';
import { useLogin } from '@/features/common/authentication/composables/useLogin';
import { useUserSessionStore } from '@/stores/UserSession';

let currentQuery: Record<string, string> = {};

const mockReplace = vi.fn();
vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>();
  return {
    ...actual,
    useRouter: () => ({ replace: mockReplace }),
    useRoute: () => ({ get query() { return currentQuery; } }),
  };
});

const platformMocks = vi.hoisted(() => ({
  shouldShowDevLogin: vi.fn(() => false),
  shouldUseNativeLogin: vi.fn(() => false),
}));
vi.mock('@/features/common/authentication/platform', () => ({
  shouldShowDevLogin: platformMocks.shouldShowDevLogin,
  shouldUseNativeLogin: platformMocks.shouldUseNativeLogin,
}));

const toastMocks = vi.hoisted(() => ({
  error: vi.fn(),
  success: vi.fn(),
  warn: vi.fn(),
}));
vi.mock('@/composables/useAppToast', () => ({ useAppToast: () => toastMocks }));

const originalLocation = globalThis.location;

describe('useLogin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    platformMocks.shouldUseNativeLogin.mockReturnValue(false);
    currentQuery = {};
    Object.defineProperty(globalThis, 'location', {
      value: { href: '' } as unknown as Location,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'location', {
      value: originalLocation,
      writable: true,
    });
  });

  const TestComponent = defineComponent({
    setup() {
      return { ...useLogin() };
    },
    template: '<div></div>',
  });

  it.each(['google', 'apple'] as const)('loginWith(%s) redirects to the provider login endpoint', (provider) => {
    currentQuery = { redirect: '/manager/projects' };
    const wrapper = mount(TestComponent);
    wrapper.vm.loginWith(provider);
    expect(globalThis.location.href)
      .toBe(`/api/v1/authentication/login/${provider}?route=%2Fmanager%2Fprojects`);
  });

  it('loginWith falls back to the root route without redirect param', () => {
    const wrapper = mount(TestComponent);
    wrapper.vm.loginWith('apple');
    expect(globalThis.location.href).toBe('/api/v1/authentication/login/apple?route=%2F');
  });

  it('loginWith ignores external redirect targets', () => {
    currentQuery = { redirect: 'https://evil.example' };
    const wrapper = mount(TestComponent);
    wrapper.vm.loginWith('google');
    expect(globalThis.location.href).toBe('/api/v1/authentication/login/google?route=%2F');
  });

  it('loginDev navigates to the redirect target on success', async () => {
    currentQuery = { redirect: '/tenant/dashboard' };
    const store = useUserSessionStore();
    vi.mocked(store.loginDev).mockResolvedValue(true);
    const wrapper = mount(TestComponent);

    await expect(wrapper.vm.loginDev()).resolves.toBe(true);
    expect(mockReplace).toHaveBeenCalledWith('/tenant/dashboard');
  });

  it('loginDev navigates to the project selection without redirect param', async () => {
    const store = useUserSessionStore();
    vi.mocked(store.loginDev).mockResolvedValue(true);
    const wrapper = mount(TestComponent);

    await wrapper.vm.loginDev();
    expect(mockReplace).toHaveBeenCalledWith({ name: 'ProjectSelection' });
  });

  it('loginDev does not navigate on failure', async () => {
    const store = useUserSessionStore();
    vi.mocked(store.loginDev).mockResolvedValue(false);
    const wrapper = mount(TestComponent);

    await expect(wrapper.vm.loginDev()).resolves.toBe(false);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('showDevLogin reflects the platform helper', () => {
    platformMocks.shouldShowDevLogin.mockReturnValue(true);
    const wrapper = mount(TestComponent);
    expect(wrapper.vm.showDevLogin).toBe(true);
  });

  it('showAppleLogin is true on web', () => {
    const wrapper = mount(TestComponent);
    expect(wrapper.vm.showAppleLogin).toBe(true);
  });

  describe('native Google login', () => {
    beforeEach(() => {
      platformMocks.shouldUseNativeLogin.mockReturnValue(true);
    });

    it('uses the native login instead of the redirect and navigates on success', async () => {
      currentQuery = { redirect: '/tenant/dashboard' };
      const store = useUserSessionStore();
      vi.mocked(store.loginWithNativeGoogle).mockResolvedValue('SUCCESS');
      const wrapper = mount(TestComponent);

      await wrapper.vm.loginWith('google');

      expect(store.loginWithNativeGoogle).toHaveBeenCalledTimes(1);
      expect(globalThis.location.href).toBe('');
      expect(mockReplace).toHaveBeenCalledWith('/tenant/dashboard');
      expect(toastMocks.error).not.toHaveBeenCalled();
    });

    it('navigates to the project selection without redirect param', async () => {
      const store = useUserSessionStore();
      vi.mocked(store.loginWithNativeGoogle).mockResolvedValue('SUCCESS');
      const wrapper = mount(TestComponent);

      await wrapper.vm.loginWith('google');

      expect(mockReplace).toHaveBeenCalledWith({ name: 'ProjectSelection' });
    });

    it('neither navigates nor shows a message when the user cancels', async () => {
      const store = useUserSessionStore();
      vi.mocked(store.loginWithNativeGoogle).mockResolvedValue('CANCELLED');
      const wrapper = mount(TestComponent);

      await wrapper.vm.loginWith('google');

      expect(mockReplace).not.toHaveBeenCalled();
      expect(toastMocks.error).not.toHaveBeenCalled();
    });

    it.each([
      ['NO_ACCOUNT', 'kein Google-Konto'],
      ['BACKEND_ERROR', 'vom Server abgelehnt'],
      ['NOT_CONFIGURED', 'nicht konfiguriert'],
      ['FAILED', 'fehlgeschlagen'],
    ] as const)('shows an error message and does not navigate on %s', async (result, text) => {
      const store = useUserSessionStore();
      vi.mocked(store.loginWithNativeGoogle).mockResolvedValue(result);
      const wrapper = mount(TestComponent);

      await wrapper.vm.loginWith('google');

      expect(mockReplace).not.toHaveBeenCalled();
      expect(toastMocks.error).toHaveBeenCalledTimes(1);
      expect(toastMocks.error.mock.calls[0]![0]).toContain(text);
    });

    it('keeps the redirect login for Apple', async () => {
      const store = useUserSessionStore();
      const wrapper = mount(TestComponent);

      await wrapper.vm.loginWith('apple');

      expect(store.loginWithNativeGoogle).not.toHaveBeenCalled();
      expect(globalThis.location.href).toBe('/api/v1/authentication/login/apple?route=%2F');
    });

    it('hides the Apple login in the native app', () => {
      const wrapper = mount(TestComponent);
      expect(wrapper.vm.showAppleLogin).toBe(false);
    });
  });
});
