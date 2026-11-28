import type { Page } from '@playwright/test';
import { test, expect, expectNoPageErrors, openStartBlank, seedTab } from './fixtures';

// The handles are always on top (docs/specs/008-canvas/canvas-and-palette.md "Resize"): whatever the
// selected element's place in the stacking order, its rotation, opacity or animation, and whatever
// is drawn over it, the element under every grip's centre is the grip itself. Unit tests cannot see
// stacking contexts, so this reads document.elementFromPoint in a real browser.

test.use({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark', ignoreHTTPSErrors: true });

// Rugs: a placed piece of furniture is placed at a fixed size and shows no grips at all (as
// docs/specs/009-elements/office-amenities.md says of its pieces; @livehuddle/document isFixedSizeElement), while a
// Rug keeps its box and resizes.
const box = (id: string, x: number, y: number, extra: Record<string, unknown> = {}) => ({
  id,
  type: 'shape',
  shape: 'rug',
  x,
  y,
  width: 160,
  height: 100,
  label: id,
  ...extra,
});

// Each target is painted first (sent to back) with a later element over its bottom-right corner.
const CASES = [
  { name: 'rotated', target: { rotation: 20 } },
  { name: 'faded', target: { opacity: 0.6 } },
  { name: 'animated', target: { animation: 'bounce' } },
  {
    name: 'under another piece',
    target: { opacity: 0.8 },
    cover: { type: 'shape', shape: 'rug', width: 120, height: 120 },
  },
] as const;

const seed = [
  ...CASES.flatMap((c, i) => {
    const x = 480 + i * 250;
    const cover = box(`C${i}`, x + 120, 370, 'cover' in c ? c.cover : {});
    return [box(`T${i}`, x, 300, c.target), cover];
  }),
];

// Every grip an element covers at the grip's own centre, with the element that covers it. The
// floating panels over the canvas are not elements, and the viewport leaves some grips beneath them.
async function coveredGrips(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const grips = [...document.querySelectorAll<HTMLElement>('[data-canvas-handle]')];
    return grips.flatMap((grip) => {
      const r = grip.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (hit === grip || (hit && grip.contains(hit))) return [];
      const host = hit?.closest('[data-element-id]');
      if (!host) return [];
      return [
        `${grip.getAttribute('aria-label') ?? grip.tagName} under ${host.getAttribute('aria-label')}`,
      ];
    });
  });
}

// Selected from the keyboard (docs/specs/004-interface-design/canvas-accessibility.md "Keyboard traversal": Tab walks
// the elements in z order), so what is measured is the grips, wherever the 3D camera draws the rug.
async function select(page: Page, label: string): Promise<void> {
  await page.keyboard.press('Escape');
  await page.locator('[data-canvas-a11y-root]').focus();
  const grips = page.locator(`[data-grips-for="${label}"]`);
  for (let i = 0; i < 12 && (await grips.count()) === 0; i++) await page.keyboard.press('Tab');
  await expect(grips).toHaveCount(1);
}

test.describe('selection grips', () => {
  test('stay above every element', async ({ page, pageErrors }) => {
    await openStartBlank(page);
    await seedTab(page, seed);

    for (const [i, c] of CASES.entries()) {
      await select(page, `T${i}`);
      const grips = page.locator('[data-selection-grips] [data-grips-for] [data-canvas-handle]');
      await expect(grips, c.name).toHaveCount(8);
      expect(await coveredGrips(page), c.name).toEqual([]);
      await page.keyboard.press('Escape');
    }

    expectNoPageErrors(pageErrors);
  });
});
