<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import InputText from 'primevue/inputtext';
import { plotLocation, plotTitle, streetForPlot, type PreviewExample } from './previewExamples';

const props = defineProps<{ example: PreviewExample }>();
const { t } = useI18n();

const addressGroups = computed(() => {
  const { plots, buildings, parking, gardens, parcels } = props.example;
  return Array.from({ length: plots }, (_, plot) => {
    const groups = Array.from({ length: buildings }, (_, index) => ({
      id: plot === 0 && index === 0 ? 'buildingAddress' : `building-${plot}-${index}`,
      title: buildings > 1
        ? t('rentableUnits.wizard.numberedBuildingAddress', {letter: String.fromCharCode(65 + plot * buildings + index),})
        : t('rentableUnits.wizard.buildingAddress'),
      plot,
    }));
    if (parking || gardens || parcels) {
      groups.push({
        id: `site-${plot}`, title: t('rentableUnits.wizard.siteAddress'), plot 
      });
    }
    return groups;
  }).flat();
});

const fields = [
  {
    id: 'street', label: () => t('address.street'), value: (plot: number) => streetForPlot(t, plot) 
  },
  {
    id: 'zip', label: () => t('address.zip'), value: () => t('rentableUnits.wizard.example.zip') 
  },
  {
    id: 'city', label: () => t('address.city'), value: () => t('rentableUnits.wizard.example.city') 
  },
  {
    id: 'province', label: () => t('address.province'), value: () => t('rentableUnits.wizard.example.province') 
  },
  {
    id: 'countryCode', label: () => t('address.countryCode'), value: () => t('rentableUnits.wizard.example.countryCode') 
  },
];
</script>

<template>
  <p v-if="addressGroups.length" class="mb-4">{{ t('rentableUnits.wizard.addressGuide') }}</p>
  <p v-else class="mb-4">{{ t('rentableUnits.wizard.plotGuide') }}</p>
  <div class="grid gap-4 sm:grid-cols-2">
    <template v-if="addressGroups.length">
      <fieldset
        v-for="{ id, title, plot } in addressGroups"
        :key="id"
        class="grid grid-cols-2 gap-3 rounded-border border border-surface px-4 pb-4"
      >
        <legend class="px-2 font-semibold">{{ title }}</legend>
        <div
          v-for="{ id: field, label, value } in fields"
          :key="field"
          class="flex flex-col gap-1"
          :class="{ 'col-span-2': field === 'street' || field === 'countryCode' }"
        >
          <label :for="`wizard-${id}-${field}`">{{ label() }}</label>
          <InputText :id="`wizard-${id}-${field}`" :modelValue="value(plot)" disabled fluid />
        </div>
      </fieldset>
    </template>
    <template v-else>
      <fieldset
        v-for="plot in example.plots"
        :key="plot"
        class="flex flex-col gap-2 rounded-border border border-surface px-4 pb-4"
      >
        <legend class="px-2 font-semibold">{{ plotTitle(t, example, plot - 1) }}</legend>
        <label :for="`wizard-plot-${plot}-title`">{{ t('rentableUnits.form.title') }}</label>
        <InputText :id="`wizard-plot-${plot}-title`" :modelValue="plotTitle(t, example, plot - 1)" disabled fluid />
        <label :for="`wizard-plot-${plot}-location`">{{ t('rentableUnits.form.location') }}</label>
        <InputText :id="`wizard-plot-${plot}-location`" :modelValue="plotLocation(t, plot - 1)" disabled fluid />
      </fieldset>
    </template>
  </div>
</template>
