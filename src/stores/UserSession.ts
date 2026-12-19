import { defineStore } from 'pinia';
// NOTE: imports the service module directly, not the `@/features/common/users` barrel —
// this store is loaded eagerly at app boot (see main.ts), and the barrel also re-exports
// route-level view components, which would otherwise stay in their own lazy chunks.
import { userService, type UserJson, type AvatarSize } from '@/features/common/users/services/UserService';
import { authService, type EmailLoginVerifyResult } from '@/services/AuthService';
import i18n, { toSupportedLocale } from '@/i18n/i18n';

export type User = UserJson;

export const useUserSessionStore = defineStore('user-session', {
  state: () => ({
    user: null as User | null,
    sessionInitialized: false,
    /**
     * Makes sure to update the avatar if changed.
     */
    avatarVersion: 0,
  }),

  /**
   * The user contexts are determined by the backend when the session is loaded:
   * MANAGER = member of a project, CONTRACTOR = employee of an organization, TENANT = has a rental agreement.
   */
  getters: {
    isManager: (state): boolean => state.user?.userContexts?.includes('MANAGER') ?? false,
    isTenant: (state): boolean => state.user?.userContexts?.includes('TENANT') ?? false,
    isContractor: (state): boolean => state.user?.userContexts?.includes('CONTRACTOR') ?? false,
    /** Name shown for the signed-in user next to or instead of the avatar: full name, else e-mail. */
    displayName: (state): string => {
      const user = state.user;
      if (!user) return '';
      const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
      return fullName || user.name?.trim() || user.email || '';
    },
    /** Returns the own avatar URL for the given size, or null when nobody is signed in. */
    ownAvatarUrl: (state) => (size: AvatarSize): string | null =>
      state.user ? userService.getOwnAvatarUrl(size, state.avatarVersion) : null,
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

    /** Marks the own avatar as changed (so all its images reload). */
    markAvatarChanged() {
      this.avatarVersion = Date.now();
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

    async loginWithToken(token: string) {
      const params = new URLSearchParams();
      params.append('token', token);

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
  },
});
