import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import ManagerAccountSettingsPage from '@/pages/manager/account-settings.vue';

vi.mock('@/features/common/users', () => ({
  AccountSettingsView: {
    name: 'AccountSettingsView',
    template: '<div data-test="account-settings-view-stub" />',
  },
}));

vi.mock('@/features/manager/emailSettings', () => ({
  IssueEmailSettingsCard: {
    name: 'IssueEmailSettingsCard',
    template: '<div data-test="email-settings-card-stub" />',
  },
}));

describe('manager/account-settings.vue', () => {
  it('renders without errors', () => {
    const wrapper = mount(ManagerAccountSettingsPage);
    expect(wrapper.exists()).toBe(true);
  });

  it('renders AccountSettingsView', () => {
    const wrapper = mount(ManagerAccountSettingsPage);
    expect(wrapper.find('[data-test="account-settings-view-stub"]').exists()).toBe(true);
  });

  it('renders IssueEmailSettingsCard', () => {
    const wrapper = mount(ManagerAccountSettingsPage);
    expect(wrapper.find('[data-test="email-settings-card-stub"]').exists()).toBe(true);
  });

  it('renders IssueEmailSettingsCard above AccountSettingsView', () => {
    const html = mount(ManagerAccountSettingsPage).html();
    const cardPosition = html.indexOf('email-settings-card-stub');
    const viewPosition = html.indexOf('account-settings-view-stub');

    expect(cardPosition).toBeGreaterThan(-1);
    expect(viewPosition).toBeGreaterThan(cardPosition);
  });
});