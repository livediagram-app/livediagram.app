import { describe, expect, it } from 'vitest';
import type { Item } from './item';
import { TRASH_STATUS } from './board';
import {
  labelFieldsOf,
  labelUsage,
  labelUsageByField,
  matchLabels,
  planSpellingOf,
} from './label-usage';
import type { ItemTypeDef } from './item-types';
import { ITEMS_MAX } from './limits';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

// docs/specs/026-plan/plan-board.md "Working on a board": the label menu.
const card = (labels: unknown, status = 'todo'): Item =>
  ({ id: 'x', key: 1, type: 'task', fields: { title: 't', status, labels } }) as unknown as Item;

describe('labelUsage', () => {
  it('counts each label once per card, most used first then A to Z', () => {
    const uses = labelUsage([
      card(['seo', 'Copy']),
      card(['seo', 'seo', 'api']),
      card(['copy', 'Api']),
      card(undefined),
    ]);
    expect(uses).toEqual([
      { label: 'seo', count: 2 },
      { label: 'Api', count: 1 },
      { label: 'api', count: 1 },
      { label: 'Copy', count: 1 },
      { label: 'copy', count: 1 },
    ]);
  });

  it('forgets a label once no card outside the Trash carries it', () => {
    expect(labelUsage([card(['old'], TRASH_STATUS), card(['live'])])).toEqual([
      { label: 'live', count: 1 },
    ]);
    expect(labelUsage([])).toEqual([]);
  });

  it('counts a full plan (ITEMS_MAX, 5,000 cards) of 12 labels well within a frame', () => {
    const cards = Array.from({ length: ITEMS_MAX }, (_, i) =>
      card(Array.from({ length: 12 }, (_, j) => `label-${(i * 7 + j) % 300}`)),
    );
    // Generous against a busy machine (suggested-statuses.test.ts's budget): it measures a few milliseconds.
    const t0 = cpuNowMs();
    const uses = labelUsage(cards);
    expect(cpuNowMs() - t0).toBeLessThan(cpuBudgetMs(250));
    expect(uses).toHaveLength(300);
  });
});

// docs/specs/026-plan/item-types.md "Custom field kinds": each Labels field keeps its own pool.
const custom = (fields: Record<string, unknown>, status = 'todo'): Item =>
  ({ id: 'x', key: 1, type: 'task', fields: { title: 't', status, ...fields } }) as unknown as Item;

describe('labelUsage of a custom Labels field', () => {
  const cards = [
    custom({ labels: ['Bug'], 'f-area': ['Checkout', 'Search'] }),
    custom({ 'f-area': ['Checkout', 'Checkout', ''] }),
    custom({ 'f-area': ['Search'], 'f-team': ['Web'] }),
    custom({ 'f-area': ['Billing'] }, TRASH_STATUS),
    custom({ 'f-area': 'not a list' }),
  ];

  it('counts only that field, most used first, never the built-in labels', () => {
    expect(labelUsage(cards, 'f-area')).toEqual([
      { label: 'Checkout', count: 2 },
      { label: 'Search', count: 2 },
    ]);
    expect(labelUsage(cards)).toEqual([{ label: 'Bug', count: 1 }]);
    expect(labelUsage(cards, 'f-none')).toEqual([]);
  });

  it('leaves out cards in the Trash, per field', () => {
    expect(labelUsage(cards, 'f-area').some((u) => u.label === 'Billing')).toBe(false);
  });

  it('counts several fields in one pass, each its own, every asked field present', () => {
    const by = labelUsageByField(cards, ['labels', 'f-area', 'f-team', 'f-none']);
    expect([...by.keys()]).toEqual(['labels', 'f-area', 'f-team', 'f-none']);
    expect(by.get('f-area')).toEqual(labelUsage(cards, 'f-area'));
    expect(by.get('f-team')).toEqual([{ label: 'Web', count: 1 }]);
    expect(by.get('f-none')).toEqual([]);
    expect(labelUsageByField(cards, []).size).toBe(0);
  });

  it('takes a field’s own spelling: "checkout" picks the Area field’s "Checkout", not another field’s', () => {
    expect(planSpellingOf('checkout', labelUsage(cards, 'f-area'))).toBe('Checkout');
    expect(planSpellingOf('checkout', labelUsage(cards))).toBe('checkout');
  });

  it('counts a full plan of 12 labels in each of four fields within the same budget', () => {
    const fields = ['labels', 'f-a', 'f-b', 'f-c'];
    const many = Array.from({ length: ITEMS_MAX }, (_, i) => {
      const twelve = Array.from({ length: 12 }, (_, j) => `label-${(i * 7 + j) % 300}`);
      return custom(Object.fromEntries(fields.map((f) => [f, twelve])));
    });
    const t0 = cpuNowMs();
    const by = labelUsageByField(many, fields);
    expect(cpuNowMs() - t0).toBeLessThan(cpuBudgetMs(250));
    for (const f of fields) expect(by.get(f)).toHaveLength(300);
  });
});

describe('labelFieldsOf', () => {
  it('names the built-in Labels, then each custom Labels field once across the types', () => {
    const t = (id: string, custom: ItemTypeDef['custom']) => ({ id, custom }) as ItemTypeDef;
    expect(
      labelFieldsOf([
        t('bug', [
          { id: 'f-area', label: 'Area', kind: 'labels' },
          { id: 'f-size', label: 'Size', kind: 'text' },
        ]),
        t('story', [{ id: 'f-area', label: 'Area', kind: 'labels' }]),
        t('epic', undefined),
        t('task', [{ id: 'f-team', label: 'Team', kind: 'labels' }]),
      ]),
    ).toEqual(['labels', 'f-area', 'f-team']);
  });
});

describe('planSpellingOf', () => {
  const uses = [
    { label: 'Bug', count: 3 },
    { label: 'bug', count: 1 },
  ];
  it('takes the plan’s most used spelling, case aside', () => {
    expect(planSpellingOf('BUG', uses)).toBe('Bug');
    expect(planSpellingOf('new', uses)).toBe('new');
  });
});

describe('matchLabels', () => {
  const uses = [
    { label: 'frontend', count: 5 },
    { label: 'api', count: 4 },
    { label: 'Front door', count: 2 },
    { label: 'storefront', count: 1 },
  ];
  it('offers every label the card lacks before anything is typed', () => {
    expect(matchLabels(uses, ' ', ['API'])).toEqual({
      matches: [uses[0], uses[2], uses[3]],
      creatable: false,
    });
  });

  it('puts labels starting with the text before those containing it, case aside', () => {
    expect(matchLabels(uses, 'FRONT', [])).toEqual({
      matches: [uses[0], uses[2], uses[3]],
      creatable: true,
    });
    expect(matchLabels(uses, '#zz', [])).toEqual({ matches: [], creatable: true });
  });

  it('creates nothing a plan label or the card already spells', () => {
    expect(matchLabels(uses, 'Api', []).creatable).toBe(false);
    expect(matchLabels(uses, 'mine', ['Mine'])).toEqual({ matches: [], creatable: false });
  });
});
