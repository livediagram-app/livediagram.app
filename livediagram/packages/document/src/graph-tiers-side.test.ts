import { describe, expect, it } from 'vitest';
import { keepBest } from './graph-tiers-arrange';
import { tierOptions } from './graph-tiers';
import { isBoxed, type BoxedElement, type Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers": the outside systems in a column beside, the best
// of each kind drawn, and groups nested in groups.

const n = (id: string, label: string, shape?: string) => ({
  id,
  label,
  ...(shape ? { shape } : {}),
});
const shop = {
  nodes: [
    n('web', 'Web app', 'actor'),
    n('gw', 'API gateway', 'hexagon'),
    n('cat', 'Catalogue service'),
    n('cart', 'Cart service'),
    n('ord', 'Order service'),
    n('pay', 'Payment service'),
    n('catdb', 'Catalogue DB', 'cylinder'),
    n('cartdb', 'Cart cache', 'cylinder'),
    n('orddb', 'Orders DB', 'cylinder'),
    n('paydb', 'Payments DB', 'cylinder'),
    n('stripe', 'Stripe', 'cloud'),
    n('mail', 'Email provider', 'cloud'),
  ],
  edges: [
    ['web', 'gw'],
    ['gw', 'cat'],
    ['gw', 'cart'],
    ['gw', 'ord'],
    ['cat', 'catdb'],
    ['cart', 'cartdb'],
    ['ord', 'orddb'],
    ['pay', 'paydb'],
    ['ord', 'pay'],
    ['pay', 'stripe'],
    ['ord', 'mail'],
  ].map(([from, to]) => ({ from: from!, to: to! })),
};
let k = 0;
const ids = () => `s${++k}`;
const box = (els: Element[], id: string) => els.find((e) => e.id === id) as BoxedElement;
const right = (b: BoxedElement) => b.x + b.width;
const bottom = (b: BoxedElement) => b.y + b.height;

describe('keepBest', () => {
  const k = (score: number, side: boolean) => ({ score, side });

  it('keeps the best, then the best of the other kind, then the rest by score', () => {
    const all = [k(0.5, false), k(0.9, true), k(0.8, true), k(0.4, false)];
    expect(keepBest(all, 1)).toEqual([k(0.9, true)]);
    expect(keepBest(all, 2)).toEqual([k(0.9, true), k(0.5, false)]);
    expect(keepBest(all, 3)).toEqual([k(0.9, true), k(0.8, true), k(0.5, false)]);
  });

  it('keeps what there is of one kind, and nothing when asked for none', () => {
    expect(keepBest([k(0.2, false), k(0.3, false)], 2)).toEqual([k(0.3, false), k(0.2, false)]);
    expect(keepBest([k(0.2, false)], 0)).toEqual([]);
    expect(keepBest([], 2)).toEqual([]);
  });
});

describe('tierOptions', () => {
  it('offers the outside systems in a column beside the rows, and each beside its one user', () => {
    const options = tierOptions(shop, { axis: 'TB', makeEdgeId: ids }, 2)!;
    expect(options).toHaveLength(2);
    const services = ['cat', 'cart', 'ord', 'pay'];
    const beside = options.find((els) =>
      services.every((s) => right(box(els, s)) < box(els, 'stripe').x),
    );
    // Each outside system in its one user's row, just after it.
    const byUser = options.find((els) =>
      [
        ['stripe', 'pay'],
        ['mail', 'ord'],
      ].every(
        ([x, user]) =>
          box(els, x!).y < bottom(box(els, user!)) &&
          bottom(box(els, x!)) > box(els, user!).y &&
          box(els, x!).x > right(box(els, user!)),
      ),
    );
    expect(beside).toBeDefined();
    expect(byUser).toBeDefined();
    // Beside, an outside system stands level with the rows it serves, not above the clients.
    expect(box(beside!, 'stripe').y).toBeGreaterThan(box(beside!, 'web').y);
    // Every node once, every line kept, in both.
    for (const els of options) {
      expect(els.filter(isBoxed)).toHaveLength(shop.nodes.length);
      expect(els.filter((e) => e.type === 'arrow')).toHaveLength(shop.edges.length);
    }
  });

  it('frames a group inside its group, each round its own members', () => {
    const nested = {
      ...shop,
      clusters: [
        { id: 'core', label: 'Core', members: ['cat', 'cart', 'orders'] },
        { id: 'orders', label: 'Orders', members: ['ord', 'pay'] },
      ],
    };
    const els = tierOptions(nested, { axis: 'TB', makeEdgeId: ids }, 1)![0]!;
    const inside = (inner: BoxedElement, outer: BoxedElement) =>
      inner.x >= outer.x &&
      inner.y >= outer.y &&
      right(inner) <= right(outer) &&
      bottom(inner) <= bottom(outer);
    const [core, orders] = [box(els, 'core'), box(els, 'orders')];
    expect(core.type === 'shape' && core.shape).toBe('frame');
    expect(orders.type === 'shape' && orders.shape).toBe('frame');
    expect(inside(orders, core)).toBe(true);
    for (const m of ['ord', 'pay']) expect(inside(box(els, m), orders)).toBe(true);
    for (const m of ['cat', 'cart']) {
      expect(inside(box(els, m), core)).toBe(true);
      expect(inside(box(els, m), orders)).toBe(false);
    }
    // The outer frame first, so the inner draws over it.
    expect(els.indexOf(core)).toBeLessThan(els.indexOf(orders));
  });
});
