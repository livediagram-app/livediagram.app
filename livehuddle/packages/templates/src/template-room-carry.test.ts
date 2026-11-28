import { describe, expect, it } from 'vitest';
import {
  carriesContents,
  isLocked,
  mountedFace,
  mountsOnWall,
  withCarriedContents,
  type Element,
} from '@livehuddle/document';
import { buildTemplate } from './build-template';
import { templateFloors } from './template-floors';
import { TEMPLATES } from './templates';

// docs/specs/009-elements/office.md "A Room carries what is in it", checked on every template's every tab (the owner:
// after changing an element, check every template using it): each piece hung on a wall rides some room, corridor or
// pod, and no piece rides two that stand side by side (a moved room never takes its neighbour's things).
const TABS: [string, () => Element[]][] = TEMPLATES.flatMap(({ kind }) => [
  [kind, () => buildTemplate(kind, 0, 0)] as [string, () => Element[]],
  ...templateFloors(kind).map(
    (f) => [`${kind} ${f.name}`, () => f.build(0, 0)] as [string, () => Element[]],
  ),
]);

function riders(els: readonly Element[]) {
  const by = new Map<string, Set<string>>();
  const carriers = els.filter(carriesContents);
  const carriedBy = new Map<string, ReadonlySet<string>>();
  for (const c of carriers) {
    const { carried } = withCarriedContents(els, new Set([c.id]));
    carriedBy.set(c.id, carried);
    for (const id of carried) {
      if (!by.has(id)) by.set(id, new Set());
      by.get(id)!.add(c.id);
    }
  }
  return { by, carriedBy };
}

describe('every template: what a moved room carries', () => {
  it.each(TABS)('%s', (_name, build) => {
    const els = build();
    const { by, carriedBy } = riders(els);
    const problems: string[] = [];
    for (const el of els) {
      if (el.type !== 'shape' || isLocked(el)) continue;
      if (mountsOnWall(el.shape) && mountedFace(el, els) && !by.has(el.id))
        problems.push(`${el.shape} ${el.label ?? el.id} rides no room`);
      const owners = [...(by.get(el.id) ?? [])];
      // Two owners are fine only when one carries the other (a pod in a room).
      for (const a of owners)
        for (const b of owners)
          if (a < b && !carriedBy.get(a)!.has(b) && !carriedBy.get(b)!.has(a))
            problems.push(`${el.shape} ${el.label ?? el.id} rides two rooms side by side`);
    }
    expect(problems).toEqual([]);
  });
});
