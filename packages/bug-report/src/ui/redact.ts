// Where the text and the pictures are, and how they are blocked out (liveworkspace/docs/specs/007-community/
// bug-reports.md "Redaction"; blueprint bug-reports.md "Redaction"). The text is never drawn at all (capture.ts paints
// it transparent); these bars show where it stood. Pictures, videos and canvases may hold text no page knows of, so
// they are pixelated. Boxes are measured on the live page, relative to the captured part, before it is drawn.
import { BUG_REPORT_REDACT_BLOCK_PX } from '../limits';

export type Box = { x: number; y: number; width: number; height: number };
type Origin = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

// At most this many boxes of each kind: a page with more lines than this is blocked out as far as it goes, and the
// transparent paint still hides the rest.
export const REDACT_BOXES_MAX = 20_000;
// A box smaller than this on either side is a stray hairline, not a word.
const BOX_MIN_PX = 2;

// The part of `r` inside the captured part, relative to it, or null when none of it is (or it is a hairline).
function within(r: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>, origin: Origin): Box | null {
  const x0 = Math.max(r.left, origin.left);
  const y0 = Math.max(r.top, origin.top);
  const x1 = Math.min(r.left + r.width, origin.left + origin.width);
  const y1 = Math.min(r.top + r.height, origin.top + origin.height);
  if (x1 - x0 < BOX_MIN_PX || y1 - y0 < BOX_MIN_PX) return null;
  return { x: x0 - origin.left, y: y0 - origin.top, width: x1 - x0, height: y1 - y0 };
}

// Text that shows: something besides spaces.
const hasInk = (text: string) => text.trim().length > 0;

/** Each line box of the text under `root`, and each form field holding a value or a placeholder. */
export function textBoxes(root: Element, origin: Origin): Box[] {
  const out: Box[] = [];
  const doc = root.ownerDocument;
  const range = doc.createRange();
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node && out.length < REDACT_BOXES_MAX;) {
    if (hasInk(node.nodeValue ?? '')) {
      range.selectNodeContents(node);
      for (const r of Array.from(range.getClientRects?.() ?? [])) {
        const box = within(r, origin);
        if (box) out.push(box);
      }
    }
    node = walker.nextNode();
  }
  // SVG text: its element's box as well, where a browser gives a text node's range no rects.
  for (const el of Array.from(root.querySelectorAll('text'))) {
    if (out.length >= REDACT_BOXES_MAX) break;
    const box = within(el.getBoundingClientRect(), origin);
    if (box && hasInk(el.textContent ?? '')) out.push(box);
  }
  for (const el of Array.from(root.querySelectorAll('input, textarea, select'))) {
    if (out.length >= REDACT_BOXES_MAX) break;
    const field = el as HTMLInputElement;
    if (field.type === 'hidden') continue;
    const shown = field.value || field.getAttribute('placeholder') || '';
    if (!hasInk(shown)) continue;
    const box = within(el.getBoundingClientRect(), origin);
    if (box) out.push(box);
  }
  return out;
}

const MEDIA_TAGS = 'img, video, canvas, picture, iframe, image, object, embed';
const MEDIA = `${MEDIA_TAGS}, [style*="background-image"]`;

// An element the inline-style match found holds a picture only when its own background-image names a url(): a
// gradient is no picture, and a canvas whose style merely mentions the words (a custom property, a url() held in a
// variable) would otherwise pixelate everything drawn over it.
const isMedia = (el: Element) =>
  el.matches(MEDIA_TAGS) || /url\(/i.test((el as HTMLElement).style?.backgroundImage ?? '');

/** Each picture, video, canvas, frame or element with an inline background picture under `root` (and root itself). */
export function mediaBoxes(root: Element, origin: Origin): Box[] {
  const out: Box[] = [];
  const all = root.matches(MEDIA) ? [root] : [];
  all.push(...Array.from(root.querySelectorAll(MEDIA)));
  for (const el of all) {
    if (out.length >= REDACT_BOXES_MAX) break;
    if (!isMedia(el)) continue;
    const box = within(el.getBoundingClientRect(), origin);
    if (box) out.push(box);
  }
  return out;
}

/** The 2D drawing calls redaction uses: a canvas's own context, or a stand-in in tests. */
export type Paint = Pick<
  CanvasRenderingContext2D,
  'fillStyle' | 'fillRect' | 'drawImage' | 'imageSmoothingEnabled' | 'beginPath' | 'fill'
> & {
  canvas: { width: number; height: number };
  roundRect?: CanvasRenderingContext2D['roundRect'];
};

// The bar's colours (COM5): slate 300 on a light page, slate 600 on a dark one.
export const BAR_LIGHT = '#cbd5e1';
export const BAR_DARK = '#475569';

/** Fills each text box with a rounded bar, scaled from page pixels to the canvas's. */
export function paintBars(ctx: Paint, boxes: readonly Box[], scale: number, dark: boolean): void {
  ctx.fillStyle = dark ? BAR_DARK : BAR_LIGHT;
  for (const b of boxes) {
    // A line box runs from ascender to descender: the bar takes its middle 70%, so lines read as lines.
    const inset = b.height * 0.15;
    const x = b.x * scale;
    const y = (b.y + inset) * scale;
    const w = b.width * scale;
    const h = Math.max(1, (b.height - inset * 2) * scale);
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, Math.min(3 * scale, h / 2));
      ctx.fill();
    } else ctx.fillRect(x, y, w, h);
  }
}

/** A scratch canvas for the pixelation: one small enough to hold a box at one pixel per block. */
export type Scratch = { width: number; height: number; getContext(id: '2d'): Paint | null };

/**
 * Pixelates each media box: drawn down to one pixel per BUG_REPORT_REDACT_BLOCK_PX block (averaged), then back up
 * without smoothing, so every block is one flat colour.
 */
export function pixelate(ctx: Paint, boxes: readonly Box[], scale: number, scratch: Scratch): void {
  const block = BUG_REPORT_REDACT_BLOCK_PX * scale;
  const small = scratch.getContext('2d');
  if (!small) return;
  const source = ctx.canvas as unknown as CanvasImageSource;
  for (const b of boxes) {
    const x = Math.floor(b.x * scale);
    const y = Math.floor(b.y * scale);
    const w = Math.max(1, Math.ceil(b.width * scale));
    const h = Math.max(1, Math.ceil(b.height * scale));
    const sw = Math.max(1, Math.ceil(w / block));
    const sh = Math.max(1, Math.ceil(h / block));
    scratch.width = sw;
    scratch.height = sh;
    small.imageSmoothingEnabled = true;
    small.drawImage(source, x, y, w, h, 0, 0, sw, sh);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(scratch as unknown as CanvasImageSource, 0, 0, sw, sh, x, y, w, h);
    ctx.imageSmoothingEnabled = true;
  }
}
