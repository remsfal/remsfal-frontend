import { beforeEach, describe, expect, it, vi } from 'vitest';
import BaseDialog from '@/components/BaseDialog.vue';
import { flushPromises, mount } from '@vue/test-utils';
import TenantIssueDetailView from '@/features/tenant/tenantIssues/views/TenantIssueDetailView.vue';
import { tenantIssueService } from '@/features/tenant/tenantIssues/services/TenantIssueService';
import { tenantTimelineService } from '@/features/tenant/tenantIssues/services/TenantTimelineService';
import { useUserSessionStore } from '@/stores/UserSession';
import { tenantIssueRequestService } from '@/features/tenant/tenantIssues/services/TenantIssueRequestService';
import { tenancyService } from '@/features/tenant/tenancies';
import TenantIssueTimelineCard from '@/features/tenant/tenantIssues/components/TenantIssueTimelineCard.vue';
import TenantIssueRequestsCard from '@/features/tenant/tenantIssues/components/TenantIssueRequestsCard.vue';

vi.mock('@/features/tenant/tenantIssues/services/TenantIssueService', () => ({
  tenantIssueService: {
    getIssue: vi.fn(),
    closeIssue: vi.fn(),
  },
}));
vi.mock('@/features/tenant/tenantIssues/services/TenantTimelineService', () => ({
  tenantTimelineService: {
    getTimelineEntries: vi.fn(),
    createTimelineEntryWithAttachments: vi.fn(),
  },
}));
vi.mock('@/features/tenant/tenancies', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/features/tenant/tenancies')>(),
  tenancyService: { getTenancies: vi.fn() },
}));

const issue = {
  id: 'issue-1', title: 'Heizung kalt', type: 'DEFECT' as const, status: 'PENDING' as const,
  agreementId: 'lease-1', description: '',
};
const tenantId = 'tenant-1';
const closureKey = JSON.stringify(['tenant-issue-closed', tenantId, issue.id]);

const mountView = () => mount(TenantIssueDetailView, {
  props: { issueId: 'issue-1' },
  global: {
    stubs: {
      TabList: { template: '<div><slot /></div>' },
      TenantIssueRequestsCard: true,
      TenantIssueTimelineCard: true,
      BaseDialog: { props: ['visible'], template: '<div v-if="visible"><slot /><slot name="footer" /></div>' },
    },
  },
});

describe('TenantIssueDetailView', () => {
  beforeEach(() => {
    sessionStorage.removeItem(closureKey);
    useUserSessionStore().user = { id: tenantId, email: 'tenant@example.com' };
    vi.spyOn(tenantIssueRequestService, 'getRequests').mockResolvedValue([]);
    vi.mocked(tenantTimelineService.createTimelineEntryWithAttachments).mockResolvedValue();
    vi.mocked(tenantIssueService.getIssue).mockResolvedValue(issue);
    vi.mocked(tenantTimelineService.getTimelineEntries).mockResolvedValue({
      timelines: [
        { purpose: 'ISSUE_CREATED', message: 'Die Heizung wird nicht warm.' },
        { purpose: 'MESSAGE_SENT', message: 'CLOSED' },
      ],
    });
    vi.mocked(tenancyService.getTenancies).mockResolvedValue([{ agreementId: 'lease-1', projectTitle: 'Haus A' }]);
  });

  it('shows progress before chat and restores the description from the creation event', async () => {
    const wrapper = mountView();
    await flushPromises();

    expect(wrapper.get('[aria-current="step"]').text()).toBe('Eingegangen');
    expect(wrapper.text()).toContain('Haus A');
    expect(wrapper.text()).toContain('Die Heizung wird nicht warm.');
    expect(wrapper.find('tenant-issue-timeline-card-stub').exists()).toBe(false);
  });

  it('shows a skeleton card instead of the issue cards while loading', async () => {
    let resolveIssue: ((value: typeof issue) => void) | undefined;
    vi.mocked(tenantIssueService.getIssue).mockReturnValue(new Promise((resolve) => { resolveIssue = resolve; }));
    const wrapper = mountView();
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="issue-loading-skeleton"]').exists()).toBe(true);
    expect(wrapper.findComponent({ name: 'TenantIssueSummaryCard' }).exists()).toBe(false);

    resolveIssue!(issue);
    await flushPromises();

    expect(wrapper.find('[data-testid="issue-loading-skeleton"]').exists()).toBe(false);
    expect(wrapper.findComponent({ name: 'TenantIssueSummaryCard' }).exists()).toBe(true);
  });

  it('refreshes progress from the issue endpoint', async () => {
    const wrapper = mountView();
    await flushPromises();
    vi.mocked(tenantIssueService.getIssue).mockResolvedValue({ ...issue, status: 'IN_PROGRESS' });
    const refresh = wrapper.findAll('button').find((button) => button.text() === 'Status aktualisieren')!;
    await refresh.trigger('click');
    await flushPromises();

    expect(wrapper.get('[aria-current="step"]').text()).toBe('In Bearbeitung');
  });

  it('closes the tenant view and restores its snapshot after reopening the page', async () => {
    const wrapper = mountView();
    await flushPromises();
    expect(wrapper.text()).not.toContain('Nachrichtenvorlagen');
    await wrapper.findAll('[role="tab"]').find((tab) => tab.text() === 'Nachrichten')!.trigger('click');
    expect(wrapper.text()).toContain('Nachrichtenvorlagen');

    const closeButtons = () => wrapper.findAll('button').filter((button) => button.text() === 'Meldung schließen');
    await closeButtons()[0].trigger('click');
    await closeButtons().at(-1)!.trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('Vom Mieter geschlossen');
    expect(wrapper.text()).not.toContain('Nachrichtenvorlagen');
    expect(tenantTimelineService.createTimelineEntryWithAttachments).toHaveBeenCalledWith(
      'issue-1', { purpose: 'MESSAGE_SENT', message: expect.stringContaining('closed this report from my tenant view') }, [],
    );
    expect(tenantIssueService.closeIssue).not.toHaveBeenCalled();
    wrapper.unmount();

    vi.mocked(tenantIssueService.getIssue).mockResolvedValue({ ...issue, description: 'Neue Beschreibung' });
    const laterMessage = { purpose: 'MESSAGE_SENT', message: 'Spätere Nachricht' } as const;
    vi.mocked(tenantTimelineService.getTimelineEntries).mockResolvedValue({ timelines: [laterMessage] });
    const reopened = mountView();
    await flushPromises();
    expect(reopened.text()).toContain('Die Heizung wird nicht warm.');
    expect(reopened.text()).not.toContain('Neue Beschreibung');
    await reopened.findAll('[role="tab"]').find((tab) => tab.text() === 'Nachrichten')!.trigger('click');
    expect(reopened.getComponent(TenantIssueTimelineCard).props('snapshot')?.timeline).not.toContainEqual(
      expect.objectContaining({ message: 'Spätere Nachricht' }),
    );
  });

  it('allows cancelling and keeps the report open if the notification fails', async () => {
    const wrapper = mountView();
    await flushPromises();
    const button = (label: string) => wrapper.findAll('button').filter((item) => item.text() === label).at(-1)!;
    await button('Meldung schließen').trigger('click');
    await button('Abbrechen').trigger('click');
    await button('Meldung schließen').trigger('click');
    await wrapper.getComponent(BaseDialog).vm.$emit('update:visible', false);
    expect(tenantTimelineService.createTimelineEntryWithAttachments).not.toHaveBeenCalled();
    vi.mocked(tenantTimelineService.createTimelineEntryWithAttachments).mockRejectedValueOnce(new Error('offline'));
    await button('Meldung schließen').trigger('click');
    await button('Meldung schließen').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Die Meldung konnte nicht geschlossen werden.');
    expect(wrapper.get('[aria-current="step"]').text()).toBe('Eingegangen');
    expect(sessionStorage.getItem(closureKey)).toBeNull();
  });

  it('shows a load error if the issue request fails', async () => {
    vi.mocked(tenantIssueService.getIssue).mockRejectedValue(new Error('network'));
    const wrapper = mountView();
    await flushPromises();

    expect(wrapper.text()).toContain('Meldungsdetails konnten nicht geladen werden.');
  });

  it('switches tabs and refreshes the mounted chat after a reply', async () => {
    const wrapper = mountView();
    await flushPromises();
    const tab = (label: string) => wrapper.findAll('[role="tab"]').find((item) => item.text() === label)!;
    await tab('Nachrichten').trigger('click');
    expect(wrapper.getComponent(TenantIssueTimelineCard).props('mode')).toBe('messages');
    await wrapper.getComponent(TenantIssueRequestsCard).vm.$emit('answered');
    expect(wrapper.getComponent(TenantIssueTimelineCard).props('revision')).toBe(1);
    await tab('Dokumente').trigger('click');
    expect(wrapper.findAllComponents(TenantIssueTimelineCard).map((card) => card.props('mode')))
      .toEqual(['messages', 'documents']);
    await tab('Verlauf').trigger('click');
    expect(wrapper.findAllComponents(TenantIssueTimelineCard).map((card) => card.props('mode')))
      .toEqual(['messages', 'history']);
  });

  it('keeps the previous status if refresh fails and ignores unavailable optional data', async () => {
    vi.mocked(tenancyService.getTenancies).mockRejectedValueOnce(new Error('offline'));
    vi.mocked(tenantTimelineService.getTimelineEntries).mockRejectedValueOnce(new Error('offline'));
    const wrapper = mountView();
    await flushPromises();
    vi.mocked(tenantIssueService.getIssue).mockRejectedValueOnce(new Error('offline'));
    await wrapper.findAll('button').find((button) => button.text() === 'Status aktualisieren')!.trigger('click');
    await flushPromises();
    expect(wrapper.get('[aria-current="step"]').text()).toBe('Eingegangen');
    expect(wrapper.text()).toContain('Meldungsdetails konnten nicht geladen werden.');
  });

  it('shows rejection as the terminal phase and handles a missing status on the next case', async () => {
    vi.mocked(tenantIssueService.getIssue).mockResolvedValueOnce({ ...issue, status: 'REJECTED' });
    const wrapper = mountView();
    await flushPromises();
    expect(wrapper.get('[aria-current="step"]').text()).toBe('Abgelehnt');
    vi.mocked(tenantIssueService.getIssue).mockResolvedValueOnce({
      ...issue, id: 'case-2', status: undefined, description: 'Beschreibung aus dem Vorgang',
    });
    await wrapper.setProps({ issueId: 'case-2' });
    await flushPromises();
    expect(wrapper.find('[aria-current="step"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('kein Bearbeitungsstand');
    expect(wrapper.text()).toContain('Beschreibung aus dem Vorgang');
  });

  it.each([
    ['TERMINATION', 'Kündigungsvorgang abgeschlossen'],
    ['INQUIRY', 'Anfrage abgeschlossen'],
  ] as const)('shows and explains the phases for %s', async (type, terminalLabel) => {
    vi.mocked(tenantIssueService.getIssue).mockResolvedValueOnce({
      ...issue, type, status: 'CLOSED'
    });
    vi.mocked(tenantTimelineService.getTimelineEntries).mockResolvedValueOnce({
      timelines: [{
        purpose: 'STATUS_CHANGED', senderRole: 'MANAGER', message: 'OPEN'
      }],
    });
    const wrapper = mountView();
    await flushPromises();
    expect(wrapper.get('[aria-current="step"]').text()).toBe(terminalLabel);
    const phase = wrapper.findAll('ol button').find((button) => button.text().includes('In Prüfung'))!;
    expect(phase.find('.pi-check').exists()).toBe(true);
    await phase.trigger('click');
    expect(phase.attributes('aria-pressed')).toBe('true');
    expect(wrapper.text()).toContain('prüft die Hausverwaltung das Anliegen');
  });
});
