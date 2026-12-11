<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Tag from 'primevue/tag';
import BaseCard from '@/components/BaseCard.vue';
import type { TenantIssueJson } from '@/features/tenant/tenantIssues/services/TenantIssueService';
import { getIssueCategoryLabel, getIssueStatusLabel, getIssueTypeSeverity,
  getIssueStatusSeverity, getIssueTypeLabel } from '@/features/common/issues';

const props = defineProps<{ issue: TenantIssueJson; tenancy?: string; closedByTenant?: boolean; }>();

const { t, locale } = useI18n();

const statusLabel = computed(() => getIssueStatusLabel(props.issue.status, t));
const typeLabel = computed(() => getIssueTypeLabel(props.issue.type, t));
const categoryLabel = computed(() => getIssueCategoryLabel(props.issue.category, t));
const statusSeverity = computed(() => getIssueStatusSeverity(props.issue.status));
const typeSeverity = computed(() => getIssueTypeSeverity(props.issue.type));
const issueNodeId = computed(() => props.issue.id?.split('-').pop() || props.issue.id);

const modifiedAtLabel = computed(() => {
  const modifiedAt = props.issue.modifiedAt;
  if (!modifiedAt) { return null; }
  const date = new Date(modifiedAt);
  if (Number.isNaN(date.getTime())) { return modifiedAt; }
  return date.toLocaleDateString(locale.value);
});
</script>

<template>
  <BaseCard>
    <template #title>
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-surface pb-4">
        <div>
          <span class="text-xl font-semibold">{{ issue.title || t('tenantIssues.detail.untitled') }}</span>
          <p class="text-base text-muted-color font-normal mt-1">
            {{ t('tenantIssues.detail.number') }} {{ issue.id || '—' }}
          </p>
        </div>
      </div>
    </template>
    <template #content>
      <div class="grid grid-cols-1 gap-4 lg:min-[1000px]:grid-cols-2 xl:grid-cols-3 ">
        <dl class="space-y-2 text-base text-muted-color">
          <div v-if="issue.id" class="flex items-center justify-start gap-2">
            <dt class="font-medium text-muted-color">
              {{ t('tenantIssues.detail.issueNode') }}
            </dt>
            <dd class="text-color">
              <Tag :value="issueNodeId" severity="info" class="inline-flex w-fit" />
            </dd>
          </div>
          <div v-if="modifiedAtLabel" class="flex items-center justify-start gap-2">
            <dt class="font-medium text-muted-color">
              {{ t('tenantIssues.detail.updated') }}
            </dt>
            <dd class="text-color">
              <Tag :value="modifiedAtLabel" severity="info" class="inline-flex w-fit" />
            </dd>
          </div>
        </dl>
        <dl class="space-y-2 text-base text-muted-color">
          <div v-if="issue.type" class="flex items-center justify-start gap-2">
            <dt class="font-medium text-muted-color">
              {{ t('tenantIssues.card.type') }}
            </dt>
            <dd class="text-color">
              <Tag :value="typeLabel" :severity="typeSeverity" class="inline-flex w-fit" />
            </dd>
          </div>
          <div v-if="issue.location?.trim()" class="flex justify-start gap-2">
            <dt class="font-medium text-muted-color">
              {{ t('tenantIssues.detail.location') }}
            </dt>
            <dd class="text-color break-words">
              {{ issue.location }}
            </dd>
          </div>
        </dl>
        <dl class="space-y-2 text-base text-muted-color">
          <div v-if="closedByTenant || issue.status" class="flex items-center justify-start gap-2">
            <dt class="font-medium text-muted-color">
              {{ t('tenantIssues.filter.status') }}
            </dt>
            <dd class="text-color">
              <Tag
                :value="closedByTenant ? t('tenantIssues.tenantClose.status') : statusLabel"
                :severity="closedByTenant ? 'secondary' : statusSeverity"
                class="inline-flex w-fit"
              />
            </dd>
          </div>
          <div v-if="issue.category" class="flex justify-start gap-2">
            <dt class="font-medium text-muted-color">
              {{ t('tenantIssues.detail.category') }}
            </dt>
            <dd class="text-color">
              {{ categoryLabel }}
            </dd>
          </div>
          <div class="flex justify-start gap-2">
            <dt class="font-medium text-muted-color">
              {{ t('tenantIssues.filter.tenancy') }}
            </dt>
            <dd class="text-color break-words">
              {{ tenancy || t('common.notSet') }}
            </dd>
          </div>
        </dl>
      </div>
    </template>
  </BaseCard>
</template>
