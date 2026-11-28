import type { Page } from '@playwright/test';
import {
  expect,
  expectNoPageErrors,
  seedTab,
  startBlankDocument,
  test,
  paletteTile,
} from './fixtures';

// A line-art icon's weight, end to end (docs/specs/004-interface-design/iconography.md, "Canvas icons"): it draws
// the on-screen stroke of its weight, regular by default, and a stored weight across a reload. livehuddle has no Weight
// row to choose one (docs/specs/002-project-scope/not-in-livehuddle.md "Element looks, layers, opacity and rotation":
// what a Space already holds is kept as it is), so the bold icon is stored as an older file holds it.

const ICON = {
  id: 'ic',
  type: 'shape',
  shape: 'icon',
  iconId: 'server',
  x: 400,
  y: 260,
  width: 88,
  height: 88,
};

const glyphStroke = (page: Page, id = 'ic') =>
  page
    .locator(`[data-element-id="${id}"] svg[viewBox="0 0 24 24"]`)
    .first()
    .getAttribute('stroke-width');

test.describe('Icon weight', () => {
  test('draws regular by default and a stored bold weight, across a reload', async ({
    page,
    pageErrors,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await startBlankDocument(page);
    await seedTab(page, [ICON, { ...ICON, id: 'bold', x: 600, iconWeight: 'bold' }]);

    await expect.poll(() => glyphStroke(page)).toBe('1.25');
    await expect.poll(() => glyphStroke(page, 'bold')).toBe('2');

    // A fresh load draws the stored weights.
    await page.reload();
    await page.locator('[data-canvas-a11y-root]').waitFor();
    await expect.poll(() => glyphStroke(page)).toBe('1.25');
    await expect.poll(() => glyphStroke(page, 'bold')).toBe('2');

    expectNoPageErrors(pageErrors);
  });
});

test.describe('Chrome glyph weight', () => {
  test('draws the house weight in on-screen px, whatever CSS does to the size', async ({
    page,
    pageErrors,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await startBlankDocument(page);
    const glyph = (await paletteTile(page, 'Add Chair')).locator('svg.lvd-glyph').first();
    await expect(glyph).toHaveAttribute('stroke-width', '1.25');
    const child = glyph.locator('> *').first();
    await expect
      .poll(() => child.evaluate((el) => getComputedStyle(el).getPropertyValue('vector-effect')))
      .toBe('non-scaling-stroke');
    await expect
      .poll(() =>
        glyph.evaluate((el) => (el as SVGSVGElement).style.getPropertyValue('--glyph-ink-l')),
      )
      .not.toBe('');
    expectNoPageErrors(pageErrors);
  });
});
