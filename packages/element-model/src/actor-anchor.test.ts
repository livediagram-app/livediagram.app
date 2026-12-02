import { describe, expect, it } from 'vitest';
import { anchorPosition } from './geometry';
import type { BoxedElement } from './element';

// docs/specs/008-canvas/canvas-and-palette.md "User": a connector leaving an actor downward starts below its name.
const actor = (fields: Partial<BoxedElement> = {}) =>
  ({
    id: 'u',
    type: 'shape',
    shape: 'actor',
    x: 0,
    y: 0,
    width: 90,
    height: 130,
    label: 'Users',
    textAlignY: 'bottom',
    ...fields,
  }) as BoxedElement;

describe('an actor anchor', () => {
  it('starts a line leaving downward at the foot of the box, under the name', () => {
    expect(anchorPosition(actor(), 's').y).toBe(130);
  });

  it('keeps the feet when the name is not under them, and every other side on the figure', () => {
    expect(anchorPosition(actor({ textAlignY: 'middle' }), 's').y).toBeLessThan(130);
    expect(anchorPosition(actor(), 'n').y).toBeGreaterThanOrEqual(0);
    expect(anchorPosition(actor(), 'e').y).toBeLessThan(130);
  });
});
