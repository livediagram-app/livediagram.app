import { SPACE_CATEGORY_GROUPS } from './space-category-groups';
import { describe, expect, it } from 'vitest';
import { PALETTE_CATEGORIES } from './palette-categories';
import {
  CATALOGUE_CATEGORIES,
  DIVIDE,
  MEETING_PALETTE,
  SEARCH_ONLY_TILE_IDS,
  paletteCategories,
  paletteCategoryOffered,
  paletteLandingCategory,
} from './palette-layouts';
import { tileById, tilesForCategory } from './palette-tile-defs';
import { SPACE_CATEGORIES } from './space-categories';

// The meeting palette (docs/specs/012-collaboration/workshop-mode.md "The palette"), livehuddle's one palette.
const ids = () => paletteCategories().map((c) => c.id);
const tileIds = (category: string) =>
  paletteCategories()
    .find((c) => c.id === category)!
    .tiles!.map((t) => t.id);
const allTiles = () => paletteCategories().flatMap((c) => (c.tiles ?? []).map((t) => t.id));

describe('palette layouts', () => {
  it('name only known categories, once each, and only known tiles', () => {
    const known = new Set(PALETTE_CATEGORIES.map((c) => c.id));
    for (const [mode, layout] of Object.entries({ meeting: MEETING_PALETTE })) {
      const seen = layout.categories.map((e) => e.id);
      expect(new Set(seen).size, mode).toBe(seen.length);
      for (const e of layout.categories) {
        expect(known.has(e.id), `${mode}: ${e.id}`).toBe(true);
        for (const t of e.tiles ?? [])
          if (t !== DIVIDE) expect(tileById(t), `${mode}: ${t}`).toBeDefined();
        if (CATALOGUE_CATEGORIES.has(e.id)) expect(e.tiles, `${mode}: ${e.id}`).toBeUndefined();
      }
      expect(seen, `${mode} lands on one of its own`).toContain(layout.landing);
    }
  });

  it('is Popular, then the Space categories, Travel last (no Write, no Icons, no Media; Stickers search-only)', () => {
    expect(ids()).toEqual([
      'popular',
      'collab-rooms',
      'collab-office',
      'collab-home',
      'collab-gym',
      'collab-bar',
      'collab-garden',
      'collab-venues',
      'collab-fun',
      'collab-meeting',
      'collab-travel',
    ]);
    expect(paletteLandingCategory()).toBe('popular');
  });

  it('lands on Popular: the pieces a meeting place is built from', () => {
    expect(tileIds('popular')).toEqual([
      'tools:room',
      'tools:meeting-table',
      'tools:chair',
      'tools:avatar-pad',
    ]);
  });

  // not-in-livehuddle.md "The Write category" and "Media": no Text, Sticky note, Image or Link card anywhere.
  it('offers no Write, no Media, and no text, note, image or link card tile anywhere', () => {
    expect(paletteCategoryOffered('write')).toBe(false);
    expect(paletteCategoryOffered('media')).toBe(false);
    for (const c of paletteCategories())
      for (const t of c.tiles ?? [])
        expect(
          ['tools:text', 'tools:sticky', 'tools:image', 'tools:link-card'],
          c.id,
        ).not.toContain(t.id);
  });

  // docs/specs/010-palette/palette-top-level-categories.md "The Space categories".
  it('splits the Space pieces into their categories', () => {
    expect(tileIds('collab-travel')).toEqual([
      'tools:door',
      'tools:avatar-pad',
      'tools:directory',
      'tools:signpost',
      'tools:elevator',
      'tools:stairs',
      'tools:mode-avatar',
    ]);
    // Rooms opens on Build (docs/specs/010-palette/palette-top-level-categories.md "Rooms opens on Build"): Room,
    // Room Builder, Corridor, Door and Window, a divider, then the Floor.
    expect(tileIds('collab-rooms')).toEqual([
      'tools:room',
      'tools:room-builder',
      'tools:corridor',
      'tools:wall-door',
      'tools:window',
      'tools:fence',
      'tools:rug',
    ]);
    const dividers = (id: string) =>
      paletteCategories()
        .find((c) => c.id === id)!
        .tiles!.filter((t) => t.dividerAfter)
        .map((t) => t.id);
    expect(dividers('collab-rooms')).toEqual(['tools:window']);
    // Office and Home list their named groups in order, a divider ending each but the last.
    for (const id of ['collab-office', 'collab-home']) {
      const groups = SPACE_CATEGORY_GROUPS[id]!;
      expect(tileIds(id), id).toEqual(groups.flatMap((g) => g.tiles));
      expect(dividers(id), id).toEqual(groups.slice(0, -1).map((g) => g.tiles.at(-1)));
    }
    expect(tileIds('collab-gym')).toEqual(['tools:treadmill', 'tools:weight-bench']);
    expect(tileIds('collab-bar')).toEqual([
      'tools:bar',
      'tools:bar-stool',
      'tools:drinks-cabinet',
      'tools:drinks-fridge',
      'tools:jukebox',
      'tools:karaoke-mic',
    ]);
    // The owner (2026-11-30): "Stage, Pillar, Column should move to a new category called Venues".
    expect(tileIds('collab-venues')).toEqual([
      'tools:stage',
      'tools:stage-curtains',
      'tools:podium',
      'tools:pillar',
      'tools:column',
    ]);
    expect(tileIds('collab-fun')).toEqual([
      'tools:ping-pong-table',
      'tools:pool-table',
      'tools:foosball-table',
      'tools:arcade-machine',
      'tools:dartboard',
      'tools:chess-table',
      'tools:balloons',
    ]);
    expect(tileIds('collab-garden')).toEqual([
      'tools:outdoor-plant',
      'tools:tree',
      'tools:garden-bed',
      'tools:grass',
      'tools:garden-path',
      'tools:road',
      'tools:bridge',
      'tools:garden-fence',
      'tools:street-lamp',
      'tools:lamppost',
      'tools:festoon-lights',
      'tools:bollard-light',
      'tools:lantern',
      'tools:garden-torch',
      'tools:bench',
      'tools:picnic-table',
      'tools:hammock',
      'tools:garden-umbrella',
      'tools:fountain',
      'tools:pond',
      'tools:river',
      'tools:swimming-pool',
      'tools:campfire',
      'tools:car-park',
      'tools:bike-rack',
      'tools:train-line',
      'tools:train-platform',
      'tools:bus-stop',
      'tools:food-truck',
    ]);
    expect(dividers('collab-garden')).toEqual([
      'tools:grass',
      'tools:garden-fence',
      'tools:garden-torch',
      'tools:garden-umbrella',
      'tools:campfire',
      'tools:bike-rack',
    ]);
    expect(tileIds('collab-meeting')).toEqual([
      'tools:screen',
      'tools:room-sign',
      'tools:notice-board',
      'tools:whiteboard',
      'tools:whiteboard-easel',
      'tools:world-clock',
      'tools:calendar-wall',
      'tools:plan-board',
      'tools:suggestion-box',
      'tools:photo-wall',
      'tools:poster',
      // docs/specs/009-elements/timer-and-stopwatch.md: placed in a room, not a cluster button.
      'tools:timer',
      'tools:stopwatch',
    ]);
  });

  it('files each Space piece in exactly one category, by its tileGroup', () => {
    for (const c of SPACE_CATEGORIES)
      for (const t of tilesForCategory(c.id)) expect(t.tileGroup, t.id).toBe(c.tileGroup);
    const pieces = SPACE_CATEGORIES.flatMap((c) => tilesForCategory(c.id).map((t) => t.id));
    expect(new Set(pieces).size).toBe(pieces.length);
    // The meeting layout's Space categories hold every piece once too, Rooms' Build group included.
    const offered = paletteCategories()
      .filter((c) => c.id.startsWith('collab-'))
      .flatMap((c) => (c.tiles ?? []).map((t) => t.id));
    // Bring Focus stays in the catalogue (a stored one finds its name) but no category offers it
    // (not-in-livehuddle.md "Bring Focus").
    expect(offered).not.toContain('tools:focus-button');
    expect([...offered].sort()).toEqual(pieces.filter((id) => id !== 'tools:focus-button').sort());
  });

  // docs/specs/010-palette/palette-top-level-categories.md "Stickers in search only".
  it('keeps Stickers off the strip but offered to Search', () => {
    expect(paletteCategories().map((c) => c.id)).not.toContain('stickers');
    expect(paletteCategoryOffered('stickers')).toBe(true);
  });

  it('leaves a Space category off until it holds a tile', () => {
    for (const c of SPACE_CATEGORIES)
      expect(paletteCategoryOffered(c.id), c.id).toBe(tilesForCategory(c.id).length > 0);
  });

  // docs/specs/009-elements/mode-button.md "Only Avatar": no Selection Mode category; the Avatar button is in Travel.
  it('keeps only the Avatar Selection Mode button, in Travel', () => {
    expect(paletteCategoryOffered('collab-mode')).toBe(false);
    expect(tileIds('collab-travel')).toContain('tools:mode-avatar');
    const modeButtons = allTiles().filter((id) => id.startsWith('tools:mode-'));
    expect([...new Set(modeButtons)]).toEqual(['tools:mode-avatar']);
  });

  // docs/specs/002-project-scope/not-in-livehuddle.md "What leaves": offered from nowhere.
  it('offers no diagram tool, no Collaborate element, no frame, no Reaction Pad and no Session button', () => {
    const offered = new Set(allTiles());
    for (const leaving of [
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'shapes:cylinder',
      'shapes:speech-bubble',
      'tools:arrow',
      'tools:line',
      'tools:pencil',
      'tools:highlighter',
      'tools:pointer-note',
      'tools:table',
      'tools:checklist',
      'tools:lane',
      'tools:timeline',
      'tools:session-timer',
      'tools:session-vote',
      'tools:session-poll',
      'tools:reveal',
      'collab:agenda',
      'collab:qa-board',
      'collab:temperature',
      'collab:idea-box',
      'tools:frame',
      'tools:reaction-confetti',
      'tools:mode-laser',
      'tools:mode-spotlight',
      'tools:mode-isometric',
    ])
      expect(offered.has(leaving), leaving).toBe(false);
    for (const gone of [
      'shapes',
      'my-shapes',
      'draw',
      'layout',
      'data',
      'collab-ask',
      'collab-tools',
      'collab-record',
      'collab-react',
      'collab-navigate',
      'frame',
    ])
      expect(paletteCategoryOffered(gone), gone).toBe(false);
    expect(SEARCH_ONLY_TILE_IDS).toEqual([]);
  });

  it('offers no Participate category: a Participant has no palette (share-roles.md "A Participant walks")', () => {
    expect(paletteCategoryOffered('participate')).toBe(false);
    expect(PALETTE_CATEGORIES.some((c) => c.id === 'participate')).toBe(false);
  });
});
