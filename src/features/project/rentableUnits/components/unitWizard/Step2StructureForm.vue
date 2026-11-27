<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import Checkbox from 'primevue/checkbox';
import InputNumber from 'primevue/inputnumber';
import RadioButton from 'primevue/radiobutton';
import type { PreviewExample, Scenario } from './previewExamples';

const variant = defineModel<number>('variant', { required: true });
defineProps<{ scenario: Scenario; example: PreviewExample }>();
const { t } = useI18n();

const variants = {
  unit: [() => t('unitTypes.apartment'), () => t('unitTypes.commercial')],
  house: [],
  buildings: [
    () => t('rentableUnits.wizard.variant.onePlot'),
    () => t('rentableUnits.wizard.variant.sharedPlot'),
    () => t('rentableUnits.wizard.variant.severalPlots'),
    () => t('rentableUnits.wizard.variant.extraStorage'),
  ],
  lease: [
    () => t('rentableUnits.wizard.variant.separatePlots'),
    () => t('rentableUnits.wizard.variant.parcels'),
  ],
};

const guides = {
  unit: () => t('rentableUnits.wizard.guide.unit'),
  house: () => t('rentableUnits.wizard.guide.house'),
  buildings: () => t('rentableUnits.wizard.guide.buildings'),
  lease: () => t('rentableUnits.wizard.guide.lease'),
};
</script>

<template>
  <p class="mb-4">{{ guides[scenario]() }}</p>
  <fieldset v-if="variants[scenario].length" class="mb-4 flex flex-wrap gap-4">
    <legend class="mb-2 font-semibold">{{ t('rentableUnits.wizard.variant.label') }}</legend>
    <label v-for="(label, index) in variants[scenario]" :key="index" class="flex items-center gap-2">
      <RadioButton v-model="variant" name="structure-preview" :value="index" />
      {{ label() }}
    </label>
  </fieldset>
  <div class="grid gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-1">
      <label for="wizard-plots">{{ t('rentableUnits.wizard.plots') }}</label>
      <InputNumber inputId="wizard-plots" :modelValue="example.plots" disabled fluid />
    </div>
    <div v-if="example.buildings" class="flex flex-col gap-1">
      <label for="wizard-buildings">{{ t('rentableUnits.wizard.buildings') }}</label>
      <InputNumber inputId="wizard-buildings" :modelValue="example.buildings" disabled fluid />
    </div>
    <div v-if="example.parcels" class="flex flex-col gap-1">
      <label for="wizard-parcels">{{ t('rentableUnits.wizard.parcels') }}</label>
      <InputNumber inputId="wizard-parcels" :modelValue="example.parcels" disabled fluid />
    </div>
    <template v-if="example.buildings || example.parcels">
      <p class="sm:col-span-2">{{ t('rentableUnits.wizard.outdoorGuide') }}</p>
      <div class="flex items-center gap-2 sm:col-span-2">
        <Checkbox
          inputId="wizard-outdoor"
          :modelValue="example.parking + example.gardens > 0"
          binary
          disabled
        />
        <label for="wizard-outdoor">{{ t('rentableUnits.wizard.outdoor') }}</label>
      </div>
      <div class="flex flex-col gap-1">
        <label for="wizard-parking">{{ t('rentableUnits.wizard.parking') }}</label>
        <InputNumber inputId="wizard-parking" :modelValue="example.parking" disabled fluid />
      </div>
      <div class="flex flex-col gap-1">
        <label for="wizard-gardens">{{ t('rentableUnits.wizard.gardens') }}</label>
        <InputNumber inputId="wizard-gardens" :modelValue="example.gardens" disabled fluid />
      </div>
    </template>
  </div>
  <p class="mt-4 text-sm text-muted-color">
    {{ t('rentableUnits.wizard.structureLimits') }}
  </p>
</template>
