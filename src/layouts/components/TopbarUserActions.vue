<script setup lang="ts">
import Button from 'primevue/button';
import UserAvatar from '@/components/UserAvatar.vue';
import { useTopbarUserActions } from '@/layouts/composables/useTopbarUserActions';

const {
  t,
  sessionStore,
  onAccountSettingsClick,
  logout,
  login,
} = useTopbarUserActions();
</script>

<template>
  <Button
    v-if="sessionStore.user != null"
    class="layout-topbar-action"
    @click="onAccountSettingsClick()"
  >
    <UserAvatar
      :name="sessionStore.displayName"
      :avatarUrl="sessionStore.ownAvatarUrl(64)"
      :size="28"
      decorative
    />
    <span>{{ sessionStore.user.email }}</span>
  </Button>
  <Button v-if="sessionStore.user != null" class="layout-topbar-action" @click="logout()">
    <i class="pi pi-sign-out" />
    <span>{{ t('toolbar.logout') }}</span>
  </Button>
  <Button
    v-if="sessionStore.user == null"
    class="layout-topbar-action"
    @click="login()"
  >
    <i class="pi pi-sign-in" />
    <span>{{ t('toolbar.login') }}</span>
  </Button>
</template>
