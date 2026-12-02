// Flat outlines to extrude (docs/specs/032-model/model-pages.md "The 3D tools" Symbols, "Pasting a drawing"): the
// Symbols shapes as path data, text as its letters' outlines, and anything drawn (an icon, pasted elements) traced
// from a picture of it. Each comes out in the unit square with the aspect it was drawn in.
import { parseInert } from '@liveworkspace/trusted-types';
import { outlineFromPaths, type Outline } from '@livedesign/model-engine';

export type MadeOutline = { outline: Outline; aspect: number };

// A circle's path, for the drawn ones below (two arcs: an SVG arc cannot close on its own start).
const ring = (x: number, y: number, r: number) =>
  `M${x - r} ${y} A${r} ${r} 0 1 1 ${x + r} ${y} A${r} ${r} 0 1 1 ${x - r} ${y} Z`;
const at = (r: number, a: number): string =>
  `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
// A sun: `n` pointed rays round a disc.
function rays(n: number, outer: number, inner: number): string {
  const pts = Array.from({ length: n * 2 }, (_, i) =>
    at(i % 2 ? inner : outer, (i * Math.PI) / n - Math.PI / 2),
  );
  return `M${pts.join(' L')} Z`;
}
// Five round petals round a middle, all filled as one (nonzero, every circle wound the same way).
function petals(): string {
  const out = [ring(50, 50, 16)];
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
    out.push(ring(50 + 28 * Math.cos(a), 50 + 28 * Math.sin(a), 19));
  }
  return out.join(' ');
}
// A paw print: four toes over a pad.
function paw(): string {
  return [
    ring(22, 40, 11),
    ring(40, 20, 12),
    ring(60, 20, 12),
    ring(78, 40, 11),
    'M50 46 C70 46 84 70 76 84 C70 94 58 88 50 88 C42 88 30 94 24 84 C16 70 30 46 50 46 Z',
  ].join(' ');
}
// A gear: `teeth` square teeth between `outer` and `inner`, round a `bore` (wound the other way, so it is open).
function gear(teeth: number, outer: number, inner: number, bore: number): string {
  const pts: string[] = [];
  const step = (2 * Math.PI) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    pts.push(
      at(inner, a),
      at(outer, a + step * 0.1),
      at(outer, a + step * 0.4),
      at(inner, a + step * 0.5),
    );
  }
  return `M${pts.join(' L')} Z M${50 - bore} 50 A${bore} ${bore} 0 1 0 ${50 + bore} 50 A${bore} ${bore} 0 1 0 ${50 - bore} 50 Z`;
}

// The Symbols category's shapes (components/model/model-catalogue.tsx), drawn in a 100 x 100 box (y down), the
// generated ones (sun, flower, paw, gear) from the helpers above.
export const MAKE_SHAPES = {
  star: 'M50 4 L61.8 35.6 L95.6 36.4 L69 57.4 L78.2 90 L50 71 L21.8 90 L31 57.4 L4.4 36.4 L38.2 35.6 Z',
  heart:
    'M50 92 C50 92 6 64 6 34 C6 18 18 8 31 8 C40 8 46 13 50 20 C54 13 60 8 69 8 C82 8 94 18 94 34 C94 64 50 92 50 92 Z',
  hexagon: 'M50 3 L90.7 26.5 L90.7 73.5 L50 97 L9.3 73.5 L9.3 26.5 Z',
  arrow: 'M4 38 L58 38 L58 16 L96 50 L58 84 L58 62 L4 62 Z',
  plus: 'M36 6 H64 V36 H94 V64 H64 V94 H36 V64 H6 V36 H36 Z',
  moon: 'M64 6 A46 46 0 1 0 94 72 A36 36 0 1 1 64 6 Z',
  bolt: 'M58 4 L16 56 H46 L38 96 L84 40 H54 Z',
  check: 'M6 54 L20 40 L40 60 L80 16 L94 30 L40 86 Z',
  circle: 'M50 4 A46 46 0 1 1 49.99 4 Z',
  triangle: 'M50 6 L96 90 L4 90 Z',
  diamond: 'M50 4 L94 50 L50 96 L6 50 Z',
  pentagon: 'M50 4 L95.6 37.2 L78.2 90.8 L21.8 90.8 L4.4 37.2 Z',
  octagon: 'M31 4 H69 L96 31 V69 L69 96 H31 L4 69 V31 Z',
  minus: 'M6 36 H94 V64 H6 Z',
  cross: 'M20 6 L50 36 L80 6 L94 20 L64 50 L94 80 L80 94 L50 64 L20 94 L6 80 L36 50 L6 20 Z',
  exclamation: 'M38 4 H62 L58 66 H42 Z M50 74 A11 11 0 1 1 49.99 74 Z',
  'arrow-up': 'M50 4 L86 42 H62 V96 H38 V42 H14 Z',
  'double-arrow': 'M4 50 L30 20 V38 H70 V20 L96 50 L70 80 V62 H30 V80 Z',
  chevron: 'M22 6 L66 50 L22 94 L8 80 L38 50 L8 20 Z',
  sun: rays(12, 48, 34),
  cloud: 'M26 82 A21 21 0 0 1 22 40 A28 28 0 0 1 76 34 A24 24 0 0 1 78 82 Z',
  drop: 'M50 4 C50 4 16 46 16 64 A34 34 0 0 0 84 64 C84 46 50 4 50 4 Z',
  leaf: 'M8 92 C8 40 40 8 94 6 C92 60 60 92 8 92 Z',
  flower: petals(),
  paw: paw(),
  house: 'M50 6 L94 44 H82 V94 H58 V66 H42 V94 H18 V44 H6 Z',
  crown: 'M6 28 L28 54 L50 16 L72 54 L94 28 L84 86 H16 Z',
  shield: 'M50 4 L90 18 V46 C90 72 72 88 50 96 C28 88 10 72 10 46 V18 Z',
  note: 'M58 6 H86 V24 H68 V74 A17 14 0 1 1 58 62 Z',
  gear: gear(10, 47, 38, 16),
} as const;
export type MakeShape = keyof typeof MAKE_SHAPES;

export const makeShapeOutline = (shape: MakeShape): MadeOutline | null =>
  outlineFromPaths([{ d: MAKE_SHAPES[shape] }]);

type Pt = [number, number];

/** The boundaries of the filled pixels (alpha at or past `threshold`), as closed rings along the pixel edges (y
 *  down): outer edges clockwise, holes the other way, so either fill rule fills them. */
export function traceAlpha(
  alpha: ArrayLike<number>,
  w: number,
  h: number,
  threshold = 128,
): Pt[][] {
  const on = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < w && y < h && alpha[y * w + x]! >= threshold;
  // Directed edges keyed by their start corner; a corner has at most two out (pixels touching at a corner).
  const W = w + 1;
  const out = new Map<number, number[]>();
  const add = (x0: number, y0: number, x1: number, y1: number) => {
    const k = y0 * W + x0;
    const list = out.get(k);
    const to = y1 * W + x1;
    if (list) list.push(to);
    else out.set(k, [to]);
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue;
      if (!on(x, y - 1)) add(x, y, x + 1, y);
      if (!on(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!on(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!on(x - 1, y)) add(x, y + 1, x, y);
    }
  const rings: Pt[][] = [];
  for (const start of [...out.keys()]) {
    while (out.get(start)?.length) {
      const ring: Pt[] = [];
      let at = start;
      let prev: number | null = null;
      for (let guard = 0; guard < 4 * (w + 1) * (h + 1); guard++) {
        const list = out.get(at);
        if (!list?.length) break;
        // At a corner two pixels share, keep turning the same way, so touching shapes stay apart.
        let i = 0;
        if (list.length > 1 && prev !== null) {
          const px = prev % W;
          const py = Math.floor(prev / W);
          const ax = at % W;
          const ay = Math.floor(at / W);
          const turn = (to: number) => {
            const tx = (to % W) - ax;
            const ty = Math.floor(to / W) - ay;
            return (ax - px) * ty - (ay - py) * tx;
          };
          i = turn(list[0]!) >= turn(list[1]!) ? 0 : 1;
        }
        const next = list.splice(i, 1)[0]!;
        if (!list.length) out.delete(at);
        ring.push([at % W, Math.floor(at / W)]);
        prev = at;
        at = next;
        if (at === start) break;
      }
      if (ring.length >= 4) rings.push(dropStraight(ring));
    }
  }
  return rings;
}

// Corners where the ring goes straight on are dropped.
function dropStraight(ring: Pt[]): Pt[] {
  const n = ring.length;
  return ring.filter((p, i) => {
    const a = ring[(i - 1 + n) % n]!;
    const b = ring[(i + 1) % n]!;
    return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) !== 0;
  });
}

/** A pixel ring smoothed: each edge's midpoint, then points closer than `tol` to the line between their neighbours
 *  dropped (Douglas-Peucker on the closed ring). */
export function smoothRing(ring: readonly Pt[], tol = 0.6): Pt[] {
  const n = ring.length;
  const mids: Pt[] = ring.map((p, i) => {
    const q = ring[(i + 1) % n]!;
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  });
  if (mids.length < 8) return mids;
  const keep = new Uint8Array(mids.length);
  const dp = (i: number, j: number) => {
    const a = mids[i]!;
    const b = mids[j]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let far = -1;
    let at = -1;
    for (let k = i + 1; k < j; k++) {
      const p = mids[k]!;
      const d = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / len;
      if (d > far) {
        far = d;
        at = k;
      }
    }
    if (far > tol && at > 0) {
      keep[at] = 1;
      dp(i, at);
      dp(at, j);
    }
  };
  const half = Math.floor(mids.length / 2);
  keep[0] = keep[half] = 1;
  dp(0, half);
  dp(half, mids.length - 1);
  keep[mids.length - 1] = 1;
  const out = mids.filter((_, i) => keep[i]);
  return out.length >= 3 ? out : mids;
}

const ringPath = (r: readonly Pt[]) => `M${r.map(([x, y]) => `${x} ${y}`).join(' L')} Z`;

/** The outline of what an alpha mask draws. Null when it draws nothing. */
export function outlineOfAlpha(alpha: ArrayLike<number>, w: number, h: number): MadeOutline | null {
  const rings = traceAlpha(alpha, w, h).map((r) => smoothRing(r));
  return outlineFromPaths(
    rings.filter((r) => r.length >= 3).map((r) => ({ d: ringPath(r) })),
    'nonzero',
  );
}

// The longest side a picture is traced at, px: about 0.1 mm a pixel on a 40 mm part.
const TRACE_PX = 480;

/** An SVG document drawn and traced (an icon, pasted elements). Null when it draws nothing or cannot be drawn. */
export async function outlineOfSvg(
  svg: string,
  width: number,
  height: number,
): Promise<MadeOutline | null> {
  const k = TRACE_PX / Math.max(width, height);
  const w = Math.max(1, Math.round(width * k));
  const h = Math.max(1, Math.round(height * k));
  const pad = 4;
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = w + pad * 2;
    canvas.height = h + pad * 2;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(img, pad, pad, w, h);
    const data = g.getImageData(0, 0, canvas.width, canvas.height).data;
    const alpha = new Uint8ClampedArray(canvas.width * canvas.height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]!;
    return outlineOfAlpha(alpha, canvas.width, canvas.height);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** An icon's line art, its strokes made thick enough to print, as an outline. */
export function outlineOfIconMarkup(markup: string): Promise<MadeOutline | null> {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 26 26" width="260" height="260" fill="none" ` +
    `stroke="#000" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${markup}</svg>`;
  return outlineOfSvg(svg, 26, 26);
}

/** Words in a face as their letters' outlines; traced from a picture of them when the face cannot be outlined. */
export async function outlineOfText(
  text: string,
  stack: string,
  fontCss: string,
): Promise<MadeOutline | null> {
  const words = text.trim() || 'Text';
  const esc = words.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="200" viewBox="0 0 2000 200">` +
    `<text x="10" y="150" font-size="140" font-weight="700" font-family="${stack.replace(/"/g, "'")}">${esc}</text></svg>`;
  try {
    const { outlineSvgText } = await import('@liveworkspace/vector-export/outline-svg');
    const outlined = await outlineSvgText(svg, fontCss);
    const paths = pathsOf(outlined);
    const made = outlineFromPaths(paths, 'nonzero');
    if (made) return made;
  } catch {
    // The face could not be outlined: its picture is traced.
  }
  return traceText(words, stack);
}

// Each <path> of an SVG with the transform that places it, read from the DOM as the browser lays it out.
function pathsOf(
  svg: string,
): { d: string; transform?: [number, number, number, number, number, number] }[] {
  const host = document.createElement('div');
  host.style.cssText =
    'position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden';
  const root = document.importNode(
    parseInert(svg, 'image/svg+xml').documentElement,
    true,
  ) as unknown as SVGSVGElement;
  host.appendChild(root);
  document.body.appendChild(host);
  try {
    const rootCtm = root.getCTM?.();
    const inv = rootCtm?.inverse();
    return [...root.querySelectorAll('path')].flatMap((p) => {
      const d = p.getAttribute('d');
      if (!d) return [];
      const m = (p as SVGGraphicsElement).getCTM?.();
      const rel = m && inv ? inv.multiply(m) : null;
      return [
        {
          d,
          ...(rel
            ? {
                transform: [rel.a, rel.b, rel.c, rel.d, rel.e, rel.f] as [
                  number,
                  number,
                  number,
                  number,
                  number,
                  number,
                ],
              }
            : {}),
        },
      ];
    });
  } finally {
    host.remove();
  }
}

async function traceText(words: string, stack: string): Promise<MadeOutline | null> {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  const font = `700 120px ${stack}`;
  try {
    await document.fonts?.load(font, words);
  } catch {
    // The fallback face draws it.
  }
  g.font = font;
  const w = Math.ceil(g.measureText(words).width) + 20;
  canvas.width = Math.min(4000, w);
  canvas.height = 170;
  g.font = font;
  g.textBaseline = 'alphabetic';
  g.fillText(words, 10, 130);
  const data = g.getImageData(0, 0, canvas.width, canvas.height).data;
  const alpha = new Uint8ClampedArray(canvas.width * canvas.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]!;
  return outlineOfAlpha(alpha, canvas.width, canvas.height);
}
