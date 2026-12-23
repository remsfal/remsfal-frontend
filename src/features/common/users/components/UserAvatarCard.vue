<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'openvue/button';
import FileUpload, { type FileUploadSelectEvent } from 'openvue/fileupload';
import Message from 'openvue/message';
import BaseCard from '@/components/BaseCard.vue';
import BaseDialog from '@/components/BaseDialog.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { useAppToast } from '@/composables/useAppToast';
import { useUserSessionStore } from '@/stores/UserSession';
import { userService } from '@/features/common/users/services/UserService';
import {AVATAR_ACCEPTED_TYPES,
  AVATAR_MAX_FILE_SIZE_MB,
  avatarUploadErrorFromStatus,
  validateAvatarFile,
  type AvatarFileError,} from '@/features/common/users/avatarFile';

const { t } = useI18n();
const appToast = useAppToast();
const sessionStore = useUserSessionStore();
const fileUploadKey = ref(0);
const selectedFile = ref<File | null>(null);
const previewUrl = ref<string | null>(null);
const showRemoveDialog = ref(false);
const fileError = ref<AvatarFileError | null>(null);
// Whether a photo is stored: known once it has loaded or failed (404 = no photo).
const hasPhoto = ref(false);
const saving = ref(false);

const acceptedTypes = AVATAR_ACCEPTED_TYPES.join(',');
const isDirty = computed(() => !!selectedFile.value);
const displayedUrl = computed(() => previewUrl.value ?? sessionStore.ownAvatarUrl(512));
// Shown next to the upload button whenever a picture is displayed.
const canRemove = computed(() => !!selectedFile.value || hasPhoto.value);

// Literal keys (not built from the error code), so the i18n linter can see they are used.
const errorText = computed(() => {
  switch (fileError.value) {
    case 'unsupportedType':
      return t('accountSettings.avatar.error.unsupportedType');
    case 'tooLarge':
      return t('accountSettings.avatar.error.tooLarge', { size: AVATAR_MAX_FILE_SIZE_MB });
    case 'invalidImage':
      return t('accountSettings.avatar.error.invalidImage');
    case 'uploadFailed':
      return t('accountSettings.avatar.error.uploadFailed');
    default:
      return '';
  }
});

function discardSelection() {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
  previewUrl.value = null;
  selectedFile.value = null;
  fileUploadKey.value++;
}

function onSelect(event: FileUploadSelectEvent) {
  const files = (Array.isArray(event.files) ? event.files : [event.files]) as File[];
  const file = files.at(-1);
  discardSelection();
  if (!file) return;
  fileError.value = validateAvatarFile(file);
  if (fileError.value) return;
  selectedFile.value = file;
  previewUrl.value = URL.createObjectURL(file);
}

// A new selection is simply discarded (back to the stored picture); the stored one needs confirmation.
function remove() {
  fileError.value = null;
  if (selectedFile.value) {
    discardSelection();
    return;
  }
  showRemoveDialog.value = true;
}

function onPhotoLoad() {
  if (!previewUrl.value) hasPhoto.value = true;
}

function onPhotoError() {
  if (!previewUrl.value) hasPhoto.value = false;
}

async function uploadSelected(file: File) {
  try {
    const user = await userService.uploadAvatar(file);
    sessionStore.setUser(user);
    discardSelection();
    sessionStore.markAvatarChanged();
    appToast.success(t('accountSettings.avatar.uploadSuccess'), { summary: t('success.saved') });
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    fileError.value = avatarUploadErrorFromStatus(status);
  }
}

async function confirmRemove() {
  showRemoveDialog.value = false;
  saving.value = true;
  try {
    await userService.deleteAvatar();
    hasPhoto.value = false;
    sessionStore.markAvatarChanged();
    appToast.success(t('accountSettings.avatar.removeSuccess'), { summary: t('success.saved') });
  } catch (error) {
    // The API client already shows the generic error toast.
    console.error('Error removing avatar:', error);
  } finally {
    saving.value = false;
  }
}

async function save() {
  if (!selectedFile.value || saving.value) return;
  saving.value = true;
  fileError.value = null;
  try {
    await uploadSelected(selectedFile.value);
  } finally {
    saving.value = false;
  }
}

onBeforeUnmount(discardSelection);
</script>

<template>
  <BaseCard>
    <template #title>
      {{ t('accountSettings.avatar.title') }}
    </template>
    <template #content>
      <div class="flex flex-col gap-4">
        <p class="text-muted-color">
          {{ t('accountSettings.avatar.visibilityHint') }}
        </p>

        <div class="flex items-center gap-4">
          <UserAvatar
            :name="sessionStore.displayName"
            :avatarUrl="displayedUrl"
            :size="96"
            @load="onPhotoLoad"
            @error="onPhotoError"
          />
          <div class="flex flex-col gap-2 min-w-0">
            <div class="flex flex-wrap gap-2">
              <FileUpload
                :key="fileUploadKey"
                mode="basic"
                auto
                customUpload
                :chooseLabel="t('accountSettings.avatar.uploadButton')"
                chooseIcon="pi pi-upload"
                :disabled="saving"
                :pt="{ input: { accept: acceptedTypes } }"
                :chooseButtonProps="{ 'aria-describedby': 'avatar-file-hint' }"
                data-testid="avatar-upload"
                @select="onSelect"
              />
              <Button
                v-if="canRemove"
                :label="t('accountSettings.avatar.removeButton')"
                icon="pi pi-trash"
                severity="danger"
                outlined
                :disabled="saving"
                data-testid="avatar-remove"
                @click="remove"
              />
            </div>
            <p id="avatar-file-hint" class="text-sm text-muted-color">
              {{ t('accountSettings.avatar.fileHint', { size: AVATAR_MAX_FILE_SIZE_MB }) }}
            </p>
          </div>
        </div>

        <Message
          v-if="errorText"
          severity="error"
          size="small"
          variant="simple"
          data-testid="avatar-error"
        >
          {{ errorText }}
        </Message>

        <div class="flex justify-end">
          <Button
            :disabled="!isDirty"
            :loading="saving"
            :label="t('button.save')"
            icon="pi pi-save"
            data-testid="avatar-save"
            @click="save"
          />
        </div>
      </div>
    </template>
  </BaseCard>

  <BaseDialog
    v-model:visible="showRemoveDialog"
    :header="t('accountSettings.avatar.confirmTitle')"
    data-testid="avatar-remove-dialog"
  >
    <p class="mb-4">
      {{ t('accountSettings.avatar.confirmMessage') }}
    </p>
    <template #footer>
      <Button
        :label="t('button.cancel')"
        severity="secondary"
        data-testid="avatar-remove-cancel"
        @click="showRemoveDialog = false"
      />
      <Button
        :label="t('accountSettings.avatar.confirmButton')"
        severity="danger"
        icon="pi pi-trash"
        data-testid="avatar-remove-confirm"
        @click="confirmRemove"
      />
    </template>
  </BaseDialog>
</template>
