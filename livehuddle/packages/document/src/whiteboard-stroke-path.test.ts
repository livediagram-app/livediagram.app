// docs/specs/009-elements/whiteboard.md "Strokes and their limits": a stroke draws as a smooth curve that keeps its
// corners, so a drawn box stays a box after the release's simplification.
import { describe, expect, it } from 'vitest';
import { fitBoardStroke, type WhiteboardStroke } from './whiteboard-marks';
import { strokeCorners, strokePathD } from './office-whiteboard';

const stroke = (p: number[]): WhiteboardStroke => ({
  id: 'm',
  by: 'k',
  tool: 'pen',
  ink: 'black',
  size: 1,
  p,
});

// A hand-drawn box, 200 x 120 from (100, 100): dense pointer samples round its four sides, with a little jitter.
function drawnBox(): { x: number; y: number }[] {
  let s = 7;
  const jitter = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 0.6;
  const corners = [
    { x: 100, y: 100 },
    { x: 300, y: 100 },
    { x: 300, y: 220 },
    { x: 100, y: 220 },
    { x: 100, y: 100 },
  ];
  const out: { x: number; y: number }[] = [];
  for (let k = 0; k < 4; k++) {
    const a = corners[k]!;
    const b = corners[k + 1]!;
    for (let i = 0; i < 60; i++) {
      const t = i / 60;
      out.push({ x: a.x + (b.x - a.x) * t + jitter(), y: a.y + (b.y - a.y) * t + jitter() });
    }
  }
  out.push(corners[4]!);
  return out;
}

// Every point the path's cubic segments pass through, sampled.
function pathSamples(d: string): { x: number; y: number }[] {
  const nums = (s: string) => s.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const [mx, my] = nums(d.slice(0, d.indexOf('C')));
  let at = { x: mx!, y: my! };
  const out = [at];
  for (const seg of d.split('C').slice(1)) {
    const [c1x, c1y, c2x, c2y, x, y] = nums(seg);
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      const u = 1 - t;
      out.push({
        x: u * u * u * at.x + 3 * u * u * t * c1x! + 3 * u * t * t * c2x! + t * t * t * x!,
        y: u * u * u * at.y + 3 * u * u * t * c1y! + 3 * u * t * t * c2y! + t * t * t * y!,
      });
    }
    at = { x: x!, y: y! };
  }
  return out;
}

// How far a point lies from the box's outline.
const offBox = (p: { x: number; y: number }) =>
  Math.min(
    Math.abs(p.y - 100) + Math.max(0, 100 - p.x, p.x - 300),
    Math.abs(p.y - 220) + Math.max(0, 100 - p.x, p.x - 300),
    Math.abs(p.x - 100) + Math.max(0, 100 - p.y, p.y - 220),
    Math.abs(p.x - 300) + Math.max(0, 100 - p.y, p.y - 220),
  );

describe('a stroke’s drawn path', () => {
  it('keeps a drawn box’s corners: the line never strays off the box', () => {
    const p = fitBoardStroke(drawnBox());
    const d = strokePathD(stroke(p));
    const worst = Math.max(...pathSamples(d).map(offBox));
    expect(worst).toBeLessThan(1.5);
    // It still passes through each corner.
    for (const c of [
      { x: 300, y: 100 },
      { x: 300, y: 220 },
      { x: 100, y: 220 },
    ])
      expect(Math.min(...pathSamples(d).map((q) => Math.hypot(q.x - c.x, q.y - c.y)))).toBeLessThan(
        1.5,
      );
  });

  it('finds the box’s three turns as corners, and none on a circle', () => {
    const box = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
      { x: 0, y: 1 },
    ];
    expect(strokeCorners(box)).toEqual([0, 1, 2, 3, 4]);
    const circle = Array.from({ length: 24 }, (_, i) => ({
      x: 300 + Math.cos((i / 24) * Math.PI * 2) * 60,
      y: 200 + Math.sin((i / 24) * Math.PI * 2) * 60,
    }));
    expect(strokeCorners(circle)).toEqual([0, 23]);
  });

  it('draws one smooth path for a curve, with a single move', () => {
    const d = strokePathD(stroke([0, 0, 10, 2, 10, 4, 8, 6]));
    expect(d.match(/M/g)).toHaveLength(1);
    expect(d.startsWith('M 0 0 C')).toBe(true);
  });

  it('breaks a box into runs but keeps one move', () => {
    const d = strokePathD(stroke([0, 0, 40, 0, 0, 40, -40, 0]));
    expect(d.match(/M/g)).toHaveLength(1);
    expect(d.match(/C/g)).toHaveLength(3);
  });
});
