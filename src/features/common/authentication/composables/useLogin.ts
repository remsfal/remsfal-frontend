import { computed, type ComputedRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useUserSessionStore, type NativeLoginResult } from '@/stores/UserSession';
import { shouldShowDevLogin, shouldUseNativeLogin } from '@/features/common/authentication/platform';
import { safeRedirectPath } from '@/helper/redirectHelper';
import { useAppToast } from '@/composables/useAppToast';

export type LoginProvider = 'google' | 'apple';

export function useLogin(): {
  redirectTarget: ComputedRef<string | undefined>;
  loginWith: (provider: LoginProvider) => Promise<void>;
  loginDev: () => Promise<boolean>;
  showDevLogin: ComputedRef<boolean>;
  showAppleLogin: ComputedRef<boolean>;
  } {
  const route = useRoute();
  const router = useRouter();
  const { t } = useI18n();
  const appToast = useAppToast();
  const sessionStore = useUserSessionStore();

  const redirectTarget = computed(() => safeRedirectPath(route.query.redirect));

  const navigateAfterLogin = () => router.replace(redirectTarget.value ?? { name: 'ProjectSelection' });

  const nativeLoginErrorMessage = (result: Exclude<NativeLoginResult, 'SUCCESS' | 'CANCELLED'>): string => {
    switch (result) {
      case 'NO_ACCOUNT':
        return t('login.native.errors.noAccount');
      case 'BACKEND_ERROR':
        return t('login.native.errors.backendError');
      case 'NOT_CONFIGURED':
        return t('login.native.errors.notConfigured');
      default:
        return t('login.native.errors.failed');
    }
  };

  /**
   * Native Google login in the Capacitor app: the ID token comes from the operating system
   * (Android Credential Manager, iOS Google Sign-In SDK) instead of a redirect to Google,
   * which would leave the app.
   */
  const loginWithNativeGoogle = async () => {
    const result = await sessionStore.loginWithNativeGoogle();
    if (result === 'SUCCESS') {
      await navigateAfterLogin();
    } else if (result !== 'CANCELLED') {
      // a cancelled dialog is a deliberate user action and needs no message
      appToast.error(nativeLoginErrorMessage(result));
    }
  };

  const loginWith = async (provider: LoginProvider) => {
    if (provider === 'google' && shouldUseNativeLogin()) {
      await loginWithNativeGoogle();
      return;
    }
    const target = redirectTarget.value ?? '/';
    globalThis.location.href =
      `/api/v1/authentication/login/${provider}?route=${encodeURIComponent(target)}`;
  };

  const loginDev = async () => {
    const success = await sessionStore.loginDev();
    if (success) {
      await navigateAfterLogin();
    }
    return success;
  };

  const showDevLogin = computed(() => shouldShowDevLogin());

  // The Apple redirect login would leave the native app (system browser), so the session cookies
  // would not reach the app. Native Sign in with Apple is not part of this prototype.
  const showAppleLogin = computed(() => !shouldUseNativeLogin());

  return {
    redirectTarget,
    loginWith,
    loginDev,
    showDevLogin,
    showAppleLogin,
  };
}
