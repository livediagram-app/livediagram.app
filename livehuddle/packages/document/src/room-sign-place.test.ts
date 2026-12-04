// docs/specs/009-elements/office.md "The name": an Editor's Add Room Sign hangs a Room Sign on the room's own wall,
// flush on its inside face, naming that room; a custom room gets one on its nearest inside face too.
import { describe, expect, it } from 'vitest';
import {
  createShape,
  mountedFace,
  roomSignFor,
  roomSignsOf,
  roomsWithoutSign,
  type Element,
  type ShapeElement,
} from './index';
import { roomAsPreset, ROOM_PRESETS as PRESETS } from './room-preset-shapes';

const ROOM_PRESETS = Object.entries(PRESETS).map(([id, p]) => ({ ...p, id }));

const room = (id: string, x: number, y: number, label = ''): ShapeElement => ({
  ...createShape('room', x, y),
  id,
  label,
  roomDoor: 'none',
});

describe('roomSignFor', () => {
  it('hangs the sign flush on the inside of the room it is for, and it names that room', () => {
    const a = room('a', 0, 0, 'Kitchen');
    const b = room('b', 600, 0);
    const board: Element[] = [a, b];
    for (const r of [a, b]) {
      const sign = roomSignFor(r, board);
      expect(sign.shape).toBe('room-sign');
      // On one of the room's own walls, on a face (not straddling a wall, not floating).
      const face = mountedFace(sign, [...board, sign]);
      expect(face).not.toBeNull();
      expect(roomSignsOf(r.id, [...board, sign]).map((s) => s.id)).toEqual([sign.id]);
      // Inside the room's box, at its back, a quarter along.
      expect(sign.x).toBeGreaterThanOrEqual(r.x);
      expect(sign.x + sign.width).toBeLessThanOrEqual(r.x + r.width);
      expect(sign.y).toBeLessThan(r.y + 60);
      expect(sign.x + sign.width / 2).toBeLessThan(r.x + r.width / 2);
    }
  });

  // QA 2026-11-28: Add Another Room Sign stacked the new sign exactly over the first.
  it('hangs another sign at the next free spot, never over one already up, all on the wall', () => {
    const r = { ...room('r', 0, 0), width: 960, height: 640 };
    let board: Element[] = [r];
    for (let i = 0; i < 3; i++) board = [...board, { ...roomSignFor(r, board), id: `s${i}` }];
    const signs = board.slice(1) as ShapeElement[];
    for (const [i, a] of signs.entries()) {
      expect(mountedFace(a, board), a.id).not.toBeNull();
      for (const b of signs.slice(i + 1)) {
        const overlap = a.x < b.x + b.width && a.x + a.width > b.x;
        expect(overlap, `${a.id} and ${b.id}`).toBe(false);
      }
    }
    expect(roomSignsOf('r', board)).toHaveLength(3);
  });

  it('finds an inside face for every room preset, a shaped one too', () => {
    for (const preset of ROOM_PRESETS) {
      const r = roomAsPreset(room('p', 100, 100), preset);
      const sign = roomSignFor(r, [r]);
      expect(mountedFace(sign, [r, sign]), preset.id).not.toBeNull();
      expect(roomSignsOf('p', [r, sign]), preset.id).toHaveLength(1);
    }
  });

  it('lists only the signs of the room asked about', () => {
    const a = room('a', 0, 0);
    const b = room('b', 700, 0);
    const sa = { ...roomSignFor(a, [a, b]), id: 'sa' };
    const sb = { ...roomSignFor(b, [a, b]), id: 'sb' };
    const board = [a, b, sa, sb];
    expect(roomSignsOf('a', board).map((s) => s.id)).toEqual(['sa']);
    expect(roomSignsOf('b', board).map((s) => s.id)).toEqual(['sb']);
    expect(roomSignsOf('a', [a, b])).toEqual([]);
  });
});

describe('new rooms arrive unnamed', () => {
  it('a placed Room and every preset have no name', () => {
    expect(createShape('room', 0, 0).label).toBe('');
    for (const preset of ROOM_PRESETS) expect(roomAsPreset(room('p', 0, 0), preset).label).toBe('');
  });
});

// docs/specs/009-elements/screen-and-room-sign.md "A sign on every room": the rooms Add Signs to Every Room fills.
describe('roomsWithoutSign', () => {
  it('lists the rooms no sign names, and none once each has one', () => {
    const a = room('a', 0, 0);
    const b = room('b', 700, 0);
    expect(roomsWithoutSign([a, b]).map((r) => r.id)).toEqual(['a', 'b']);
    const sa = { ...roomSignFor(a, [a, b]), id: 'sa' };
    expect(roomsWithoutSign([a, b, sa]).map((r) => r.id)).toEqual(['b']);
    const sb = { ...roomSignFor(b, [a, b, sa]), id: 'sb' };
    expect(roomsWithoutSign([a, b, sa, sb])).toEqual([]);
  });

  it('never counts a pod or a board with no rooms', () => {
    const pod = { ...createShape('office-pod', 0, 0), id: 'p' } as ShapeElement;
    expect(roomsWithoutSign([pod])).toEqual([]);
    expect(roomsWithoutSign([])).toEqual([]);
  });
});
