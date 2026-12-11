<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Column from 'primevue/column';
import TreeTable from 'primevue/treetable';
import { getUnitTypeLabel } from '@/features/common/rentableUnits';
import { buildPreview, describePreview, type PreviewExample } from './previewExamples';

const props = defineProps<{ example: PreviewExample }>();
const { t } = useI18n();
const rows = computed(() => buildPreview(t, props.example));
const details = computed(() => describePreview(rows.value));
</script>

<template>
  <p class="mb-4">{{ t('rentableUnits.wizard.summaryGuide') }}</p>
  <TreeTable
    :value="rows"
    :expandedKeys="details.expandedKeys"
    :pt="{ nodeToggleButton: { disabled: true, class: 'invisible' } }"
    scrollable
  >
    <Column field="title" :header="t('rentableUnits.table.title')" expander />
    <Column field="type" :header="t('rentableUnits.table.type')">
      <template #body="{ node }">
        {{ getUnitTypeLabel(node.data.type, t) }}
      </template>
    </Column>
    <Column field="location" :header="t('rentableUnits.form.location')" />
  </TreeTable>
  <dl class="mt-4 flex flex-wrap gap-x-5 gap-y-2">
    <div v-for="[type, count] in details.totals" :key="type" class="flex gap-2">
      <dt>{{ getUnitTypeLabel(type, t) }}</dt>
      <dd class="font-semibold">{{ count }}</dd>
    </div>
  </dl>
  <p class="mt-4">
    {{ t('rentableUnits.wizard.manualGuide', {
      table: t('rentableUnits.view.title'),
      addProperty: t('rentableUnits.button.addProperty'),
      addAnnexation: t('rentableUnits.button.addAnnexation'),
      addUnit: t('rentableUnits.button.addUnit'),
    }) }}
  </p>
</template>
