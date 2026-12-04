import { describe, expect, it } from 'vitest';
import { placeAnchored } from './AnchoredPopover';

// `prefer` (the owner, 2026-11-30): a panel that would cover what its anchor acts on opens above when there is room.
describe('placeAnchored prefer', () => {
  const viewport = { width: 1000, height: 800 };
  const size = { width: 120, height: 120 };
  it('stays below by default when below has room', () => {
    expect(placeAnchored({ left: 400, top: 400, bottom: 432 }, size, viewport).side).toBe('below');
  });
  it('opens above when preferred and above has room', () => {
    expect(
      placeAnchored(
        { left: 400, top: 400, bottom: 432 },
        size,
        viewport,
        undefined,
        'start',
        'above',
      ).side,
    ).toBe('above');
  });
  it('falls below when preferred above but there is no room there', () => {
    expect(
      placeAnchored({ left: 400, top: 40, bottom: 72 }, size, viewport, undefined, 'start', 'above')
        .side,
    ).toBe('below');
  });
});
