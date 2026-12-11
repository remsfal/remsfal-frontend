import { DOMWrapper, mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { describe, expect, it } from 'vitest';
import i18n from '@/i18n/i18n';
import RentableUnitsWizardDialog from '@/features/project/rentableUnits/components/unitWizard/RentableUnitsWizardDialog.vue';

async function openPreview() {
  const mounted = mount(RentableUnitsWizardDialog, {
    props: { visible: true },
    attachTo: document.body,
  });
  await nextTick();
  const wrapper = new DOMWrapper(document.body);
  const forward = () => wrapper.get('.p-dialog-footer button:last-child').trigger('click');
  return {
    wrapper, forward, unmount: () => mounted.unmount() 
  };
}

describe('RentableUnitsWizardDialog', () => {
  it.each([
    {
      scenario: 'unit', variant: 0, names: ['WE 01'], floors: false 
    },
    {
      scenario: 'unit', variant: 1, names: ['Gewerbe 01'], floors: false 
    },
    {
      scenario: 'house', names: ['Musterstraße 1', 'Garten 01'], floors: false 
    },
    {
      scenario: 'buildings', variant: 0, names: ['Keller WE 01', 'Stellplatz 02'], floors: true 
    },
    {
      scenario: 'buildings', variant: 1, names: ['Haus B', 'B-WE 01'], floors: true 
    },
    {
      scenario: 'buildings', variant: 2, names: ['Grundstück 2', 'D-WE 06', 'EG Mitte'], floors: true 
    },
    {
      scenario: 'buildings', variant: 3, names: ['Garage 01', 'Hobbyraum 01', 'Gewerbe 02', 'EG rechts', '1. OG Wohnung 4'],
      floors: true,
    },
    {
      scenario: 'lease', variant: 0, names: ['Grundstück 2', 'Flurstück 2'], floors: false 
    },
    {
      scenario: 'lease', variant: 1, names: ['Parzelle 03', 'Stellplatz 01'], floors: false 
    },
  ])('shows the $scenario example $variant and the applicable steps', async ({ scenario, variant, names, floors }) => {
    const { wrapper, forward, unmount } = await openPreview();
    try {
      await wrapper.get(`input[name="scenario-preview"][value="${scenario}"]`).setValue(true);
      await forward();

      if (variant !== undefined) {
        await wrapper.get(`input[name="structure-preview"][value="${variant}"]`).setValue(true);
      }

      expect(wrapper.get('input#wizard-plots').attributes('disabled')).toBeDefined();
      await forward();

      if (scenario === 'lease' && variant === 0) {
        expect(wrapper.get('input#wizard-plot-2-location').element).toHaveProperty('value', 'Flurstück 2');
      }

      await forward();
      expect(wrapper.find('#wizard-floors').exists()).toBe(floors);
      if (floors) await forward();

      const tree = wrapper.get('.p-treetable');
      for (const name of names) expect(tree.text()).toContain(name);
      if (scenario === 'buildings' && variant === 3) {
        const rows = tree.findAll('tbody tr');
        const garage = rows.find(row => row.text().includes('Garage 01'));
        const parking = rows.find(row => row.text().includes('Stellplatz 01'));
        expect(garage?.text()).toContain('Nebennutzungsraum');
        expect(garage?.attributes('aria-level')).toBe('3');
        expect(parking?.text()).toContain('Außenanlage');
        expect(parking?.attributes('aria-level')).toBe('2');
      }
      const create = wrapper.get('.p-dialog-footer button:last-child');
      expect(create.text()).toBe('Erstellen');
      expect(create.attributes('disabled')).toBeDefined();
    } finally {
      unmount();
    }
  });

  it('updates the open preview when the application language changes', async () => {
    const { wrapper, forward, unmount } = await openPreview();
    try {
      await forward();
      await forward();
      expect(wrapper.get('input#wizard-buildingAddress-street').element).toHaveProperty('value', 'Musterstraße 1');

      i18n.global.locale.value = 'en';
      await nextTick();
      expect(wrapper.text()).toContain('Create rentable units');
      expect(wrapper.get('input#wizard-buildingAddress-street').element).toHaveProperty('value', '1 Sample Street');

      await forward();
      await forward();
      expect(wrapper.get('.p-treetable').text()).toContain('Cellar Unit 01');

      i18n.global.locale.value = 'de';
      await nextTick();
      expect(wrapper.get('.p-treetable').text()).toContain('Keller WE 01');
    } finally {
      i18n.global.locale.value = 'de';
      unmount();
    }
  });
});
