import { describe, expect, it, vi } from 'vitest';
import { flushPromises, shallowMount, mount } from '@vue/test-utils';
import TimelineCard from '@/components/TimelineCard.vue';
import TenantIssueTimelineItemCard from '@/features/tenant/tenantIssues/components/TenantIssueTimelineItemCard.vue';
import { tenantTimelineService, type TenantTimelineJson } from '@/features/tenant/tenantIssues/services/TenantTimelineService';
import { tenantIssueRequestService } from '@/features/tenant/tenantIssues/services/TenantIssueRequestService';
import TenantIssueTimelineCard from '@/features/tenant/tenantIssues/components/TenantIssueTimelineCard.vue';

vi.mock('@/features/tenant/tenantIssues/services/TenantTimelineService', async () => {
  const actual = await vi.importActual<typeof import('@/features/tenant/tenantIssues/services/TenantTimelineService')>(
    '@/features/tenant/tenantIssues/services/TenantTimelineService',
  );
  return {
    ...actual,
    tenantTimelineService: {
      getTimelineEntries: vi.fn(),
      createTimelineEntryWithAttachments: vi.fn(),
    },
  };
});

const makeTimeline = (overrides: Partial<TenantTimelineJson> = {}): TenantTimelineJson => ({
  timelineId: 'timeline-1',
  purpose: 'MESSAGE_SENT',
  message: '',
  createdAt: '2026-01-02T10:00:00.000Z',
  ...overrides,
});

const mountCardShallow = async (issueId = 'issue-1') => {
  const { default: TenantIssueTimelineCard } = await import(
    '@/features/tenant/tenantIssues/components/TenantIssueTimelineCard.vue'
  );
  return shallowMount(TenantIssueTimelineCard, { props: { issueId, mode: 'messages' } });
};

describe('TenantIssueTimelineCard component', () => {
  it('uses the saved timeline and documents without loading live records', async () => {
    const loadTimeline = vi.mocked(tenantTimelineService.getTimelineEntries);
    const loadRequests = vi.spyOn(tenantIssueRequestService, 'getRequests');
    const attachment = {
      attachmentId: 'old', fileName: 'Altes Foto', downloadUrl: '/old.jpg'
    };
    const snapshot = {
      timeline: [makeTimeline({ message: 'Alte Nachricht' }), makeTimeline({ purpose: 'STATUS_CHANGED', message: 'OPEN' })],
      requests: [{ message: 'Alte Rückfrage', attachments: [attachment] }],
    };
    const wrapper = mount(TenantIssueTimelineCard, {
      props: {
        issueId: 'issue-1', mode: 'messages', snapshot
      }
    });
    await flushPromises();
    expect(wrapper.text()).toContain('Alte Nachricht');
    expect(wrapper.getComponent(TimelineCard).props('hideComposer')).toBe(true);
    await wrapper.setProps({ mode: 'history' });
    await flushPromises();
    expect(wrapper.text()).not.toContain('Alte Nachricht');
    await wrapper.setProps({ mode: 'documents' });
    await flushPromises();
    expect(wrapper.get('a').attributes('href')).toBe('/old.jpg');
    expect(loadTimeline).not.toHaveBeenCalled();
    expect(loadRequests).not.toHaveBeenCalled();
  });

  it('lists unique downloadable files from messages and requests', async () => {
    const shared = {
      attachmentId: 'file-1', fileName: 'Schaden.pdf', downloadUrl: '/schaden.pdf'
    };
    const response = { attachmentId: 'file-2', downloadUrl: '/antwort.pdf' };
    const attachments = [shared, { attachmentId: 'hidden' }, { downloadUrl: '/missing-id' }];
    vi.mocked(tenantTimelineService.getTimelineEntries).mockResolvedValueOnce({timelines: [makeTimeline({ attachments })],});
    const requests = [{ message: 'Frage', attachments: [shared, response] }];
    vi.spyOn(tenantIssueRequestService, 'getRequests').mockResolvedValueOnce(requests);
    const wrapper = mount(TenantIssueTimelineCard, { props: { issueId: 'issue-1', mode: 'documents' } });
    await flushPromises();
    const links = wrapper.findAll('a');
    expect(links.map((link) => link.attributes('href'))).toEqual(['/schaden.pdf', '/antwort.pdf']);
    expect(links.map((link) => link.text())).toEqual(['Schaden.pdf', 'Anhang herunterladen']);
  });

  it('handles a failed requests lookup and an empty timeline in the documents tab', async () => {
    vi.mocked(tenantTimelineService.getTimelineEntries).mockResolvedValueOnce({ timelines: [] });
    vi.spyOn(tenantIssueRequestService, 'getRequests').mockRejectedValueOnce(new Error('offline'));
    const wrapper = await mountCardShallow();
    await wrapper.setProps({ mode: 'documents' });
    expect(await wrapper.getComponent(TimelineCard).props('load')()).toEqual([]);
  });

  it.each(['CLOSED', 'REJECTED'] as const)('disables the composer for %s and observes revision changes', async (status) => {
    const wrapper = await mountCardShallow();
    await wrapper.setProps({ status, revision: 3 });
    const timeline = wrapper.getComponent(TimelineCard);
    expect(timeline.props('hideComposer')).toBe(true);
    const source = timeline.props('watchSource');
    expect(typeof source === 'function' && source()).toEqual(['issue-1', 'messages', 3, undefined]);
  });

  it('loads timeline entries for the given issue', async () => {
    vi.mocked(tenantTimelineService.getTimelineEntries).mockResolvedValueOnce({ timelines: [makeTimeline()] });

    const wrapper = await mountCardShallow('issue-1');
    const result = await wrapper.getComponent(TimelineCard).props('load')();

    expect(tenantTimelineService.getTimelineEntries).toHaveBeenCalledWith('issue-1');
    expect(result).toEqual([makeTimeline()]);
  });

  it('sends messages with attachments for the given issue', async () => {
    vi.mocked(tenantTimelineService.createTimelineEntryWithAttachments).mockResolvedValueOnce();

    const wrapper = await mountCardShallow('issue-1');
    const send = wrapper.getComponent(TimelineCard).props('send');
    const files = [new File(['a'], 'a.pdf')];
    await send({ purpose: 'MESSAGE_SENT', message: 'Hallo' }, files);

    expect(tenantTimelineService.createTimelineEntryWithAttachments).toHaveBeenCalledWith(
      'issue-1',
      { purpose: 'MESSAGE_SENT', message: 'Hallo' },
      files,
    );
  });

  it('separates messages from system events by purpose', async () => {
    const chat = makeTimeline({ message: 'CLOSED' });
    const status = makeTimeline({ purpose: 'STATUS_CHANGED', message: 'CLOSED' });
    vi.mocked(tenantTimelineService.getTimelineEntries).mockResolvedValue({ timelines: [chat, status] });
    const wrapper = await mountCardShallow();

    await wrapper.setProps({ mode: 'messages', status: 'OPEN' });
    expect(await wrapper.getComponent(TimelineCard).props('load')()).toEqual([chat]);
    expect(wrapper.getComponent(TimelineCard).props('hideComposer')).toBe(false);

    await wrapper.setProps({ mode: 'history' });
    expect(await wrapper.getComponent(TimelineCard).props('load')()).toEqual([status]);
    expect(wrapper.getComponent(TimelineCard).props('hideComposer')).toBe(true);
  });

  it('renders TenantIssueTimelineItemCard for each entry with item and issueId', async () => {
    const timeline = makeTimeline({ timelineId: 'abc' });
    vi.mocked(tenantTimelineService.getTimelineEntries).mockResolvedValueOnce({ timelines: [timeline] });

    const { default: TenantIssueTimelineCard } = await import(
      '@/features/tenant/tenantIssues/components/TenantIssueTimelineCard.vue'
    );
    const wrapper = mount(TenantIssueTimelineCard, {
      props: { issueId: 'issue-1', mode: 'messages' },
      global: { stubs: { TenantIssueTimelineItemCard: true } },
    });
    await flushPromises();

    const itemCard = wrapper.getComponent(TenantIssueTimelineItemCard);
    expect(itemCard.props('item')).toEqual(timeline);
    expect(itemCard.props('issueId')).toBe('issue-1');
  });
});
