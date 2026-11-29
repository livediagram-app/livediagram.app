import { describe, expect, it } from 'vitest';
import {
  createShape,
  createSticky,
  createText,
  type Element,
  type ShapeElement,
} from '@livehuddle/document';
import { roomier, TEMPLATE_ROOMY } from './template-roomy';
import { buildTemplate } from './build-template';
import { TEMPLATES } from './templates';

// docs/specs/007-editor/templates-by-mode.md "Room to move": rooms grow, furniture keeps its size and its groups,
// wall pieces stay on (or go back to) their walls.

const at = (
  kind: string,
  x: number,
  y: number,
  more: Partial<ShapeElement> = {},
): ShapeElement => ({ ...createShape(kind as ShapeElement['shape'], x, y), ...more });
const room = (x: number, y: number, width: number, height: number) =>
  at('room', x, y, { width, height });
const by = (els: Element[], kind: string) =>
  els.filter((e): e is ShapeElement => e.type === 'shape' && e.shape === kind);

describe('roomier', () => {
  it('keeps two rooms that share a wall sharing it', () => {
    const [a, b] = roomier([room(0, 0, 400, 300), room(390, 0, 400, 300)], 0, 0) as ShapeElement[];
    expect(b!.x).toBeCloseTo(a!.x + a!.width - 10, 6);
    const [t, u] = roomier([room(0, 0, 400, 300), room(0, 264, 400, 300)], 0, 0) as ShapeElement[];
    expect(u!.y).toBeCloseTo(t!.y + t!.height - 36, 6);
  });

  it('grows a room about the centre by its wall lines and keeps a piece its size', () => {
    const els = [room(0, 0, 400, 300), at('plant', 180, 140)];
    const [r, plant] = roomier(els, 0, 0) as ShapeElement[];
    // Its walls' lines (5 px in at the sides and the front, 31 px in at the back) grow, so rooms that shared a wall
    // still share it (templates-by-mode.md "Made for 3D").
    expect([r!.width, r!.height]).toEqual([
      (400 - 10) * TEMPLATE_ROOMY + 10,
      (300 - 36) * TEMPLATE_ROOMY + 36,
    ]);
    expect(plant!.width).toBe(els[1]!.type === 'shape' ? (els[1] as ShapeElement).width : 0);
  });

  it('moves a chair with the desk it stands at', () => {
    const desk = at('desk', 200, 150);
    const chair = at('chair', 200, 150 + desk.height + 4);
    const [, d, c] = roomier([room(0, 0, 600, 500), desk, chair], 0, 0) as ShapeElement[];
    expect(c!.x - d!.x).toBe(chair.x - desk.x);
    expect(c!.y - d!.y).toBe(chair.y - desk.y);
  });

  it('keeps a Poster hung on a side wall on that wall, never pushed onto the back wall by the corner', () => {
    // A Poster on the left wall's face a little down from the back corner: it keeps its distance from the left wall and
    // stays on it, where pushing hung pieces to the back wall would carry it across the corner (Batch 6 note 20).
    const poster = at('poster', 6, 150, { width: 8, height: 60 });
    const [r, p] = roomier([room(0, 0, 800, 600), poster], 0, 0) as ShapeElement[];
    expect(p!.x - r!.x).toBe(6);
    expect(p!.y - r!.y).toBeGreaterThan(100);
  });

  it('keeps a piece by a wall that far from it', () => {
    const plant = at('plant', 20, 200);
    const [r, p] = roomier([room(0, 0, 600, 500), plant], 0, 0) as ShapeElement[];
    expect(p!.x - r!.x).toBe(20);
  });

  it('pushes a bookshelf standing out in the floor back against its nearest wall', () => {
    const shelf = at('bookshelf', 200, 36 + 100);
    const [r, s] = roomier([room(0, 0, 800, 600), shelf], 0, 0) as ShapeElement[];
    expect(s!.y - (r!.y + 36)).toBeLessThanOrEqual(2);
  });

  it('leaves a plan with no rooms as drawn', () => {
    const els = [at('avatar-pad', 10, 10)];
    expect(roomier(els, 0, 0)).toBe(els);
  });

  it('moves the title over the plan apart from a board beside the room, so the room never grows under the board', () => {
    // The title's line reaches over the board's heading, near enough to have tied them together.
    const title = { ...createText(-400, -150), width: 1200, height: 30 };
    const heading = { ...createText(520, -104), width: 300, height: 32 };
    const note = { ...createSticky(520, -60), width: 146, height: 146 };
    const out = roomier([room(0, -100, 500, 300), title, heading, note], 0, 0);
    const [r, , h, n] = out as (Element & { x: number; y: number; width: number })[];
    expect(n!.x).toBeGreaterThan(r!.x + r!.width);
    expect(h!.x).toBe(n!.x);
    expect(out[1]).not.toEqual(title);
  });

  it('keeps a Room Sign by its Door', () => {
    const door = at('door', 250, 488);
    const sign = at('room-sign', 360, 520);
    const out = roomier([room(0, 0, 600, 500), door, sign], 0, 0) as ShapeElement[];
    expect(out[2]!.x - out[1]!.x).toBe(sign.x - door.x);
    expect(out[2]!.y - out[1]!.y).toBe(sign.y - door.y);
  });
});

describe('every Space opened out', () => {
  it('gives each room at least a quarter more floor than its pieces take', () => {
    for (const t of TEMPLATES) {
      const els = buildTemplate(t.kind, 0, 0);
      for (const r of by(els, 'room')) {
        const pieces = els.filter(
          (e): e is ShapeElement =>
            e.type === 'shape' &&
            !['room', 'door', 'window', 'rug', 'room-sign'].includes(e.shape) &&
            e.x >= r.x &&
            e.y >= r.y &&
            e.x + e.width <= r.x + r.width &&
            e.y + e.height <= r.y + r.height,
        );
        const fill = pieces.reduce((a, p) => a + p.width * p.height, 0) / (r.width * r.height);
        expect(fill, `${t.kind} ${r.label}`).toBeLessThan(0.4);
      }
    }
  });
});
