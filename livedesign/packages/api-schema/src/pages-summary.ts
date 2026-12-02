// How a tab's pages are summarised for agents (docs/specs/024-agents/pages-for-agents.md
// "change_pages" answer, "Reading: the pages view"): each page's place, kind, size and rectangle on
// the canvas, where update_design puts elements onto it. Shared by the api's answer (@livedesign/edit-operations) and
// the pages view (@livedesign/design-views).
import {
  elementIdsOnPage,
  pagesOf,
  layOutPages,
  pageHasOrientation,
  pageKindOf,
  pageContentBox,
  pageShowsSystemBars,
  computeRefs,
  type PageBackground,
  type Tab,
} from '@livedesign/design';
import { textsLeftOutLine, withLaidOutTexts } from '@liveworkspace/edit-operations/laid-out-texts';
import type { LaidOutTexts, ModelPartSummary, PageSummary } from './pages';
import { modelsOf, plateOf, surfaceOf, type Part } from '@livedesign/model-engine';

export type PagesTab = Pick<Tab, 'elements' | 'pages'> & {
  pageOrientation?: unknown;
  models?: unknown;
};

/** A model page's part as an agent reads it (docs/specs/032-model/model-pages.md "Agents"). */
export function partSummary(p: Part): ModelPartSummary {
  return {
    id: p.id,
    shape: p.shape,
    size: p.size,
    at: p.at,
    ...(p.turn ? { turn: p.turn } : {}),
    colour: p.colour,
    ...(p.hole ? { hole: true } : {}),
    ...(p.group ? { group: p.group } : {}),
    ...(p.name ? { name: p.name } : {}),
    ...(p.text ? { text: p.text } : {}),
    ...(p.radius ? { radius: p.radius } : {}),
    ...(p.sides ? { sides: p.sides } : {}),
    ...(p.top ? { top: p.top } : {}),
    ...(p.wall ? { wall: p.wall } : {}),
    ...(p.thickness ? { thickness: p.thickness } : {}),
  };
}

// A picture's overlay in words: "light 60%", or "no overlay".
const overlayWords = (o: { kind: string; strength: number } | undefined) =>
  o ? `${o.kind} ${Math.round(o.strength * 100)}%` : 'no overlay';

/** A background in words: `#0f172a`, `gradient #fde68a → #fca5a5`, `image, light 60%`, `dots`, or
 *  null for the paper. */
export function describeBackground(b: PageBackground | undefined): string | null {
  if (!b) return null;
  const fill =
    b.fill?.kind === 'solid'
      ? b.fill.color
      : b.fill?.kind === 'gradient'
        ? `gradient ${b.fill.from} → ${b.fill.to}`
        : b.fill?.kind === 'image'
          ? `image, ${overlayWords(b.fill.overlay)}`
          : null;
  return [fill, b.pattern ? `${b.pattern} pattern` : null].filter(Boolean).join(', ') || null;
}

const roundRect = (r: { x: number; y: number; width: number; height: number }) => ({
  x: Math.round(r.x),
  y: Math.round(r.y),
  width: Math.round(r.width),
  height: Math.round(r.height),
});

/** Every page as the answers list it. */
/** Every page as the answers list it; each one `laidOut` names (a change laid it out) with its texts. */
export function pageSummaries(tab: PagesTab, laidOut?: LaidOutTexts): PageSummary[] {
  const laid = layOutPages(pagesOf(tab));
  const models = laid.some((p) => p.kind === 'model') ? modelsOf(tab) : {};
  const pages = laid.map((p, i) => ({
    place: i + 1,
    id: p.id,
    name: p.name ?? null,
    kind: pageKindOf(p),
    size: p.size ?? 'a4',
    orientation: pageHasOrientation(p) ? p.orientation : null,
    rect: {
      x: Math.round(p.rect.x),
      y: Math.round(p.rect.y),
      width: Math.round(p.rect.width),
      height: Math.round(p.rect.height),
    },
    background: describeBackground(p.background),
    locked: p.locked === true,
    elements: elementIdsOnPage(tab.elements, laid, p.id).size,
    ...(p.kind === 'wireframe'
      ? {
          device: p.device ?? 'iphone',
          frameLook: p.frameLook ?? 'theme',
          systemBars: pageShowsSystemBars(p),
          screen: roundRect(pageContentBox(p)),
        }
      : {}),
    ...(p.kind === 'model'
      ? (() => {
          const m = models[p.id] ?? { parts: [] };
          const { label, width, depth } = plateOf(m);
          return {
            plate: m.plate ?? 'bambu',
            plateSize: { label, width, depth },
            surface: surfaceOf(m),
            parts: m.parts.map(partSummary),
          };
        })()
      : {}),
  }));
  // The refs are worked out only when a page was laid out: most answers list no texts.
  if (!laidOut?.size) return pages;
  return withLaidOutTexts(
    pages,
    laidOut,
    tab.elements,
    computeRefs(tab.elements.map((el) => el.id)).refOf,
  );
}

/** The answer's line for laid-out pages whose texts did not fit it, or null. */
export const pagesTextsLeftOut = (pages: readonly PageSummary[], laidOut?: LaidOutTexts) =>
  textsLeftOutLine(pages, laidOut, 'read_design with view "pages"');
