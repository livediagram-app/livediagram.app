// The redacted screenshot (liveworkspace/docs/specs/007-community/bug-reports.md "Redaction"; blueprint
// bug-reports.md "Redaction"): drawn from the page itself (modern-screenshot, loaded only now), never from the
// screen, with every piece of text painted transparent in the copy it draws, so no letter is ever in the pixels. The
// lines' places are then blocked out with bars and the pictures pixelated, and the result encoded under the cap.
import {
  BUG_REPORT_SCREENSHOT_BYTES_MAX,
  BUG_REPORT_SCREENSHOT_EDGE_MAX,
  type BugReportScreenshot,
  type BugReportScreenshotType,
} from '../index';
import { mediaBoxes, paintBars, pixelate, textBoxes, type Paint, type Scratch } from './redact';

/** The attribute every piece of Report a Bug's own UI wears, so a screenshot never holds the dialog or the picker. */
export const BUG_REPORT_UI_ATTR = 'data-bug-report-ui';

// The copy's one added style: every text transparent, in HTML and SVG, including generated content and placeholders.
// Important, so it wins over the inline styles the copy carries.
export const REDACT_CSS = [
  '*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important;',
  'text-shadow: none !important; caret-color: transparent !important; text-decoration-color: transparent !important; }',
  '*::placeholder { color: transparent !important; -webkit-text-fill-color: transparent !important; }',
  'text, tspan, textPath { fill: transparent !important; stroke: transparent !important; }',
].join(' ');

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Adds the transparent-text style to the copy being drawn: an SVG `<style>` in an SVG copy, an HTML one otherwise. */
export function addRedactStyle(clone: Node): void {
  if (!(clone instanceof Element)) return;
  const doc = clone.ownerDocument;
  const style =
    clone.namespaceURI === SVG_NS
      ? doc.createElementNS(SVG_NS, 'style')
      : doc.createElement('style');
  style.textContent = REDACT_CSS;
  clone.appendChild(style);
}

/** Leaves Report a Bug's own UI out of the drawing. */
export const keepInDrawing = (node: Node): boolean =>
  !(node instanceof Element && node.hasAttribute(BUG_REPORT_UI_ATTR));

export type Capture = {
  screenshot: BugReportScreenshot;
  /** A URL of the very bytes that will be sent, for the preview. */
  url: string;
  width: number;
  height: number;
};

// The encodings tried, smaller each time, before the capture gives up.
const SHRINK = 0.75;
const ENCODE_TRIES = 4;
const WEBP_QUALITY = 0.82;

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** The canvas encoded as WebP (PNG where the browser makes no WebP), shrunk until it is within the cap; null if never. */
export async function encodeWithin(
  canvas: HTMLCanvasElement,
  maxBytes = BUG_REPORT_SCREENSHOT_BYTES_MAX,
): Promise<{ blob: Blob; type: BugReportScreenshotType; width: number; height: number } | null> {
  let current = canvas;
  for (let attempt = 0; attempt < ENCODE_TRIES; attempt += 1) {
    const blob = await toBlob(current, 'image/webp', WEBP_QUALITY);
    if (blob && blob.size <= maxBytes) {
      const type: BugReportScreenshotType = blob.type === 'image/webp' ? 'image/webp' : 'image/png';
      return { blob, type, width: current.width, height: current.height };
    }
    const next = current.ownerDocument.createElement('canvas');
    next.width = Math.max(1, Math.round(current.width * SHRINK));
    next.height = Math.max(1, Math.round(current.height * SHRINK));
    next.getContext('2d')?.drawImage(current, 0, 0, next.width, next.height);
    current = next;
  }
  return null;
}

/** A blob's bytes as base64, a chunk at a time (a large screenshot would overflow one call's arguments). */
export async function base64Of(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** What is drawn: a picked element, or the whole window (the page's body). */
export type CaptureTarget = Element | 'screen';

/**
 * The redacted screenshot of `target`, or null when it could not be drawn or would not fit the cap. Boxes are
 * measured before drawing, while the page shows them.
 */
export async function captureRedacted(target: CaptureTarget): Promise<Capture | null> {
  const doc = typeof target === 'string' ? document : target.ownerDocument;
  const root = typeof target === 'string' ? doc.body : target;
  const view = doc.defaultView ?? window;
  const rect =
    typeof target === 'string'
      ? { left: 0, top: 0, width: view.innerWidth, height: view.innerHeight }
      : root.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return null;
  const text = textBoxes(root, rect);
  const media = mediaBoxes(root, rect);
  const scale = Math.min(1, BUG_REPORT_SCREENSHOT_EDGE_MAX / Math.max(rect.width, rect.height));
  const dark = doc.documentElement.classList.contains('dark');
  try {
    const { domToCanvas } = await import('modern-screenshot');
    const canvas = await domToCanvas(root, {
      scale,
      width: typeof target === 'string' ? rect.width : undefined,
      height: typeof target === 'string' ? rect.height : undefined,
      // No font is fetched: no text is drawn.
      font: false,
      backgroundColor:
        view.getComputedStyle(doc.body).backgroundColor || (dark ? '#0f172a' : '#ffffff'),
      filter: keepInDrawing,
      onCloneNode: addRedactStyle,
      timeout: 8_000,
    });
    const ctx = canvas.getContext('2d') as (Paint & CanvasRenderingContext2D) | null;
    if (!ctx) return null;
    // The drawing's pixels per page pixel, as modern-screenshot sized it.
    const k = canvas.width / rect.width;
    pixelate(ctx, media, k, doc.createElement('canvas') as unknown as Scratch);
    paintBars(ctx, text, k, dark);
    const encoded = await encodeWithin(canvas);
    if (!encoded) return null;
    return {
      screenshot: { type: encoded.type, data: await base64Of(encoded.blob) },
      url: URL.createObjectURL(encoded.blob),
      width: encoded.width,
      height: encoded.height,
    };
  } catch (error) {
    console.warn('[bug-report] capture failed', error);
    return null;
  }
}
