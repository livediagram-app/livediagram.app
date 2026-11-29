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

// "A template's sign faces the camera": the 3D view looks into a room from its front, so a sign on a side wall shows its
// name on end. Before 2026-11-28, 76 of the 83 signs on templates' first tabs hung on side walls; now only a room
// whose back wall has no free spot keeps one there (the Games Night Den's one).
describe('every template: Room Signs face the camera, on their back wall', () => {
  it('hangs all but at most two signs across every template tab on a back wall', () => {
    let side = 0;
    let all = 0;
    for (const [, build] of TABS) {
      const els = build();
      for (const el of els) {
        if (el.type !== 'shape' || el.shape !== 'room-sign') continue;
        all++;
        if (signProblem(el, els, false)) side++;
      }
    }
    expect(all).toBeGreaterThan(80);
    expect(side).toBeLessThanOrEqual(2);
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

  // A template's sign faces the camera (screen-and-room-sign.md "A template's sign faces the camera"): the back wall.
  it('rehangs a sign outside the front wall on the back wall, about where it stood along', () => {
    const out = hangSignsInside([room, sign(300, 330)]);
    const moved = out[1] as ShapeElement;
    expect(moved).toMatchObject({ x: 300, y: 4 });
    expect(signProblem(moved, out, false)).toBeNull();
  });

  it('moves a sign off a side wall, where its name reads on end, onto the back wall', () => {
    const side = sign(15, 150);
    expect(signProblem(side, [room, side], false)?.why).toBe(
      'on a side wall of Den, its name on end',
    );
    expect(signProblem(side, [room, side])).toBeNull();
    const out = hangSignsInside([room, side]);
    expect(out[1]).toMatchObject({ x: 15, y: 4 });
    expect(signProblem(out[1] as ShapeElement, out, false)).toBeNull();
  });

  it('passes over a spot another piece holds, along the back wall', () => {
    const clock: ShapeElement = {
      ...createShape('world-clock', 0, 0),
      x: 15,
      y: 4,
      width: 40,
      height: 40,
    };
    const out = hangSignsInside([room, clock, sign(-98, 150)]);
    const moved = out[2] as ShapeElement;
    expect(moved.y).toBe(4);
    expect(moved.x).toBeGreaterThanOrEqual(55);
    expect(signProblem(moved, out, false)).toBeNull();
  });

  it('keeps a side wall, by the front corner, when the back wall has no free spot', () => {
    const shelf = (x: number): ShapeElement => ({
      ...createShape('world-clock', 0, 0),
      x,
      y: 4,
      width: 40,
      height: 40,
    });
    const back = [15, 60, 105, 150, 195, 240, 285, 330, 375, 420].map(shelf);
    const out = hangSignsInside([room, ...back, sign(300, 330)]);
    const moved = out.at(-1) as ShapeElement;
    expect(moved).toMatchObject({ x: 480 - 15 - 88, y: 320 - 41 - 47 });
    expect(signProblem(moved, out)).toBeNull();
  });

  it('leaves a sign that hangs well on the back wall, and returns the same array', () => {
    const els = [room, sign(200, 4)];
    expect(hangSignsInside(els)).toBe(els);
  });
});
