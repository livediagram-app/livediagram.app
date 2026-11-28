// docs/specs/009-elements/office.md "The name": Add Room Sign hangs one sign, with the id it is given, on the room's
// own wall; nothing for a piece that is not a room or a room that is gone.
import { describe, expect, it } from 'vitest';
import { createShape, mountedFace, roomSignsOf, type ShapeElement } from '@livehuddle/document';
import { withRoomSign } from './useRoomSignAdder';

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
