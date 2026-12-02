import { describe, expect, it } from 'vitest';
import { MODEL_MAX_PAGES, type Model } from '@livedesign/model-engine';
import { roomForModelPage, withModel, withoutModel } from './model-pages';
import {
  ONE_PAGE_KINDS,
  lastPageOfTabKind,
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
const tabOf = (pages: Page[], models?: Record<string, Model>): Tab => ({
  id: 't',
  name: 'T',
  elements: [],
  pages,
  ...(models ? { models } : {}),
});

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

  // "One model a tab": a model tab holds its one model page.
  it('holds a model tab to its one page, and takes its model with it as it goes', () => {
    const tab = tabOf([newModelPage('m1')], { m1: model });
    expect(MODEL_MAX_PAGES).toBe(1);
    expect(roomForModelPage(tab)).toBe(false);
    expect(pageAdded(tab, 'model', 'm2')).toEqual({ refused: 'model_limit' });
    expect(pageAddedLike(tab, 'm1', 'm3')).toEqual({ refused: 'model_limit' });
    expect(pageDuplicated(tab, 'm1', 'copy-12345678')).toEqual({ refused: 'model_limit' });
    expect(pageBackgroundSet(tab, 'm1', {})).toEqual({ refused: 'background_not_offered' });
    // A tab stored with two (before one model a tab) still loses a page's model with the page.
    const two = tabOf([newModelPage('m1'), newModelPage('m2')], { m1: model, m2: model });
    const removed = pageRemoved(two, 'm1');
    if (!('tab' in removed)) throw new Error('refused');
    expect(Object.keys(removed.tab.models ?? {})).toEqual(['m2']);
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

// docs/specs/032-model/model-pages.md "One model a tab": a model tab holds its one model, so nothing adds another page.
describe('one model a tab', () => {
  it('offers no page to add another like on a model tab', () => {
    const tab = [{ id: 'm', kind: 'model' as const }];
    expect(ONE_PAGE_KINDS.has('model')).toBe(true);
    expect(lastPageOfTabKind(tab)).toBeUndefined();
  });
});
