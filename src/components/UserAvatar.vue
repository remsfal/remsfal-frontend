<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import Avatar from 'primevue/avatar';
import { getInitials } from '@/helper/initialsHelper';

const props = withDefaults(defineProps<{
  name?: string | null;
  avatarUrl?: string | null;
  size?: number;
  /** Set when the name is rendered right next to the avatar: then it is hidden from screen readers. */
  decorative?: boolean;
}>(), {
  name: undefined,
  avatarUrl: undefined,
  size: 32,
  decorative: false,
});

const emit = defineEmits<{
  load: [];
  error: [];
}>();

const loaded = ref(false);
const failed = ref(false);

// A new URL (other person, replaced photo) gets a fresh attempt.
watch(() => props.avatarUrl, () => {
  loaded.value = false;
  failed.value = false;
});

const initials = computed(() => getInitials(props.name));
const showImage = computed(() => !!props.avatarUrl && !failed.value);
const accessibleName = computed(() => props.name?.trim() || undefined);
const labelledByInitials = computed(() => !props.decorative && !showImage.value && !!accessibleName.value);

const sizeStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  fontSize: `${Math.max(10, Math.round(props.size * 0.4))}px`,
}));

function onLoad() {
  loaded.value = true;
  emit('load');
}

function onError() {
  failed.value = true;
  emit('error');
}
</script>

<template>
  <Avatar
    shape="circle"
    class="user-avatar relative shrink-0 overflow-hidden bg-surface-200 dark:bg-surface-700 text-color font-semibold"
    :style="sizeStyle"
    :role="labelledByInitials ? 'img' : undefined"
    :aria-label="labelledByInitials ? accessibleName : undefined"
    :aria-hidden="decorative ? 'true' : undefined"
    data-testid="user-avatar"
  >
    <!-- Initials stay visible until the photo has loaded, so there is no empty circle meanwhile. -->
    <template v-if="!loaded">
      <span v-if="initials" aria-hidden="true" data-testid="user-avatar-initials">{{ initials }}</span>
      <i v-else class="pi pi-user" aria-hidden="true" data-testid="user-avatar-icon" />
    </template>
    <img
      v-if="showImage"
      :src="avatarUrl!"
      :alt="decorative ? '' : (accessibleName ?? '')"
      class="absolute inset-0 size-full object-cover"
      :class="{ invisible: !loaded }"
      data-testid="user-avatar-image"
      @load="onLoad"
      @error="onError"
    >
  </Avatar>
</template>
