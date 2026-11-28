import { describe, expect, it } from 'vitest';
import { createShape, type Element, type ShapeElement } from '@livehuddle/document';
import { buildTemplate } from './build-template';
import { hangSignsInside, signProblem } from './template-room-signs';
import { templateFloors } from './template-floors';
import { TEMPLATES } from './templates';

// docs/specs/009-elements/screen-and-room-sign.md "Room Sign" ("It hangs inside"), checked on every template's every
// tab (the owner: after changing an element, check every template using it): a template's Room Sign hangs inside the
// room it names, on a wall that stays up in Edit (its back wall or a side wall), never on the front wall Edit cuts
// down, where it would be hidden with the wall, nor outside the room.
const TABS: [string, () => Element[]][] = TEMPLATES.flatMap(({ kind }) => [
  [kind, () => buildTemplate(kind, 0, 0)] as [string, () => Element[]],
  ...templateFloors(kind).map(
    (f) => [`${kind} ${f.name}`, () => f.build(0, 0)] as [string, () => Element[]],
  ),
]);

describe('every template: Room Signs hang inside, on a wall that stays up in Edit', () => {
  it.each(TABS)('%s', (_name, build) => {
    const els = build();
    const problems: string[] = [];
    for (const el of els) {
      if (el.type !== 'shape' || el.shape !== 'room-sign') continue;
      const problem = signProblem(el, els);
      if (problem) problems.push(`${el.id}: ${problem.why}`);
    }
    expect(problems).toEqual([]);
  });
});

describe('hangSignsInside', () => {
  const room: ShapeElement = {
    ...createShape('room', 0, 0),
    x: 0,
    y: 0,
    width: 480,
    height: 320,
    label: 'Den',
  };
  const sign = (x: number, y: number): ShapeElement => ({
    ...createShape('room-sign', 0, 0),
    x,
    y,
    width: 88,
    height: 47,
  });

  it('rehangs a sign outside the front wall on the side wall by the front corner', () => {
    const out = hangSignsInside([room, sign(300, 330)]);
    const moved = out[1] as ShapeElement;
    expect(moved.x).toBe(480 - 15 - 88);
    expect(moved.y).toBe(320 - 41 - 47);
    expect(signProblem(moved, out)).toBeNull();
  });

  it('rehangs a sign outside a side wall on that wall inside, by the front corner', () => {
    const out = hangSignsInside([room, sign(-98, 150)]);
    const moved = out[1] as ShapeElement;
    expect(moved).toMatchObject({ x: 15, y: 320 - 41 - 47 });
    expect(signProblem(moved, out)).toBeNull();
  });

  it('passes over a spot another piece holds, up the wall', () => {
    const clock: ShapeElement = {
      ...createShape('world-clock', 0, 0),
      x: 15,
      y: 210,
      width: 40,
      height: 40,
    };
    const out = hangSignsInside([room, clock, sign(-98, 150)]);
    const moved = out[2] as ShapeElement;
    expect(moved.x).toBe(15);
    expect(moved.y + 47).toBeLessThanOrEqual(210);
    expect(signProblem(moved, out)).toBeNull();
  });

  it('leaves a sign that hangs well, and returns the same array', () => {
    const els = [room, sign(15, 150)];
    expect(hangSignsInside(els)).toBe(els);
  });
});
