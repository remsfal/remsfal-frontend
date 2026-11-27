import { mount, VueWrapper } from '@vue/test-utils';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Message from 'primevue/message';
import RentableUnitsKpiCards from '@/features/project/rentableUnits/components/RentableUnitsKpiCards.vue';
import RentableUnitsWizardDialog from '@/features/project/rentableUnits/components/unitWizard/RentableUnitsWizardDialog.vue';
import KpiCard from '@/components/KpiCard.vue';
import type { RentalUnitTreeNodeJson } from '@/features/project/rentableUnits/services/PropertyService';
import { useRentableUnitsStore } from '@/features/project/rentableUnits/stores/RentableUnitsStore';

describe('RentableUnitsKpiCards', () => {
  let wrapper: VueWrapper;

  beforeEach(() => {
    vi.clearAllMocks();
    useRentableUnitsStore().$reset();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  it('renders one KpiCard per unit type present in the tree, aggregating count and space', () => {
    useRentableUnitsStore().rentableUnitTree = [
      {
        key: 'property-1',
        data: {
          type: 'PROPERTY', title: 'Grundstück 1', space: 500
        },
        children: [
          {
            key: 'building-1',
            data: {
              type: 'BUILDING', title: 'Gebäude 1', space: 200
            },
            children: [
              {
                key: 'apartment-1',
                data: {
                  type: 'APARTMENT', title: 'Wohnung 1', space: 50
                },
                children: [],
              },
              {
                key: 'apartment-2',
                data: {
                  type: 'APARTMENT', title: 'Wohnung 2', space: 70
                },
                children: [],
              },
            ],
          },
        ],
      },
    ] as RentalUnitTreeNodeJson[];

    wrapper = mount(RentableUnitsKpiCards, { props: { projectId: '123' } });

    const cards = wrapper.findAllComponents(KpiCard);
    expect(cards).toHaveLength(3);

    expect(cards[0]!.props('title')).toBe('Grundstück');
    expect(cards[0]!.props('value')).toBe(1);
    expect(cards[0]!.props('subtext')).toBe('500 m²');

    expect(cards[1]!.props('title')).toBe('Gebäude');
    expect(cards[1]!.props('value')).toBe(1);
    expect(cards[1]!.props('subtext')).toBe('200 m²');

    expect(cards[2]!.props('title')).toBe('Wohnung');
    expect(cards[2]!.props('value')).toBe(2);
    expect(cards[2]!.props('subtext')).toBe('120 m²');
  });

  it('does not render a card for unit types with no units', () => {
    useRentableUnitsStore().rentableUnitTree = [
      {
        key: 'property-1',
        data: {
          type: 'PROPERTY', title: 'Grundstück 1', space: 500
        },
        children: [],
      },
    ] as RentalUnitTreeNodeJson[];

    wrapper = mount(RentableUnitsKpiCards, { props: { projectId: '123' } });

    const titles = wrapper.findAllComponents(KpiCard).map((card) => card.props('title'));
    expect(titles).toEqual(['Grundstück']);
  });

  it('ignores nodes without data/type and defaults missing space to 0', () => {
    useRentableUnitsStore().rentableUnitTree = [
      {
        key: 'property-1',
        data: {
          type: 'PROPERTY', title: 'Grundstück 1', space: 500
        },
        children: [
          // node without a `data` object at all: `type` is undefined, must not be counted
          { key: 'unknown-1', children: [] },
          // node with a type but no `space`: falls back to 0 instead of throwing
          {
            key: 'building-1', data: { type: 'BUILDING', title: 'Gebäude 1' }, children: []
          },
        ],
      },
    ] as RentalUnitTreeNodeJson[];

    wrapper = mount(RentableUnitsKpiCards, { props: { projectId: '123' } });

    const cards = wrapper.findAllComponents(KpiCard);
    expect(cards).toHaveLength(2);

    expect(cards[1]!.props('title')).toBe('Gebäude');
    expect(cards[1]!.props('value')).toBe(1);
    expect(cards[1]!.props('subtext')).toBe('0 m²');
  });

  it('opens the wizard from the empty-state message', async () => {
    wrapper = mount(RentableUnitsKpiCards, { props: { projectId: '123' } });

    expect(wrapper.findComponent(KpiCard).exists()).toBe(false);

    const message = wrapper.findComponent(Message);
    expect(message.exists()).toBe(true);
    expect(message.props('severity')).toBe('success');

    const wizard = wrapper.getComponent(RentableUnitsWizardDialog);
    expect(wizard.props('visible')).toBe(false);
    await message.get('button.underline').trigger('click');
    expect(wizard.props('visible')).toBe(true);
  });

  it('shows loading KpiCard placeholders while loading', () => {
    useRentableUnitsStore().isLoading = true;

    wrapper = mount(RentableUnitsKpiCards, { props: { projectId: '123' } });

    const cards = wrapper.findAllComponents(KpiCard);
    expect(cards).toHaveLength(6);
    expect(cards.every((card) => card.props('loading'))).toBe(true);
    expect(wrapper.findComponent({ name: 'Skeleton' }).exists()).toBe(true);
  });
});
