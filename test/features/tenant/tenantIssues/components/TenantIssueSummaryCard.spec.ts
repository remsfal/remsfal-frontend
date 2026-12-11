import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import Tag from 'primevue/tag';
import type { TenantIssueJson } from '@/features/tenant/tenantIssues/services/TenantIssueService';
import TenantIssueSummaryCard from '@/features/tenant/tenantIssues/components/TenantIssueSummaryCard.vue';

describe('TenantIssueSummaryCard component', () => {
  const baseIssue: TenantIssueJson = {
    id: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
    title: 'Heizung defekt',
    status: 'OPEN',
    type: 'DEFECT',
    agreementId: 'agreement-1',
    location: 'Küche',
    description: 'Wasser tropft von der Decke',
  };

  const mountCard = (issue: TenantIssueJson = baseIssue) => {
    return mount(TenantIssueSummaryCard, { props: { issue } });
  };

  it('renders title, issue number and core tags', () => {
    const wrapper = mountCard();
    const tags = wrapper.findAllComponents(Tag);

    expect(wrapper.text()).toContain('Heizung defekt');
    expect(wrapper.text()).toContain('3fa85f64-5717-4562-b3fc-2c963f66afa6');
    expect(tags).toHaveLength(3);
    expect(tags[0].props('value')).toBe('2c963f66afa6');
    expect(tags[1].props('severity')).toBe('warn');
    expect(tags[2].props('severity')).toBe('info');
  });

  it('uses fallback title when title is missing', () => {
    const wrapper = mountCard({
      ...baseIssue,
      title: '',
    });

    expect(wrapper.text()).toContain('Unbenannt');
  });

  it('renders modified date tag as raw value for invalid date', () => {
    const wrapper = mountCard({
      ...baseIssue,
      modifiedAt: 'invalid-date',
    });

    const tags = wrapper.findAllComponents(Tag);

    expect(tags).toHaveLength(4);
    expect(tags[1].props('value')).toBe('invalid-date');
  });

  it('renders modified date tag localized for valid date', () => {
    const modifiedAt = '2026-01-02T00:00:00.000Z';
    const wrapper = mountCard({
      ...baseIssue,
      modifiedAt,
    });

    const tags = wrapper.findAllComponents(Tag);

    expect(tags).toHaveLength(4);
    expect(tags[1].props('value')).not.toBe(modifiedAt);
  });

  it('uses full id as node label when id ends with separator', () => {
    const wrapper = mountCard({
      ...baseIssue,
      id: 'issue-',
    });

    const tags = wrapper.findAllComponents(Tag);

    expect(tags[0].props('value')).toBe('issue-');
  });

  it('uses full id as node label when id has no separator', () => {
    const wrapper = mountCard({
      ...baseIssue,
      id: 'issue42',
    });

    const tags = wrapper.findAllComponents(Tag);

    expect(tags[0].props('value')).toBe('issue42');
  });

  it('hides optional fields when values are empty', () => {
    const wrapper = mountCard({
      ...baseIssue,
      id: undefined,
      location: '   ',
      description: '',
      modifiedAt: undefined,
    });

    expect(wrapper.findAllComponents(Tag)).toHaveLength(2);
    expect(wrapper.text()).toContain(' —');
    expect(wrapper.text()).not.toContain('Küche');
    expect(wrapper.text()).not.toContain('Beschreibung:');
  });

  it('renders category label when category is set', () => {
    const wrapper = mountCard({
      ...baseIssue,
      category: 'GENERAL',
    });

    expect(wrapper.text()).toContain('Sonstiges');
  });

  it('hides category row when category is missing', () => {
    const wrapper = mountCard({
      ...baseIssue,
      category: undefined,
    });

    expect(wrapper.text()).not.toContain('Kategorie');
    expect(wrapper.text()).not.toContain('Sonstiges');
  });

  it('hides type row when type is missing', () => {
    const issueWithoutType = { ...baseIssue } as TenantIssueJson;
    delete (issueWithoutType as { type?: TenantIssueJson['type'] }).type;
    const wrapper = mountCard(issueWithoutType);

    expect(wrapper.findAllComponents(Tag)).toHaveLength(2);
    expect(wrapper.text()).not.toContain('Schaden');
  });

  it('hides status row when status is missing', () => {
    const wrapper = mountCard({
      ...baseIssue,
      status: undefined,
    });

    expect(wrapper.findAllComponents(Tag)).toHaveLength(2);
  });

  it('shows the issue identifier, status, category and affected tenancy', () => {
    const wrapper = mount(TenantIssueSummaryCard, {
      props: {
        issue: {
          id: 'issue-123', title: 'Schaden im Bad', status: 'IN_PROGRESS', type: 'DEFECT',
          category: 'WATER_DAMAGE', agreementId: 'lease-1', description: 'Ein Rohr ist undicht.',
        },
        tenancy: 'Musterstraße 12, Berlin',
      },
    });
    for (const expected of ['Schaden im Bad', 'issue-123', 'In Bearbeitung', 'Wasserschaden', 'Musterstraße 12, Berlin']) {
      expect(wrapper.text()).toContain(expected);
    }
  });
});
