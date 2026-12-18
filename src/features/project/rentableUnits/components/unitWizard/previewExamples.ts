import type { ComposerTranslation } from 'vue-i18n';
import type { UnitType } from '@/features/common/rentableUnits';

export type Scenario = 'unit' | 'house' | 'buildings' | 'lease';

export interface PreviewExample {
  plots: number;
  buildings: number;
  parking: number;
  gardens: number;
  parcels?: number;
  unit?: 'APARTMENT' | 'COMMERCIAL';
  extraStorage?: boolean;
  floors?: {
    upper: number;
    apartments: number;
    commercial: number;
    cellars: boolean;
  };
}

export const examples: Record<Scenario, readonly PreviewExample[]> = {
  unit: [
    {
      plots: 1, buildings: 1, parking: 0, gardens: 0, unit: 'APARTMENT' 
    },
    {
      plots: 1, buildings: 1, parking: 0, gardens: 0, unit: 'COMMERCIAL' 
    },
  ],
  house: [{
    plots: 1, buildings: 1, parking: 0, gardens: 1 
  }],
  buildings: [
    {
      plots: 1, buildings: 1, parking: 2, gardens: 0,
      floors: {
        upper: 1, apartments: 2, commercial: 1, cellars: true 
      },
    },
    {
      plots: 1, buildings: 2, parking: 0, gardens: 0,
      floors: {
        upper: 1, apartments: 2, commercial: 0, cellars: false
      },
    },
    {
      plots: 2, buildings: 2, parking: 0, gardens: 0,
      floors: {
        upper: 1, apartments: 3, commercial: 0, cellars: false 
      },
    },
    {
      plots: 1, buildings: 1, parking: 1, gardens: 1, extraStorage: true,
      floors: {
        upper: 1, apartments: 4, commercial: 2, cellars: false 
      },
    },
  ],
  lease: [
    {
      plots: 2, buildings: 0, parking: 0, gardens: 0 
    },
    {
      plots: 1, buildings: 0, parking: 1, gardens: 0, parcels: 3 
    },
  ],
};

export function streetForPlot(t: ComposerTranslation, plot: number) {
  return plot === 0
    ? t('rentableUnits.wizard.example.street')
    : t('rentableUnits.wizard.example.secondStreet');
}

export function plotTitle(t: ComposerTranslation, example: PreviewExample, plot: number) {
  return example.plots > 1
    ? t('rentableUnits.wizard.example.numberedProperty', { number: plot + 1 })
    : t('rentableUnits.wizard.example.property', { street: streetForPlot(t, plot) });
}

export function plotLocation(t: ComposerTranslation, plot: number) {
  return t('rentableUnits.wizard.example.plotLocation', { number: plot + 1 });
}

interface PreviewNode {
  key: string;
  data: { type: UnitType; title: string; location?: string };
  children?: PreviewNode[];
}

function node(key: string, type: UnitType, title: string, location?: string): PreviewNode {
  return {
    key, data: {
      type, title, location 
    } 
  };
}

function numbered(count: number) {
  return Array.from({ length: count }, (_, index) => String(index + 1).padStart(2, '0'));
}

function floorPosition(
  t: ComposerTranslation, floor: string, index: number, count: number, unitLabel: string,
): string {
  const left = t('rentableUnits.wizard.example.positionLeft');
  const right = t('rentableUnits.wizard.example.positionRight');
  const middle = t('rentableUnits.wizard.example.positionMiddle');
  const positions = count === 2 ? [left, right] : [left, middle, right];
  const position = count === 2 || count === 3
    ? positions[index]
    : t('rentableUnits.wizard.example.numberedUnitPosition', { unit: unitLabel, number: index + 1 });
  return t('rentableUnits.wizard.example.floorPosition', { floor, position });
}

function buildRooms(t: ComposerTranslation, example: PreviewExample, key: string, letter: string): PreviewNode[] {
  const apartmentTitle = (number: string) => {
    const name = t('rentableUnits.wizard.example.apartment', { number });
    return example.plots * example.buildings > 1 ? `${letter}-${name}` : name;
  };

  if (example.unit === 'APARTMENT') return [node(`${key}-unit`, 'APARTMENT', apartmentTitle('01'))];
  if (example.unit === 'COMMERCIAL') {
    return [node(`${key}-unit`, 'COMMERCIAL', t('rentableUnits.wizard.example.commercial', { number: '01' }))];
  }

  const floors = example.floors;
  if (!floors) return [];

  const rooms: PreviewNode[] = [];
  const groundFloor = t('rentableUnits.wizard.example.groundFloor');
  for (const [index, number] of numbered(floors.commercial).entries()) {
    const title = t('rentableUnits.wizard.example.commercial', { number });
    const location = floors.commercial === 1
      ? groundFloor
      : floorPosition(t, groundFloor, index, floors.commercial, t('rentableUnits.wizard.example.commercialPosition'));
    rooms.push(node(`${key}-commercial-${number}`, 'COMMERCIAL', title, location));
  }

  const firstApartmentFloor = floors.commercial ? 1 : 0;
  const apartments = numbered((floors.upper + 1 - firstApartmentFloor) * floors.apartments);

  for (const [index, number] of apartments.entries()) {
    const floorNumber = firstApartmentFloor + Math.floor(index / floors.apartments);
    const floor = floorNumber === 0
      ? groundFloor
      : t('rentableUnits.wizard.example.upperFloor', { number: floorNumber });
    const location = floorPosition(t, floor, index % floors.apartments, floors.apartments, t('unitTypes.apartment'));
    rooms.push(node(`${key}-apartment-${number}`, 'APARTMENT', apartmentTitle(number), location));
  }

  if (floors.cellars) {
    for (const number of apartments) {
      const title = t('rentableUnits.wizard.example.cellar', { apartment: apartmentTitle(number) });
      rooms.push(node(`${key}-cellar-${number}`, 'STORAGE', title, t('rentableUnits.wizard.example.basement')));
    }
  }

  if (example.extraStorage) {
    rooms.push(
      node(`${key}-garage`, 'STORAGE', t('rentableUnits.wizard.example.garage'), groundFloor),
      node(`${key}-hobby-room`, 'STORAGE', t('rentableUnits.wizard.example.hobbyRoom'),
        t('rentableUnits.wizard.example.basement')),
    );
  }

  return rooms;
}

export function buildPreview(t: ComposerTranslation, example: PreviewExample): PreviewNode[] {
  return Array.from({ length: example.plots }, (_, plot) => {
    const key = `plot-${plot}`;
    const location = !example.buildings && !example.parcels ? plotLocation(t, plot) : undefined;
    const property = node(key, 'PROPERTY', plotTitle(t, example, plot), location);
    const buildings = Array.from({ length: example.buildings }, (_, index) => {
      const buildingKey = `${key}-building-${index}`;
      const letter = String.fromCharCode(65 + plot * example.buildings + index);
      const title = example.buildings > 1
        ? t('rentableUnits.wizard.example.house', { letter })
        : streetForPlot(t, plot);
      const building = node(buildingKey, 'BUILDING', title);
      const rooms = buildRooms(t, example, buildingKey, letter);
      return rooms.length ? { ...building, children: rooms } : building;
    });
    const sites = [
      ...numbered(example.parking).map(number =>
        node(`${key}-parking-${number}`, 'SITE', t('rentableUnits.wizard.example.parking', { number }))),
      ...numbered(example.gardens).map(number =>
        node(`${key}-garden-${number}`, 'SITE', t('rentableUnits.wizard.example.garden', { number }))),
      ...numbered(example.parcels ?? 0).map(number =>
        node(`${key}-parcel-${number}`, 'SITE', t('rentableUnits.wizard.example.parcel', { number }))),
    ];
    const children = [...buildings, ...sites];
    return children.length ? { ...property, children } : property;
  });
}

export function describePreview(rows: PreviewNode[]) {
  const totals = new Map<UnitType, number>();
  const expandedKeys: Record<string, boolean> = {};

  function visit(nodes: PreviewNode[]) {
    for (const { key, data, children } of nodes) {
      totals.set(data.type, (totals.get(data.type) ?? 0) + 1);
      if (children) {
        expandedKeys[key] = true;
        visit(children);
      }
    }
  }

  visit(rows);
  return { totals, expandedKeys };
}
