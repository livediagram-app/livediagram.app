import { describe, expect, it } from 'vitest';
import { walkStickCorner } from './walk-stick-place';

// Where the walk stick stands (docs/specs/008-canvas/avatar-mode.md "Walking", blueprints/walk-stick.md; Work Tracker
// 1560 and 1561).
describe('walkStickCorner', () => {
  it('shows on a desktop while walking, just left of the view dial (Work Tracker 1560)', () => {
    expect(walkStickCorner({ phone: false, walking: true, avatarStripShown: true })).toEqual({
      stick: 'beside-dial',
      phoneTurnAndFit: false,
    });
  });

  it('takes a phone corner while walking, Turn and Fit stepping aside (Work Tracker 1561)', () => {
    expect(walkStickCorner({ phone: true, walking: true, avatarStripShown: true })).toEqual({
      stick: 'corner',
      phoneTurnAndFit: false,
    });
  });

  it('is gone while editing, a phone keeping Turn and Fit', () => {
    expect(walkStickCorner({ phone: true, walking: false, avatarStripShown: false })).toEqual({
      stick: null,
      phoneTurnAndFit: true,
    });
    expect(walkStickCorner({ phone: false, walking: false, avatarStripShown: false })).toEqual({
      stick: null,
      phoneTurnAndFit: false,
    });
  });

  it('is gone without the avatar palette (an embed, Start a Space), Turn and Fit still away on a phone', () => {
    expect(walkStickCorner({ phone: true, walking: true, avatarStripShown: false })).toEqual({
      stick: null,
      phoneTurnAndFit: false,
    });
    expect(
      walkStickCorner({ phone: false, walking: true, avatarStripShown: false }).stick,
    ).toBeNull();
  });
});
