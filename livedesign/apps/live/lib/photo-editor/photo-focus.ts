// Which photo page is in focus (docs/specs/031-photo/photo-pages.md "Working on a photo page"): the
// one pressed, while it is still in view; else the page you are on (docs/specs/007-editor/pages-mode.md
// "Back to the page you were on": the one under the middle of the view), so focus agrees with the page
// the view lands on; else, with none under the middle, the photo page that takes the most of the view.
// Only the page in focus holds its layers' pixels; every other shows its preview.
import type { LaidOutPage } from '@livedesign/design';

type Rect = { x: number; y: number; width: number; height: number };

// A photo page showing less of itself than this share of the view is not taken into focus by the view
// alone (a sliver at an edge).
const PHOTO_FOCUS_MIN_SHARE = 0.15;

function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

export function photoFocusOf(
  pages: readonly LaidOutPage[],
  view: Rect | null,
  pressed: string | null,
): string | null {
  return pageFocusOf(pages, 'photo', view, pressed);
}

/** The page of `kind` in focus, as photoFocusOf says it (a model page's too, docs/specs/032-model/model-pages.md
 *  "The viewport"). */
export function pageFocusOf(
  pages: readonly LaidOutPage[],
  kind: 'photo' | 'model',
  view: Rect | null,
  pressed: string | null,
): string | null {
  const photos = pages.filter((p) => p.kind === kind);
  if (!photos.length || !view) return null;
  const pressedPage = pressed ? photos.find((p) => p.id === pressed) : undefined;
  if (pressedPage && overlap(pressedPage.rect, view) > 0) return pressedPage.id;
  // The page under the middle of the view: a tall Story framed between wider pages takes less of the view than its
  // neighbours, yet it is the page you are on (and a reload lands on it).
  const mid = { x: view.x + view.width / 2, y: view.y + view.height / 2 };
  const under = photos.find(
    (p) =>
      mid.x >= p.rect.x &&
      mid.x <= p.rect.x + p.rect.width &&
      mid.y >= p.rect.y &&
      mid.y <= p.rect.y + p.rect.height,
  );
  if (under) return under.id;
  const area = view.width * view.height;
  let best: string | null = null;
  let bestArea = 0;
  for (const p of photos) {
    const a = overlap(p.rect, view);
    // A page wholly in view counts whatever its size; otherwise the share it takes of the view.
    const whole = a >= p.rect.width * p.rect.height - 1e-6;
    if (a > bestArea && (whole || a >= area * PHOTO_FOCUS_MIN_SHARE)) {
      best = p.id;
      bestArea = a;
    }
  }
  return best;
}

// The controls and panels that float over the canvas: a press on one stays the control's.
const CHROME =
  'button, a, input, textarea, select, [role="menu"], [role="dialog"], [data-floating-panel]';

/** Whether a press lands on chrome over the canvas rather than on the canvas itself. */
export function pressIsChrome(target: Element | null): boolean {
  return !!target?.closest?.(CHROME);
}
