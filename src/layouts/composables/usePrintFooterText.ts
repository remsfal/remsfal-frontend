import { onUnmounted, watchEffect } from 'vue';

/** CSS custom property, shown at the bottom right of every printed page (see _print.scss) */
export const PRINT_FOOTER_TEXT_PROPERTY = '--print-footer-text';

/**
 * Sets the text of the print footer. The footer is drawn by the browser in the page
 * margin of every printed page (CSS page-margin boxes), so its text is passed as a
 * custom property on the root element, as a CSS string.
 */
export function usePrintFooterText(text: () => string): void {
  const root = document.documentElement;
  watchEffect(() => root.style.setProperty(PRINT_FOOTER_TEXT_PROPERTY, JSON.stringify(text())));
  onUnmounted(() => root.style.removeProperty(PRINT_FOOTER_TEXT_PROPERTY));
}
