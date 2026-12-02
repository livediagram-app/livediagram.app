// One page as an export draws it (docs/specs/007-editor/pages-mode.md "Export"): exactly its
// sheet. The frame is the page's rect with no padding; the background is the page's own paint (the paper exports
// white): a fill, a gradient, a picture with its overlay, and a pattern; the elements are those that reach onto
// the page, cut off at its edges by the frame itself; and every element without colours of its own is inked for the
// page. The background is one SVG fragment, so the editor's SVG export, its PNG / PDF rasteriser and an agent's
// preview (apps/mcp) paint the same. Pure.
import { isLightColor, type CanvasSurface } from './colors';
import type { Element } from './index';
import { endpointPosition } from '@liveworkspace/element-model/geometry';
import { pageIsDark, pageSurface } from './page-content';
import { pageImageBlurSigma, pageImageOverlayColor, pageImageTone } from './page-image';
import type { LaidOutPage, PageBackground, PageFill } from './page';
import type { PageImageFill } from './page-image';
import { r2, xmlEscape } from '@liveworkspace/element-model/svg-render-primitives';
import { pageScreenRect, wireframeFrameSvg } from './wireframe-page';
import type { WireframeFrameTheme } from './wireframe-device-svg';
import { modelSketchSvg, type Model } from '@livedesign/model-engine';

// The pattern's pitch on a page, in px (the page panel's dots, grid and lines).
export const PAGE_PATTERN_PITCH = 24;

/** The elements' markup cut to a wireframe page's screen, and its overlay after them; as it is on
 *  any other page. */
export function withinPageFrame(
  frame: Pick<PageExportFrame, 'clipId' | 'overlaySvg'> | null | undefined,
  elementsSvg: string,
): string {
  if (!frame?.clipId) return elementsSvg;
  return `<g clip-path="url(#${frame.clipId})">${elementsSvg}</g>${frame.overlaySvg ?? ''}`;
}

/** The pattern's ink on a page: faint white on a dark fill, faint slate on a light one (and on the
 *  plain paper, whose sheet sets it by class on screen). */
export function pagePatternInk(background: PageBackground | undefined): string {
  return pageIsDark({ background }) ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.1)';
}

/**
 * The page's picture as SVG in canvas coordinates: its tone, the picture cropped to cover the rect
 * (when its bytes are at hand as `href`), then its overlay. Ids are prefixed with `id`.
 */
export function pageImageSvg(
  fill: PageImageFill,
  rect: { x: number; y: number; width: number; height: number },
  href: string | undefined,
  id: string,
): string {
  const box = `x="${r2(rect.x)}" y="${r2(rect.y)}" width="${r2(rect.width)}" height="${r2(rect.height)}"`;
  // Under it all, the picture's tone: what shows where its bytes cannot be read.
  const parts = [`<rect ${box} fill="${xmlEscape(pageImageTone({ tone: fill.tone }))}"/>`];
  if (href) {
    const align =
      fill.position === 'top' ? 'xMidYMin' : fill.position === 'bottom' ? 'xMidYMax' : 'xMidYMid';
    const img = `<image ${box} href="${xmlEscape(href)}" preserveAspectRatio="${align} slice"/>`;
    // A blurred picture (docs/specs/007-editor/pages-mode.md "Image backgrounds", Blur): a Gaussian blur, its edges
    // held solid by lifting the alpha the blur thinned back to opaque, inside the page's own rect.
    const sigma = pageImageBlurSigma(fill, rect);
    parts.push(
      sigma > 0
        ? `<defs><filter id="${id}-blur" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">` +
            `<feGaussianBlur stdDeviation="${r2(sigma)}"/>` +
            `<feComponentTransfer><feFuncA type="table" tableValues="1 1"/></feComponentTransfer></filter></defs>` +
            `<g filter="url(#${id}-blur)">${img}</g>`
        : img,
    );
  }
  const o = fill.overlay;
  if (o) {
    const colour = xmlEscape(pageImageOverlayColor(o));
    if (o.kind === 'fade') {
      parts.push(
        `<defs><linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1">` +
          `<stop offset="0" stop-color="${colour}" stop-opacity="0"/>` +
          `<stop offset="1" stop-color="${colour}" stop-opacity="${r2(o.strength)}"/>` +
          `</linearGradient></defs>`,
        `<rect ${box} fill="url(#${id}-fade)"/>`,
      );
    } else {
      parts.push(`<rect ${box} fill="${colour}" fill-opacity="${r2(o.strength)}"/>`);
    }
  }
  return parts.join('');
}

// The paper's colour in an export: the page as printed.
export const PAGE_EXPORT_PAPER = '#ffffff';

export type PageExportFrame = {
  bounds: { x: number; y: number; w: number; h: number };
  surface: CanvasSurface;
  // The page's background as SVG markup in canvas coordinates (defs included).
  backgroundSvg: string;
  // True when the page has no paper at all: a logo page on plain paper exported see-through
  // (docs/specs/007-editor/logo-pages.md "Export"), and a wireframe page round its device
  // (docs/specs/007-editor/wireframe-pages.md "Export").
  transparent: boolean;
  // A wireframe page's screen outline (SVG path data, canvas coordinates): what its elements are
  // cut off at. Absent: the frame's bounds cut them.
  clipPath?: string;
  // The id of the <clipPath> of it that `backgroundSvg` defines, for an SVG drawing it in one design.
  clipId?: string;
  // Markup drawn over the elements: a wireframe page's camera in its screen and its system bars.
  overlaySvg?: string;
  // Whether an element reaches onto the page (the rest are left out); an arrow by its resolved
  // ends, against the tab's elements.
  reaches: (el: Element, elements: readonly Element[]) => boolean;
};

// A CSS linear-gradient's line (docs: CSS Images 3) as SVG user-space end points: through the
// box's centre at the angle (0deg runs bottom to top, 90deg left to right), as long as the box's
// projection onto it.
export function pageGradientLine(
  fill: Extract<PageFill, { kind: 'gradient' }>,
  r: LaidOutPage['rect'],
) {
  const a = (fill.angle * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const half = (Math.abs(r.width * dx) + Math.abs(r.height * dy)) / 2;
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  return { x1: cx - dx * half, y1: cy - dy * half, x2: cx + dx * half, y2: cy + dy * half };
}

function patternTile(pattern: string, ink: string): string {
  const p = PAGE_PATTERN_PITCH;
  const fill = `fill="${xmlEscape(ink)}"`;
  if (pattern === 'dots') return `<circle cx="${p / 2}" cy="${p / 2}" r="1.6" ${fill}/>`;
  if (pattern === 'grid')
    return `<rect width="${p}" height="1" ${fill}/><rect width="1" height="${p}" ${fill}/>`;
  return `<rect y="${p - 1}" width="${p}" height="1" ${fill}/>`;
}

/** A photo page's composite filling its sheet. */
function photoImageSvg(
  r: { x: number; y: number; width: number; height: number },
  href: string,
): string {
  return `<image x="${r2(r.x)}" y="${r2(r.y)}" width="${r2(r.width)}" height="${r2(r.height)}" preserveAspectRatio="none" href="${xmlEscape(href)}"/>`;
}

// The transparency checkerboard's squares and colours where a photo's picture is not to hand: its two tones on light
// paper, and on dark paper (a view in dark chrome) slate-900 and slate-800, as the canvas draws it
// (docs/specs/031-photo/photo-pages.md "Background").
const PHOTO_CHECKER = 16;
const PHOTO_CHECKER_TONES = {
  light: ['#ffffff', '#e2e8f0'],
  dark: ['#0f172a', '#1e293b'],
} as const;

/** A photo page whose picture is not to hand: the checkerboard and a picture glyph at its centre. */
function photoPlaceholderSvg(
  r: { x: number; y: number; width: number; height: number },
  id: string,
  paper: string,
): string {
  const c = PHOTO_CHECKER;
  const [base, square] = PHOTO_CHECKER_TONES[isLightColor(paper) ? 'light' : 'dark'];
  const glyph = Math.max(24, Math.min(r.width, r.height) * 0.12);
  const gx = r.x + r.width / 2 - glyph / 2;
  const gy = r.y + r.height / 2 - glyph / 2;
  return (
    `<defs><pattern id="${id}-checker" patternUnits="userSpaceOnUse" x="${r2(r.x)}" y="${r2(r.y)}" width="${c * 2}" height="${c * 2}">` +
    `<rect width="${c * 2}" height="${c * 2}" fill="${base}"/><rect width="${c}" height="${c}" fill="${square}"/>` +
    `<rect x="${c}" y="${c}" width="${c}" height="${c}" fill="${square}"/></pattern></defs>` +
    `<rect x="${r2(r.x)}" y="${r2(r.y)}" width="${r2(r.width)}" height="${r2(r.height)}" fill="url(#${id}-checker)"/>` +
    `<g transform="translate(${r2(gx)} ${r2(gy)}) scale(${r2(glyph / 24)})" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">` +
    `<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></g>`
  );
}

export function pageExportFrame(
  page: LaidOutPage,
  {
    paper = PAGE_EXPORT_PAPER,
    idPrefix = 'lvd-page',
    transparentPaper = false,
    imageHref,
    photoHref,
    model,
    overFill,
    frameTheme,
  }: {
    // The plain paper's colour: white in an export; the canvas's own paper where a page is drawn
    // as the canvas shows it (the Map).
    paper?: string;
    // Prefixes the gradient and pattern ids: pages of different tabs share ids (every tab's first
    // page), so markup inlined beside other pages' (Contents thumbnails, the Map) needs its own.
    idPrefix?: string;
    // A logo page's plain paper is left out (a logo goes over other things); a fill is kept.
    transparentPaper?: boolean;
    // A page picture's bytes by gallery id (a data URL, export-tab-images), to embed. Without them
    // (the Map, Contents thumbnails) the page is painted in the picture's tone under its overlay.
    imageHref?: (imageId: string) => string | undefined;
    // A photo page's composite (its preview, or an export's own rendering) by page id
    // (docs/specs/031-photo/photo-pages.md "Exports and other views"); absent draws its
    // transparency checkerboard and a picture glyph.
    photoHref?: (pageId: string) => string | undefined;
    // A model page's parts (docs/specs/032-model/model-pages.md "Exports and other views"): with no picture of its
    // 3D view (`photoHref`), the page draws their sketch on its sheet.
    model?: (pageId: string) => Model | undefined;
    // Markup laid over the fill and under its pattern: a page's animated background as it stands when the
    // page is drawn (docs/specs/007-editor/pages-mode.md "Animated backgrounds"). The SVG's is an opaque
    // picture of the gradient with the motion painted in, so it takes the fill's place; laid over the pattern it
    // would hide it.
    overFill?: string;
    // The tab theme's colours, for a wireframe page's frame in the Theme look.
    frameTheme?: WireframeFrameTheme;
  } = {},
): PageExportFrame {
  // A wireframe page's paint is its screen's, inside its device (docs/specs/007-editor/
  // wireframe-pages.md "The screen"); any other page's is its sheet's.
  const device = wireframeFrameSvg(page, {
    dark: pageIsDark(page),
    ...(frameTheme ? { theme: frameTheme } : {}),
  });
  const r = device ? pageScreenRect(page) : page.rect;
  const { fill, pattern } = page.background ?? {};
  const id = `${idPrefix}-${page.id}`.replace(/[^a-zA-Z0-9-]/g, '');
  const rect = (paint: string) =>
    `<rect x="${r2(r.x)}" y="${r2(r.y)}" width="${r2(r.width)}" height="${r2(r.height)}" fill="${paint}"/>`;
  const parts: string[] = [];
  // A photo page is its picture: transparent where the photo is, in every export.
  const transparent =
    !!device || (transparentPaper && page.kind === 'logo' && !fill) || page.kind === 'photo';
  if (page.kind === 'photo') {
    const href = photoHref?.(page.id);
    parts.push(href ? photoImageSvg(r, href) : photoPlaceholderSvg(r, id, paper));
  } else if (page.kind === 'model') {
    // A model page is its 3D view's picture (docs/specs/032-model/model-pages.md "Exports and other views"); before one
    // is drawn, its sheet.
    const href = photoHref?.(page.id);
    const parts3d = href ? undefined : model?.(page.id);
    parts.push(
      href
        ? photoImageSvg(r, href)
        : rect(xmlEscape(paper)) + (parts3d?.parts.length ? modelSketchSvg(parts3d, r) : ''),
    );
  } else if (fill?.kind === 'gradient') {
    const l = pageGradientLine(fill, r);
    parts.push(
      `<defs><linearGradient id="${id}-fill" gradientUnits="userSpaceOnUse" x1="${r2(l.x1)}" y1="${r2(l.y1)}" x2="${r2(l.x2)}" y2="${r2(l.y2)}">` +
        `<stop offset="0" stop-color="${xmlEscape(fill.from)}"/><stop offset="1" stop-color="${xmlEscape(fill.to)}"/>` +
        `</linearGradient></defs>`,
      rect(`url(#${id}-fill)`),
    );
  } else if (fill?.kind === 'image') {
    // Offline Mode's inline bytes are the picture itself; a gallery id is looked up.
    const href = fill.imageId.startsWith('data:') ? fill.imageId : imageHref?.(fill.imageId);
    parts.push(pageImageSvg(fill, r, href, id));
  } else if (!transparent || device) {
    parts.push(rect(xmlEscape(fill?.color ?? paper)));
  }
  if (overFill) parts.push(overFill);
  if (pattern) {
    const p = PAGE_PATTERN_PITCH;
    parts.push(
      `<defs><pattern id="${id}-pattern" patternUnits="userSpaceOnUse" x="${r2(r.x)}" y="${r2(r.y)}" width="${p}" height="${p}">` +
        `${patternTile(pattern, pagePatternInk(page.background))}</pattern></defs>`,
      rect(`url(#${id}-pattern)`),
    );
  }
  const p = page.rect;
  return {
    bounds: { x: p.x, y: p.y, w: p.width, h: p.height },
    surface: pageSurface(page) ?? 'light',
    // A device's frame under its screen, the screen's paint cut to its rounded outline.
    backgroundSvg: device
      ? `<defs><clipPath id="${id}-screen"><path d="${device.screen}"/></clipPath></defs>` +
        device.under +
        `<g clip-path="url(#${id}-screen)">${parts.join('')}</g>`
      : parts.join(''),
    transparent,
    ...(device ? { clipPath: device.screen, clipId: `${id}-screen`, overlaySvg: device.over } : {}),
    reaches: (el, elements) => {
      const overlaps = (x: number, y: number, rr: number, b: number) =>
        x <= p.x + p.width && rr >= p.x && y <= p.y + p.height && b >= p.y;
      if (el.type !== 'arrow') return overlaps(el.x, el.y, el.x + el.width, el.y + el.height);
      const a = endpointPosition(el.from, elements as Element[]);
      const b = endpointPosition(el.to, elements as Element[]);
      return overlaps(
        Math.min(a.x, b.x),
        Math.min(a.y, b.y),
        Math.max(a.x, b.x),
        Math.max(a.y, b.y),
      );
    },
  };
}
