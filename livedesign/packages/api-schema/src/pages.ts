// The wire shapes of an agent's Pages edits (docs/specs/024-agents/pages-for-agents.md):
// the page changes `POST /api/designs/:id/tabs/:tabId/pages` takes,
// and what it answers. Shared by the api route, the engine (@livedesign/edit-operations), the
// verbs (CLI and MCP) and the views.
import type {
  Finish,
  PageKind,
  PageOrientation,
  PagePattern,
  PageSizeId,
  WireframeDeviceId,
  WireframeFrameLook,
} from '@livedesign/design';

// A wireframe page's device fields (docs/specs/007-editor/wireframe-pages.md): all on add; on set
// its frame look and system bars alone, its device being its own for good.
type WireframeFields = {
  device?: WireframeDeviceId;
  frameLook?: WireframeFrameLook;
  systemBars?: boolean;
};

import type { LayoutText, LayoutTextSlot } from '@liveworkspace/edit-operations/layout-slots';
import type { PageText } from '@liveworkspace/edit-operations/laid-out-texts';
import type { Part, PlateId, SurfaceId } from '@livedesign/model-engine';

export {
  LAYOUT_SLOT_ITEMS_MAX,
  LAYOUT_TABLE_COLUMNS_MAX,
  LAYOUT_SLOT_NAMES,
  LAYOUT_TEXT_MAX,
  readLayoutText,
  type LayoutText,
  type LayoutTextSlot,
} from '@liveworkspace/edit-operations/layout-slots';
export {
  PAGE_TEXTS_BUDGET,
  PAGE_TEXT_SAMPLE_MAX,
  type PageText,
} from '@liveworkspace/edit-operations/laid-out-texts';

// The most page changes one call takes (as change_items and change_sheet).
export const PAGE_CHANGES_MAX = 50;

// The longest page ref or layout id taken.
export const PAGES_REF_MAX = 64;

// A page named by its id, its 1-based place in the row, or its name.
export type PageRef = string | number;

export type PageBackgroundInput = {
  // A solid fill, a hex colour.
  color?: string;
  // A two-stop gradient, hex colours from and to.
  gradient?: [string, string];
  // The gradient's angle in degrees; absent is the page panel's.
  angle?: number;
  pattern?: PagePattern | 'none';
  // Back to the plain paper.
  paper?: true;
};

export type PageChange =
  | ({
      op: 'add';
      kind: PageKind;
      size?: PageSizeId;
      orientation?: PageOrientation;
      name?: string;
      background?: PageBackgroundInput;
      layout?: string;
      // The layout's sample text replaced by slot (docs/specs/024-agents/pages-for-agents.md "Text slots").
      text?: LayoutText;
      // The 1-based place it goes to; absent is the end.
      at?: number;
      // A photo page's picture size, px (docs/specs/031-photo/photo-pages.md "Agents"); absent is
      // 1920 x 1080.
      width?: number;
      height?: number;
    } & WireframeFields)
  | ({
      op: 'set';
      page: PageRef;
      name?: string;
      size?: PageSizeId;
      orientation?: PageOrientation;
      background?: PageBackgroundInput;
      locked?: boolean;
    } & Omit<WireframeFields, 'device'>)
  | { op: 'layout'; page: PageRef; layout: string; text?: LayoutText }
  | { op: 'move'; page: PageRef; to: number }
  | { op: 'duplicate'; page: PageRef }
  | { op: 'delete'; page: PageRef }
  // A model page's parts, the whole list, and its plate (docs/specs/032-model/model-pages.md "Agents"), each part read
  // as the editor reads one.
  | { op: 'model'; page: PageRef; parts?: Part[]; plate?: PlateId; surface?: SurfaceId }
  // Every other page of the page's kind takes its background, as the Background tab's Apply to All.
  | { op: 'apply_background_to_all'; page: PageRef }
  // The tab's style, as the Tab Style dialog sets it (docs/specs/024-agents/pages-for-agents.md "tab_style"): at
  // least one field. style_design sends it; change_pages does not offer it.
  | { op: 'tab_style'; theme?: string; finish?: Finish; font?: string };

type PageChangeOp = PageChange['op'];
export const PAGE_CHANGE_OPS: readonly PageChangeOp[] = [
  'add',
  'set',
  'layout',
  'move',
  'duplicate',
  'delete',
  'apply_background_to_all',
  'tab_style',
  'model',
];

export type PagesRequest = { pages: PageChange[] };

/** A model part as a client sends it, before the api reads it (edit-operations model-parts.ts): only its shape and
 *  size are needed (a part without an id gets one), and a drawing comes as an SVG `path`, not an outline. */
export type ModelPartInput = Pick<Part, 'shape' | 'size'> &
  Partial<Omit<Part, 'shape' | 'size' | 'outline' | 'hole' | 'flip'>> & {
    hole?: boolean;
    flip?: boolean;
    path?: string;
  };

/** A page change as a client sends it: a model change's parts as ModelPartInput; every other change as read. */
export type PageChangeInput =
  | Exclude<PageChange, { op: 'model' }>
  | (Omit<Extract<PageChange, { op: 'model' }>, 'parts'> & { parts?: ModelPartInput[] });

/** A model page's part as an agent reads it. */
export type ModelPartSummary = Pick<Part, 'id' | 'shape' | 'size' | 'at' | 'colour'> &
  Partial<
    Pick<
      Part,
      | 'turn'
      | 'hole'
      | 'group'
      | 'name'
      | 'text'
      | 'radius'
      | 'sides'
      | 'top'
      | 'wall'
      | 'thickness'
    >
  >;

export type PageRect = { x: number; y: number; width: number; height: number };

/** The texts of the pages a change laid out, by page id, as the engine read them from each layout. */
export type LaidOutTexts = ReadonlyMap<string, readonly LayoutTextSlot[]>;

export type PageSummary = {
  place: number;
  id: string;
  name: string | null;
  // Null for a page whose kind is not chosen yet.
  kind: PageKind | null;
  size: PageSizeId;
  orientation: PageOrientation | null;
  rect: PageRect;
  background: string | null;
  locked: boolean;
  // How many elements are on it.
  elements: number;
  // A page this call laid out: its texts in the layout's order (pages-for-agents.md "A laid-out page's texts").
  texts?: PageText[];
  // A wireframe page's device, frame look and system bars, and its screen's safe area on the canvas
  // (where its content goes); absent on any other page.
  // A model page's plate (its id and size, mm) and parts (docs/specs/032-model/model-pages.md "Agents").
  plate?: PlateId;
  plateSize?: { label: string; width: number; depth: number };
  // Its plate's surface (SURFACES): the one it names, else the plate's own.
  surface?: SurfaceId;
  parts?: ModelPartSummary[];
  device?: WireframeDeviceId;
  frameLook?: WireframeFrameLook;
  systemBars?: boolean;
  screen?: PageRect;
};

export type PagesAnswer = {
  tab: { id: string; rev: number };
  lines: string[];
  pages: PageSummary[];
  changesetId: string | null;
};

const PAGES_REFUSAL_CODES = [
  'invalid_body',
  'invalid_value',
  'tab_locked',
  'page_unknown',
  'size_not_offered',
  'no_orientation',
  'pattern_not_offered',
  'background_not_offered',
  'not_a_wireframe',
  'no_other_pages',
  'layout_unknown',
  'page_locked',
  'page_limit',
  'photo_limit',
  'model_limit',
  'not_a_model',
  'last_page',
  'kind_not_offered',
] as const;

export type PagesRefusalCode = (typeof PAGES_REFUSAL_CODES)[number];

// A refusal: its code, what to do about it, and the 0-based index of the page change it stopped at.
export type PagesRefusal = { code: PagesRefusalCode; message: string; change?: number };
