import { describe, expect, it } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import { hasPieceSettings } from './piece-settings';

// docs/specs/008-canvas/canvas-and-palette.md "Selection popover": the toolbar's settings button shows on a piece with
// settings of its own beyond its facing.
describe('hasPieceSettings', () => {
  const of = (kind: string, id = kind) => ({ ...createShape(kind as never, 0, 0), id }) as Element;

  it('is true for a Room, a Screen, a Portal and a Window (its View)', () => {
    for (const kind of ['room', 'screen', 'portal', 'window'])
      expect(hasPieceSettings(of(kind), [])).toBe(true);
  });

  it('is false for a piece whose one setting is its facing, and for one with none', () => {
    expect(hasPieceSettings(of('sofa'), [])).toBe(false);
    expect(hasPieceSettings(of('plant'), [])).toBe(false);
  });

  it("is true for the tab's first Avatar Pad alone, the Receptionist's", () => {
    const first = of('avatar-pad', 'pad-1');
    const second = of('avatar-pad', 'pad-2');
    expect(hasPieceSettings(first, [first, second])).toBe(true);
    expect(hasPieceSettings(second, [first, second])).toBe(false);
  });
});
