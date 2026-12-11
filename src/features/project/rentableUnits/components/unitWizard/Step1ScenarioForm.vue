<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import RadioButton from 'primevue/radiobutton';
import type { Scenario } from './previewExamples';

const scenario = defineModel<Scenario>({ required: true });

const { t } = useI18n();
const scenarios = [
  {
    id: 'unit',
    icon: 'pi pi-key',
    title: () => t('rentableUnits.wizard.scenario.unit'),
    description: () => t('rentableUnits.wizard.scenario.unit.description'),
  },
  {
    id: 'house',
    icon: 'pi pi-home',
    title: () => t('rentableUnits.wizard.scenario.house'),
    description: () => t('rentableUnits.wizard.scenario.house.description'),
  },
  {
    id: 'buildings',
    icon: 'pi pi-building',
    title: () => t('rentableUnits.wizard.scenario.buildings'),
    description: () => t('rentableUnits.wizard.scenario.buildings.description'),
  },
  {
    id: 'lease',
    icon: 'pi pi-map',
    title: () => t('rentableUnits.wizard.scenario.lease'),
    description: () => t('rentableUnits.wizard.scenario.lease.description'),
  },
] as const;
</script>

<template>
  <fieldset class="grid gap-3 sm:grid-cols-2">
    <legend class="mb-3 font-semibold">{{ t('rentableUnits.wizard.scenarioQuestion') }}</legend>
    <label
      v-for="{ id, icon, title, description } in scenarios"
      :key="id"
      class="flex items-start gap-3 rounded-border border border-surface p-4"
      :class="{ 'border-primary bg-primary-50 dark:bg-primary-950': id === scenario }"
    >
      <RadioButton v-model="scenario" name="scenario-preview" :value="id" />
      <span>
        <span class="block font-semibold">
          <i :class="icon" aria-hidden="true" />
          {{ title() }}
        </span>
        <span class="text-sm text-muted-color">
          {{ description() }}
        </span>
      </span>
    </label>
  </fieldset>
</template>
