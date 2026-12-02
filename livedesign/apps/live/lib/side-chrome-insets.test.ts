// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { sideChromeInsets } from './side-chrome-insets';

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

  // docs/specs/008-canvas/quick-style-panel.md "It never moves the canvas": fit and framing leave the sidebar clear.
  it('keeps the Quick Style lane clear down the whole canvas beside Contents, the same for every frame', () => {
    const main = document.createElement('main');
    main.getBoundingClientRect = () => ({ ...canvas, width: 1200, height: 800 }) as DOMRect;
    const contents = document.createElement('aside');
    contents.setAttribute('data-contents-sidebar', '');
    contents.getBoundingClientRect = () => rect(0, 236);
    // The sidebar's place, marked as the lane while this person's Quick Style can show; empty, it has no height of
    // its own worth counting, yet the lane counts down the whole canvas.
    const quick = document.createElement('div');
    quick.setAttribute('data-quick-style-lane', '');
    // A real DOMRect, whose fields are getters.
    quick.getBoundingClientRect = () => new DOMRect(252, 130, 266, 0);
    document.body.append(contents, quick);
    expect(sideChromeInsets(main)).toEqual({ left: 518, right: 0 });
    contents.remove();
    expect(sideChromeInsets(main)).toEqual({ left: 518, right: 0 });
    // No lane (Quick Style off, a Viewer): nothing kept.
    quick.removeAttribute('data-quick-style-lane');
    expect(sideChromeInsets(main)).toEqual({ left: 0, right: 0 });
    quick.remove();
    expect(sideChromeInsets(main)).toEqual({ left: 0, right: 0 });
  });
});
