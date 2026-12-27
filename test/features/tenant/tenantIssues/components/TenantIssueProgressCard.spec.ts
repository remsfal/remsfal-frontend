import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import TenantIssueProgressCard from '@/features/tenant/tenantIssues/components/TenantIssueProgressCard.vue';

const issue = {
  id: 'case-1', title: 'Fall', type: 'DEFECT', status: 'IN_PROGRESS', agreementId: 'lease-1', description: '',
} as const;

describe('TenantIssueProgressCard', () => {
  it('only marks the initial and visited earlier steps as passed', async () => {
    const wrapper = mount(TenantIssueProgressCard, { props: { issue, visitedStatuses: [] } });
    const steps = wrapper.findAll('ol button');
    expect(steps[2].attributes('aria-current')).toBe('step');
    expect(steps[0].find('.pi-check').exists()).toBe(true);
    expect(steps[1].find('.pi-check').exists()).toBe(false);

    await wrapper.setProps({ visitedStatuses: ['OPEN'] });
    expect(steps[1].find('.pi-check').exists()).toBe(true);
  });

  it('selects the new current step after a status change', async () => {
    const wrapper = mount(TenantIssueProgressCard, { props: { issue, visitedStatuses: [] } });
    await wrapper.findAll('ol button')[0].trigger('click');
    await wrapper.setProps({ issue: { ...issue, status: 'REJECTED' } });
    const current = wrapper.get('button[aria-current="step"]');
    expect(current.attributes('aria-pressed')).toBe('true');
    expect(current.text()).toContain('Abgelehnt');
  });
});
