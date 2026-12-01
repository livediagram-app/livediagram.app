import type { Page } from '@playwright/test';
import { DRAWN_SCENE, test, expect, expectNoPageErrors, openStartBlank, seedTab } from './fixtures';

// The click rules (docs/specs/008-canvas/canvas-and-palette.md "Selection" and "Marquee
// box-select"): only Shift adds to a selection; a plain click on a member selects it alone, on the
// only selected element deselects it; a drag still moves, and a double-click still edits. Unit tests
// cannot see the press, drag and release pipeline end to end, so this drives a real browser.

// The scene drawn for real (docs/specs/003-system-architecture/e2e-smoke.md): a press picks what it shows.
test.use({
  viewport: { width: 1800, height: 1000 },
  colorScheme: 'dark',
  ignoreHTTPSErrors: true,
  storageState: DRAWN_SCENE,
});

// Rugs: a piece that resizes, so a lone selection shows its eight grips (furniture is fixed size,
// docs/specs/009-elements/office-amenities.md), and one a press in the 3D Space picks by its floor
// (docs/specs/008-canvas/3d-view.md "Editing in 3D").
const box = (id: string, x: number) => ({
  id,
  type: 'shape',
  shape: 'rug',
  x,
  y: 300,
  width: 160,
  height: 100,
  label: id,
});

// What the selection chrome shows: a multi-selection's toolbar, and the resize grips' count.
async function selection(page: Page): Promise<{ multi: boolean; grips: number }> {
  return page.evaluate(() => ({
    multi: !!document.querySelector('[aria-label="Duplicate selected elements"]'),
    grips: document.querySelectorAll('[data-canvas-handle]').length,
  }));
}

async function point(page: Page, label: string): Promise<{ x: number; y: number }> {
  const r = (await page.locator(`[aria-label='Rug "${label}"']`).boundingBox())!;
  return { x: r.x + r.width * 0.4, y: r.y + r.height * 0.4 };
}

// Two clicks further apart than a double-click, so none pairs with the one before.
const settle = (page: Page) => page.waitForTimeout(600);

async function shiftClick(page: Page, p: { x: number; y: number }): Promise<void> {
  await page.keyboard.down('Shift');
  await page.mouse.click(p.x, p.y);
  await page.keyboard.up('Shift');
}

test.describe('selection clicks', () => {
  test('follow the click rules', async ({ page, pageErrors }) => {
    // A dozen presses with a settle between most, on the scene drawn in software: 22 to 31 s on a shared CI runner,
    // so the usual 30 s timed out about half its runs, at whichever press was under way (main as well as PRs).
    test.slow();
    await openStartBlank(page);
    await seedTab(page, [
      box('Alpha', 620),
      box('Beta', 860),
      box('Gamma', 1100),
      { ...box('Delta', 1340), shape: 'desk' },
    ]);
    const a = await point(page, 'Alpha');
    const b = await point(page, 'Beta');
    const c = await point(page, 'Gamma');

    await page.mouse.click(a.x, a.y);
    await settle(page);
    await shiftClick(page, b);
    await expect.poll(() => selection(page)).toMatchObject({ multi: true });

    // A plain click outside the multi-selection selects that element alone.
    await settle(page);
    await page.mouse.click(c.x, c.y);
    await expect.poll(() => selection(page)).toEqual({ multi: false, grips: 8 });

    // A plain click on a member selects it alone.
    await settle(page);
    await page.mouse.click(a.x, a.y);
    await settle(page);
    await shiftClick(page, b);
    await settle(page);
    await page.mouse.click(a.x, a.y);
    await expect.poll(() => selection(page)).toEqual({ multi: false, grips: 8 });

    // Clicking it again deselects it.
    await settle(page);
    await page.mouse.click(a.x, a.y);
    await expect.poll(() => selection(page)).toEqual({ multi: false, grips: 0 });

    // A press that drags a member still moves the whole selection.
    await settle(page);
    await page.mouse.click(a.x, a.y);
    await settle(page);
    await shiftClick(page, b);
    await settle(page);
    const before = await point(page, 'Beta');
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(a.x + 60, a.y + 40, { steps: 6 });
    await page.mouse.up();
    const after = await point(page, 'Beta');
    expect(Math.round(after.x - before.x)).toBeGreaterThan(40);
    await expect.poll(() => selection(page)).toMatchObject({ multi: true });

    // A double-click on the only selected element still edits it: a desk, whose name a double-click edits.
    await settle(page);
    const dr = (await page.locator(`[aria-label='Desk "Delta"']`).boundingBox())!;
    const d = { x: dr.x + dr.width / 2, y: dr.y + dr.height / 2 };
    await page.mouse.click(d.x, d.y);
    await settle(page);
    await page.mouse.dblclick(d.x, d.y);
    await expect(page.locator('[data-element-id] [contenteditable="true"]').first()).toBeFocused();

    expectNoPageErrors(pageErrors);
  });
});
