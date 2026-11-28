import { describe, expect, it } from 'vitest';
import { createShape, type Element, type ShapeElement } from './index';
import { carriesContents, withCarriedContents } from './room-carry';
import { withAttachedDoors } from './room-builder';

// docs/specs/009-elements/office.md "A Room carries what is in it".
// Placed by its top-left corner, whatever the kind's default box.
const at = (
  kind: string,
  x: number,
  y: number,
  more: Partial<ShapeElement> = {},
): ShapeElement => ({
  ...createShape(kind as ShapeElement['shape'], x, y),
  x,
  y,
  ...more,
});
const room = (
  x: number,
  y: number,
  width: number,
  height: number,
  more: Partial<ShapeElement> = {},
) => at('room', x, y, { width, height, roomDoor: 'none', ...more });
const carried = (els: Element[], ...ids: string[]) =>
  [...withCarriedContents(els, new Set(ids)).carried].sort();

describe('withCarriedContents', () => {
  it('carries what stands inside the floor, not what only overlaps its edge or stands outside', () => {
    const r = room(0, 0, 600, 400);
    const desk = at('desk', 200, 150, { width: 120, height: 60 });
    // Its left half over the floor, its centre (x 610) past the right wall's inside (x 595): it only overlaps the edge.
    const edge = at('plant', 580, 200, { width: 60, height: 60 });
    const outside = at('plant', 700, 200);
    const els = [r, desk, edge, outside];
    expect(carried(els, r.id)).toEqual([desk.id]);
    const out = withCarriedContents(els, new Set([r.id]));
    expect(out.ids.has(r.id) && out.ids.has(desk.id)).toBe(true);
  });

  it('leaves a locked piece where it is', () => {
    const r = room(0, 0, 600, 400);
    const locked = at('desk', 200, 150, { locked: true });
    expect(carried([r, locked], r.id)).toEqual([]);
  });

  it('hands back the same ids when nothing moves a carrier or nothing is carried', () => {
    const r = room(0, 0, 600, 400);
    const desk = at('desk', 900, 150);
    const ids = new Set([desk.id]);
    expect(withCarriedContents([r, desk], ids).ids).toBe(ids);
    const alone = new Set([r.id]);
    expect(withCarriedContents([r, desk], alone).ids).toBe(alone);
  });

  it('carries a piece hung on the outside of its wall, and a room sign over a corridor', () => {
    const r = room(0, 0, 600, 400);
    // A Room Sign on the front wall's outside face (the wall's line is y 395), over a corridor's floor.
    const corridor = at('corridor', 0, 400, { width: 600, height: 160 });
    const sign = at('room-sign', 250, 400, { width: 100, height: 30 });
    // A clock on the right wall's outside face (line x 595), on no floor.
    const clock = at('world-clock', 600, 150, {
      width: 40,
      height: 40,
      facing: 'e',
    } as Partial<ShapeElement>);
    const els = [r, corridor, sign, clock];
    expect(carried(els, r.id)).toEqual([sign.id, clock.id].sort());
    // The corridor carries neither: the sign is its room's.
    expect(carried(els, corridor.id)).not.toContain(sign.id);
  });

  it('gives a piece on a shared wall to the room whose floor holds it', () => {
    const a = room(0, 0, 400, 400);
    const b = room(390, 0, 400, 400);
    // A bookshelf inside b, its back on the shared wall.
    const shelf = at('bookshelf', 400, 150, {
      width: 30,
      height: 120,
      facing: 'e',
    } as Partial<ShapeElement>);
    const els = [a, b, shelf];
    expect(carried(els, b.id)).toEqual([shelf.id]);
    expect(carried(els, a.id)).toEqual([]);
  });

  it('gives a room sign on a shared wall to the room on its side', () => {
    const a = room(0, 0, 400, 400);
    const b = room(390, 0, 400, 400);
    const sign = at('room-sign', 400, 150, {
      width: 30,
      height: 80,
      facing: 'e',
    } as Partial<ShapeElement>);
    const els = [a, b, sign];
    expect(carried(els, b.id)).toEqual([sign.id]);
    expect(carried(els, a.id)).toEqual([]);
  });

  it('carries a pod inside a room and what stands in the pod, and a pod carries its own', () => {
    const r = room(0, 0, 800, 600);
    const pod = at('office-pod', 100, 100, { width: 200, height: 160 });
    const lamp = at('plant', 150, 150, { width: 40, height: 40 });
    const els = [r, pod, lamp];
    expect(carried(els, r.id)).toEqual([pod.id, lamp.id].sort());
    expect(carried(els, pod.id)).toEqual([lamp.id]);
    expect(carriesContents(pod) && carriesContents(r)).toBe(true);
    expect(carriesContents(lamp)).toBe(false);
  });

  it('follows a turned room: its floor turns with it', () => {
    // A long room turned a quarter: its floor runs up and down about its centre (300, 100).
    const r = room(0, 0, 600, 200, { rotation: 90 });
    const inTurned = at('plant', 280, -200, { width: 40, height: 40 });
    const inUnturned = at('plant', 500, 80, { width: 40, height: 40 });
    expect(carried([r, inTurned, inUnturned], r.id)).toEqual([inTurned.id]);
  });

  it('adds to the doors a room already carries', () => {
    const r = room(0, 0, 600, 400);
    const door = at('door', 252, 383);
    const desk = at('desk', 200, 150);
    const els = [r, door, desk];
    const doors = withAttachedDoors(els, new Set([r.id]));
    const out = withCarriedContents(els, doors);
    expect([...out.ids].sort()).toEqual([r.id, door.id, desk.id].sort());
    expect([...out.carried]).toEqual([desk.id]);
  });
});
