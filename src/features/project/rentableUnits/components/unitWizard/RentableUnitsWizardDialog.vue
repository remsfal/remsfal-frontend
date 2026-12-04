<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import Step from 'primevue/step';
import StepList from 'primevue/steplist';
import StepPanel from 'primevue/steppanel';
import StepPanels from 'primevue/steppanels';
import Stepper from 'primevue/stepper';
import Step1ScenarioForm from './Step1ScenarioForm.vue';
import Step2StructureForm from './Step2StructureForm.vue';
import Step3AddressForm from './Step3AddressForm.vue';
import Step4FloorsForm from './Step4FloorsForm.vue';
import Step5Summary from './Step5Summary.vue';
import { examples, type Scenario } from './previewExamples';

const visible = defineModel<boolean>('visible', { required: true });
const { t } = useI18n();
const currentStep = shallowRef(1);
const scenario = shallowRef<Scenario>('buildings');
const variant = shallowRef(0);
const example = computed(() => examples[scenario.value][variant.value] ?? examples[scenario.value][0]!);

watch(scenario, () => { variant.value = 0; });

const steps = computed(() => [
  { title: () => t('rentableUnits.wizard.step.scenario'), component: Step1ScenarioForm },
  { title: () => t('rentableUnits.wizard.step.structure'), component: Step2StructureForm },
  { title: () => t('rentableUnits.wizard.step.addresses'), component: Step3AddressForm },
  { title: () => t('rentableUnits.wizard.step.floors'), component: Step4FloorsForm },
  { title: () => t('rentableUnits.wizard.step.summary'), component: Step5Summary },
].filter(({ component }) => component !== Step4FloorsForm || example.value.floors));
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="t('rentableUnits.wizard.title')"
    class="w-full max-w-4xl"
    @hide="currentStep = 1"
  >
    <p class="mb-4 text-sm text-muted-color">{{ t('rentableUnits.wizard.preview') }}</p>
    <Stepper v-model:value="currentStep" linear>
      <StepList class="overflow-x-auto">
        <Step v-for="({ title }, index) in steps" :key="index" :value="index + 1">
          {{ title() }}
        </Step>
      </StepList>
      <StepPanels>
        <StepPanel
          v-for="({ component }, index) in steps"
          :key="index"
          :value="index + 1"
        >
          <Step1ScenarioForm v-if="component === Step1ScenarioForm" v-model="scenario" />
          <Step2StructureForm
            v-else-if="component === Step2StructureForm"
            v-model:variant="variant"
            :scenario="scenario"
            :example="example"
          />
          <Step3AddressForm v-else-if="component === Step3AddressForm" :example="example" />
          <Step4FloorsForm
            v-else-if="component === Step4FloorsForm && example.floors"
            :floors="example.floors"
            :extraStorage="example.extraStorage ?? false"
          />
          <Step5Summary v-else-if="component === Step5Summary" :example="example" />
        </StepPanel>
      </StepPanels>
    </Stepper>
    <template #footer>
      <Button
        v-if="currentStep > 1"
        type="button"
        severity="secondary"
        icon="pi pi-arrow-left"
        :label="t('rentalAgreement.step2.backButton')"
        @click="currentStep--"
      />
      <Button
        v-if="currentStep < steps.length"
        type="button"
        icon="pi pi-arrow-right"
        iconPos="right"
        :label="t('rentableUnits.wizard.next')"
        @click="currentStep++"
      />
      <Button v-else type="button" :label="t('button.create')" disabled />
    </template>
  </Dialog>
</template>
