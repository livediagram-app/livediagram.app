// A page's title bar laid out for its room (page-chrome-layout.ts): it names its buttons while the page on screen holds
// them and the label, whatever Quick Style is doing (on a desktop a sidebar down the canvas's left, never beside the
// title bar: docs/specs/008-canvas/quick-style-panel.md "Where it sits").
import { describe, expect, it } from 'vitest';
import type { LaidOutPage } from '@livedesign/design';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import { pageChromeLayout } from './page-chrome-layout';
import { LABEL_MIN, titleBarFixedRoom } from './page-title-bar-room';

const named = titleBarFixedRoom(
  { edit: true, locked: false, logo: false, page: true, device: true },
  true,
);

const pageOf = (width: number) =>
  ({
    id: 'p',
    kind: 'wireframe',
    index: 0,
    rect: { x: 0, y: 0, width, height: 800 },
  }) as unknown as LaidOutPage;
const view = {
  pages: [pageOf(400)],
  edit: { contentCount: () => 1 },
} as unknown as PagesModeView;
const layoutOf = (width: number) =>
  pageChromeLayout(pageOf(width), {
    view,
    zoom: 1,
    bare: false,
    mobile: false,
    quickStylePhone: null,
  });

describe("a page's title bar", () => {
  it('names its buttons while the page holds them and the label', () => {
    expect(layoutOf(named + LABEL_MIN).labelled).toBe(true);
  });

  it('drops to its icons where the page cannot hold them named', () => {
    expect(layoutOf(named - 1).labelled).toBe(false);
  });

  it('leaves the label all the room its buttons do not take', () => {
    expect(layoutOf(named + 200).labelRoom).toBe(200);
  });
});
