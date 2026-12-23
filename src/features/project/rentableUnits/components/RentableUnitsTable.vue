<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Button from 'openvue/button';
import Column from 'openvue/column';
import TreeTable, { type TreeTableExpandedKeys, type TreeTableSelectionKeys } from 'openvue/treetable';
import type { TreeNode } from 'openvue/treenode';
import {toRentableUnitView,
  type RentalUnitNodeDataJson,
  type RentalUnitTreeNodeJson,} from '@/features/project/rentableUnits/services/PropertyService';
import type { components } from '@/services/api/platform-schema';
import { getUnitTypeLabel } from '@/features/common/rentableUnits';
import NewRentableUnitButton from './NewRentableUnitButton.vue';
import NewPropertyButton from './NewPropertyButton.vue';
import RentableUnitsWizardDialog from './unitWizard/RentableUnitsWizardDialog.vue';

const props = defineProps<{
  projectId: string;
  rentableUnitTree: RentalUnitTreeNodeJson[];
  expandedKeys: TreeTableExpandedKeys;
}>();

const emit = defineEmits<{
  'update:expandedKeys': [value: TreeTableExpandedKeys];
  expandAll: [];
  collapseAll: [];
  newUnit: [title: string];
}>();

const { t } = useI18n();
const router = useRouter();

const selectedKey = ref<TreeTableSelectionKeys>({});
const wizardVisible = ref(false);

function locationOrDescription(data: RentalUnitNodeDataJson): string | undefined {
  const { title, location, description } = data;
  if (location && !(location === title && description)) {
    return location;
  }
  return description;
}

function expandAll() {
  emit('expandAll');
}

function collapseAll() {
  emit('collapseAll');
}

function onNodeSelect(node: TreeNode) {
  const nodeData = node.data;
  if (!nodeData?.type) return;
  const view = toRentableUnitView(nodeData.type as components['schemas']['UnitType']);
  router.push({
    name: view as string,
    params: { projectId: props.projectId, unitId: node.key }
  } as Parameters<typeof router.push>[0]);
}

function onNewRentableUnit(title: string) {
  emit('newUnit', title);
}
</script>

<template>
  <TreeTable
    v-model:selectionKeys="selectedKey"
    :expandedKeys="props.expandedKeys"
    :value="props.rentableUnitTree"
    selectionMode="single"
    :metaKeySelection="false"
    scrollable
    pt:footer="gap-2 min-h-[46.5px] p-0!"
    @update:expandedKeys="emit('update:expandedKeys', $event)"
    @nodeSelect="onNodeSelect"
  >
    <template #header>
      <div class="flex justify-between flex-col sm:flex-row">
        <div>
          <Button
            icon="pi pi-plus"
            :label="t('rentableUnits.button.expandAll')"
            class="mr-2 mb-2"
            @click="expandAll()"
          />
          <Button
            icon="pi pi-minus"
            :label="t('rentableUnits.button.collapseAll')"
            class="mr-2 mb-2"
            @click="collapseAll()"
          />
        </div>
      </div>
    </template>
    <template #empty>
      <span class="text-muted-color">{{ t('rentableUnits.table.empty') }}</span>
    </template>
    <Column field="title" :header="t('rentableUnits.table.title')" expander>
      <template #body="{ node }">
        <div>{{ node.data.title }}</div>
      </template>
    </Column>

    <Column
      field="type"
      :header="t('rentableUnits.table.type')"
      headerClass="hidden md:table-cell"
      bodyClass="hidden md:table-cell"
    >
      <template #body="{ node }">
        <div>{{ getUnitTypeLabel(node.data.type, t) }}</div>
      </template>
    </Column>

    <Column
      field="description"
      :header="t('rentableUnits.table.description')"
      headerClass="hidden lg:table-cell"
      bodyClass="hidden lg:table-cell"
    >
      <template #body="{ node }">
        <div>{{ locationOrDescription(node.data) }}</div>
      </template>
    </Column>

    <Column
      field="space"
      :header="t('rentableUnits.table.area')"
      headerClass="hidden lg:table-cell"
      bodyClass="hidden lg:table-cell"
    >
      <template #body="{ node }">
        <div>{{ node.data.space != null ? node.data.space + ' m²' : '' }}</div>
      </template>
    </Column>

    <Column frozen alignFrozen="right" bodyClass="flex flex-wrap justify-end gap-2 min-h-[46.5px] p-0! items-center">
      <template #body="{ node }">
        <NewRentableUnitButton
          :projectId="props.projectId"
          :parentId="node.key"
          :type="node.data.type"
          @newUnit="onNewRentableUnit"
        />
      </template>
    </Column>
    <template #footer>
      <div class="flex flex-wrap justify-end items-center gap-2 min-h-[46.5px]">
        <Button
          type="button"
          severity="secondary"
          icon="pi pi-sparkles"
          :label="t('rentableUnits.wizard.button')"
          @click="wizardVisible = true"
        />
        <NewPropertyButton :projectId="props.projectId" @newUnit="onNewRentableUnit" />
      </div>
    </template>
  </TreeTable>
  <RentableUnitsWizardDialog v-model:visible="wizardVisible" />
</template>
