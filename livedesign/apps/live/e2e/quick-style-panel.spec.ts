import type { Page } from '@playwright/test';
import type { StoredDesign, StoredTab } from './stored';
import {
  expect,
  expectNoPageErrors,
  test,
  openBlankPage,
  pageOwnerHeaders,
  pagePoint,
  paletteTile,
} from './fixtures';
import { quickBar, quickChoose, quickRow } from './quick-style-bar';

// The Quick Style bar and style memory, end to end (docs/specs/008-canvas/quick-style-panel.md). Unit
// tests prove the rules; only the editor proves a choice lands, is remembered
// for the next element the user draws, and is forgotten by Clear Styles.

const CANVAS = '[data-canvas-a11y-root]';
type El = Record<string, unknown> & { id: string; type: string; shape?: string };

async function openBoard(page: Page): Promise<void> {
  await page.emulateMedia({ colorScheme: 'dark' });
  // Its page chosen a Logo: elements are drawn only on a page (fixtures openBlankPage).
  await openBlankPage(page);
}

// The saved elements of the design's first tab, read through the api.
async function savedElements(page: Page): Promise<El[]> {
  const id = new URL(page.url()).pathname.split('/').filter(Boolean).pop()!;
  const headers = await pageOwnerHeaders(page, {}, id);
  return page.evaluate(
    async ({ id, headers }) => {
      const liveDoc = (await (
        await fetch(`/api/designs/${id}`, { headers })
      ).json()) as StoredDesign;
      const tabId = liveDoc.design?.tabs?.[0]?.id;
      if (!tabId) return [];
      const got = (await (
        await fetch(`/api/designs/${id}/tabs/${tabId}`, { headers })
      ).json()) as StoredTab<El>;
      return got.tab?.elements ?? [];
    },
    { id, headers },
  );
}

// Autosave is debounced: wait until the saved tab satisfies `ok`.
async function saved(page: Page, ok: (els: El[]) => boolean): Promise<El[]> {
  let last: El[] = [];
  await expect(async () => {
    last = await savedElements(page);
    expect(ok(last)).toBe(true);
  }).toPass({ timeout: 15_000 });
  return last;
}

// Points are fractions of the page's width and height (pagePoint).
type At = readonly [number, number];

// Escape clears the selection, so a letter picks a tool rather than typing into the selected shape. Focus left on a
// sidebar choice goes back to the page first, so the canvas hears the keys.
async function clearSelection(page: Page) {
  await page.evaluate(() => {
    const at = document.activeElement;
    if (at instanceof HTMLElement && at.closest('[data-quick-style-sidebar]')) at.blur();
  });
  await page.keyboard.press('Escape');
}

async function drawShape(page: Page, key: 'o' | 'r', [fx, fy]: At) {
  const at = await pagePoint(page, fx, fy);
  await clearSelection(page);
  await page.keyboard.press(key);
  await page.mouse.click(at.x, at.y);
}

async function drawArrow(page: Page, [fx, fy]: At, [tx, ty]: At) {
  const from = await pagePoint(page, fx, fy);
  const to = await pagePoint(page, tx, ty);
  await clearSelection(page);
  await page.keyboard.press('a');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

const shapesOf = (els: El[], kind: string) => els.filter((e) => e.shape === kind);

test.describe('quick style bar', () => {
  test('one click on Flowing makes the selected arrow dashed and animated', async ({
    page,
    pageErrors,
  }) => {
    await openBoard(page);
    await drawArrow(page, [0.15, 0.25], [0.6, 0.25]);
    await expect(page.locator('path.lvd-arrow-flow')).toHaveCount(0);
    await quickChoose(page, 'Stroke style', 'Flowing');
    // The line marches on the canvas at once, and one click saved both halves.
    await expect(page.locator('path.lvd-arrow-flow')).toHaveCount(1);
    const [arrow] = (await saved(page, (e) => e.some((x) => x.flow === 'dashes'))).filter(
      (x) => x.type === 'arrow',
    );
    expect(arrow).toMatchObject({ strokeStyle: 'dashed', flow: 'dashes' });
    await expect(
      (await quickRow(page, 'Stroke style')).getByRole('radio', { name: 'Flowing' }),
    ).toHaveAttribute('aria-checked', 'true');
    expectNoPageErrors(pageErrors);
  });

  test('colour targets are 24 px, a theme row nine (its seven, Ink and More colours)', async ({
    page,
    pageErrors,
  }) => {
    await openBoard(page);
    await drawShape(page, 'o', [0.4, 0.45]);
    await expect(quickBar(page)).toBeVisible();
    const swatches = (await quickRow(page, 'Stroke')).getByRole('button');
    await expect(swatches).toHaveCount(9);
    await expect(swatches.nth(7)).toHaveAccessibleName('Ink');
    await expect(swatches.last()).toHaveAccessibleName('More colours, stroke');
    for (const box of await Promise.all((await swatches.all()).map((s) => s.boundingBox()))) {
      expect(box!.width).toBeGreaterThanOrEqual(24);
      expect(box!.height).toBeGreaterThanOrEqual(24);
    }
    // The Fill row's More colours is named for it.
    await expect(
      (await quickRow(page, 'Fill')).getByRole('button', { name: 'More colours, fill' }),
    ).toBeVisible();
    expectNoPageErrors(pageErrors);
  });

  test('a right-clicked swatch takes a custom colour, used on click, and Clear override restores it', async ({
    page,
    pageErrors,
  }) => {
    await openBoard(page);
    await drawShape(page, 'o', [0.4, 0.25]);
    const stroke = await quickRow(page, 'Stroke');
    await stroke.getByRole('button', { name: 'Green' }).click({ button: 'right' });
    const dialog = page.getByRole('dialog', { name: 'Custom colour for Green, Stroke' });
    await expect(dialog).toBeVisible();
    // The one custom colour editor: Enter in its hex field uses the colour and closes.
    await dialog.getByLabel('Hex').fill('#ff5500');
    await dialog.getByLabel('Hex').press('Enter');
    const custom = stroke.getByRole('button', { name: 'Custom orange, in place of Green' });
    await expect(custom).toBeFocused();
    await expect(custom.locator('[data-swatch-marker]')).toHaveCount(1);
    // Kept per user and per theme, in the synced preferences.
    const stored = await page.evaluate(
      () =>
        (
          JSON.parse(localStorage.getItem('livedesign:user-preferences:v1') ?? '{}') as {
            quickSwatchOverrides?: unknown;
          }
        ).quickSwatchOverrides,
    );
    expect(stored).toEqual([{ t: expect.any(String), s: { 4: '#ff5500' } }]);
    // Editing the palette styled nothing; choosing the swatch does.
    await custom.click();
    const els = await saved(page, (e) => shapesOf(e, 'circle')[0]?.strokeColor === '#ff5500');
    expect(shapesOf(els, 'circle')[0]!.strokeSwatch).toBeUndefined();
    // Keyboard: Shift+F10 on the focused swatch opens the same popover.
    await custom.focus();
    await page.keyboard.press('Shift+F10');
    await page.getByRole('dialog').getByRole('button', { name: 'Clear override' }).click();
    await expect(stroke.getByRole('button', { name: 'Green' })).toBeVisible();
    await expect(stroke.locator('[data-swatch-marker]')).toHaveCount(0);
    expectNoPageErrors(pageErrors);
  });

  // Docked on the canvas's left, an overlay (docs/specs/008-canvas/quick-style-panel.md "Where it sits").
  test("sits down the canvas's left, comes and goes with the selection, and never moves the canvas", async ({
    page,
    pageErrors,
  }) => {
    await openBoard(page);
    const sheet = page.locator('[data-page-id]').first();
    const before = (await sheet.boundingBox())!;
    await drawShape(page, 'o', [0.5, 0.45]);
    const bar = quickBar(page);
    await expect(bar).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Clear Styles' })).toHaveCount(0);
    // Every row inline, its choices already there: nothing to open but each colour row's More colours.
    await expect(bar.locator('[aria-haspopup]')).toHaveCount(
      await bar.getByRole('button', { name: /^More colours, / }).count(),
    );
    await expect(
      (await quickRow(page, 'Stroke')).getByRole('button', { name: 'Green' }),
    ).toBeVisible();
    await expect(async () => {
      const q = (await bar.boundingBox())!;
      const canvas = (await page.locator(CANVAS).boundingBox())!;
      // Left of the canvas's middle, below the Toolbar strip, clear of a docked Contents.
      expect(q.x + q.width).toBeLessThan(canvas.x + canvas.width / 2);
      expect(q.y).toBeGreaterThan(canvas.y + 40);
      const contents = await page.locator('[data-contents-sidebar]').boundingBox();
      if (contents) expect(q.x).toBeGreaterThanOrEqual(contents.x + contents.width);
    }).toPass();
    // The page under the pointer stayed where it was.
    const after = (await sheet.boundingBox())!;
    expect(after.x).toBeCloseTo(before.x, 0);
    expect(after.y).toBeCloseTo(before.y, 0);
    // Nothing styleable selected: it goes.
    await clearSelection(page);
    await expect(bar).toHaveCount(0);
    expectNoPageErrors(pageErrors);
  });

  test('a pick applies and every row stays in view for the next', async ({ page, pageErrors }) => {
    await openBoard(page);
    await drawShape(page, 'o', [0.5, 0.45]);
    await quickChoose(page, 'Stroke', 'Green');
    await quickChoose(page, 'Fill', 'Violet');
    await quickChoose(page, 'Stroke width', 'Thick');
    await expect(
      (await quickRow(page, 'Stroke')).getByRole('button', { name: 'Green' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      (await quickRow(page, 'Stroke width')).getByRole('radio', { name: 'Thick' }),
    ).toHaveAttribute('aria-checked', 'true');
    const [circle] = shapesOf(
      await saved(page, (e) => shapesOf(e, 'circle')[0]?.strokeWidth !== undefined),
      'circle',
    );
    expect(circle).toMatchObject({ strokeSwatch: 4, fillSwatch: 6 });
    expectNoPageErrors(pageErrors);
  });

  // docs/specs/023-draw-mode/drawing-tools.md "The Quick Style bar": a marker in hand, nothing selected.
  test('a marker in hand shows its two rows, and its width changes the marker', async ({
    page,
    pageErrors,
  }) => {
    await openBoard(page);
    // A logo page's Draw holds the markers (docs/specs/007-editor/logo-pages.md "The Logo palette").
    await (await paletteTile(page, 'Marker 2', 'Draw')).click();
    const bar = quickBar(page);
    await expect(bar).toBeVisible();
    await expect(bar.locator('[data-quick-style-row]')).toHaveCount(2);
    await quickRow(page, 'Marker colour');
    const widths = await quickRow(page, 'Marker width');
    await expect(bar.getByText('In hand: Marker 2').first()).toBeVisible();
    await widths.getByRole('radio', { name: 'Bold' }).click();
    await expect(widths.getByRole('radio', { name: 'Bold' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expectNoPageErrors(pageErrors);
  });

  test('a stroke picked for a circle carries to the next circle, not to a square', async ({
    page,
    pageErrors,
  }) => {
    await openBoard(page);
    await drawShape(page, 'o', [0.4, 0.25]);
    await expect(quickBar(page)).toBeVisible();
    await quickChoose(page, 'Stroke', 'Green');
    await expect(
      (await quickRow(page, 'Stroke')).getByRole('button', { name: 'Green' }),
    ).toHaveAttribute('aria-pressed', 'true');

    await drawShape(page, 'o', [0.4, 0.75]);
    await drawShape(page, 'r', [0.15, 0.75]);
    const els = await saved(
      page,
      (e) => shapesOf(e, 'circle').length === 2 && shapesOf(e, 'square').length === 1,
    );
    const [first, second] = shapesOf(els, 'circle');
    expect(first!.strokeSwatch).toBe(4);
    expect(second!.strokeSwatch).toBe(4);
    expect(second!.strokeColor).toBe(first!.strokeColor);
    expect(shapesOf(els, 'square')[0]!.strokeSwatch).toBeUndefined();
    expectNoPageErrors(pageErrors);
  });

  test('an arrow flows in one click, and the next arrow flows too', async ({
    page,
    pageErrors,
  }) => {
    await openBoard(page);
    await drawArrow(page, [0.15, 0.25], [0.6, 0.25]);
    await expect(quickBar(page)).toBeVisible();
    await quickChoose(page, 'Stroke style', 'Flowing');
    await drawArrow(page, [0.15, 0.6], [0.6, 0.6]);
    await drawShape(page, 'o', [0.85, 0.45]);
    const els = await saved(
      page,
      (e) => e.filter((x) => x.type === 'arrow').length === 2 && shapesOf(e, 'circle').length === 1,
    );
    for (const arrow of els.filter((x) => x.type === 'arrow')) {
      expect(arrow).toMatchObject({ strokeStyle: 'dashed', flow: 'dashes' });
    }
    expect(shapesOf(els, 'circle')[0]!.strokeStyle).toBeUndefined();
    expectNoPageErrors(pageErrors);
  });

  test("the element menu's Clear Styles resets the selection and forgets its kind", async ({
    page,
    pageErrors,
  }) => {
    await openBoard(page);
    // Right of the sidebar, clear of it.
    await drawShape(page, 'o', [0.8, 0.25]);
    await quickChoose(page, 'Fill', 'Violet');
    await quickChoose(page, 'Stroke width', 'Thick');
    // Clear Styles lives in the element menu's quick bar (docs/specs/008-canvas/element-menu-quick-bar.md).
    await page
      .locator(CANVAS)
      .getByRole('img', { name: 'Circle', exact: true })
      .click({ button: 'right' });
    await page
      .getByRole('dialog', { name: 'Element menu' })
      .getByRole('button', { name: 'Clear Styles' })
      .click();
    await drawShape(page, 'o', [0.8, 0.75]);
    const els = await saved(page, (e) => shapesOf(e, 'circle').length === 2);
    for (const circle of shapesOf(els, 'circle')) {
      expect(circle.fillSwatch).toBeUndefined();
      expect(circle.strokeWidth).toBeUndefined();
    }
    expectNoPageErrors(pageErrors);
  });

  test('a row keys like a radio group and the sidebar stands down for the context menu', async ({
    page,
    pageErrors,
  }) => {
    await openBoard(page);
    await drawShape(page, 'o', [0.8, 0.25]);
    const widths = await quickRow(page, 'Stroke width');
    await widths.getByRole('radio', { name: 'Medium' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(widths.getByRole('radio', { name: 'Thick' })).toBeFocused();
    await expect(widths.getByRole('radio', { name: 'Thick' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    // On the circle itself: a click the bar or any other chrome would take opens no element menu.
    await page
      .locator(CANVAS)
      .getByRole('img', { name: 'Circle', exact: true })
      .click({ button: 'right' });
    await expect(page.getByRole('dialog', { name: 'Element menu' })).toBeVisible();
    await expect(quickBar(page)).toBeHidden();
    expectNoPageErrors(pageErrors);
  });
});
