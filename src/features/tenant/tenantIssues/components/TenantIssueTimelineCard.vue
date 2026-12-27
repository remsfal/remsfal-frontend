<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import TimelineCard from '@/components/TimelineCard.vue';
import TenantIssueTimelineItemCard from './TenantIssueTimelineItemCard.vue';
import { tenantTimelineService, type TenantTimelineJson } from '../services/TenantTimelineService';
import { tenantIssueRequestService, type IssueRequestJson } from '../services/TenantIssueRequestService';
import type { TenantIssueJson } from '../services/TenantIssueService';

const props = defineProps<{
  issueId: string;
  status?: TenantIssueJson['status'];
  mode: 'messages' | 'documents' | 'history';
  revision?: number;
  snapshot?: { timeline: TenantTimelineJson[]; requests: IssueRequestJson[] };
}>();

const { t } = useI18n();

async function load() {
  const items = props.snapshot?.timeline ?? (await tenantTimelineService.getTimelineEntries(props.issueId)).timelines ?? [];
  if (props.mode === 'messages') return items.filter((item) => item.purpose === 'MESSAGE_SENT');
  if (props.mode === 'history') return items.filter((item) => item.purpose !== 'MESSAGE_SENT');
  const requests = props.snapshot?.requests ?? await tenantIssueRequestService.getRequests(props.issueId).catch(() => []);
  const files = [...items, ...requests].flatMap((item) => item.attachments ?? []);
  const attachments = [...new Map(files.filter((file) => file.downloadUrl && file.attachmentId)
    .map((file) => [file.attachmentId, file])).values()];
  return attachments.length ? [{
    purpose: 'ISSUE_CREATED' as const, message: '', attachments,
  }] : [];
}
</script>

<template>
  <TimelineCard
    :load="load"
    :send="(payload, files) => tenantTimelineService.createTimelineEntryWithAttachments(issueId, payload, files)"
    :watchSource="() => [props.issueId, props.mode, props.revision, props.snapshot]"
    :hideComposer="!!snapshot || mode === 'history' || mode === 'documents' || status === 'CLOSED' || status === 'REJECTED'"
    :title="t(`tenantIssues.tabs.${mode}`)"
    loadErrorLogLabel="Error fetching issue timeline:"
    sendErrorLogLabel="Error creating timeline entry:"
  >
    <template #item="{ item }">
      <ul v-if="mode === 'documents'" class="space-y-2">
        <li v-for="attachment in item.attachments" :key="attachment.attachmentId">
          <a
            :href="attachment.downloadUrl"
            :aria-label="`${t('tenantIssues.timeline.downloadAttachment')}: ${attachment.fileName || ''}`"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center gap-2 break-all rounded-lg border border-surface-200 p-3 text-primary hover:underline"
          >
            <i class="pi pi-download shrink-0" aria-hidden="true" />
            {{ attachment.fileName || t('tenantIssues.timeline.downloadAttachment') }}
          </a>
        </li>
      </ul>
      <TenantIssueTimelineItemCard v-else :item="item" :issueId="issueId" />
    </template>
  </TimelineCard>
</template>
