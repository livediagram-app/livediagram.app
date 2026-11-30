import { describe, expect, it } from 'vitest';
import { bubbleBox, lines, sayCss, timeline, walkerCss, type Line } from './motion';
import { CAST, depthScale, LOOP, STAGE, type Walker } from './scene';

// docs/specs/019-marketing/marketing-site.md "Hero": the office's walks fill one loop and come back to where they
// began, and every line is said where it can be read, one at a time where two would meet.

const walkers = CAST.filter((c): c is Walker => c.kind === 'walk');

describe('the hero office walks', () => {
  it.each(walkers.map((w) => [w.name, w] as const))(
    '%s walks one whole loop, stop to stop',
    (_, w) => {
      const segs = timeline(w);
      expect(segs[0]!.from).toBe(0);
      expect(segs.at(-1)!.to).toBeCloseTo(LOOP, 6);
      for (let i = 1; i < segs.length; i++) expect(segs[i]!.from).toBeCloseTo(segs[i - 1]!.to, 6);
      // Ends where it began, so the loop joins up.
      const last = segs.at(-1)!;
      expect(last.kind === 'walk' && last.b).toEqual(w.stops[0]);
    },
  );

  it.each(walkers.map((w) => [w.name, w] as const))(
    "%s's keyframes run 0% to 100% in order, and stand still at every stop",
    (_, w) => {
      const css = walkerCss(w, 'x');
      const move = css.match(/@keyframes hh-move-x\{(.*?)\}@keyframes/)![1]!;
      const stops = [...move.matchAll(/([\d.]+)%\{/g)].map((m) => Number(m[1]));
      expect(stops[0]).toBe(0);
      expect(stops.at(-1)).toBe(100);
      for (let i = 1; i < stops.length; i++)
        expect(stops[i]!).toBeGreaterThanOrEqual(stops[i - 1]!);
      // Every keyframe that places it on a stop has it standing, legs still.
      for (const m of move.matchAll(/\{transform:[^;]+;--hh-stride:(\d)\}/g))
        expect(m[1]).toBe('0');
    },
  );

  it('throws on a walk too long for the loop, rather than running fast', () => {
    const far: Walker = {
      ...walkers[0]!,
      stops: [
        { x: 0, y: 200, hold: 1 },
        { x: 5000, y: 200, hold: 1 },
      ],
    };
    expect(() => timeline(far)).toThrow(/longer than the loop/);
  });

  it('draws things further back smaller, never larger than at the front', () => {
    expect(depthScale(0)).toBe(0.8);
    expect(depthScale(10_000)).toBe(1);
    expect(depthScale(300)).toBeGreaterThan(depthScale(200));
  });
});

describe('the hero office lines', () => {
  const said = lines();
  const box = (l: Line) => bubbleBox(l);
  const meet = (a: Line, b: Line) => {
    const p = box(a);
    const q = box(b);
    return (
      p.left < q.left + q.width &&
      q.left < p.left + p.width &&
      p.top < q.top + q.height &&
      q.top < p.top + p.height
    );
  };
  const together = (a: Line, b: Line) => a.at < b.at + b.for && b.at < a.at + a.for;

  it('says something warm and short about meeting, within the loop', () => {
    expect(said.length).toBeGreaterThanOrEqual(5);
    for (const l of said) {
      expect(l.text.length).toBeLessThanOrEqual(24);
      expect(l.at).toBeGreaterThanOrEqual(0);
      expect(l.at + l.for).toBeLessThanOrEqual(LOOP);
      expect(l.for).toBeGreaterThan(2);
    }
  });

  it('keeps every bubble on the stage', () => {
    for (const l of said) {
      const b = box(l);
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.left + b.width).toBeLessThanOrEqual(STAGE.width);
      expect(b.top).toBeGreaterThanOrEqual(0);
    }
  });

  it('never shows two bubbles that would meet at the same time', () => {
    for (const a of said)
      for (const b of said) if (a !== b && meet(a, b)) expect(together(a, b)).toBe(false);
  });

  it('fades each line in and out over the loop', () => {
    const css = sayCss('x', 2, 4);
    expect(css).toContain('@keyframes hh-say-x{0%{opacity:0');
    expect(css).toContain('100%{opacity:0');
    expect(css).toContain('.hh-say-x{animation-name:hh-say-x}');
  });
});
