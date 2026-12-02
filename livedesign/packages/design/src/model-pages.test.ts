import { describe, expect, it } from 'vitest';
import { MODEL_MAX_PAGES, type Model } from '@livedesign/model-engine';
import { modelOfPage, roomForModelPage, withModel, withoutModel } from './model-pages';
import {
  newModelPage,
  pageDimensions,
  pageHasOrientation,
  pageKindOf,
  pageLabel,
  pageMargin,
  pagesOf,
  withPages,
  type Page,
} from './page';
import {
  pageAdded,
  pageAddedLike,
  pageBackgroundSet,
  pageDuplicated,
  pageRemoved,
} from './pages-edits';
import { withPageKindChosen } from './page-units';
import { mergeSaveOverStored, parseTabSaveChanges, tabSaveChanges } from './tab-save-changes';
import type { Tab } from './index';

const model: Model = {
  parts: [
    { id: 'a', shape: 'box', size: [20, 20, 20], at: [0, 0, 0], colour: '#3b82f6', group: 'g' },
    {
      id: 'b',
      shape: 'cylinder',
      size: [5, 5, 30],
      at: [0, 0, 0],
      colour: '#3b82f6',
      hole: true,
      group: 'g',
    },
  ],
};
const tabOf = (pages: Page[], models?: Record<string, Model>): Tab =>
  ({ id: 't', name: 'T', elements: [], pages, ...(models ? { models } : {}) }) as Tab;

describe('model pages', () => {
  it('reads a stored model page as its landscape viewport, never painted', () => {
    const [p] = pagesOf({
      pages: [
        {
          id: 'm',
          orientation: 'portrait',
          size: 'a4',
          kind: 'model',
          name: 'Hook',
          locked: true,
          background: { fill: { kind: 'solid', color: '#000000' } },
        },
      ],
    });
    expect(p).toEqual({
      id: 'm',
      orientation: 'landscape',
      size: 'model',
      name: 'Hook',
      kind: 'model',
      locked: true,
    });
    expect(pageKindOf(p!)).toBe('model');
    expect(pageDimensions(p!)).toEqual({ width: 1600, height: 1000 });
    expect(pageHasOrientation(p!)).toBe(false);
    expect(pageMargin(p!)).toBe(0);
    expect(pageLabel({ ...p!, name: undefined }, 0, 2)).toBe('Page 1 · 3D Model');
    expect(pageLabel(p!, 0, 2, undefined, { width: 256, depth: 256 })).toBe(
      'Hook · 256 x 256 mm · 3D Model',
    );
    // A blank page never takes the model size.
    expect(
      pagesOf({ pages: [{ id: 'x', orientation: 'portrait', size: 'model' }] })[0]!.size,
    ).toBeUndefined();
  });

  it('chooses the first page as a model page with an empty plate', () => {
    const tab = withPageKindChosen(
      tabOf([{ id: 'p', orientation: 'portrait', name: 'Mine' }]),
      'p',
      'model',
    )!;
    expect(tab.pages[0]).toMatchObject({ kind: 'model', size: 'model', name: 'Mine' });
    expect(tab.models).toEqual({ p: { parts: [] } });
  });

  it('adds, duplicates and removes model pages, their models with them', () => {
    let tab = tabOf([newModelPage('m1')], { m1: model });
    const added = pageAdded(tab, 'model', 'm2');
    if (!('tab' in added)) throw new Error('refused');
    tab = added.tab;
    expect(modelOfPage(tab, 'm2')).toEqual({ parts: [] });
    const like = pageAddedLike(tab, 'm1', 'm3');
    if (!('tab' in like)) throw new Error('refused');
    expect(pagesOf(like.tab).map((p) => p.kind)).toEqual(['model', 'model', 'model']);
    const dup = pageDuplicated(tab, 'm1', 'copy-12345678');
    if (!('tab' in dup)) throw new Error('refused');
    const copy = modelOfPage(dup.tab, 'copy-12345678');
    expect(copy.parts).toHaveLength(2);
    expect(copy.parts[0]!.id).not.toBe('a');
    expect(copy.parts[0]!.group).toBe(copy.parts[1]!.group);
    expect(copy.parts[0]!.group).not.toBe('g');
    const removed = pageRemoved(dup.tab, 'm1');
    if (!('tab' in removed)) throw new Error('refused');
    expect(Object.keys(removed.tab.models ?? {})).not.toContain('m1');
    expect(pageBackgroundSet(tab, 'm1', {})).toEqual({ refused: 'background_not_offered' });
  });

  it('holds a tab to ten model pages', () => {
    const pages = Array.from({ length: MODEL_MAX_PAGES }, (_, i) => newModelPage(`m${i}`));
    const tab = tabOf(pages);
    expect(roomForModelPage(tab)).toBe(false);
    expect(pageAdded(tab, 'model', 'more')).toEqual({ refused: 'model_limit' });
    expect(pageDuplicated(tab, 'm0', 'more')).toEqual({ refused: 'model_limit' });
  });

  it('sets and clears a page’s model', () => {
    const tab = tabOf([newModelPage('m'), { id: 'x', orientation: 'portrait' }]);
    expect(withModel(tab, 'x', model)).toBe(tab);
    expect(withModel(tab, 'gone', model)).toBe(tab);
    const set = withModel(tab, 'm', model);
    expect(set.models).toEqual({ m: model });
    expect(withoutModel(set, 'm').models).toBeUndefined();
    expect(withoutModel(tab, 'm')).toBe(tab);
    const two = withModel(withPages(set, [newModelPage('m'), newModelPage('n')]), 'n', model);
    expect(Object.keys(withoutModel(two, 'm').models!)).toEqual(['n']);
  });

  it('merges a save over the stored tab model by model', () => {
    const pages = [newModelPage('a'), newModelPage('b')];
    const base = tabOf(pages, { a: { parts: [] }, b: { parts: [] } });
    // We changed a; a peer meanwhile changed b.
    const mine = tabOf(pages, { a: model, b: { parts: [] } });
    const stored = tabOf(pages, { a: { parts: [] }, b: model });
    const changes = tabSaveChanges(base, mine);
    expect(changes.models).toEqual(['a']);
    expect(parseTabSaveChanges({ models: ['a'] })).toEqual({ models: ['a'] });
    const merged = mergeSaveOverStored(stored, mine, changes);
    expect(merged.models).toEqual({ a: model, b: model });
    // A save that names nothing takes every saved model over the stored ones.
    expect(mergeSaveOverStored(stored, mine, {}).models).toEqual({ a: model, b: { parts: [] } });
    expect(mergeSaveOverStored(tabOf(pages), tabOf(pages), {}).models).toBeUndefined();
  });
});
