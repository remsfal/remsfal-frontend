<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Message from 'primevue/message';
import ToggleSwitch from 'primevue/toggleswitch';

import BaseCard from '@/components/BaseCard.vue';
import { useProjectStore } from '@/features/common/projects/stores/ProjectStore';
import {emailSettingsService,
  type EmailSettingsJson,
  type EmailSettingsWritableJson,} from '../services/EmailSettingsService';

type SettingKey = 'issueCreated' | 'issueUpdated' | 'issueAssigned';

const { t } = useI18n();
const projectStore = useProjectStore();

const loading = ref(true);
const settings = ref<EmailSettingsJson>({});
const saving = ref<Record<SettingKey, boolean>>({
  issueCreated: false,
  issueUpdated: false,
  issueAssigned: false,
});

const isManager = computed(() => projectStore.projectList.length > 0);

const options = computed(() => [
  {
    key: 'issueCreated' as SettingKey,
    label: t('managerSettings.emailSettings.issueCreated.label'),
    description: t('managerSettings.emailSettings.issueCreated.description'),
  },
  {
    key: 'issueUpdated' as SettingKey,
    label: t('managerSettings.emailSettings.issueUpdated.label'),
    description: t('managerSettings.emailSettings.issueUpdated.description'),
  },
  {
    key: 'issueAssigned' as SettingKey,
    label: t('managerSettings.emailSettings.issueAssigned.label'),
    description: t('managerSettings.emailSettings.issueAssigned.description'),
  },
]);

// Without stored preferences the backend treats every email as enabled.
const isEnabled = (key: SettingKey): boolean => settings.value[key] ?? true;

onMounted(async () => {
  if (projectStore.projectList.length === 0) {
    await projectStore.refreshProjectList();
  }
  if (isManager.value) {
    try {
      settings.value = await emailSettingsService.getEmailSettings();
    } catch (error) {
      // The global error toast is shown by apiClient.
      console.error('Failed to load email settings:', error);
    }
  }
  loading.value = false;
});

let latestRequestId = 0;
async function onToggle(key: SettingKey, value: boolean) {
  const requestId = ++latestRequestId;
  const previous = settings.value[key];
  settings.value = { ...settings.value, [key]: value };
  saving.value[key] = true;
  try {
    const patch: EmailSettingsWritableJson = { [key]: value };
    const response = await emailSettingsService.updateEmailSettings(patch);
    if (requestId === latestRequestId) {
      const mergedSettings = { ...response };

      for (const option of options.value) {
        if (option.key !== key && saving.value[option.key]) {
          mergedSettings[option.key] = settings.value[option.key];
        }
      }

      settings.value = mergedSettings;
    } else {
      settings.value = { ...settings.value, [key]: response[key] };
    }
  } catch (error) {
    settings.value = { ...settings.value, [key]: previous };
    console.error('Failed to save email settings:', error);
  } finally {
    saving.value[key] = false;
  }
}
</script>

<template>
  <BaseCard :loading="loading" :skeletonRows="3">
    <template #title>
      {{ t('managerSettings.emailSettings.title') }}
    </template>
    <template #content>
      <Message v-if="!isManager" severity="info" :closable="false">
        {{ t('managerSettings.emailSettings.notManagerHint') }}
      </Message>
      <div v-else class="flex flex-col gap-4">
        <p class="text-muted-color">
          {{ t('managerSettings.emailSettings.intro') }}
        </p>
        <div
          v-for="option in options"
          :key="option.key"
          class="flex items-start justify-between gap-4"
        >
          <div class="flex flex-col">
            <label :for="`email-setting-${option.key}`" class="font-medium">
              {{ option.label }}
            </label>
            <span class="text-muted-color text-sm">
              {{ option.description }}
            </span>
          </div>
          <ToggleSwitch
            :inputId="`email-setting-${option.key}`"
            :modelValue="isEnabled(option.key)"
            :disabled="saving[option.key]"
            @update:modelValue="onToggle(option.key, $event)"
          />
        </div>
        <p class="text-muted-color text-sm">
          {{ t('managerSettings.emailSettings.mandatoryHint') }}
        </p>
      </div>
    </template>
  </BaseCard>
</template>