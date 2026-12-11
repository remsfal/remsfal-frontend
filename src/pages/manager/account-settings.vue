<route lang="yaml">
name: ManagerAccountSettings
meta:
  layout: manager
  requiresAuth: true
</route>

<script setup lang="ts">
import { AccountSettingsView } from '@/features/common/users';
import { IssueEmailSettingsCard } from '@/features/manager/emailSettings';
</script>

<template>
  <div class="flex flex-col gap-4">
    <IssueEmailSettingsCard />
    <AccountSettingsView />
  </div>
</template>