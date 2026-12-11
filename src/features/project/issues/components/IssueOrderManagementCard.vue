<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import Tabs from 'openvue/tabs';
import TabList from 'openvue/tablist';
import Tab from 'openvue/tab';
import TabPanels from 'openvue/tabpanels';
import TabPanel from 'openvue/tabpanel';
import BaseCard from '@/components/BaseCard.vue';
import QuotationRequestTable from './QuotationRequestTable.vue';
import QuoteTable from './QuoteTable.vue';
import OrderTable from './OrderTable.vue';
import type { IssueAttachmentJson } from '@/features/project/issues/services/IssueService';

defineProps<{ projectId: string; issueId: string; attachments: IssueAttachmentJson[] }>();

const { t } = useI18n();
</script>

<template>
  <BaseCard>
    <template #title>
      {{ t('issueOrderManagement.card.title') }}
    </template>
    <template #content>
      <Tabs value="quotationRequests">
        <TabList>
          <Tab value="quotationRequests">
            {{ t('issueOrderManagement.tabs.quotationRequests') }}
          </Tab>
          <Tab value="quotations">
            {{ t('issueOrderManagement.tabs.quotations') }}
          </Tab>
          <Tab value="orders">
            {{ t('issueOrderManagement.tabs.orders') }}
          </Tab>
        </TabList>
        <TabPanels>
          <TabPanel value="quotationRequests">
            <QuotationRequestTable :projectId="projectId" :issueId="issueId" :attachments="attachments" />
          </TabPanel>
          <TabPanel value="quotations">
            <QuoteTable :issueId="issueId" />
          </TabPanel>
          <TabPanel value="orders">
            <OrderTable />
          </TabPanel>
        </TabPanels>
      </Tabs>
    </template>
  </BaseCard>
</template>
