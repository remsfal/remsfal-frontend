<script setup lang="ts">
import { computed, ref } from 'vue';
import { MAX_FILE_SIZE, TIMELINE_MESSAGE_LOCALE } from '../constants';
import { useI18n } from 'vue-i18n';
import Button from 'openvue/button';
import Select from 'openvue/select';
import Textarea from 'openvue/textarea';
import Message from 'openvue/message';
import BaseDialog from '@/components/BaseDialog.vue';
import { tenantTimelineService } from '../services/TenantTimelineService';
import type { TenantIssueJson } from '../services/TenantIssueService';

const props = defineProps<{ issueId: string; issue: TenantIssueJson }>();
const emit = defineEmits<{ sent: [] }>();
const { t } = useI18n();
const actionLabels = computed(() => ({
  photos: t('tenantIssues.actions.photos'),
  worsened: t('tenantIssues.actions.worsened'),
  reschedule: t('tenantIssues.actions.reschedule'),
  missed: t('tenantIssues.actions.missed'),
  followUp: t('tenantIssues.actions.followUp'),
  document: t('tenantIssues.actions.document'),
}));
type Action = keyof typeof actionLabels.value;
const action = ref<Action>();
const visible = ref(false);
const note = ref('');
const files = ref<File[]>([]);
const invalidFiles = ref(false);
const isUpload = computed(() => action.value === 'photos' || action.value === 'document');
const accept = computed(() => action.value === 'photos' ? 'image/*' : 'application/pdf');
const sending = ref(false);
const failed = ref(false);
const sent = ref(false);

const actions = computed<Action[]>(() => {
  if (props.issue.status === 'REJECTED') return [];
  if (props.issue.status === 'CLOSED') {
    return props.issue.type === 'DEFECT' ? ['followUp'] : [];
  }
  const list: Action[] = props.issue.type === 'DEFECT'
    ? ['photos', 'worsened', 'reschedule', 'missed', 'followUp']
    : [];
  list.push('document');
  return list;
});

function open(value: Action) {
  if (sending.value) return;
  action.value = value;
  note.value = '';
  files.value = [];
  invalidFiles.value = false;
  failed.value = false;
  sent.value = false;
  visible.value = true;
}

function selectFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  const selected = Array.from(input.files ?? []);
  invalidFiles.value = selected.length > 10 || selected.some((file) =>
    file.size > MAX_FILE_SIZE ||
    (action.value === 'photos' ? !file.type.startsWith('image/') : file.type !== 'application/pdf'),
  );
  files.value = invalidFiles.value ? [] : selected;
}

async function submit() {
  if (sending.value || !action.value || (isUpload.value && !files.value.length)) return;
  sending.value = true;
  failed.value = false;
  try {
    const subject = t(`tenantIssues.actions.${action.value}`, {}, { locale: TIMELINE_MESSAGE_LOCALE });
    const message = [subject, note.value.trim()].filter(Boolean).join('\n\n');
    await tenantTimelineService.createTimelineEntryWithAttachments(
      props.issueId, { purpose: 'MESSAGE_SENT', message }, files.value,
    );
    visible.value = false;
    sent.value = true;
    emit('sent');
  } catch {
    failed.value = true;
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <div v-if="actions.length" class="mb-4 flex flex-col gap-2 sm:max-w-sm">
    <label for="tenant-message-template" class="font-semibold">{{ t('tenantIssues.actions.templates') }}</label>
    <Select
      inputId="tenant-message-template"
      :modelValue="null"
      :options="actions"
      :optionLabel="(value: Action) => actionLabels[value]"
      :placeholder="t('tenantIssues.actions.chooseTemplate')"
      :disabled="sending"
      fluid
      @update:modelValue="open"
    />
  </div>
  <Message v-if="sent" severity="success" class="mt-3">
    {{ t('tenantIssues.actions.sent') }}
  </Message>

  <BaseDialog
    v-model:visible="visible"
    :header="action ? actionLabels[action] : t('tenantIssues.actions.templates')"
    :closable="!sending"
    :closeOnEscape="!sending"
  >
    <p class="mb-4">
      {{ t('tenantIssues.actions.explanation') }}
    </p>
    <label for="tenant-action-note">{{ t('tenantIssues.actions.note') }}</label>
    <Textarea
      id="tenant-action-note"
      v-model="note"
      :disabled="sending"
      rows="4"
      maxlength="2000"
      class="mt-2"
      fluid
    />
    <div v-if="isUpload" class="mt-3 flex flex-col gap-2">
      <label for="tenant-action-files">{{ t('tenantIssue.step3.uploadButton') }}</label>
      <input
        id="tenant-action-files"
        type="file"
        :accept="accept"
        multiple
        :disabled="sending"
        class="max-w-full"
        @change="selectFiles"
      >
      <Message v-if="invalidFiles" severity="error">
        {{ t('tenantIssues.actions.invalidFiles') }}
      </Message>
    </div>
    <Message v-if="failed" severity="error">
      {{ t('timeline.createError') }}
    </Message>
    <template #footer>
      <Button :label="t('button.cancel')" severity="secondary" :disabled="sending" @click="visible = false" />
      <Button
        :label="t('timeline.sendMessage')"
        :loading="sending"
        :disabled="sending || (isUpload && !files.length)"
        @click="submit"
      />
    </template>
  </BaseDialog>
</template>
