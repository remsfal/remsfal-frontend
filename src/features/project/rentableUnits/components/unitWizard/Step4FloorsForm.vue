<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import Checkbox from 'primevue/checkbox';
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';

import type { PreviewExample } from './previewExamples';

defineProps<{ floors: NonNullable<PreviewExample['floors']>; extraStorage: boolean }>();

const { t } = useI18n();
</script>

<template>
  <p class="mb-4">{{ t('rentableUnits.wizard.floorsGuide') }}</p>
  <div class="grid gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-1">
      <label for="wizard-floors">{{ t('rentableUnits.wizard.upperFloors') }}</label>
      <InputNumber inputId="wizard-floors" :modelValue="floors.upper"
                   showButtons disabled
                   fluid />
    </div>
    <div class="flex flex-col gap-1">
      <label for="wizard-apartments">{{ t('rentableUnits.wizard.apartments') }}</label>
      <InputNumber inputId="wizard-apartments" :modelValue="floors.apartments"
                   showButtons disabled
                   fluid />
    </div>
    <div class="flex flex-col gap-1 sm:col-span-2">
      <label for="wizard-commercial">{{ t('rentableUnits.wizard.commercial') }}</label>
      <InputNumber inputId="wizard-commercial" :modelValue="floors.commercial"
                   showButtons disabled
                   fluid />
    </div>
    <div class="flex items-center gap-2 sm:col-span-2">
      <Checkbox inputId="wizard-cellars" :modelValue="floors.cellars" binary disabled />
      <label for="wizard-cellars">{{ t('rentableUnits.wizard.cellars') }}</label>
    </div>
    <fieldset v-if="extraStorage" class="grid gap-3 sm:col-span-2 sm:grid-cols-2">
      <legend class="mb-2 font-semibold">{{ t('unitTypes.storage') }}</legend>
      <div class="flex flex-col gap-1">
        <label for="wizard-garage">{{ t('rentableUnits.wizard.example.garage') }}</label>
        <InputText id="wizard-garage" :modelValue="t('rentableUnits.wizard.example.groundFloor')" disabled fluid />
      </div>
      <div class="flex flex-col gap-1">
        <label for="wizard-hobby">{{ t('rentableUnits.wizard.example.hobbyRoom') }}</label>
        <InputText id="wizard-hobby" :modelValue="t('rentableUnits.wizard.example.basement')" disabled fluid />
      </div>
    </fieldset>
    <p class="sm:col-span-2">{{ t('rentableUnits.wizard.storageGuide') }}</p>
    <p class="text-sm text-muted-color sm:col-span-2">{{ t('rentableUnits.wizard.floorLimits') }}</p>
    <Message severity="info" class="sm:col-span-2">
      {{ t('rentableUnits.wizard.floorHint') }}
    </Message>
  </div>
</template>
