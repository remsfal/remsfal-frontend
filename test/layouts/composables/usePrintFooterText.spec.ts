import { describe, it, expect } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { mount } from '@vue/test-utils';
import { usePrintFooterText } from '@/layouts/composables/usePrintFooterText';

describe('usePrintFooterText', () => {
  const text = ref('© 2026 Firma "Beispiel"');
  const property = () => document.documentElement.style.getPropertyValue('--print-footer-text');
  const mountUsing = () =>
    mount(defineComponent({
      setup() {
        usePrintFooterText(() => text.value);
        return () => h('div');
      },
    }));

  it('sets the text as CSS string on the root element and follows changes', async () => {
    const wrapper = mountUsing();
    expect(property()).toBe('"© 2026 Firma \\"Beispiel\\""');

    text.value = '© 2027 Firma';
    await nextTick();
    expect(property()).toBe('"© 2027 Firma"');
    wrapper.unmount();
  });

  it('removes the text when unmounted', () => {
    mountUsing().unmount();
    expect(property()).toBe('');
  });
});
