<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseCard from '@/components/BaseCard.vue';
import type { TenantIssueJson } from '../services/TenantIssueService';

const props = defineProps<{ issue: TenantIssueJson; visitedStatuses: string[] }>();
const { t } = useI18n();
const active = computed(() => props.issue.status ?? 'unknown');
const steps = computed(() => [
  'PENDING', 'OPEN', 'IN_PROGRESS', active.value === 'REJECTED' ? 'REJECTED' : 'CLOSED',
] as const);
const selected = ref<typeof active.value>(active.value);
const activeIndex = computed(() => active.value === 'unknown' ? -1 : steps.value.indexOf(active.value));
const hasPassed = (step: string, index: number) => index < activeIndex.value &&
  (step === 'PENDING' || props.visitedStatuses.includes(step));
const stepLabels = computed(() => ({
  PENDING: t('tenantIssues.progress.step.PENDING'),
  OPEN: t('tenantIssues.progress.step.OPEN'),
  IN_PROGRESS: t('tenantIssues.progress.step.IN_PROGRESS'),
  REJECTED: t('tenantIssues.progress.step.REJECTED'),
}));
const nextLabels = computed(() => ({
  PENDING: t('tenantIssues.progress.next.PENDING'),
  OPEN: t('tenantIssues.progress.next.OPEN'),
  IN_PROGRESS: t('tenantIssues.progress.next.IN_PROGRESS'),
  CLOSED: t('tenantIssues.progress.next.CLOSED'),
  REJECTED: t('tenantIssues.progress.next.REJECTED'),
  unknown: t('tenantIssues.progress.next.unknown'),
}));
const phaseLabels = computed(() => ({
  PENDING: t('tenantIssues.progress.phase.PENDING'),
  OPEN: t('tenantIssues.progress.phase.OPEN'),
  IN_PROGRESS: t('tenantIssues.progress.phase.IN_PROGRESS'),
  CLOSED: t('tenantIssues.progress.phase.CLOSED'),
  REJECTED: t('tenantIssues.progress.phase.REJECTED'),
  unknown: '',
}));
const closedLabel = computed(() => {
  if (props.issue.type === 'TERMINATION') return t('tenantIssues.progress.closed.termination');
  if (props.issue.type === 'DEFECT') return t('tenantIssues.progress.closed.defect');
  return t('tenantIssues.progress.closed.inquiry');
});

watch(() => [props.issue.id, active.value], () => {
  selected.value = active.value;
});
</script>

<template>
  <BaseCard>
    <template #title>
      {{ t('tenantIssues.progress.title') }}
    </template>
    <template #content>
      <p class="mb-4 font-medium" aria-live="polite">
        {{ nextLabels[active] }}
      </p>
      <ol class="grid gap-2 sm:grid-cols-4">
        <li v-for="(step, index) in steps" :key="step" class="min-w-0">
          <button
            type="button"
            class="flex h-full w-full items-center gap-2 rounded-lg border p-3 text-left focus-visible:outline-2"
            :class="step === active ? 'border-primary bg-primary-50 font-semibold' : 'border-surface-200'"
            :aria-current="step === active ? 'step' : undefined"
            :aria-pressed="selected === step"
            @click="selected = step"
          >
            <i
              class="pi shrink-0"
              :class="[
                hasPassed(step, index) && 'pi-check text-primary',
                step === active && 'pi-circle-fill text-primary',
                !hasPassed(step, index) && step !== active && 'pi-circle',
              ]"
              aria-hidden="true"
            />
            <span v-if="hasPassed(step, index)" class="sr-only">{{ t('tenantIssues.progress.previous') }}</span>
            <span>
              {{ step === 'CLOSED' ? closedLabel : stepLabels[step] }}
            </span>
          </button>
        </li>
      </ol>
      <p v-if="selected !== active" class="mt-3 text-sm text-muted-color" aria-live="polite">
        {{ phaseLabels[selected] }}
      </p>
      <slot />
    </template>
  </BaseCard>
</template>
