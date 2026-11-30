import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createShape, renderElementsToSvg, type Element, type Tab } from '@livehuddle/document';
import { OFFICE_ART_HREF } from '@/components/hero-office/HeroOffice';
import {
  depthScale,
  FURNITURE_SCALE,
  PIECES,
  STAGE,
  type Piece,
} from '@/components/hero-office/scene';

// The landing hero's office furniture (docs/specs/019-marketing/marketing-site.md "Hero"), drawn by the editor's own
// SVG renderer from the scene file, so every piece is the piece a Space draws. Three drawings: the rugs, the room's
// furniture, and the parts that stand in front of the team (a desk chair's back over its sitter, the meeting table's top over those
// round it). This test is both the generator and the guard: it fails when a committed drawing drifts from what the
// renderer makes today, and `HERO_OFFICE_WRITE=1 vitest run lib/hero-office-art.test.tsx` writes them afresh.

const appPath = (rel: string) => fileURLToPath(new URL(`../${rel}`, import.meta.url));

/** A piece as a canvas element: its default size at the furniture's scale and its depth, its foot on (x, y). */
function elementOf(piece: Piece, id: string): Element {
  const base = createShape(piece.kind, 0, 0) as Element & { width: number; height: number };
  const k = FURNITURE_SCALE * depthScale(piece.y) * (piece.size ?? 1);
  const width = Math.round(base.width * k);
  const height = Math.round(base.height * k);
  return {
    ...base,
    id,
    x: Math.round(piece.x - width / 2),
    y: Math.round(piece.y - height),
    width,
    height,
    label: '',
    ...(piece.facing ? { chairFacing: piece.facing } : {}),
    ...(piece.fill ? { fillColor: piece.fill } : {}),
  } as Element;
}

/** The renderer's drawing of some elements, less its own frame and paper: just the pieces, in stage coordinates. */
function drawn(elements: Element[]): string {
  const tab = { id: 'hero', name: 'Hero', elements } as unknown as Tab;
  const svg = renderElementsToSvg(tab, { padding: 0, background: '#ffffff' });
  const open = svg.indexOf('>') + 1;
  const paper = svg.indexOf('/>', open) + 2;
  return svg.slice(paper, svg.lastIndexOf('</svg>')).trim();
}

const frame = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${STAGE.width}" height="${STAGE.height}" viewBox="0 0 ${STAGE.width} ${STAGE.height}">\n${body}\n</svg>\n`;

const isRug = (p: Piece) => p.kind === 'rug';

/** The rugs, a drawing of their own so the dark appearance can lay them down dimmer. */
function rugsSvg(): string {
  return frame(drawn(PIECES.flatMap((p, i) => (isRug(p) ? [elementOf(p, `rug-${i}`)] : []))));
}

function backSvg(): string {
  return frame(drawn(PIECES.flatMap((p, i) => (isRug(p) ? [] : [elementOf(p, `office-${i}`)]))));
}

/** Each piece that stands in front of the team, drawn again and cut to the part of it from `frontFrom` down. */
function frontSvg(): string {
  const parts = PIECES.flatMap((piece, i) => {
    if (piece.frontFrom === undefined) return [];
    const el = elementOf(piece, `front-${i}`) as Element & {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    const top = Math.round(el.y + el.height * piece.frontFrom);
    const clip = `front-clip-${i}`;
    return [
      `<clipPath id="${clip}"><rect x="${el.x - 20}" y="${top}" width="${el.width + 40}" height="${el.y + el.height + 20 - top}"/></clipPath>` +
        `<g clip-path="url(#${clip})">${drawn([el])}</g>`,
    ];
  });
  return frame(parts.join('\n'));
}

const DRAWINGS = [
  { file: 'rugs', svg: rugsSvg },
  { file: 'back', svg: backSvg },
  { file: 'front', svg: frontSvg },
] as const;

describe('the hero office drawings', () => {
  for (const { file, svg } of DRAWINGS) {
    it(`public${OFFICE_ART_HREF(file)} is the renderer's drawing of the scene today`, () => {
      const path = appPath(`public${OFFICE_ART_HREF(file)}`);
      const today = svg();
      if (process.env.HERO_OFFICE_WRITE === '1') writeFileSync(path, today);
      expect(readFileSync(path, 'utf8')).toBe(today);
    });
  }

  it('draws every piece of the scene, and keeps each drawing light', () => {
    // Each piece draws something of its own: a kind the renderer does not know would draw nothing.
    PIECES.forEach((piece, i) =>
      expect(drawn([elementOf(piece, `p${i}`)]).length).toBeGreaterThan(200),
    );
    // The drawings are fetched once each, after the page's first paint: keep them small.
    expect(rugsSvg().length + backSvg().length + frontSvg().length).toBeLessThan(120_000);
  });
});
