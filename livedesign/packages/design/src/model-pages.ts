// Model pages in a tab (docs/specs/032-model/model-pages.md): a model page's parts are `Tab.models[pageId]`. Reading one
// (a page whose model is missing reads as an empty plate), writing one, and how many model pages a tab may hold.
import { MODEL_MAX_PAGES, emptyModel, modelsOf, type Model } from '@livedesign/model-engine';
import { pagesOf } from './page';

export { modelsOf, type Model } from '@livedesign/model-engine';

type ModelsTab = { pages?: unknown; pageOrientation?: unknown; models?: unknown };

/** A model page's model; a page whose model is missing reads as an empty plate. */
export function modelOfPage(tab: ModelsTab, pageId: string): Model {
  return modelsOf(tab)[pageId] ?? emptyModel();
}

/** Whether another model page fits in the tab (at most MODEL_MAX_PAGES). */
export function roomForModelPage(tab: ModelsTab): boolean {
  return pagesOf(tab).filter((p) => p.kind === 'model').length < MODEL_MAX_PAGES;
}

/** The tab with a model page's model set. Same tab back when the page is not a model page. */
export function withModel<T extends ModelsTab>(tab: T, pageId: string, model: Model): T {
  const page = pagesOf(tab).find((p) => p.id === pageId);
  if (!page || page.kind !== 'model') return tab;
  const raw = (tab.models && typeof tab.models === 'object' ? tab.models : {}) as Record<
    string,
    Model
  >;
  return { ...tab, models: { ...raw, [pageId]: model } };
}

/** The tab with a model page's model gone (its page stays). */
export function withoutModel<T extends ModelsTab>(tab: T, pageId: string): T {
  const raw = tab.models as Record<string, unknown> | undefined;
  if (!raw || !(pageId in raw)) return tab;
  const { [pageId]: _drop, ...rest } = raw;
  void _drop;
  const out = { ...tab } as T & { models?: unknown };
  if (Object.keys(rest).length > 0) out.models = rest;
  else delete out.models;
  return out;
}
