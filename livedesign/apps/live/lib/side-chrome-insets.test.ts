// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  clearOfQuickStyleLane,
  QUICK_STYLE_LANE_GAP,
  quickStyleLaneEdge,
  sideChromeInsets,
} from './side-chrome-insets';

// docs/specs/007-editor/pages-mode.md "Contents": the sidebar's width is kept clear on its side. The
// measures behind it are @liveworkspace/workbench/lib/contents-sidebar's, tested there.
const canvas = { left: 0, right: 1200, top: 60, bottom: 860 };
const rect = (left: number, right: number) =>
  ({ left, right, top: 130, bottom: 860, width: right - left, height: 730 }) as DOMRect;

describe('sideChromeInsets', () => {
  it('frames beside the resting sidebar, not the one mid-slide', () => {
    const main = document.createElement('main');
    main.getBoundingClientRect = () => ({ ...canvas, width: 1200, height: 800 }) as DOMRect;
    const panel = document.createElement('aside');
    panel.setAttribute('data-contents-sidebar', '');
    panel.style.translate = '640px';
    panel.getBoundingClientRect = () => rect(1604, 1840);
    document.body.append(panel);
    expect(sideChromeInsets(main)).toEqual({ left: 0, right: 236 });
    panel.remove();
    expect(sideChromeInsets(main)).toEqual({ left: 0, right: 0 });
  });

  // docs/specs/008-canvas/quick-style-panel.md "It never moves the canvas": the lane is not a side inset (a page
  // centres as ever); frames clear it by the least they must (clearOfQuickStyleLane).
  it("measures the Quick Style lane's edge apart from Contents, and only while it is the lane", () => {
    const main = document.createElement('main');
    main.getBoundingClientRect = () => new DOMRect(0, 60, 1200, 800);
    const contents = document.createElement('aside');
    contents.setAttribute('data-contents-sidebar', '');
    contents.getBoundingClientRect = () => rect(0, 236);
    const quick = document.createElement('div');
    quick.setAttribute('data-quick-style-lane', '');
    // A real DOMRect, whose fields are getters; empty, the lane still reaches its full width.
    quick.getBoundingClientRect = () => new DOMRect(252, 130, 266, 0);
    document.body.append(contents, quick);
    expect(sideChromeInsets(main)).toEqual({ left: 236, right: 0 });
    expect(quickStyleLaneEdge(main)).toBe(518);
    // No lane (Quick Style off, a Viewer).
    quick.removeAttribute('data-quick-style-lane');
    expect(quickStyleLaneEdge(main)).toBe(0);
    contents.remove();
    quick.remove();
  });
});

describe('clearOfQuickStyleLane', () => {
  // A 1000 px canvas; a box at canvas x 500 framed at zoom 1 with no offset starts at screen 500.
  const frame = { zoom: 1, offset: { x: 0, y: 7 } };
  it('leaves a frame already clear of the lane, or with no lane, as it is', () => {
    expect(clearOfQuickStyleLane(frame, 500, 1000, 0)).toBe(frame);
    expect(clearOfQuickStyleLane(frame, 500, 1000, 500 - QUICK_STYLE_LANE_GAP)).toBe(frame);
  });

  it('moves a frame right by just its reach into the lane and the gap, at any zoom', () => {
    // Lane to 518: the box must start at 530, 30 px right.
    expect(clearOfQuickStyleLane(frame, 500, 1000, 518)).toEqual({
      zoom: 1,
      offset: { x: 30, y: 7 },
    });
    // At zoom 0.5 a box at canvas x 0 starts at 500 + 0.5 * (-500) = 250; 280 px of screen is 560 canvas px.
    const half = { zoom: 0.5, offset: { x: 0, y: 0 } };
    expect(clearOfQuickStyleLane(half, 0, 1000, 518).offset.x).toBeCloseTo(560, 6);
  });
});
