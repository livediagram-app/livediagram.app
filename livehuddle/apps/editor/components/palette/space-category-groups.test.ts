import { describe, expect, it } from 'vitest';
import { tileById, tilesForCategory } from './palette-tile-defs';
import {
  groupedSpaceTiles,
  SPACE_CATEGORY_GROUPS,
  SPACE_GROUP_NAMES,
} from './space-category-groups';

// The named groups inside a Space category's flyout (docs/specs/010-palette/palette-top-level-categories.md "Groups
// in a flyout").

const ids = (categoryId: string) => tilesForCategory(categoryId).map((t) => t.id);

describe('the Space categories’ groups', () => {
  it('lists each piece once, and only its category’s own pieces', () => {
    for (const [categoryId, groups] of Object.entries(SPACE_CATEGORY_GROUPS)) {
      const listed = groups.flatMap((g) => g.tiles);
      expect(new Set(listed).size, categoryId).toBe(listed.length);
      for (const id of listed) {
        expect(tileById(id), `${categoryId}: ${id}`).toBeDefined();
        expect(ids(categoryId), `${categoryId}: ${id}`).toContain(id);
      }
    }
  });

  it('names each group in Title Case, by its first tile, with no name used twice in a category', () => {
    for (const groups of Object.values(SPACE_CATEGORY_GROUPS)) {
      expect(new Set(groups.map((g) => g.name)).size).toBe(groups.length);
      for (const g of groups) {
        expect(SPACE_GROUP_NAMES[g.tiles[0]!]).toBe(g.name);
        for (const word of g.name.split(' ').filter((w) => w !== 'and'))
          expect(word[0], g.name).toBe(word[0]!.toUpperCase());
      }
    }
  });

  it('lays the groups out with a divider between two, none after the last', () => {
    expect(groupedSpaceTiles('collab-home', ids('collab-home'), '|')).toEqual([
      'tools:lounge-sofa',
      'tools:bean-bag',
      'tools:reading-nook',
      'tools:bed',
      'tools:fireplace',
      'tools:floor-lamp',
      'tools:table-lamp',
      'tools:fish-tank',
      'tools:pet-bed',
      '|',
      'tools:kitchen-counter',
      'tools:kitchen-sink',
      'tools:fridge',
      'tools:microwave',
      'tools:kettle',
      '|',
      'tools:restroom',
      'tools:toilet-cubicle',
      'tools:washbasin',
      'tools:hand-dryer',
      '|',
      'tools:treadmill',
      'tools:weight-bench',
      '|',
      'tools:hospital-bed',
      'tools:bedside-cabinet',
      'tools:privacy-curtain',
      'tools:drip-stand',
      'tools:wheelchair',
    ]);
  });

  it('puts a piece no group lists in the last group, and skips a listed piece the category lacks', () => {
    // A new garden piece lands by its tileGroup alone; a garden without a pond still draws its groups.
    const own = [...ids('collab-garden').filter((id) => id !== 'tools:pond'), 'tools:sundial'];
    const tiles = groupedSpaceTiles('collab-garden', own, '|')!;
    expect(tiles).not.toContain('tools:pond');
    // The last group is the Features.
    expect(tiles.slice(-6)).toEqual([
      '|',
      'tools:fountain',
      'tools:river',
      'tools:swimming-pool',
      'tools:campfire',
      'tools:sundial',
    ]);
    expect(tiles).toContain('tools:fountain');
  });

  it('drops a group with none of its pieces, so no two dividers meet', () => {
    const pods = new Set([
      'tools:office-pod',
      'tools:phone-booth',
      'tools:nap-pod',
      'tools:cubicle-divider',
    ]);
    const own = ids('collab-office').filter((id) => !pods.has(id));
    const tiles = groupedSpaceTiles('collab-office', own, '|')!;
    expect(tiles.filter((id) => id === '|')).toHaveLength(2);
    expect(tiles.join(' ')).not.toContain('| |');
    expect(tiles[tiles.indexOf('tools:long-table') + 1]).toBe('|');
    expect(tiles[tiles.indexOf('tools:long-table') + 2]).toBe('tools:printer');
  });

  it('leaves a category with no groups to its catalogue order', () => {
    expect(groupedSpaceTiles('collab-bar', ids('collab-bar'), '|')).toBeNull();
  });
});
