import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import {
  dismissQuickTour,
  expect,
  expectNoPageErrors,
  startBlankDocument,
  test,
  seedTab,
  untilHydrated,
  pressPiece,
} from './fixtures';

// Menus by keyboard alone (docs/specs/004-interface-design/menus.md): a command menu is a `menu` of
// menu items with one tab stop, the arrows, typeahead, a submenu on Right / Left, and focus back
// where it was on Escape; a control menu is a named non-modal dialog that takes focus when the
// keyboard opened it. Dark mode, desktop. MENU_SHOTS=<dir> also writes the focus-state screenshots.

const SHOTS = process.env.MENU_SHOTS;
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  // Let entrance fades settle, so the shot shows the resting colours.
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

test.describe('menus by keyboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  test("an element's settings open from the keyboard, take focus and give it back", async ({
    page,
    pageErrors,
  }) => {
    // An editor's right-click, long press, the toolbar's Settings and the Menu key / Shift+F10 all open the element's
    // settings, a modal dialog named for it (canvas-and-palette.md "An element's settings open in a dialog"). A Rug
    // has some (its type, its size); a Chair has none and opens nothing.
    await startBlankDocument(page);
    await dismissQuickTour(page);
    await seedTab(page, [
      { id: 'rug', type: 'shape', shape: 'rug', x: 480, y: 300, width: 160, height: 120 },
    ]);
    const rug = page.locator('[data-element-id="rug"]').first();
    await pressPiece(rug);
    await expect(page.getByRole('status').filter({ hasText: 'Selected a Rug' })).toHaveCount(1);
    const settings = page.getByRole('dialog', { name: 'Rug' });

    // From the keyboard (Shift+F10 on the canvas, with the rug selected: the toolbar has no `…`,
    // docs/specs/004-interface-design/canvas-accessibility.md "Keyboard traversal") focus moves in, and Escape
    // brings it back.
    const canvas = page.locator('[data-canvas-a11y-root]');
    await canvas.focus();
    await page.keyboard.press('Shift+F10');
    await expect(settings).toBeVisible();
    await expect
      .poll(() => settings.evaluate((el) => el.contains(document.activeElement)))
      .toBe(true);
    await shot(page, 'after-element-settings-focus');
    // Arrows in the dialog never nudge the element; Delete never deletes it.
    const before = await rug.boundingBox();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Delete');
    await expect(rug).toHaveCount(1);
    expect(await rug.boundingBox()).toEqual(before);
    await page.keyboard.press('Escape');
    await expect(settings).toHaveCount(0);
    await expect(rug).toHaveCount(1);
    await expect(canvas).toBeFocused();

    // By pointer the same dialog opens. (The press lands on the rug, once the canvas has settled.)
    await page.waitForTimeout(400);
    await pressPiece(rug, { button: 'right' });
    await expect(settings).toBeVisible();
    // The element's own sections, its Type open first, then its Size (no Arrange, Rotation or Appearance in
    // livehuddle: docs/specs/002-project-scope/not-in-livehuddle.md "Element looks, layers, opacity and rotation").
    await expect(settings.getByRole('button', { name: 'Type', exact: true })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await expect(settings.getByRole('button', { name: 'Size', exact: true })).toBeVisible();
    await expect(settings.getByRole('button', { name: 'Arrange' })).toHaveCount(0);
    // Collapsed sections are inert: their sliders are not in the tree.
    await expect(settings.getByRole('slider')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(settings).toHaveCount(0);
    await expect(rug).toHaveCount(1);
    expectNoPageErrors(pageErrors);
  });

  test('the tab menu is a named dialog, the zoom presets a menu of one-of-a-set levels', async ({
    page,
    pageErrors,
  }) => {
    await startBlankDocument(page);
    await dismissQuickTour(page);

    const tabMenu = page.getByRole('button', { name: 'Tab menu' });
    await expect(tabMenu).toHaveAttribute('aria-haspopup', 'dialog');
    await tabMenu.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Tab menu' });
    await expect(dialog).toBeVisible();
    // The menu moves focus in over the next frames (useMenu), so this waits for it rather than checking once.
    await expect
      .poll(() => dialog.evaluate((el) => el.contains(document.activeElement)))
      .toBe(true);
    await shot(page, 'after-tab-menu-focus');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(tabMenu).toBeFocused();

    const zoom = page.getByRole('button', { name: 'Fit to screen' }).first();
    await zoom.focus();
    // Focus alone no longer opens it; Down Arrow does, on the current level.
    await expect(page.getByRole('menu', { name: 'Zoom level' })).toHaveCount(0);
    await page.keyboard.press('ArrowDown');
    const presets = page.getByRole('menu', { name: 'Zoom level' });
    await expect(presets).toBeVisible();
    await expect(presets.getByRole('menuitemradio', { name: '100%' })).toBeFocused();
    await expect(presets.getByRole('menuitemradio', { name: '100%' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.keyboard.press('End');
    await expect(presets.getByRole('menuitem', { name: 'Fit to screen' })).toBeFocused();
    await shot(page, 'after-zoom-menu-focus');
    await page.keyboard.press('Escape');
    await expect(presets).toHaveCount(0);
    await expect(zoom).toBeFocused();
    expectNoPageErrors(pageErrors);
  });

  // In an editor the logo is a plain link, with no site switcher: no chevron to reach, and hovering it opens no
  // card (liveworkspace/docs/specs/010-site/site-switcher.md "Where it shows").
  test('the editor logo opens no site switcher, on hover or from the keyboard', async ({
    page,
    pageErrors,
  }) => {
    await startBlankDocument(page);
    // No header bar (experiment): the logo has a card of its own beside the menu card (MenuCardLogo).
    const header = page.locator('[data-toolbar-menu]').locator('..');
    const logo = header.getByRole('link', { name: 'livehuddle' });
    await untilHydrated(logo);
    await logo.hover();
    await logo.focus();
    await expect(header.getByRole('button', { name: 'Switch site' })).toHaveCount(0);
    await expect(page.getByRole('menu', { name: 'liveworkspace sites' })).toHaveCount(0);
    expectNoPageErrors(pageErrors);
  });
});
