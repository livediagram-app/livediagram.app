import { describe, expect, it } from 'vitest';
import {
  EMBED_MENU_MAX_WIDTH,
  EMBED_MENU_MIN_HEIGHT,
  EMBED_MENU_MIN_WIDTH,
  centredScrollTop,
  embedMenuFit,
  nearestScrollTop,
} from './embed-tab-menu-fit';

// The embed's tab menu fits its frame (docs/specs/013-workspace/embeds.md "What renders", Work Tracker 1600).
describe('embedMenuFit', () => {
  it('is as tall as the room above the switcher, less the gap and the edge', () => {
    expect(embedMenuFit(600, 120, 1200).maxHeight).toBe(588);
  });

  it('keeps one row in a frame too short for more', () => {
    expect(embedMenuFit(20, 120, 1200).maxHeight).toBe(EMBED_MENU_MIN_HEIGHT);
  });

  it('grows to its widest in a wide frame', () => {
    const fit = embedMenuFit(600, 120, 1200);
    expect(fit).toMatchObject({ minWidth: EMBED_MENU_MIN_WIDTH, maxWidth: EMBED_MENU_MAX_WIDTH });
  });

  it('stays inside a narrow frame, even narrower than its usual width', () => {
    expect(embedMenuFit(600, 150, 300)).toMatchObject({ minWidth: 142, maxWidth: 142 });
    expect(embedMenuFit(600, 400, 300)).toMatchObject({ minWidth: 0, maxWidth: 0 });
  });
});

describe('centredScrollTop', () => {
  it('puts the row in the middle of the view', () => {
    expect(
      centredScrollTop({ top: 500, height: 28 }, { scrollTop: 0, height: 200, padding: 0 }),
    ).toBe(414);
  });

  it('never scrolls above the top', () => {
    expect(
      centredScrollTop({ top: 4, height: 28 }, { scrollTop: 0, height: 200, padding: 0 }),
    ).toBe(0);
  });
});

describe('nearestScrollTop', () => {
  const view = { scrollTop: 100, height: 200, padding: 4 };

  it('leaves a row already in view where it is', () => {
    expect(nearestScrollTop({ top: 150, height: 28 }, view)).toBe(100);
  });

  it('scrolls up to a row above the view', () => {
    expect(nearestScrollTop({ top: 60, height: 28 }, view)).toBe(56);
    expect(nearestScrollTop({ top: 2, height: 28 }, view)).toBe(0);
  });

  it('scrolls down just far enough for a row below the view', () => {
    expect(nearestScrollTop({ top: 400, height: 28 }, view)).toBe(232);
  });
});
