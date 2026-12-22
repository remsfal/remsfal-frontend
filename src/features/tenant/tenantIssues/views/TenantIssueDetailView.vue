<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { TIMELINE_MESSAGE_LOCALE } from '../constants';
import { useI18n } from 'vue-i18n';
import Button from 'openvue/button';
import BaseDialog from '@/components/BaseDialog.vue';
import { useUserSessionStore } from '@/stores/UserSession';
import Message from 'openvue/message';
import BaseCard from '@/components/BaseCard.vue';
import Tabs from 'openvue/tabs';
import TabList from 'openvue/tablist';
import Tab from 'openvue/tab';
import TabPanels from 'openvue/tabpanels';
import TabPanel from 'openvue/tabpanel';
import TenantIssueTimelineCard from '../components/TenantIssueTimelineCard.vue';
import TenantIssueRequestsCard from '../components/TenantIssueRequestsCard.vue';
import TenantIssueProgressCard from '../components/TenantIssueProgressCard.vue';
import TenantIssueActions from '../components/TenantIssueActions.vue';
import { tenantIssueService, type TenantIssueJson } from '../services/TenantIssueService';
import { tenantTimelineService, type TenantTimelineJson } from '../services/TenantTimelineService';
import { tenantIssueRequestService, type IssueRequestJson } from '../services/TenantIssueRequestService';
import TenantIssueSummaryCard from '../components/TenantIssueSummaryCard.vue';
import { formatTenancyLabel, tenancyService, type TenancyJson } from '@/features/tenant/tenancies';

const props = defineProps<{ issueId: string }>();
const { t, locale } = useI18n();
const session = useUserSessionStore();

interface ClosedIssueSnapshot {
  closedAt: string;
  issue: TenantIssueJson;
  timeline: TenantTimelineJson[];
  requests: IssueRequestJson[];
}

const snapshot = ref<ClosedIssueSnapshot>();
const closeDialog = ref(false);
const closing = ref(false);
const closeFailed = ref(false);
const closeKey = computed(() => session.user?.id
  ? JSON.stringify(['tenant-issue-closed', session.user.id, props.issueId])
  : undefined);

async function closeIssue() {
  if (!issue.value || !closeKey.value || closing.value) return;
  const id = props.issueId;
  const key = closeKey.value;
  closing.value = true;
  closeFailed.value = false;
  try {
    const [current, timeline, requests] = await Promise.all([
      tenantIssueService.getIssue(id),
      tenantTimelineService.getTimelineEntries(id),
      tenantIssueRequestService.getRequests(id),
    ]);
    if (closeKey.value !== key) return;
    const saved = {
      closedAt: new Date().toISOString(), issue: current, timeline: timeline.timelines ?? [], requests
    };
    sessionStorage.setItem(key, JSON.stringify(saved));
    try {
      await tenantTimelineService.createTimelineEntryWithAttachments(
        id, {
          purpose: 'MESSAGE_SENT',
          message: t('tenantIssues.tenantClose.notification', {}, { locale: TIMELINE_MESSAGE_LOCALE }),
        }, [],
      );
    } catch (error) {
      sessionStorage.removeItem(key);
      throw error;
    }
    if (closeKey.value === key) {
      snapshot.value = saved;
      issue.value = saved.issue;
      closeDialog.value = false;
    }
  } catch {
    if (closeKey.value === key) closeFailed.value = true;
  } finally {
    closing.value = false;
  }
}

const issue = ref<TenantIssueJson | null>(null);
const loading = ref(false);
const error = ref(false);
const tenancies = ref<TenancyJson[]>([]);
const events = ref<TenantTimelineJson[]>([]);
const creationDescription = computed(() => (snapshot.value?.timeline ?? events.value)
  .find((entry) => entry.purpose === 'ISSUE_CREATED')?.message);
const description = computed(() => {
  const raw = issue.value?.description || creationDescription.value || '';
  return raw.split('\n').filter((line) => !/^\s*(Verursacher|Ort):/i.test(line)).join('\n').trim();
});
const visitedStatuses = computed(() => events.value
  .filter((entry) => entry.purpose === 'STATUS_CHANGED' && entry.senderRole === 'MANAGER')
  .map((entry) => entry.message));
const refreshing = ref(false);
const refreshFailed = ref(false);
const chatOpened = ref(false);
const tenancy = computed(() => {
  const match = tenancies.value.find((entry) => entry.agreementId === issue.value?.agreementId);
  return match ? formatTenancyLabel(match) : undefined;
});
const tab = ref('details');
const timelineRevision = ref(0);
watch(tab, (value) => {
  if (value === 'messages') chatOpened.value = true;
});

async function refreshIssue() {
  if (refreshing.value || closing.value || snapshot.value) return;
  const original = issue.value;
  refreshing.value = true;
  refreshFailed.value = false;
  try {
    const result = await tenantIssueService.getIssue(props.issueId);
    if (issue.value === original) issue.value = result;
  } catch {
    if (issue.value === original) refreshFailed.value = true;
  } finally {
    refreshing.value = false;
  }
}
const tabs = computed(() => ({
  details: t('tenantIssues.tabs.details'),
  messages: t('tenantIssues.tabs.messages'),
  documents: t('tenantIssues.tabs.documents'),
  history: t('tenantIssues.tabs.history'),
}));

watch([() => props.issueId, closeKey], async ([id, key], _, onCleanup) => {
  let stale = false;
  onCleanup(() => { stale = true; });
  tab.value = 'details';
  snapshot.value = undefined;
  closeDialog.value = false;
  closeFailed.value = false;
  issue.value = null;
  tenancies.value = [];
  events.value = [];
  chatOpened.value = false;
  refreshFailed.value = false;
  error.value = false;
  loading.value = true;

  void tenancyService.getTenancies().then((result) => {
    if (!stale) tenancies.value = result;
  }).catch(() => { /* The issue remains available if tenancy lookup fails. */ });

  try {
    const result = await tenantIssueService.getIssue(id);
    if (!stale) {
      try {
        const stored = key ? sessionStorage.getItem(key) : null;
        snapshot.value = stored ? JSON.parse(stored) as ClosedIssueSnapshot : undefined;
      } catch {
        // The live report remains available when browser storage is unavailable.
      }
      issue.value = snapshot.value?.issue ?? result;
      if (!snapshot.value) {
        void tenantTimelineService.getTimelineEntries(id).then(({ timelines }) => {
          if (!stale) events.value = (timelines ?? []).filter((entry) => entry.purpose !== 'MESSAGE_SENT');
        }).catch(() => { /* Timeline errors are shown in the corresponding tabs. */ });
      }
    }
  } catch {
    if (!stale) error.value = true;
  } finally {
    if (!stale) loading.value = false;
  }
}, { immediate: true });
</script>

<template>
  <Message v-if="error" severity="error" :closable="false">
    {{ t('tenantIssues.detail.loadError') }}
  </Message>
  <BaseCard v-if="loading" loading :skeletonRows="6" data-testid="issue-loading-skeleton" />

  <template v-else-if="issue">
    <TenantIssueSummaryCard :issue="issue" :tenancy="tenancy" :closedByTenant="!!snapshot" />
    <Message v-if="snapshot" severity="info" :closable="false">
      {{ t('tenantIssues.tenantClose.frozen', { date: new Date(snapshot.closedAt).toLocaleString(locale) }) }}
    </Message>
    <TenantIssueProgressCard v-else :issue="issue" :visitedStatuses="visitedStatuses">
      <Button
        class="mt-4"
        size="small"
        text
        icon="pi pi-refresh"
        :label="t('tenantIssues.progress.refresh')"
        :loading="refreshing"
        @click="refreshIssue"
      />
      <Message v-if="refreshFailed" severity="error">
        {{ t('tenantIssues.detail.loadError') }}
      </Message>
      <TenantIssueRequestsCard :issueId="issueId" class="mt-4" @answered="timelineRevision++" />
    </TenantIssueProgressCard>

    <div v-if="closeKey && !snapshot && issue.status !== 'CLOSED' && issue.status !== 'REJECTED'" class="flex justify-end">
      <Button
        :label="t('tenantIssues.tenantClose.button')"
        severity="secondary"
        outlined
        @click="closeFailed = false; closeDialog = true"
      />
    </div>
    <BaseDialog
      v-model:visible="closeDialog"
      :header="t('tenantIssues.tenantClose.button')"
      :closable="!closing"
      :closeOnEscape="!closing"
    >
      <p>{{ t('tenantIssues.tenantClose.confirm') }}</p>
      <Message v-if="closeFailed" severity="error">
        {{ t('tenantIssues.tenantClose.error') }}
      </Message>
      <template #footer>
        <Button :label="t('button.cancel')" severity="secondary" :disabled="closing" @click="closeDialog = false" />
        <Button :label="t('tenantIssues.tenantClose.button')" :loading="closing" @click="closeIssue" />
      </template>
    </BaseDialog>

    <Tabs v-model:value="tab" scrollable>
      <TabList>
        <Tab v-for="(label, value) in tabs" :key="value" :value="value">
          {{ label }}
        </Tab>
      </TabList>
      <TabPanels class="!px-0 sm:!px-4">
        <TabPanel value="details">
          <h2 class="mb-2 font-semibold">
            {{ t('tenantIssue.step2.descriptionLabel') }}
          </h2>
          <p class="whitespace-pre-line break-words">
            {{ description || t('common.notSet') }}
          </p>
        </TabPanel>
        <TabPanel value="messages">
          <TenantIssueActions v-if="chatOpened && !snapshot" :issue="issue" :issueId="issueId" @sent="timelineRevision++" />
          <TenantIssueTimelineCard
            v-if="chatOpened"
            :issueId="issueId"
            :status="issue.status"
            mode="messages"
            :revision="timelineRevision"
            :snapshot="snapshot"
          />
        </TabPanel>
        <TabPanel value="documents">
          <TenantIssueTimelineCard v-if="tab === 'documents'" :issueId="issueId" mode="documents" :snapshot="snapshot" />
        </TabPanel>
        <TabPanel value="history">
          <TenantIssueTimelineCard v-if="tab === 'history'" :issueId="issueId" mode="history" :snapshot="snapshot" />
        </TabPanel>
      </TabPanels>
    </Tabs>
  </template>
</template>
