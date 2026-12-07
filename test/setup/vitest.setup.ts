import { config, enableAutoUnmount } from '@vue/test-utils';
import { vi, beforeAll, afterEach } from 'vitest';
import PrimeVue from 'primevue/config';
import router from '@/router';
import i18n from '@/i18n/i18n';
import { createTestingPinia } from '@pinia/testing';
import BadgeDirective from 'primevue/badgedirective';
import Ripple from 'primevue/ripple';
import StyleClass from 'primevue/styleclass';
import Tooltip from 'primevue/tooltip';
import ToastService from 'primevue/toastservice';
import DialogService from 'primevue/dialogservice';
import ConfirmationService from 'primevue/confirmationservice';
import { extensionsPlugin } from '@/helper/extensionEntry';
// Set up MSW server globally
import '../mocks/setupTests';

beforeAll(() => {
  i18n.global.locale.value = 'de';
});

// Unmount every wrapper created by mount()/shallowMount() after each test. This removes
// components mounted with `attachTo: document.body` and content teleported there (e.g.
// PrimeVue dialogs), and stops lingering watchers/event-bus listeners from leaking into
// the next test. Tests must therefore NOT call wrapper.unmount() for cleanup themselves —
// a second unmount of the same wrapper triggers a Vue warning.
enableAutoUnmount(afterEach);

// Suppress expected console errors and warnings in tests
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

console.error = (...args: unknown[]) => {
  const message = String(args[0]);
  // Suppress expected Axios response errors (these are intentional in error handling tests)
  if (message === '[response error]' || message.includes('AxiosError')) {
    return;
  }
  originalConsoleError.apply(console, args);
};

console.warn = (...args: unknown[]) => {
  const message = String(args[0]);
  // Suppress MSW warnings about unhandled requests (tests use vi.fn() mocks)
  if (message.includes('[MSW]') || message.includes('intercepted a request')) {
    return;
  }
  originalConsoleWarn.apply(console, args);
};

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => {
    return {
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(), // for old APIs
      removeListener: vi.fn(),
      addEventListener: vi.fn(), // for modern APIs
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
  },
});

// JSDOM does not implement scrollTo; Vue Router's scrollBehavior (src/router/index.ts) calls
// it on every navigation, and the real router is registered globally below for all component
// tests, so without this stub every test that navigates logs a "not implemented" warning.
Object.defineProperty(window, 'scrollTo', {
  writable: true,
  value: vi.fn(),
});

config.global.plugins = [
  PrimeVue,
  ToastService,
  DialogService,
  ConfirmationService,
  createTestingPinia({ createSpy: vi.fn, stubActions: false }),
  router,
  i18n,
  // Downstream plugins from src/extensions/main.ts (none upstream), as in main.ts
  extensionsPlugin,
];

config.global.directives = {
  badge: BadgeDirective,
  ripple: Ripple,
  styleclass: StyleClass,
  tooltip: Tooltip,
};
