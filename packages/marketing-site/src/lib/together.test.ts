import { canonicalScope } from '@liveworkspace/help-registry';
import { allArticles } from '@liveworkspace/help-registry/catalogue';
import { APP_SITES } from '@liveworkspace/sites';
import { describe, expect, it } from 'vitest';
import { ART_KEYS } from '../components/together/TogetherArt';
import {
  handoffSpans,
  PRODUCT_HANDOFF_LIMIT,
  routeFor,
  TOGETHER,
  togetherFor,
  togetherHref,
} from './together';

const APP_IDS = new Set(APP_SITES.map((s) => s.id));
const appOf = (id: string) => id.replace(/\.app$/, '');

describe('how work moves between the apps', () => {
  it('joins only listed apps, never one with itself', () => {
    for (const card of TOGETHER) {
      for (const id of [...card.from, ...(card.to ?? [])])
        expect(APP_IDS.has(id), card.key).toBe(true);
      for (const id of card.to ?? []) expect(card.from, card.key).not.toContain(id);
    }
  });

  it('links each help card to a real article for one of its apps, on its canonical address', () => {
    for (const card of TOGETHER) {
      if (card.link.kind !== 'help') continue;
      const path = card.link.path;
      const article = allArticles.find((a) => `${a.categorySlug}/${a.slug}` === path);
      expect(article, card.key).toBeDefined();
      const apps = [...card.from, ...(card.to ?? [])].map(appOf);
      expect(
        (article!.apps ?? []).some((a) => apps.includes(a)),
        card.key,
      ).toBe(true);
      expect(card.link.scope, card.key).toBe(canonicalScope(article!, 'all'));
      expect(togetherHref(card.link), card.key).toMatch(new RegExp(`/help/${path}/$`));
    }
  });

  it('has unique keys and Title Case names', () => {
    expect(new Set(TOGETHER.map((c) => c.key)).size).toBe(TOGETHER.length);
    const small = new Set(['a', 'an', 'and', 'as', 'from', 'in', 'of', 'the', 'to']);
    for (const card of TOGETHER)
      for (const [i, word] of card.title.split(' ').entries())
        if (i === 0 || !small.has(word)) expect(word[0], card.title).toBe(word[0]!.toUpperCase());
  });

  it('names no price, paid tier or unlisted connection', () => {
    for (const card of TOGETHER)
      expect(`${card.title} ${card.body}`, card.key).not.toMatch(
        /\b(pro|paid|price|pricing|subscription|mcp)\b|\u2014/i,
      );
  });

  it('gives each product the handoffs it takes part in, at most five, and its suite cards', () => {
    for (const { id } of APP_SITES) {
      const { handoffs, suite } = togetherFor(id);
      expect(handoffs.length, id).toBeGreaterThanOrEqual(2);
      expect(handoffs.length, id).toBeLessThanOrEqual(PRODUCT_HANDOFF_LIMIT);
      expect(
        suite.map((c) => c.key),
        id,
      ).toContain('ask-ai');
      for (const card of [...handoffs, ...suite])
        expect([...card.from, ...(card.to ?? [])], card.key).toContain(id);
      expect(handoffs.every((c) => !c.suite)).toBe(true);
    }
    expect(togetherFor('livediagram.app').handoffs[0]!.key).toBe('send-to-plan');
    expect(togetherFor('liveknowledge.app').handoffs.map((c) => c.key)).toContain(
      'send-to-diagram',
    );
    expect(togetherFor('livehuddle.app').handoffs.map((c) => c.key)).not.toContain(
      'send-to-diagram',
    );
    expect(togetherFor('liveknowledge.app').suite.map((c) => c.key)).not.toContain(
      'start-a-project',
    );
  });

  it('shows every card on liveworkspace.app, each handoff with a drawing', () => {
    const { handoffs, suite } = togetherFor();
    expect(handoffs.length + suite.length).toBe(TOGETHER.length);
    expect(suite.map((c) => c.key)).toEqual(['ask-ai', 'automations', 'start-a-project']);
    for (const card of handoffs) expect(ART_KEYS, card.key).toContain(card.key);
    expect(TOGETHER.filter((c) => c.suite)).toHaveLength(suite.length);
  });

  it('names each link after its feature, never a bare "How It Works"', () => {
    for (const card of TOGETHER)
      expect(card.link.label, card.key).toMatch(/^(How \S.+ works?|Start a Project)$/);
  });

  it('sizes the handoff grid so no row of three or two has a hole', () => {
    for (let n = 1; n <= 9; n++) {
      const spans = handoffSpans(n);
      expect(spans).toHaveLength(n);
      expect(spans.reduce((t, s) => t + s.lg, 0) % 3, `lg ${n}`).toBe(0);
      expect(spans.reduce((t, s) => t + s.sm, 0) % 2, `sm ${n}`).toBe(0);
      // A wide first card only where the count would not fill rows of three on its own.
      expect(spans[0]!.lg >= 2, `first ${n}`).toBe(n % 3 !== 0);
    }
    expect(handoffSpans(5).map((s) => s.lg)).toEqual([2, 1, 1, 1, 1]);
    expect(handoffSpans(4).map((s) => s.lg)).toEqual([2, 1, 1, 2]);
    expect(handoffSpans(6).map((s) => s.lg)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(handoffSpans(0)).toEqual([]);
  });

  it('routes a card through the product it is shown on', () => {
    const card = (key: string) => TOGETHER.find((c) => c.key === key)!;
    expect(routeFor(card('send-to-plan'), 'livediagram.app')).toEqual({
      from: [{ kind: 'app', id: 'livediagram.app' }],
      to: [{ kind: 'app', id: 'liveplanner.app' }],
      both: false,
    });
    expect(routeFor(card('send-to-plan'), 'liveplanner.app').from).toEqual([{ kind: 'any' }]);
    expect(routeFor(card('live-data'), 'livediagram.app').to).toEqual([
      { kind: 'app', id: 'livediagram.app' },
    ]);
    expect(routeFor(card('live-data')).to).toHaveLength(3);
    expect(routeFor(card('diagrams-and-plans')).both).toBe(true);
    expect(routeFor(card('embed-file'), 'livedesign.app')).toEqual({
      from: [{ kind: 'app', id: 'livedesign.app' }],
      to: [{ kind: 'any' }],
      both: true,
    });
    expect(routeFor(card('embed-file'))).toEqual({
      from: [{ kind: 'every' }],
      to: null,
      both: false,
    });
  });

  it('keeps a page link relative on liveworkspace.app and absolute on a product site', () => {
    const link = { kind: 'page', href: '/kits', label: 'Start a Project' } as const;
    expect(togetherHref(link)).toBe('/kits');
    expect(togetherHref(link, false)).toMatch(/^https?:\/\/.+\/kits$/);
  });
});
