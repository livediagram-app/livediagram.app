// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { modelUi } from '@/lib/model-editor/model-ui';
import { MODEL_CATEGORIES, MODEL_TILES } from './model-catalogue';
import { modelView } from './model-view-test-utils';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
// Text tiles draw their letters from a font: here, a square for any text.
vi.mock('@/lib/model-editor/text-outline', () => ({
  DEFAULT_TEXT_FONT: 'sans',
  textPartOutline: async () => ({
    outline: {
      contours: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
      ],
      fill: 'nonzero',
    },
    aspect: 2,
  }),
}));

afterEach(() => modelUi.reset());

// docs/specs/032-model/model-pages.md "The 3D tools".
describe('the 3D palette', () => {
  it('has eleven categories, the ready-made things in a band of their own, each tile named, ids unique', () => {
    expect(MODEL_CATEGORIES.map((c) => c.label)).toEqual([
      'Basic',
      'Text',
      'Icons',
      'Holes',
      'Fixings',
      'Storage',
      'Home',
      'Making',
      'Pegboard',
      'Badges',
      'Play',
    ]);
    expect(MODEL_CATEGORIES.map((c) => c.group)).toEqual([0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1]);
    for (const c of MODEL_CATEGORIES.slice(5)) {
      expect(c.tiles!.length, c.label).toBeGreaterThan(0);
      // Home holds Desk, Table, Garden and Around the House; the rest are one list each.
      if (c.label === 'Home')
        expect([...new Set(c.tiles!.map((t) => t.section))]).toEqual([
          'Desk',
          'Table',
          'Garden',
          'Around the House',
        ]);
      else expect(c.tiles!.every((t) => !t.section)).toBe(true);
    }
    // Icons is a catalogue: its browse holds the icon library (ModelIconsBrowser).
    expect(MODEL_CATEGORIES.find((c) => c.label === 'Icons')!.tiles).toBeNull();
    const all = MODEL_CATEGORIES.flatMap((c) => c.tiles ?? []);
    expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
    for (const t of all) expect(t.label && t.description).toBeTruthy();
    // No tile repeats an icon: a star, a heart and a gear are in Icons.
    for (const id of ['symbol-star', 'symbol-heart', 'symbol-gear'])
      expect(all.some((t) => t.id === id)).toBe(false);
  });

  it('opens the image picker from Image, adding nothing until a picture is picked', async () => {
    const { view, box } = modelView([]);
    await MODEL_TILES.get('image')!.add(view);
    expect(modelUi.get().dialog).toBe('image');
    expect(box.model.parts).toEqual([]);
  });

  it('adds every tile, a piece of several as one group, selected', async () => {
    for (const t of MODEL_TILES.values()) {
      // Image opens the picker (below).
      if (t.id === 'image') continue;
      const { view, box } = modelView([]);
      await t.add(view);
      const made = box.model.parts;
      expect(made.length, t.id).toBeGreaterThan(0);
      if (made.length > 1) expect(new Set(made.map((p) => p.group)).size, t.id).toBe(1);
      expect([...modelUi.get().selection].sort(), t.id).toEqual(made.map((p) => p.id).sort());
    }
  });

  it('cuts with holes standing on the plate, and lands a dropped tile where it was dropped', async () => {
    const { view, box } = modelView([
      { id: 'a', shape: 'box', size: [20, 20, 10], at: [30, 0, 0], colour: '#3b82f6' },
    ]);
    await MODEL_TILES.get('screw-hole')!.add(view, [30, 0]);
    const holes = box.model.parts.filter((p) => p.hole);
    expect(holes).toHaveLength(2);
    expect(holes.every((p) => p.at[0] === 30 && p.at[1] === 0)).toBe(true);
    // Not lifted onto the box it cuts into.
    expect(Math.min(...holes.map((p) => p.at[2]))).toBe(0);
    await MODEL_TILES.get('shape-box')!.add(view, [30, 0]);
    // A solid lands on top of the box under it.
    expect(box.model.parts.at(-1)!.at[2]).toBe(10);
  });
});
