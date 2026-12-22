<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { usePrintFooterText } from '@/layouts/composables/usePrintFooterText';

const { t } = useI18n();
usePrintFooterText(() => t('footer.poweredBy'));
</script>

<template>
  <footer>
    <div class="layout-footer flex items-end">
      <div class="pb-2">
        <img src="@/assets/remsfal-logo.svg" alt="Logo" class="mr-2">
      </div>
      <div>
        {{ t('footer.poweredBy') }}
      </div>
    </div>
  </footer>
</template>
