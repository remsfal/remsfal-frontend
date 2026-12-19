import { describe, test, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import UserAvatar from '@/components/UserAvatar.vue';

const mountAvatar = (props: Record<string, unknown> = {}) =>
  mount(UserAvatar, { props: { name: 'Max Mustermann', ...props } });

describe('UserAvatar', () => {
  test('shows the initials when there is no photo', () => {
    const wrapper = mountAvatar();
    expect(wrapper.find('[data-testid="user-avatar-initials"]').text()).toBe('MM');
    expect(wrapper.find('img').exists()).toBe(false);
  });

  test('labels the circle with the name when only initials are shown', () => {
    const root = mountAvatar().find('[data-testid="user-avatar"]');
    expect(root.attributes('role')).toBe('img');
    expect(root.attributes('aria-label')).toBe('Max Mustermann');
  });

  test('shows an icon when there is neither photo nor name', () => {
    const wrapper = mountAvatar({ name: '' });
    expect(wrapper.find('[data-testid="user-avatar-icon"]').exists()).toBe(true);
  });

  test('keeps the initials until the photo has loaded, then shows the photo', async () => {
    const wrapper = mountAvatar({ avatarUrl: '/photo.webp' });
    const img = wrapper.find('img');
    expect(img.attributes('src')).toBe('/photo.webp');
    expect(img.attributes('alt')).toBe('Max Mustermann');
    expect(img.classes()).toContain('invisible');
    expect(wrapper.find('[data-testid="user-avatar-initials"]').exists()).toBe(true);

    await img.trigger('load');

    expect(wrapper.find('img').classes()).not.toContain('invisible');
    expect(wrapper.find('[data-testid="user-avatar-initials"]').exists()).toBe(false);
    expect(wrapper.emitted('load')).toHaveLength(1);
  });

  test('falls back to the initials when the photo fails to load (e.g. 404)', async () => {
    const wrapper = mountAvatar({ avatarUrl: '/missing.webp' });

    await wrapper.find('img').trigger('error');

    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.find('[data-testid="user-avatar-initials"]').text()).toBe('MM');
    expect(wrapper.emitted('error')).toHaveLength(1);
  });

  test('retries when the URL changes after a failed load', async () => {
    const wrapper = mountAvatar({ avatarUrl: '/missing.webp' });
    await wrapper.find('img').trigger('error');

    await wrapper.setProps({ avatarUrl: '/photo.webp?v=2' });

    expect(wrapper.find('img').attributes('src')).toBe('/photo.webp?v=2');
  });

  test('uses an empty alt and hides itself from screen readers when decorative', () => {
    const wrapper = mountAvatar({ avatarUrl: '/photo.webp', decorative: true });
    expect(wrapper.find('img').attributes('alt')).toBe('');
    const root = wrapper.find('[data-testid="user-avatar"]');
    expect(root.attributes('aria-hidden')).toBe('true');
    expect(root.attributes('role')).toBeUndefined();
  });

  test('applies the size as fixed width and height', () => {
    const style = mountAvatar({ size: 96 }).find('[data-testid="user-avatar"]').attributes('style');
    expect(style).toContain('width: 96px');
    expect(style).toContain('height: 96px');
  });
});
