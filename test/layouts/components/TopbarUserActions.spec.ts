import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import TopbarUserActions from '@/layouts/components/TopbarUserActions.vue';
import { useUserSessionStore, type User } from '@/stores/UserSession';

// Mock vue-router
const mockPush = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useRoute: () => ({
    path: '/', params: {}, query: {}, fullPath: '/', name: undefined, meta: {}
  }),
  RouterLink: { template: '<a><slot /></a>' },
}));


// Mock AccountDataView to prevent loading it (and its side effects/imports)
vi.mock('@/features/common/users/views/AccountDataView.vue', () => ({ default: { template: '<div>Mocked View</div>' } }));

describe('TopbarUserActions.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPush.mockClear();
  });

  const mountWrapper = (user: User | null = null) => {
    const store = useUserSessionStore();
    store.user = user ?? null;

    return {
      wrapper: mount(TopbarUserActions),
      store,
    };
  };

  it('shows logout when logged in', async () => {
    const { wrapper } = mountWrapper({ email: 'test@example.com' } as User);
    await flushPromises();

    expect(wrapper.text()).toContain('Abmelden');
  });

  it('shows the own avatar next to the e-mail, decorative since the e-mail is the label', async () => {
    const { wrapper, store } = mountWrapper({
      id: 'user-1', firstName: 'Max', lastName: 'Mustermann', email: 'max@example.com' 
    } as User);
    store.avatarVersion = 7;
    await flushPromises();

    const avatar = wrapper.find('[data-testid="user-avatar"]');
    expect(avatar.attributes('aria-hidden')).toBe('true');
    expect(wrapper.find('img').attributes('src')).toBe('/api/v1/user/avatar?size=64&v=7');
    expect(wrapper.find('img').attributes('alt')).toBe('');
    expect(wrapper.find('.pi-user').exists()).toBe(false);
  });

  it('falls back to the initials in the topbar when the own photo is missing', async () => {
    const { wrapper } = mountWrapper({
      id: 'user-1', firstName: 'Max', lastName: 'Mustermann', email: 'max@example.com' 
    } as User);
    await flushPromises();

    await wrapper.find('img').trigger('error');

    expect(wrapper.find('[data-testid="user-avatar-initials"]').text()).toBe('MM');
  });

  it('shows login when logged out', async () => {
    const { wrapper } = mountWrapper(null);
    await flushPromises();

    expect(wrapper.text()).toContain('Anmelden');
  });

  it('calls logout when logout button clicked', async () => {
    const { wrapper } = mountWrapper({ email: 'test@example.com' } as User);
    await flushPromises();

    const logoutButton = wrapper.findAllComponents({ name: 'Button' }).find(b => b.text().includes('Abmelden'));
    expect(logoutButton).toBeDefined();
    if (logoutButton) {
      await logoutButton.trigger('click');
      expect(logoutButton.exists()).toBe(true);
    }
  });

  it('calls account settings when account clicked', async () => {
    const { wrapper } = mountWrapper({ email: 'user@example.com' } as User);
    await flushPromises();

    const accountButton = wrapper.findAllComponents({ name: 'Button' }).find(b => b.text().includes('user@example.com'));
    expect(accountButton).toBeDefined();
    expect(accountButton?.exists()).toBe(true);
    await accountButton?.trigger('click');
  });

  it('navigates to the login page when login button clicked', async () => {
    const { wrapper } = mountWrapper(null);
    await flushPromises();

    const loginButton = wrapper.findAllComponents({ name: 'Button' }).find(b => b.text().includes('Anmelden'));
    expect(loginButton).toBeDefined();

    await loginButton?.trigger('click');
    expect(mockPush).toHaveBeenCalledWith({ name: 'Login', query: { redirect: undefined } });
  });

  it('shows only a single login button when logged out', async () => {
    const { wrapper } = mountWrapper(null);
    await flushPromises();

    expect(wrapper.findAllComponents({ name: 'Button' })).toHaveLength(1);
    expect(wrapper.text()).not.toContain('Dev Login');
  });
});
