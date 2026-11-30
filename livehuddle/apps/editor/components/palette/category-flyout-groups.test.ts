import { describe, expect, it } from 'vitest';
import {
  barLabel,
  flyoutCardColumns,
  flyoutColumns,
  flyoutGroups,
  flyoutLayout,
  SHORT_CARD_LIST,
} from './category-flyout-groups';
import { paletteCategories } from './palette-layouts';
import type { PaletteTileDef } from './palette-tile-defs';

// The category flyout's arrangement (docs/specs/007-editor/toolbar-layout.md "The category bar").

const tiles = (id: string): PaletteTileDef[] =>
  paletteCategories().find((c) => c.id === id)?.tiles ?? [];

const tile = (id: string, dividerAfter = false): PaletteTileDef => ({
  id,
  label: id,
  description: '',
  icon: null,
  section: 'tools',
  action: { type: 'image' },
  ...(dividerAfter ? { dividerAfter } : {}),
});

describe('the category bar', () => {
  it('names every category in one word', () => {
    expect(barLabel('write', 'Write & Build')).toBe('Write');
    expect(barLabel('popular', 'Popular')).toBe('Popular');
  });
});

describe('a flyout’s layout', () => {
  it('draws pictures where the glyph is the answer, cards otherwise', () => {
    expect(flyoutLayout('popular')).toBe('grid');
    expect(flyoutLayout('build')).toBe('cards');
    expect(flyoutColumns('popular')).toBe(4);
    expect(flyoutColumns('anything-else')).toBe(5);
  });

  it('gives a short card list one column, so a small category is a small flyout', () => {
    expect(flyoutCardColumns(2)).toBe(1);
    expect(flyoutCardColumns(SHORT_CARD_LIST)).toBe(1);
    expect(flyoutCardColumns(SHORT_CARD_LIST + 1)).toBe(2);
  });
});

describe('a flyout’s groups', () => {
  it('shows Bar, Venues and Fun as one block, unheaded', () => {
    for (const id of ['collab-bar', 'collab-venues', 'collab-fun']) {
      const groups = flyoutGroups(id, tiles(id));
      expect(groups, id).toHaveLength(1);
      expect(groups[0]!.title, id).toBeNull();
    }
  });

  // docs/specs/010-palette/palette-top-level-categories.md "Rooms opens on Build".
  it('opens Rooms on its Build group (Room, Room Builder, Wall, Corridor, Door, Window), then Floor', () => {
    const groups = flyoutGroups('collab-rooms', tiles('collab-rooms'));
    expect(groups.map((g) => g.title)).toEqual(['Build', 'Floor']);
    expect(groups[0]!.tiles.map((t) => t.id)).toEqual([
      'tools:room',
      'tools:room-builder',
      'tools:wall-line',
      'tools:corridor',
      'tools:wall-door',
      'tools:window',
    ]);
  });

  // docs/specs/010-palette/palette-top-level-categories.md "Groups in a flyout".
  it('splits Office into Desks, Pods, Equipment and Breakout', () => {
    const groups = flyoutGroups('collab-office', tiles('collab-office'));
    expect(groups.map((g) => [g.title, g.tiles.map((t) => t.id)])).toEqual([
      [
        'Desks',
        [
          'tools:chair',
          'tools:desk',
          'tools:hot-desk',
          'tools:standing-desk',
          'tools:reception-desk',
          'tools:meeting-table',
          'tools:long-table',
        ],
      ],
      ['Pods', ['tools:office-pod', 'tools:phone-booth', 'tools:nap-pod', 'tools:cubicle-divider']],
      [
        'Equipment',
        [
          'tools:printer',
          'tools:copier',
          'tools:lockers',
          'tools:coat-rack',
          'tools:umbrella-stand',
          'tools:bookshelf',
          'tools:plant',
          'tools:desk-lamp',
          'tools:focus-light',
        ],
      ],
      [
        'Breakout',
        ['tools:sofa', 'tools:water-cooler', 'tools:coffee-machine', 'tools:vending-machine'],
      ],
    ]);
  });

  // The owner (2026-11-30): Home "including sub sections for Lounge, Kitchen, Bathroom".
  it('splits Home into Lounge, Kitchen, Bathroom, Gym and Care', () => {
    const groups = flyoutGroups('collab-home', tiles('collab-home'));
    expect(groups.map((g) => [g.title, g.tiles.map((t) => t.id)])).toEqual([
      [
        'Lounge',
        [
          'tools:lounge-sofa',
          'tools:bean-bag',
          'tools:reading-nook',
          'tools:bed',
          'tools:fireplace',
          'tools:floor-lamp',
          'tools:table-lamp',
          'tools:fish-tank',
          'tools:pet-bed',
        ],
      ],
      [
        'Kitchen',
        [
          'tools:kitchen-counter',
          'tools:kitchen-sink',
          'tools:fridge',
          'tools:microwave',
          'tools:kettle',
        ],
      ],
      [
        'Bathroom',
        ['tools:restroom', 'tools:toilet-cubicle', 'tools:washbasin', 'tools:hand-dryer'],
      ],
      ['Gym', ['tools:treadmill', 'tools:weight-bench']],
      [
        'Care',
        [
          'tools:hospital-bed',
          'tools:bedside-cabinet',
          'tools:privacy-curtain',
          'tools:drip-stand',
          'tools:wheelchair',
        ],
      ],
    ]);
  });

  it('splits Garden into Plants, Paths, Lights, Furniture and Features, and Street into Transport and Parking', () => {
    const groups = flyoutGroups('collab-garden', tiles('collab-garden'));
    expect(groups.map((g) => [g.title, g.tiles.map((t) => t.id)])).toEqual([
      ['Plants', ['tools:outdoor-plant', 'tools:tree', 'tools:garden-bed', 'tools:grass']],
      ['Paths', ['tools:garden-path', 'tools:bridge', 'tools:garden-fence']],
      [
        'Lights',
        [
          'tools:street-lamp',
          'tools:lamppost',
          'tools:festoon-lights',
          'tools:bollard-light',
          'tools:lantern',
          'tools:garden-torch',
        ],
      ],
      [
        'Furniture',
        ['tools:bench', 'tools:picnic-table', 'tools:hammock', 'tools:garden-umbrella'],
      ],
      [
        'Features',
        ['tools:fountain', 'tools:pond', 'tools:river', 'tools:swimming-pool', 'tools:campfire'],
      ],
    ]);
    expect(flyoutGroups('collab-street', tiles('collab-street')).map((g) => g.title)).toEqual([
      'Transport',
      'Parking',
    ]);
  });

  // The owner (2026-11-30): "sub categorise the meet menu", "sub categorise the travel menu".
  it('splits Meet into Present, Boards, Walls and Time, and Travel into Arrive, Move and Find', () => {
    const titles = (id: string) => flyoutGroups(id, tiles(id)).map((g) => g.title);
    expect(titles('collab-meeting')).toEqual(['Present', 'Boards', 'Walls', 'Time']);
    expect(titles('collab-travel')).toEqual(['Arrive', 'Move', 'Find']);
  });

  it('shows one block, unheaded, when not every group has a name', () => {
    const groups = flyoutGroups('popular', tiles('popular'));
    expect(groups).toHaveLength(1);
    expect(groups[0]!.title).toBeNull();
    expect(groups[0]!.tiles).toHaveLength(tiles('popular').length);
    expect(flyoutGroups('x', [tile('a', true), tile('b')])).toEqual([
      {
        id: 'a',
        title: null,
        tiles: [expect.objectContaining({ id: 'a' }), expect.objectContaining({ id: 'b' })],
      },
    ]);
  });

  it('never splits Popular, and has nothing to show for no tiles', () => {
    expect(flyoutGroups('popular', tiles('popular'))).toHaveLength(1);
    expect(flyoutGroups('collab-meeting', [])).toEqual([]);
    // One group: no heading, whatever its first tile is called.
    expect(flyoutGroups('collab-meeting', [tile('tools:screen')])[0]!.title).toBeNull();
  });
});
