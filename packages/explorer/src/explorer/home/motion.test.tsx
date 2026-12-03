// Home's motion (motion.ts): a slide cut short by the next change starts from where it had got to, and places are
// judged by layout, never by a piece's slide or drag, so a drag passing several places never flings the pieces away
// (the flicker where everything vanished while dragging a pin).
import { render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { layoutRect, useFlip } from './motion';

type Box = { x: number; y: number };
// Each piece's layout place, and the translate it wears now (a slide in flight); its box on screen is both.
const layout = new Map<string, Box>();
const wearing = new Map<string, Box>();

function rectOf(el: Element): DOMRect {
  const key = (el as HTMLElement).dataset.flip;
  const at = key ? layout.get(key)! : { x: 0, y: 0 };
  const s = key ? (wearing.get(key) ?? { x: 0, y: 0 }) : { x: 0, y: 0 };
  return new DOMRect(at.x + s.x, at.y + s.y, 100, 100);
}

function Pieces({ order }: { order: string }) {
  const root = useRef<HTMLDivElement>(null);
  useFlip(root, [order]);
  return (
    <div ref={root}>
      {order.split(',').map((k) => (
        <div key={k} data-flip={k} />
      ))}
    </div>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  layout.clear();
  wearing.clear();
});

function stub() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf(this);
  });
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element) => {
    const s = wearing.get((el as HTMLElement).dataset.flip ?? '');
    return { transform: s ? `matrix(1, 0, 0, 1, ${s.x}, ${s.y})` : 'none' } as CSSStyleDeclaration;
  });
  const cancel = vi.fn();
  const animate = vi.fn<(keyframes: Keyframe[], options?: KeyframeAnimationOptions) => void>();
  Object.assign(HTMLElement.prototype, {
    animate,
    getAnimations: () => [{ cancel }],
  });
  return { animate, cancel };
}

describe('useFlip', () => {
  it('starts a cut-short slide from where it had got to, and never compounds', () => {
    const { animate, cancel } = stub();
    layout.set('a', { x: 0, y: 0 }).set('b', { x: 200, y: 0 });
    const { rerender } = render(<Pieces order="a,b" />);
    expect(animate).not.toHaveBeenCalled();

    // Swap: each slides from its old place.
    layout.set('a', { x: 200, y: 0 }).set('b', { x: 0, y: 0 });
    rerender(<Pieces order="b,a" />);
    expect(animate).toHaveBeenCalledTimes(2);
    expect(animate.mock.calls.map((c) => c[0][0]?.transform)).toEqual([
      'translate(200px, 0px)',
      'translate(-200px, 0px)',
    ]);

    // Swap back half way: `a` shows at 100 (layout 200, wearing -100) and must start from there, 100 from its
    // place at 0, not from its box on screen read as a layout place.
    animate.mockClear();
    wearing.set('a', { x: -100, y: 0 }).set('b', { x: 100, y: 0 });
    layout.set('a', { x: 0, y: 0 }).set('b', { x: 200, y: 0 });
    rerender(<Pieces order="a,b" />);
    expect(cancel).toHaveBeenCalled();
    const from = animate.mock.calls.map((c) => c[0][0]?.transform);
    expect(from).toEqual(['translate(100px, 0px)', 'translate(-100px, 0px)']);
  });
});

describe('layoutRect', () => {
  it('leaves out the translate a piece wears', () => {
    stub();
    layout.set('a', { x: 40, y: 60 });
    wearing.set('a', { x: 300, y: -500 });
    const el = document.createElement('div');
    el.dataset.flip = 'a';
    const r = layoutRect(el);
    expect([r.left, r.top]).toEqual([40, 60]);
  });
});
