import { describe, expect, it } from 'vitest';
import {
  STICK_EDGE_PX,
  STICK_OUTSET_PX,
  STICK_ROW_GAP_PX,
  stickBottom,
  walkStickShown,
} from './walk-stick-place';

// Where the walk stick stands (docs/specs/008-canvas/avatar-mode.md "Walking", blueprints/walk-stick.md).
const rect = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});
const stick = { canvasBottom: 844, stickLeft: 16, stickRight: 144 };

describe('stickBottom', () => {
  it('stands at the corner when the row leaves it free (a tablet)', () => {
    const items = [rect(300, 784, 220, 44), rect(700, 760, 100, 68)];
    expect(stickBottom({ ...stick, items })).toBe(STICK_EDGE_PX);
    expect(stickBottom({ ...stick, items: [] })).toBe(STICK_EDGE_PX);
  });

  it('stands over the row where it reaches under the stick (a phone)', () => {
    const items = [rect(16, 784, 180, 44), rect(250, 784, 120, 44)];
    expect(stickBottom({ ...stick, items })).toBe(844 - 784 + STICK_ROW_GAP_PX + STICK_OUTSET_PX);
  });

  it('clears the highest item under it, a lifted dock included', () => {
    const items = [rect(100, 734, 200, 44), rect(250, 784, 120, 44)];
    expect(stickBottom({ ...stick, items })).toBe(844 - 734 + STICK_ROW_GAP_PX + STICK_OUTSET_PX);
  });

  it('counts an item just inside the gap, and skips an empty one or one clear to the left', () => {
    expect(stickBottom({ ...stick, items: [rect(158, 784, 50, 44)] })).toBe(76);
    expect(stickBottom({ ...stick, items: [rect(160, 784, 50, 44)] })).toBe(STICK_EDGE_PX);
    const empty = [rect(20, 700, 0, 44), rect(20, 700, 40, 0)];
    expect(stickBottom({ ...stick, items: empty })).toBe(STICK_EDGE_PX);
    expect(stickBottom({ ...stick, items: [rect(-60, 784, 50, 44)] })).toBe(STICK_EDGE_PX);
  });

  it('never sits lower than the edge', () => {
    expect(stickBottom({ ...stick, items: [rect(16, 850, 40, 30)] })).toBe(STICK_EDGE_PX);
  });
});

describe('walkStickShown', () => {
  it('shows on a coarse pointer while the avatar palette is up, only', () => {
    expect(walkStickShown({ coarse: true, avatarStripShown: true })).toBe(true);
    expect(walkStickShown({ coarse: false, avatarStripShown: true })).toBe(false);
    expect(walkStickShown({ coarse: true, avatarStripShown: false })).toBe(false);
  });
});
