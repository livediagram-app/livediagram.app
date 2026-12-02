import type { Locator, Page } from '@playwright/test';
import { expect, test, expectNoPageErrors, seedTab, openBlankPage } from './fixtures';

// A shape drawn to its box edge keeps its stroke inside the box, as a square's CSS border does
// (docs/specs/008-canvas/canvas-and-palette.md, Shape primitives). The proof is pixels: the ring
// just outside the element box paints the same with the shape shown as with it hidden.

// The kinds whose outline touches the box edge (shape-geometry.ts `strokeInside`).
const EDGE_KINDS = ['diamond', 'parallelogram', 'hexagon', 'document', 'cylinder', 'cloud'];

const MARGIN_PX = 6;
// Summed RGB difference that counts as ink.
const INK_THRESHOLD = 24;

// The page snap waits for the view to rest VIEW_REST_MS (250 ms, hooks/editor/usePageSnap.ts) before it glides; the
// page sheet read twice further apart than that, and unmoved, has no glide to come or under way.
async function viewAtRest(page: Page): Promise<void> {
  const sheet = page.locator('[data-page-id]').first();
  let last = '';
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(await sheet.boundingBox());
        const still = now === last;
        last = now;
        return still;
      },
      { intervals: [400] },
    )
    .toBe(true);
}

async function inkOutsideBox(page: Page, element: Locator): Promise<number> {
  // A new element pops in (a scale entry animation), and a bounding box read
  // mid-pop is the shrunken one, while the screenshots below finish the
  // animation first. The ring would then be clipped from a box smaller than
  // the diamond it measures, and count the diamond's own edges as ink. Wait
  // the entry out before measuring. A re-render can cancel the entry and start it afresh; a cancelled
  // animation rejects its `finished`, so settle each one and look again until none is still going.
  await element.evaluate(async (el: HTMLElement) => {
    for (;;) {
      const going = el.getAnimations({ subtree: true }).filter((a) => a.playState !== 'finished');
      if (going.length === 0) return;
      await Promise.allSettled(going.map((a) => a.finished));
    }
  });
  // The box in whole pixels, every pixel it touches: the view centres a page on the canvas, which can leave a box
  // edge half a pixel in (y 150.5), and an edge stroke inside it then shades the pixel the edge splits. That pixel is
  // the box's, so the ring starts at the first pixel wholly outside it.
  const box = (await element.boundingBox())!;
  // The ring must be on screen: a clip past the window's edge reads pixels nothing painted.
  const view = page.viewportSize()!;
  expect(box.x - MARGIN_PX).toBeGreaterThanOrEqual(0);
  expect(box.y - MARGIN_PX).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width + MARGIN_PX).toBeLessThanOrEqual(view.width);
  expect(box.y + box.height + MARGIN_PX).toBeLessThanOrEqual(view.height);
  const left = Math.floor(box.x);
  const top = Math.floor(box.y);
  const clip = {
    x: left - MARGIN_PX,
    y: top - MARGIN_PX,
    width: Math.ceil(box.x + box.width) - left + 2 * MARGIN_PX,
    height: Math.ceil(box.y + box.height) - top + 2 * MARGIN_PX,
  };
  const shot = () => page.screenshot({ clip, animations: 'disabled', caret: 'hide' });
  await element.evaluate((el: HTMLElement) => (el.style.visibility = 'hidden'));
  const without = await shot();
  await element.evaluate((el: HTMLElement) => (el.style.visibility = ''));
  const withShape = await shot();
  return page.evaluate(
    async ([sa, sb, margin, threshold]) => {
      const read = async (b64: string) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = new OffscreenCanvas(img.width, img.height);
        const x = c.getContext('2d')!;
        x.drawImage(img, 0, 0);
        return x.getImageData(0, 0, img.width, img.height);
      };
      const [a, b] = await Promise.all([read(sa), read(sb)]);
      // The ring is MARGIN_PX CSS pixels wide, in image pixels at the page's scale.
      const m = Math.round(margin * window.devicePixelRatio);
      let ink = 0;
      for (let y = 0; y < a.height; y++)
        for (let x = 0; x < a.width; x++) {
          if (x >= m && x < a.width - m && y >= m && y < a.height - m) continue;
          const k = (y * a.width + x) * 4;
          const diff =
            Math.abs(a.data[k]! - b.data[k]!) +
            Math.abs(a.data[k + 1]! - b.data[k + 1]!) +
            Math.abs(a.data[k + 2]! - b.data[k + 2]!);
          if (diff > threshold) ink++;
        }
      return ink;
    },
    [withShape.toString('base64'), without.toString('base64'), MARGIN_PX, INK_THRESHOLD] as const,
  );
}

test('a shape drawn to its box edge paints no stroke outside it', async ({ page, pageErrors }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 1280, height: 720 });
  await openBlankPage(page);
  // Three to a row, 60px apart: wider than both margins, so no neighbour is in the ring. All on the Logo page,
  // which is centred on the canvas origin (1024 x 1024): a shape past a page's edge is clipped by it, and content
  // off every page is put onto a new page that fits it, which moves and rescales the view mid-measurement.
  await seedTab(
    page,
    EDGE_KINDS.map((shape, i) => ({
      id: `s-${shape}`,
      type: 'shape',
      shape,
      x: -320 + (i % 3) * 220,
      y: -200 + Math.floor(i / 3) * 160,
      width: 160,
      height: 100,
    })),
  );

  // At 100%, as drawn: a page fitted to the screen is scaled down, and a box edge between device pixels
  // blurs both sides of it.
  await page.getByRole('button', { name: 'Fit to screen' }).first().focus();
  await page.keyboard.press('ArrowDown');
  await page
    .getByRole('menu', { name: 'Zoom level' })
    .getByRole('menuitemradio', { name: '100%' })
    .click();
  await expect(page.getByRole('button', { name: 'Fit to screen' }).first()).toHaveText('100%');
  // A zoom that has rested glides the view onto the page (docs/specs/007-editor/pages-mode.md "Getting around the
  // pages"), now beside the Contents sidebar docked from the first page. Measure once the view is at rest, or a ring
  // is read across the glide.
  await viewAtRest(page);

  const outside: Record<string, number> = {};
  for (const shape of EDGE_KINDS) {
    const element = page.locator(`[data-element-id="s-${shape}"] svg`).first().locator('..');
    await element.waitFor();
    outside[shape] = await inkOutsideBox(page, element);
  }
  expect(outside).toEqual(Object.fromEntries(EDGE_KINDS.map((shape) => [shape, 0])));

  expectNoPageErrors(pageErrors);
});
