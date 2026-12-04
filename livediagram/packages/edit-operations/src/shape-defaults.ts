// A shape changed to another kind takes the new kind's text defaults where it still wears the old kind's
// (docs/specs/024-agents/blueprints/edit-operations.md "Operations", EO59). A lane turned into a boundary kept the
// lane's `lg` padding, which the boundary spends inside its 26 px title tab: "To do" set one letter a line, cut (b03).

import { coerceShapeKind, createShape, type Element } from '@livediagram/document';

const TEXT_DEFAULTS = ['textSize', 'textAlignX', 'textAlignY', 'padding'] as const;

export function withShapeDefaults(
  before: Element,
  next: Element,
  named: ReadonlySet<string>,
): Element {
  if (before.type !== 'shape' || next.type !== 'shape' || before.shape === next.shape) return next;
  const was = createShape(coerceShapeKind(before.shape), 0, 0) as Record<string, unknown>;
  const now = createShape(coerceShapeKind(next.shape), 0, 0) as Record<string, unknown>;
  const out = { ...next } as Record<string, unknown>;
  for (const key of TEXT_DEFAULTS) {
    if (named.has(key) || out[key] !== was[key]) continue;
    if (now[key] === undefined) delete out[key];
    else out[key] = now[key];
  }
  return out as Element;
}
