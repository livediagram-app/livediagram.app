import type { Page } from '@playwright/test';
import {
  DRAWN_SCENE,
  dismissQuickTour,
  expect,
  expectNoPageErrors,
  pressPiece,
  seedTab,
  serverNewUrl,
  test,
} from './fixtures';

// docs/specs/008-canvas/canvas-performance.md "A still canvas does nothing": with a board open and a
// selection showing its toolbar, a still second asks
// for no animation frames. Counted, not timed, so it is deterministic. Dark mode; synthesised board.

const square = (i: number) => ({
  id: `sq-${i}`,
  type: 'shape',
  shape: 'desk',
  x: 200 + (i % 8) * 160,
  y: 160 + Math.floor(i / 8) * 140,
  width: 100,
  height: 80,
  fillColor: '#ffffff',
});
const note = (i: number) => ({
  id: `tx-${i}`,
  type: 'shape',
  shape: 'desk',
  x: 300 + (i % 8) * 160,
  y: 200 + Math.floor(i / 8) * 140,
  width: 60,
  height: 24,
  label: 'next',
});
const BOARD = [
  ...Array.from({ length: 32 }, (_, i) => square(i)),
  ...Array.from({ length: 24 }, (_, i) => note(i)),
];

async function openStill(page: Page, path: string) {
  // Counts every animation-frame request the page makes, from before the app loads.
  await page.addInitScript(() => {
    const w = window as unknown as { __frameRequests: number };
    w.__frameRequests = 0;
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => {
      w.__frameRequests += 1;
      return request(cb);
    };
  });
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  // On the server (serverNewUrl): seedTab writes the new board through the api.
  await page.goto(await serverNewUrl(page, path));
  await page.locator('[data-canvas-a11y-root]').waitFor({ timeout: 30_000 });
  await dismissQuickTour(page);
  await seedTab(page, BOARD);
  await page.keyboard.press('v');
  await pressPiece(page.locator('[data-element-id="sq-9"]').first());
  await expect(page.locator('[data-testid="selection-popover"]')).toBeVisible();
  // Let the selection settle: toolbars placed, transitions done.
  await page.waitForTimeout(1500);
}

const framesOverAStillSecond = async (page: Page) => {
  // The counter is live: loading the board and settling the selection asked for frames.
  expect(
    await page.evaluate(() => (window as unknown as { __frameRequests: number }).__frameRequests),
  ).toBeGreaterThan(0);
  const before = await page.evaluate(
    () => (window as unknown as { __frameRequests: number }).__frameRequests,
  );
  await page.waitForTimeout(1000);
  const after = await page.evaluate(
    () => (window as unknown as { __frameRequests: number }).__frameRequests,
  );
  return after - before;
};

test.describe('a still canvas', () => {
  // The scene drawn for real (docs/specs/003-system-architecture/e2e-smoke.md): its frame loop's sleep is what is counted.
  test.use({ storageState: DRAWN_SCENE });
  // Every board is a Workshop since Draw and Diagram mode went (docs/specs/007-editor/editor-modes.md), so one board
  // covers them all; the whiteboard's own case went with Draw mode.
  test('asks for no frames on a still board with a selection', async ({ page, pageErrors }) => {
    await openStill(page, '/new?blank=1');
    // The scene has drawn its first frame (shaders compiled, nothing failed) before the still second is counted.
    await expect(page.locator('[data-real-3d-canvas][data-real-3d-ready]')).toBeAttached();
    expect(await framesOverAStillSecond(page)).toBe(0);
    expectNoPageErrors(pageErrors);
  });
});
