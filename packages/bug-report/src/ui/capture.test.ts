// @vitest-environment jsdom
// The redacted screenshot (liveworkspace/docs/specs/007-community/bug-reports.md "Redaction"): drawn with every text
// transparent, without Report a Bug's own UI, its lines barred, then encoded under the cap. modern-screenshot draws
// only in a real browser, so a stand-in records what it was asked; the canvases are stand-ins too.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const drawn = vi.hoisted(() => ({
  options: null as Record<string, unknown> | null,
  node: null as Node | null,
  fail: false,
  canvas: null as unknown,
}));

type FakeCanvas = {
  width: number;
  height: number;
  ownerDocument: Document;
  calls: unknown[][];
  getContext: () => unknown;
  toBlob: (cb: (b: Blob | null) => void, type: string, q?: number) => void;
};

// Each canvas's blob size, by its width: the first encodings can be made too big.
let blobBytes: (width: number) => number;
let webp = true;

function fakeCanvas(width: number, height: number): FakeCanvas {
  const calls: unknown[][] = [];
  const canvas: FakeCanvas = {
    width,
    height,
    ownerDocument: document,
    calls,
    getContext: () => ({
      canvas,
      fillStyle: '',
      imageSmoothingEnabled: true,
      fillRect: (...a: unknown[]) => calls.push(['fillRect', ...a]),
      beginPath: () => {},
      fill: () => calls.push(['fill']),
      roundRect: (...a: unknown[]) => calls.push(['roundRect', ...a]),
      drawImage: (...a: unknown[]) => calls.push(['drawImage', ...a.slice(1)]),
    }),
    toBlob: (cb, type) =>
      cb(new Blob([new Uint8Array(blobBytes(canvas.width))], { type: webp ? type : 'image/png' })),
  };
  return canvas;
}

vi.mock('modern-screenshot', () => ({
  domToCanvas: async (node: Node, options: Record<string, unknown>) => {
    drawn.node = node;
    drawn.options = options;
    if (drawn.fail) throw new Error('tainted');
    drawn.canvas = fakeCanvas(800, 600);
    return drawn.canvas;
  },
}));

const capture = await import('./capture');
const {
  BUG_REPORT_UI_ATTR,
  REDACT_CSS,
  addRedactStyle,
  base64Of,
  captureRedacted,
  encodeWithin,
  keepInDrawing,
} = capture;

beforeEach(() => {
  drawn.options = null;
  drawn.fail = false;
  webp = true;
  blobBytes = () => 10;
  const create = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation(((tag: string) =>
    tag === 'canvas'
      ? (fakeCanvas(0, 0) as unknown as HTMLElement)
      : create(tag)) as typeof document.createElement);
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  Object.defineProperty(window, 'innerWidth', { value: 1600, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 1200, configurable: true });
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  document.documentElement.classList.remove('dark');
});

describe('the copy that is drawn', () => {
  it('paints every text transparent, in HTML and SVG, generated content and placeholders too', () => {
    for (const rule of [
      'color: transparent !important',
      '-webkit-text-fill-color: transparent !important',
      '*::before',
      '*::after',
      '::placeholder',
      'text, tspan, textPath { fill: transparent !important',
    ])
      expect(REDACT_CSS).toContain(rule);
  });

  it('adds the style to an HTML copy, and an SVG style to an SVG copy', () => {
    const div = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
    addRedactStyle(div);
    expect(div.lastElementChild!.tagName).toBe('STYLE');
    expect(div.lastElementChild!.textContent).toBe(REDACT_CSS);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    addRedactStyle(svg);
    expect(svg.lastElementChild!.namespaceURI).toBe('http://www.w3.org/2000/svg');
    addRedactStyle(document.createTextNode('x'));
  });

  it("leaves Report a Bug's own UI out", () => {
    const ui = document.createElement('div');
    ui.setAttribute(BUG_REPORT_UI_ATTR, '');
    expect(keepInDrawing(ui)).toBe(false);
    expect(keepInDrawing(document.createElement('div'))).toBe(true);
    expect(keepInDrawing(document.createTextNode('x'))).toBe(true);
  });
});

describe('captureRedacted', () => {
  function picked() {
    document.body.innerHTML = '<div id="el"><p>Secret plan</p></div>';
    const el = document.getElementById('el')!;
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 400,
      height: 300,
    } as DOMRect);
    Range.prototype.getClientRects = () =>
      [{ left: 10, top: 10, width: 100, height: 20 }] as unknown as DOMRectList;
    return el;
  }
  afterEach(() => {
    delete (Range.prototype as Partial<Range>).getClientRects;
  });

  it('draws the picked element with no fonts, no Report a Bug UI and every text transparent, then bars its lines', async () => {
    const el = picked();
    const shot = await captureRedacted(el);
    expect(drawn.node).toBe(el);
    expect(drawn.options).toMatchObject({
      scale: 1,
      font: false,
      filter: keepInDrawing,
      onCloneNode: addRedactStyle,
    });
    expect(shot).toEqual({
      screenshot: { type: 'image/webp', data: expect.any(String) },
      url: 'blob:preview',
      width: 800,
      height: 600,
    });
    // The drawing is twice the part's size: the line's bar is placed at twice its box, its middle 70%.
    expect((drawn.canvas as FakeCanvas).calls).toContainEqual(['roundRect', 20, 26, 200, 28, 6]);
  });

  it('draws the whole window at its size, scaled so its long side is at most 1,600 px', async () => {
    Object.defineProperty(window, 'innerWidth', { value: 3200, configurable: true });
    const shot = await captureRedacted('screen');
    expect(drawn.node).toBe(document.body);
    expect(drawn.options).toMatchObject({ scale: 0.5, width: 3200, height: 1200 });
    expect(shot).not.toBeNull();
  });

  it('falls back to PNG where the browser makes no WebP', async () => {
    webp = false;
    const shot = await captureRedacted(picked());
    expect(shot!.screenshot.type).toBe('image/png');
  });

  it('gives nothing when the drawing fails, or the part has no size', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    drawn.fail = true;
    expect(await captureRedacted(picked())).toBeNull();
    const empty = document.createElement('div');
    expect(await captureRedacted(empty)).toBeNull();
  });

  it('gives nothing when no encoding fits the cap', async () => {
    blobBytes = () => 2_000_000;
    expect(await captureRedacted(picked())).toBeNull();
  });
});

describe('encodeWithin', () => {
  it('shrinks the drawing by a quarter each time until it fits', async () => {
    blobBytes = (w) => (w > 500 ? 2_000 : 100);
    const out = await encodeWithin(fakeCanvas(1000, 800) as unknown as HTMLCanvasElement, 1_000);
    expect(out).toMatchObject({ width: 422, height: 338, type: 'image/webp' });
  });

  it('gives up after four tries', async () => {
    blobBytes = () => 2_000;
    expect(
      await encodeWithin(fakeCanvas(1000, 800) as unknown as HTMLCanvasElement, 1_000),
    ).toBeNull();
  });
});

describe('base64Of', () => {
  it("reads a blob's bytes as base64, a chunk at a time", async () => {
    const bytes = new Uint8Array(70_000).map((_, i) => i % 256);
    const data = await base64Of(new Blob([bytes]));
    expect(atob(data).length).toBe(70_000);
    expect(atob(data).charCodeAt(69_999)).toBe(69_999 % 256);
  });
});
