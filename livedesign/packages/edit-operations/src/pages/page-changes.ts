// An agent's page changes applied to a tab (docs/specs/024-agents/pages-for-agents.md
// "change_pages"), through the page panel's own edits (@livedesign/design pages-edits) so
// an agent's edit is a person's. In order, each against the tab as the ones before it left it; the
// first refusal stops them all and nothing is written.
import { layoutNamed } from '@liveworkspace/edit-operations/layout-named';
import type {
  LayoutText,
  LayoutTextSlot,
  PagesRefusal,
  PageBackgroundInput,
  PageChange,
} from '@livedesign/api-schema';
import {
  elementIdsOnPage,
  pagesOf,
  layOutPages,
  nextPageId,
  offersPageKindChoice,
  pageAdded,
  PAGE_GRADIENT_ANGLE,
  pageBackgroundSet,
  pageBackgroundSpread,
  pageDuplicated,
  pageKindOf,
  pageLaidOut,
  themedForTab,
  pageIsDark,
  pageLockSet,
  pageMovedTo,
  pageRemoved,
  pageRenamed,
  pageResized,
  pageSizesFor,
  tabPageKind,
  pageTurned,
  pageDeviceSet,
  pageDeviceClass,
  pageUnits,
  withPageKindChosen,
  withPhoto,
  blankPhoto,
  photoOfPage,
  modelOfPage,
  withModel,
  tabWithTheme,
  type Page,
  type PageBackground,
  type PageEdit,
  type PageEditRefusal,
  type PageKind,
  type Tab,
  plural,
} from '@livedesign/design';
import { buildPageLayout, layoutCatalogueFor } from '@livedesign/templates';
import {
  SURFACES,
  plateOf,
  setPlate,
  setSurface,
  surfaceOf,
  meshIdsOf,
} from '@livedesign/model-engine';
import { enterPages, type PagesIds } from './enter';
import { layoutTextOf } from './layout-text';
import { pageLabel, pageSummaries, resolvePage, sizeLabel } from './summary';

// `laid`: the texts of each page a change laid out, by page id, the last layout each took (pages-for-agents.md "A
// laid-out page's texts").
export type PageChangesOutcome =
  { tab: Tab; lines: string[]; laid: Map<string, LayoutTextSlot[]> } | { refusal: PagesRefusal };

const CODE: Record<PageEditRefusal, PagesRefusal['code']> = {
  unknown_page: 'page_unknown',
  locked: 'page_locked',
  no_orientation: 'no_orientation',
  size_not_offered: 'size_not_offered',
  pattern_not_offered: 'pattern_not_offered',
  background_not_offered: 'background_not_offered',
  page_limit: 'page_limit',
  photo_limit: 'photo_limit',
  model_limit: 'model_limit',
  last_page: 'last_page',
  not_a_wireframe: 'not_a_wireframe',
  kind_not_offered: 'kind_not_offered',
};

class Stop extends Error {
  readonly refusal: PagesRefusal;
  constructor(refusal: PagesRefusal) {
    super(refusal.message);
    this.refusal = refusal;
  }
}

const listPages = (tab: Tab) => pageSummaries(tab).map(pageLabel).join(', ');

/** The background patch an input means. */
export function backgroundPatch(input: PageBackgroundInput): Partial<PageBackground> {
  const patch: Partial<PageBackground> = {};
  if (input.paper) patch.fill = undefined;
  if (input.color) patch.fill = { kind: 'solid', color: input.color };
  if (input.gradient)
    patch.fill = {
      kind: 'gradient',
      from: input.gradient[0],
      to: input.gradient[1],
      angle: input.angle ?? PAGE_GRADIENT_ANGLE,
    };
  if (input.pattern) patch.pattern = input.pattern === 'none' ? undefined : input.pattern;
  return patch;
}

const describePatch = (input: PageBackgroundInput) =>
  [
    input.paper ? 'paper' : null,
    input.color ?? null,
    input.gradient ? `gradient ${input.gradient[0]} → ${input.gradient[1]}` : null,
    input.pattern ? (input.pattern === 'none' ? 'no pattern' : `${input.pattern} pattern`) : null,
  ]
    .filter(Boolean)
    .join(', ');

// A page's kind in words: a page whose kind is not chosen yet is a blank page.
const kindWord = (kind: PageKind | null): string => kind ?? 'blank';

function messageFor(why: PageEditRefusal, tab: Tab, page: Pick<Page, 'kind'>): string {
  const kind = pageKindOf(page);
  // "A logo page", "A blank page" (one whose kind is not chosen yet).
  const aKind = `A ${kindWord(kind)}`;
  // Every reason in words; the page is found before an edit, so `unknown_page` is only a fallback.
  const words: Record<PageEditRefusal, string> = {
    unknown_page: `No such page. Pages: ${listPages(tab)}.`,
    locked: 'That page is locked. Unlock it first with set { locked: false }.',
    no_orientation: `${aKind} page has no orientation: it is always the shape its size is.`,
    size_not_offered: `${aKind} page takes the sizes ${pageSizesFor(kind).join(', ')}.`,
    pattern_not_offered: 'A logo page takes no pattern; give it a color or gradient.',
    background_not_offered:
      kind === 'model'
        ? 'A model page has no background: its 3D view is its sheet.'
        : 'A photo page has no background: its photo is its background.',
    page_limit: 'A tab holds at most 100 pages: delete one first.',
    photo_limit: 'A tab holds at most 10 photo pages: delete one first.',
    model_limit: 'A tab holds one 3D model: add another tab for another model.',
    last_page: "That is the tab's only page: add another before deleting it.",
    not_a_wireframe: `${aKind} page has no device: device, frameLook and systemBars are a wireframe page's.`,
    kind_not_offered: kindNotOffered(tab, kindWord(kind)),
  };
  return words[why];
}

/** Why a page of `kind` cannot join the tab (docs/specs/007-editor/pages-mode.md "One kind a tab"). */
function kindNotOffered(tab: Tab, kind: string): string {
  return `This tab holds ${kindWord(tabPageKind(pagesOf(tab)))} pages: every page of a tab is one kind. Put ${kind} pages in a tab of their own (add_tab).`;
}

export function applyPageChanges(
  tab: Tab,
  changes: readonly PageChange[],
  ids: PagesIds = {},
): PageChangesOutcome {
  const locked = enterPages(tab);
  if (locked) return locked;
  let current = tab;
  const lines: string[] = [];
  const newPageId = ids.page ?? (() => nextPageId(pagesOf(current)));
  // The pages an earlier delete in this change took, as they were, so a later delete
  // naming one by its id or its name is answered rather than refused.
  const removed: Page[] = [];
  const laidOut = new Map<string, LayoutTextSlot[]>();
  try {
    // The pages this call has added, which a later add never takes as a blank.
    const madeHere = new Set<string>();
    // The pages an add took as its blank (the fresh tab's empty first page), each to that
    // change's number: a later delete naming one means the empty page, which is gone already.
    const tookBlank = new Map<string, number>();
    changes.forEach((change, i) => {
      const stop = (code: PagesRefusal['code'], message: string): never => {
        throw new Stop({ code, message, change: i });
      };
      const take = (out: PageEdit<Tab>, page: Pick<Page, 'kind'>): Tab => {
        if ('refused' in out) stop(CODE[out.refused], messageFor(out.refused, current, page));
        return (out as { tab: Tab }).tab;
      };
      const pages = () => pagesOf(current);
      const pageOf = (ref: PageChange & { page: unknown }) => {
        const page = resolvePage(pages(), ref.page as string | number);
        return (
          page ??
          stop('page_unknown', `No page "${String(ref.page)}". Pages: ${listPages(current)}.`)
        );
      };
      const placeOf = (id: string) => pages().findIndex((p) => p.id === id) + 1;
      const onPage = (id: string) =>
        elementIdsOnPage(current.elements, layOutPages(pages()), id).size;
      const unitAt = (to: number) => {
        const ps = pages();
        const target = ps[Math.min(to, ps.length) - 1]!;
        return pageUnits(ps).findIndex((u) => u.pageIds.includes(target.id));
      };
      // The layout's label, and the lines its text slots said (prefixed with the page's place).
      const layOut = (
        page: Page,
        layout: string,
        text?: LayoutText,
      ): { label: string; said: string[] } => {
        const kind = pageKindOf(page);
        const offered = layoutCatalogueFor(kind, pageDeviceClass(page)).layouts;
        const named = layoutNamed(offered, layout);
        const found = named.layout;
        if (!found)
          stop(
            'layout_unknown',
            kind === 'photo'
              ? 'A photo page takes no layout: its picture is edited in the editor.'
              : kind === 'model'
                ? 'A model page takes no layout: set its parts with the "model" change.'
                : offered.length
                  ? `No ${kindWord(kind)} layout "${layout}".${named.closest.length ? ` Closest: ${named.closest.join(', ')}.` : ''} ` +
                    `A ${kindWord(kind)} page takes the layouts ${offered.map((l) => l.id).join(', ')}.`
                  : 'A blank page takes no layouts: add a logo or wireframe page for one.',
          );
        const laid = layOutPages(pages()).find((p) => p.id === page.id)!;
        const replaced = onPage(page.id);
        const filled = layoutTextOf(buildPageLayout(found!.id, laid), text);
        current = take(
          pageLaidOut(
            current,
            page.id,
            themedForTab(filled.elements, current.theme, {
              dark: pageIsDark(laid),
            }),
          ),
          page,
        );
        laidOut.set(page.id, filled.slots);
        return {
          label: `${found!.label}${replaced ? ` (replaced ${plural(replaced, 'element')})` : ''}`,
          said: filled.lines.map((line) => `Page ${placeOf(page.id)}: ${line}`),
        };
      };
      // name, size, orientation and background in that order, as the panel would make them.
      const setFields = (page: Page, c: Extract<PageChange, { op: 'add' | 'set' }>) => {
        const said: string[] = [];
        if (c.name !== undefined) {
          current = take(pageRenamed(current, page.id, c.name), page);
          said.push(c.name.trim() ? `name "${c.name.trim()}"` : 'no name');
        }
        if (c.size !== undefined) {
          current = take(pageResized(current, page.id, c.size), page);
          said.push(`size ${c.size}`);
        }
        if (c.orientation !== undefined) {
          current = take(pageTurned(current, page.id, c.orientation), page);
          said.push(c.orientation);
        }
        if (c.background !== undefined) {
          current = take(pageBackgroundSet(current, page.id, backgroundPatch(c.background)), page);
          said.push(`background ${describePatch(c.background)}`);
        }
        // A wireframe page's frame look and system bars (wireframe-pages.md); its device was chosen as
        // it was added (pageAdded) and is never changed.
        if (c.op === 'add' && c.device !== undefined) said.push(`device ${c.device}`);
        if (c.frameLook !== undefined || c.systemBars !== undefined) {
          current = take(
            pageDeviceSet(current, page.id, {
              ...(c.frameLook !== undefined ? { frameLook: c.frameLook } : {}),
              ...(c.systemBars !== undefined ? { systemBars: c.systemBars } : {}),
            }),
            page,
          );
          if (c.frameLook !== undefined) said.push(`frame ${c.frameLook}`);
          if (c.systemBars !== undefined)
            said.push(c.systemBars ? 'system bars' : 'no system bars');
        }
        return said;
      };
      switch (change.op) {
        case 'add': {
          // A device is a wireframe page's alone (docs/specs/007-editor/wireframe-pages.md).
          if (change.device !== undefined && change.kind !== 'wireframe')
            stop('not_a_wireframe', messageFor('not_a_wireframe', current, { kind: change.kind }));
          const ps = pages();
          const first = ps[0]!;
          let page: Page;
          if (offersPageKindChoice(ps, first.id, onPage(first.id))) {
            // The fresh tab's empty, unchosen first page becomes the page asked for.
            current = withPageKindChosen(current, first.id, change.kind, change.device)!;
            if (change.kind === 'photo')
              current = withPhoto(current, first.id, blankPhoto(change.width, change.height));
            page = pages()[0]!;
            tookBlank.set(page.id, i + 1);
          } else if (
            ps.length === 1 &&
            !madeHere.has(first.id) &&
            first.kind === change.kind &&
            !first.name?.trim() &&
            onPage(first.id) === 0 &&
            // Of another device, or a photo page whose picture holds layers, it is not a blank of what is asked.
            (change.device === undefined || first.device === change.device) &&
            (change.kind !== 'photo' || photoOfPage(current, first.id).layers.length === 0)
          ) {
            // A blank of that kind (the Blank Logo's one empty artboard) becomes the page asked for, so a design made
            // from it does not open on an empty page. A blank photo takes the size asked for.
            if (change.kind === 'photo' && change.width && change.height)
              current = withPhoto(current, first.id, blankPhoto(change.width, change.height));
            page = pages()[0]!;
            tookBlank.set(page.id, i + 1);
          } else {
            const id = newPageId();
            const photoSize =
              change.kind === 'photo' && change.width && change.height
                ? { width: change.width, height: change.height }
                : undefined;
            current = take(pageAdded(current, change.kind, id, change.device, photoSize), {
              kind: change.kind,
            });
            page = pages().find((p) => p.id === id)!;
          }
          madeHere.add(page.id);
          const said = setFields(page, change);
          if (change.at !== undefined)
            current = take(pageMovedTo(current, page.id, unitAt(change.at)), page);
          const now = pages().find((p) => p.id === page.id)!;
          if (change.text !== undefined && !change.layout)
            stop('invalid_value', '"text" fills a layout\u2019s slots: give a layout with it.');
          const laid = change.layout ? layOut(now, change.layout, change.text) : null;
          lines.push(
            `Added page ${placeOf(page.id)} (${change.kind}, ${sizeLabel(now)})${laid ? ` from layout ${laid.label}` : ''}${said.length ? `: ${said.join(', ')}` : ''}.`,
            ...(laid?.said ?? []),
          );
          return;
        }
        case 'set': {
          const page = pageOf(change);
          // Unlocking comes first, so an unlock and an edit in one change both land.
          if (change.locked === false) current = take(pageLockSet(current, page.id, false), page);
          const said = setFields(page, change);
          if (change.locked === true) current = take(pageLockSet(current, page.id, true), page);
          if (change.locked !== undefined) said.push(change.locked ? 'locked' : 'unlocked');
          lines.push(`Set page ${placeOf(page.id)}: ${said.join(', ')}.`);
          return;
        }
        case 'layout': {
          const page = pageOf(change);
          const laid = layOut(page, change.layout, change.text);
          lines.push(`Laid out page ${placeOf(page.id)} as ${laid.label}.`, ...laid.said);
          return;
        }
        case 'move': {
          const page = pageOf(change);
          current = take(pageMovedTo(current, page.id, unitAt(change.to)), page);
          lines.push(`Moved page ${page.id} to ${placeOf(page.id)}.`);
          return;
        }
        case 'duplicate': {
          const page = pageOf(change);
          const before = new Set(pages().map((p) => p.id));
          current = take(pageDuplicated(current, page.id, newPageId()), page);
          const made = pages().filter((p) => !before.has(p.id));
          lines.push(`Duplicated page ${placeOf(page.id)} as page ${placeOf(made[0]!.id)}.`);
          return;
        }
        case 'apply_background_to_all': {
          const page = pageOf(change);
          const out = pageBackgroundSpread(current, page.id);
          if ('refused' in out && out.refused === 'background_not_offered')
            stop('background_not_offered', messageFor('background_not_offered', current, page));
          // The page was found above, so the one refusal left is a page with no other of its kind.
          if ('refused' in out)
            stop(
              'no_other_pages',
              `Page ${placeOf(page.id)} is the only ${kindWord(pageKindOf(page))} page: there is no other to give its background.`,
            );
          const done = out as Extract<typeof out, { tab: Tab }>;
          current = done.tab;
          const kept = done.skipped ? `; ${done.skipped} locked kept their own` : '';
          lines.push(
            `Gave ${done.applied} other ${kindWord(pageKindOf(page))} page${done.applied === 1 ? '' : 's'} the background of page ${placeOf(page.id)}${kept}.`,
          );
          return;
        }
        case 'tab_style': {
          const said: string[] = [];
          // The light half, as every agent's change paints (the editor shows each viewer their own), under the tab's
          // own Element Colours choice, as a pick in the editor is.
          if (change.theme !== undefined) {
            current = tabWithTheme(current, change.theme, 'light', {
              keepElementColours: current.keepElementColours === true,
            });
            said.push(`theme ${change.theme}`);
          }
          // The tab's own value; an element with its own finish or font keeps it.
          if (change.finish !== undefined) {
            current = { ...current, finish: change.finish };
            said.push(`finish ${change.finish}`);
          }
          if (change.font !== undefined) {
            current = { ...current, font: change.font };
            said.push(`font ${change.font}`);
          }
          lines.push(`Restyled the tab: ${said.join(', ')}.`);
          return;
        }
        case 'model': {
          const page = pageOf(change);
          if (page.kind !== 'model')
            stop(
              'not_a_model',
              `Page ${placeOf(page.id)} is a ${kindWord(pageKindOf(page))} page: "model" sets a model page's parts. Add one with {"op": "add", "kind": "model"} in a tab of its own.`,
            );
          if (page.locked) stop('page_locked', messageFor('locked', current, page));
          let model = modelOfPage(current, page.id);
          if (change.parts) {
            // An imported model's triangles are the page's own: a part keeps one the page already holds, and an
            // agent can never name new ones (docs/specs/032-model/model-pages.md "Agents").
            const held = meshIdsOf(model);
            // A mesh part always names its mesh (model-parts.ts).
            const stray = change.parts.find((p) => p.shape === 'mesh' && !held.has(p.mesh!));
            if (stray)
              stop(
                'invalid_value',
                `Part "${stray.id}" names a model this page does not hold: keep an imported part's "mesh" as you read it. Imports come from the editor.`,
              );
            model = { ...model, parts: change.parts };
          }
          if (change.plate) model = setPlate(model, change.plate);
          if (change.surface) {
            if (!(plateOf(model).surfaces as readonly string[]).includes(change.surface))
              stop(
                'invalid_value',
                `The ${plateOf(model).label} plate has no ${SURFACES[change.surface].label}: it takes ${plateOf(
                  model,
                )
                  .surfaces.map((s) => SURFACES[s].label)
                  .join(', ')}.`,
              );
            model = setSurface(model, change.surface);
          }
          current = withModel(current, page.id, model);
          const said = [
            ...(change.parts ? [plural(change.parts.length, 'part')] : []),
            ...(change.plate ? [`plate ${plateOf(model).label}`] : []),
            ...(change.surface ? [`surface ${SURFACES[surfaceOf(model)].label}`] : []),
          ];
          lines.push(`Set page ${placeOf(page.id)}'s model: ${said.join(', ')}.`);
          return;
        }
        case 'delete': {
          if (
            typeof change.page === 'string' &&
            !resolvePage(pages(), change.page) &&
            resolvePage(removed, change.page)
          ) {
            lines.push(`Page ${change.page} went with what an earlier delete in this change took.`);
            return;
          }
          const page = pageOf(change);
          const took = tookBlank.get(page.id);
          if (took !== undefined) {
            lines.push(
              `Page ${placeOf(page.id)} was the empty first page, which change ${took} made the page it added; nothing deleted.`,
            );
            return;
          }
          const at = placeOf(page.id);
          const els = onPage(page.id);
          current = take(pageRemoved(current, page.id), page);
          removed.push(page);
          lines.push(`Deleted page ${at} and ${plural(els, 'element')} on it.`);
          return;
        }
      }
    });
  } catch (err) {
    if (err instanceof Stop) return { refusal: err.refusal };
    throw err;
  }
  // A page laid out and then deleted in the same call lists no texts.
  const kept = new Set(pagesOf(current).map((p) => p.id));
  const laid = new Map([...laidOut].filter(([id]) => kept.has(id)));
  return { tab: current, lines, laid };
}
