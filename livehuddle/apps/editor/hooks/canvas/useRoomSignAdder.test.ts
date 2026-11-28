// docs/specs/009-elements/office.md "The name": Add Room Sign hangs one sign, with the id it is given, on the room's
// own wall; nothing for a piece that is not a room or a room that is gone.
import { describe, expect, it } from 'vitest';
import {
  createShape,
  mountedFace,
  roomSignsOf,
  roomsWithoutSign,
  type ShapeElement,
} from '@livehuddle/document';
import { withRoomSign, withSignsOnEveryRoom } from './useRoomSignAdder';

const room = { ...createShape('room', 0, 0), id: 'r', roomDoor: 'none' } as ShapeElement;

describe('withRoomSign', () => {
  it("adds one Room Sign with the given id on the room's wall, naming it", () => {
    const next = withRoomSign([room], 'r', 'sign-1')!;
    expect(next.signId).toBe('sign-1');
    expect(next.elements).toHaveLength(2);
    const sign = next.elements[1] as ShapeElement;
    expect(sign).toMatchObject({ id: 'sign-1', shape: 'room-sign' });
    expect(mountedFace(sign, next.elements)).not.toBeNull();
    expect(roomSignsOf('r', next.elements).map((s) => s.id)).toEqual(['sign-1']);
  });

  it('adds nothing for a missing room or a piece that is not a room', () => {
    const rug = { ...createShape('rug', 0, 0), id: 'g' } as ShapeElement;
    expect(withRoomSign([room], 'nope', 's')).toBeNull();
    expect(withRoomSign([room, rug], 'g', 's')).toBeNull();
  });
});

// docs/specs/009-elements/screen-and-room-sign.md "A sign on every room".
describe('withSignsOnEveryRoom', () => {
  const b = { ...room, id: 'b', x: 900 } as ShapeElement;
  it('hangs one sign on each room without one, each on its own wall, with the ids given', () => {
    const ids = new Map([
      ['r', 's-r'],
      ['b', 's-b'],
    ]);
    const next = withSignsOnEveryRoom([room, b], ids);
    expect(next).toHaveLength(4);
    expect(roomSignsOf('r', next).map((s) => s.id)).toEqual(['s-r']);
    expect(roomSignsOf('b', next).map((s) => s.id)).toEqual(['s-b']);
    for (const s of next.slice(2)) expect(mountedFace(s as ShapeElement, next)).not.toBeNull();
    expect(roomsWithoutSign(next)).toEqual([]);
  });

  it('skips a room that already has a sign, and adds nothing a second time', () => {
    const once = withSignsOnEveryRoom([room, b], new Map([['r', 's-r']]));
    const twice = withSignsOnEveryRoom(
      once,
      new Map([
        ['r', 'again'],
        ['b', 's-b'],
      ]),
    );
    expect(roomSignsOf('r', twice).map((s) => s.id)).toEqual(['s-r']);
    expect(roomSignsOf('b', twice).map((s) => s.id)).toEqual(['s-b']);
    expect(withSignsOnEveryRoom(twice, new Map([['b', 'x']]))).toEqual(twice);
  });
});
