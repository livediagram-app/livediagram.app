// Shared domain types for documents. Consumed by the editor app's canvas today,
// and (later) by the persistence store, API workers, and any other code that
// handles document data. See docs/specs/006-document/document-structure.md and
// docs/specs/008-canvas/canvas-and-palette.md.

// Value import from the data-shapes LEAF module (it imports only types from
// here, so no cycle at runtime) — elementSupportsText excludes the
// self-drawing data shapes the same way the inline editor does.
import { isSelfDrawingShape } from './data-shapes';
import { isRetiredElement, isRetiredElementType } from './retired-kinds';
import type { TabKind } from './tab-kind';
import type { TabWeather } from './space-settings';
import type { EditorMode } from './editor-mode';

// Per-range label formatting runs (docs/specs/008-canvas/canvas-and-palette.md). Type-only import so the
// index <-> rich-text relationship stays erasable; the runtime helpers +
// this type are re-exported lower down via `export * from '@liveworkspace/model-core/rich-text'`.
// Only the BoxedElement union members are imported for local use; the full set
// (incl. the LinkCardMeta sub-type) is re-exported just below.
import type { RetiredArrowElement } from './retired-arrow';
import type { Finish } from './finish';
export type { ShapeKind } from './shape-kind';

import type {
  ShapeElement,
  TextElement,
  StickyElement,
  ImageElement,
  LinkCardElement,
  RetiredTypeElement,
} from './element-types';
export {
  IMAGE_CREDIT_TEXT_MAX,
  IMAGE_CREDIT_URL_MAX,
  isCreditUrl,
  isImageCredit,
  type ImageCredit,
} from '@liveworkspace/model-core/image-credit';
export type {
  ShapeElement,
  TextElement,
  TextSizing,
  StickyElement,
  ImageElement,
  LinkCardMeta,
  LinkCardElement,
  RetiredTypeElement,
} from './element-types';

// Border preset types used by the boxed-element field definitions
// below. The px / dasharray maps + defaults that go with them live in
// border-style.ts; type-only import (erasable), and the whole module is
// re-exported lower down via `export * from '@liveworkspace/model-core/border-style'`.

// Comment-thread type used by the boxed-element `commentThread` fields below.
// The Comment shape + createComment / activeCommentCount helpers live in
// comments.ts; type-only import (erasable), and the whole module is re-exported
// lower down via `export * from './comments'`.

// Documentary type aliases for ids that internal helpers thread
// around. Not exported because no caller outside this package
// imports them by name (they all just use plain `string`); keeping
// them internal lets the public surface stay focused on the rich
// element + tab types below without trailing along three trivial
// `string` aliases.
export type DocumentId = string;
// The model's plain vocabulary (ids, text size, padding, alignment, icon position, arrow flows,
// background patterns) is shared by every product: @liveworkspace/model-core/basics.
import type { TabId, ElementId, TextSize } from '@liveworkspace/model-core/basics';
// livehuddle's patterns: the shared ones plus its own (./background-pattern), Isometric among them.
import type { BackgroundPattern } from './background-pattern';
// The selection-mode glyphs (./mode-glyphs).
export { MODE_GLYPHS, type ModeGlyph } from './mode-glyphs';
export { isBackgroundPattern, type BackgroundPattern } from './background-pattern';
export {
  FLOOR_PATTERNS,
  RETIRED_PATTERN_FLOORS,
  isFloorPattern,
  spacePattern,
  type FloorPattern,
  type SpacePattern,
} from './floors';
export {
  PADDING_PX,
  ARROW_FLOWS,
  ANIMATED_BACKGROUND_PATTERNS,
  SEASONAL_BACKGROUND_PATTERNS,
  isSeasonalPattern,
  isAnimatedPattern,
  type TabId,
  type ElementId,
  type TextSizePreset,
  type TextSize,
  type Padding,
  type TextAlignX,
  type TextAlignY,
  type IconPosition,
  type ArrowFlow,
  type AnimatedBackgroundPattern,
  type SeasonalBackgroundPattern,
} from '@liveworkspace/model-core/basics';

export {
  DARK_CANVAS_BACKGROUND_COLOR,
  DARK_CANVAS_PATTERN_COLOR,
  DEFAULT_BACKGROUND_COLOR,
  DEFAULT_PATTERN_COLOR,
} from '@liveworkspace/model-core/canvas-colors';

// Cross-tab link on any element. `tab` jumps to another tab on the same
// document; `document` navigates to a different document entirely (with
// the document's name cached on the element so the picker / badge can
// show it without a round-trip). Element-specific linking
// (jump-and-focus a specific element) is in the spec but not in the
// UI yet.
export type ElementLink =
  | { kind: 'tab'; tabId: TabId }
  | { kind: 'element'; tabId: TabId; elementId: ElementId }
  | { kind: 'document'; documentId: string; name: string }
  // An external web address. Followed by opening in a new tab; stored
  // verbatim (the UI normalises a bare host to https:// on entry). Used
  // by both element links and per-cell table links (docs/specs/008-canvas/canvas-and-palette.md).
  | { kind: 'url'; url: string };

// --- Element union ---------------------------------------------------------

export type BoxedElement =
  ShapeElement | TextElement | StickyElement | ImageElement | LinkCardElement | RetiredTypeElement;
// A stored arrow is the one element with no box (./retired-arrow): two ends, kept as stored and drawn as a
// placeholder (docs/specs/002-project-scope/not-in-livehuddle.md "The element engine", part 4).
export type Element = BoxedElement | RetiredArrowElement;

// What KIND of board this tab is (see ./tab-kind). 'diagram' is an ordinary tab and is written explicitly onto tabs the
// editor commits; tabs stored before the field carry nothing, which reads
// as 'diagram' via `tabKindOf` (see ./tab-kind).

export type Tab = {
  id: TabId;
  name: string;
  kind?: TabKind;
  // The tab's editor mode, the same for everyone on it and the mode it opens in
  // (docs/specs/007-editor/editor-modes.md "Where the mode lives"). Absent = 'diagram' (read via
  // `opensInOf`); a switch sets it as one tab edit (withEditorModeSwitched).
  opensIn?: EditorMode;
  // The colours someone picked with + in a colour picker on this tab, newest first, lower-case
  // `#rrggbb` (docs/specs/004-interface-design/colour-picker.md "Custom colours"). Read via
  // `customColoursOf`; every picker in the document offers them as Custom Colours.
  customColours?: string[];
  // A retired tag colour map (docs/specs/002-project-scope/not-in-livehuddle.md "The element engine", part 3): only
  // cards and the diagram key read it, so a stored one rides through a save untouched and is never read.
  tagColours?: unknown;
  elements: Element[];
  backgroundPattern?: BackgroundPattern;
  backgroundColor?: string;
  // 0..1, defaults to 1. Applied to backgroundColor as the alpha
  // channel so the canvas can sit over a transparent / lower-opacity
  // backdrop (useful when embedded or layered on a theme).
  backgroundOpacity?: number;
  patternColor?: string;
  // Pattern tile scale, defaults to 1. Multiplies the rendered pattern's
  // tile size so the user can make the grid / dots / texture larger or
  // smaller (the canvas pattern-size slider). Does not affect the pan
  // phase, so the pattern still tracks panning at any scale.
  backgroundPatternScale?: number;
  // Motion speed for an ANIMATED background pattern (docs/specs/008-canvas/canvas-and-palette.md), defaults to
  // 1. A rate multiplier (2 = twice as fast) fed to the animated backdrop's
  // keyframes; ignored by the static patterns. The canvas Speed slider
  // (shown only while an animated pattern is active) writes it.
  backgroundAnimationSpeed?: number;
  // The 3D view's wall colour (docs/specs/008-canvas/3d-view.md "Themes"), a `#rrggbb`; unset = the plaster. Set in
  // Tab Style's Room panel or by a look; the flat plan's rooms keep the theme's colours.
  wallColor?: string;
  // Space Settings (docs/specs/011-theme/space-settings.md): the tab's fixed weather (absent: Automatic, the shared
  // occasional weather) and its fixed hour of the day, 0 to under 24 in quarter hours (absent: the day and night
  // cycle, each viewer's own clock). Read through `tabWeatherOf` / `tabTimeOfDayOf` (./space-settings).
  weather?: TabWeather;
  timeOfDay?: number;
  // Selected preset theme name (see apps/editor/lib/themes.ts). Setting
  // a theme via the palette repaints every existing element on the tab
  // to match (sticky notes keep their amber palette). Newly added
  // elements inherit the same theme colours by default. Unset = brand
  // defaults.
  theme?: string;
  // Default font-family id for this tab (see ../packages/model-core/src/fonts.ts).
  // Every text-bearing element without its own `font` renders in this
  // one; unset = the editor default. Lets a whole tab adopt a font in
  // one move while individual elements can still override.
  font?: string;
  // Drawing style for every element without its own (docs/specs/008-canvas/finish.md); unset = Flexible.
  finish?: Finish;
  // Default text size for NEW elements added from the palette on this
  // tab. Unlike `font`, this is a create-time seed — copied onto each
  // new element's own `textSize`, not resolved at render — so changing
  // it later doesn't retroactively resize existing elements. Unset = the
  // per-type factory default ('md').
  defaultTextSize?: TextSize;
  // Set to true once the user has explicitly chosen a starting template
  // (including "Blank"), so the template picker doesn't reappear on this tab.
  templateChosen?: boolean;
  // Per-document folder name (docs/specs/006-document/tab-folders.md). Tabs sharing a name render
  // as a contiguous run under one collapsible chip in the tab bar.
  // This is link metadata, not body content: it's stripped from the
  // persisted tab body and carried on the document_tabs row alongside
  // order_index, so a shared tab can be foldered in one document and
  // loose in another. Unset / empty = loose. See tab-folders.ts for
  // the normalize + grouping helpers.
  folder?: string;
  // The folder's colour (tab-folders.md "Folder colour"): a hue name, carried on the same link row as `folder`
  // and on every member alike; none is Automatic, the hue its name picks.
  folderColor?: string;
  // (A stored `vote` is the retired Vote's, dropped on read: ./retired-vote; a stored `timer` the retired Session
  // strip's, dropped on read: ./retired-timer. A meeting's clock is a Timer piece now: ./timer-pieces.)
};

// --- Type guards -----------------------------------------------------------

export { takesTypedLabel } from './typed-label';
export { DEFAULT_TAB_KIND, stampTabKind, tabKindOf, type TabKind } from './tab-kind';
// Retired elements (docs/specs/002-project-scope/not-in-livehuddle.md "Retired elements"): kinds livehuddle no longer
// has, their names, and the placeholder card every surface draws them as.
export * from './retired-kinds';
// A stored arrow's two ends and its placeholder card (part 4 of the element engine).
export * from './retired-arrow';
export * from './retired-placeholder';
export * from './shape-variants';
export * from './piece-variants';
export * from './piece-type';
export * from './corridor-retype-doors';
export * from './door-art';
export * from './back-wall-doors';
export * from './window-art';
export * from './window-view';
export * from './glass-walls';
export * from './room-floors';
export * from './room-wall-look';
export * from './space-settings';
export * from './rug-art';
export * from './room-preset-shapes';
export * from '@liveworkspace/model-core/title-caption';
export * from './editor-mode';
export * from './tab-stats';
export * from '@liveworkspace/element-model/wordmark';
export * from '@liveworkspace/element-model/tab-has-drawing';
export { migrateWhiteboardKind } from './legacy-whiteboard-tab';
export { upgradeLegacyLinks } from '@liveworkspace/element-model/legacy-links';

export function isBoxed(element: Element): element is BoxedElement {
  return (
    element.type === 'shape' ||
    element.type === 'text' ||
    element.type === 'sticky' ||
    element.type === 'image' ||
    element.type === 'link-card' ||
    // A retired type (docs/specs/002-project-scope/not-in-livehuddle.md "Retired elements"), a stored embed, table,
    // stroke, path or annotation, is a box like any other: it moves, resizes and deletes as its placeholder.
    isRetiredElementType(element.type)
  );
}

// True when the element KIND can carry the plain-text `label` — whether or
// not one is set yet. Shapes qualify except the self-drawing data shapes
// (progress / rail / rating / charts), which the inline editor refuses;
// text and sticky edit `label` too. A link-card is
// deliberately OUT: its view renders link metadata, never `label`, and its
// double-click opens the link picker (docs/specs/009-elements/link-cards.md) — an Add-text button there
// entered an edit state with no editor on screen.
// Drives the read-only element menu's Edit Text row (an Editor's only); the
// selection toolbar has no text button (docs/specs/002-project-scope/
// not-in-livehuddle.md "Edit Text on the selection toolbar").
export function elementSupportsText(element: Element): boolean {
  // A deleted shape kind takes no typed label (docs/specs/002-project-scope/not-in-livehuddle.md "Retired elements").
  if (element.type === 'shape')
    return !isSelfDrawingShape(element.shape) && !isRetiredElement(element);
  return element.type === 'text' || element.type === 'sticky';
}

// --- Re-exported resource modules -----------------------------------------
export * from './animation';
export * from './animation-membership';
export * from './youtube';
export * from '@liveworkspace/model-core/label-font';
export * from '@liveworkspace/model-core/border-style';
// Element drop shadows (docs/specs/008-canvas/element-shadows.md): model, presets + render builders.
export * from '@liveworkspace/element-model/shadow';
export * from './finish';
export * from '@liveworkspace/element-model/image-backing';
export * from '@liveworkspace/element-model/sketch';
export * from './sketch-element';
export * from './sketch-backdrop';
export * from '@liveworkspace/element-model/marker';
export * from './marker-element';
// A face's own parts in its finish (docs/specs/008-canvas/finish.md "Faces").
export * from '@liveworkspace/model-core/face-finish';
export * from '@liveworkspace/element-model/marker-face';
export * from './hand-drawn';
export * from './drawn-outline-finish';
// Which elements can be rotated (an annotation marker cannot).
export * from './rotation';
export * from '@liveworkspace/model-core/shape-marker';
// Selection modes a Mode Button can switch to (docs/specs/009-elements/mode-button.md).
export * from './selection-mode';
export * from './placed-kinds';
export * from './behaviour-skin';
export * from './comments';
export * from './collab-index-rows';
export * from '@liveworkspace/element-model/comment-thread';
// The whole-document `livehuddle.document` envelope and the per-tab JSON and Markdown export (the editor, the
// Drive mirror and the CLI's pull files).
export * from './document-envelope';
export * from './export-tab-text';
export * from '@liveworkspace/model-core/comment-mentions';
// Comment reactions (docs/specs/012-collaboration/comment-reactions.md): the six, the stored shape and the toggle.
export * from '@liveworkspace/model-core/comment-reactions';
// The shared plain-object guard for untrusted JSON.
export * from '@liveworkspace/model-core/is-record';
// The shared FNV-1a string hash for deterministic picks.
export * from '@liveworkspace/model-core/string-hash';
// The shared seeded PRNG for deterministic randomness.
export * from '@liveworkspace/model-core/seeded-random';
// The shared count-with-noun wording.
export * from '@liveworkspace/model-core/plural';
// Per-element assigned actions (docs/specs/012-collaboration/assigned-actions.md).
export * from '@liveworkspace/element-model/element-action';
export * from './data-shapes';
// The chair's facings and which kinds draw their own face (docs/specs/009-elements/chair.md). A leaf module, for the
// factories cycle.
export * from './collab-shapes';
export * from './shape-geometry';
// Fence (docs/specs/009-elements/fence.md): the run, its posts and the line it blocks.
export * from '@livehuddle/avatar/fence';
// The avatar sprite's palette and the Avatar Pad drawn in it (docs/specs/009-elements/avatar-pad.md).
export * from '@livehuddle/avatar/palette';
export * from '@livehuddle/avatar/pad-art';
export * from './avatar-pad-art';
// Seating (docs/specs/009-elements/chair.md): the chair, desk and sofa drawings and every seat's feet point.
export * from './seating';
export * from './piece-material';
export * from './furniture-facing';
export * from './office';
export * from './room-builder';
export * from './wall-line';
export * from './room-carry';
export * from './wall-mounted';
export * from './tv-screen';
export * from './wall-free-spot';
export * from './model-back';
export * from './model-frame';
export * from './room-sign-place';
export * from './poster';
export * from './room-snap';
export * from './room-outline-field';
export * from './office-garden';
export * from './office-road';
export * from './office-transport';
export * from './tree-species';
export * from './garden-ground';
export * from './focus-button-art';
export * from './office-social';
export * from './jukebox-tunes';
export * from './office-recreation';
export * from './office-workplace';
export * from './office-kitchen';
export * from './office-restroom';
export * from './office-lamps';
export * from './office-outdoor-lights';
export * from './office-cubicle';
export * from './office-venue';
// The workday pieces (docs/specs/009-elements/workday-pieces.md) and the office dog's legs.
export * from './office-workday';
export * from './office-bed';
export * from './office-lounge-sofa';
export * from './office-bed-hospital';
export * from './pet-wander';
export * from './room-presets';
export * from './office-wayfinding';
export * from './office-team';
// Where calls happen on a tab (docs/specs/012-collaboration/meeting-rooms-and-stage.md): rooms, stages, who may speak.
export * from './call-geometry';
export * from './room-floor-polygon';
// The Screen and the Room Sign (docs/specs/009-elements/screen-and-room-sign.md).
export * from './meeting-pieces';
export * from '@liveworkspace/model-core/color-wash';
export { labelOn } from '@liveworkspace/element-model/readable-colour';
export * from './quick-swatches';
export * from './quick-swatch-rederive';
// Reset to Theme for one element (docs/specs/008-canvas/canvas-and-palette.md, the Colours category).
export * from '@liveworkspace/element-model/reset-colours';
// The Behaviours family (docs/specs/010-palette/palette-top-level-categories.md): which kinds are in it, and which of them
// draw their own `…` rather than taking the shared settings one.
export * from './behaviour-shapes';
export * from './colors';
export * from '@liveworkspace/model-core/icon-size';
export * from '@liveworkspace/model-core/progress-label';
export * from '@liveworkspace/model-core/icon-weight';

// Per-range label formatting (docs/specs/008-canvas/canvas-and-palette.md): the runs-as-delta model + pure
// helpers shared by the canvas renderer and the contentEditable editor.
export * from '@liveworkspace/model-core/rich-text';
export * from '@liveworkspace/model-core/person-card';

export * from './factories';
// A template's text sized to its words, one copy for every product.
export * from '@liveworkspace/element-model/text-fit';
export * from '@liveworkspace/element-model/whiteboard';
export * from './label-box-size';
export * from './duplicate';
export * from '@liveworkspace/model-core/polyline';
export * from '@liveworkspace/element-model/pen-colours';
export * from '@liveworkspace/element-model/standard-colours';
export * from '@liveworkspace/element-model/custom-colours';
export * from './stock-colours';
export * from './snap-colours';
export * from './component-factories';

// Runtime structural validation for Element + Tab (the trust-boundary guard
// the API uses to vet incoming tabs / documents). See validate.ts.
export * from './validate';
export * from './savable';

// Every stored field per element type (docs/specs/024-agents/blueprints/edit-operations.md).
export * from './element-fields';

export { capLabel, LABEL_CAP_MAX } from './label-cap';
// The edit operations' `layout`: loose boxes swept into rows, and the gaps placement keeps.
export { LAYER_GAP, SIBLING_GAP, sweepEdgelessNodes } from './layout-sweep';

// Authoring input the api's changesets build from (livediagram/docs/specs/015-api/mcp-server.md §4.7,
// §4.7a): raw elements made safe and finished tabs built.
export * from './element-normalise';
export * from './tab-builders';

// Shared by the editor's text export + import and reusable by the api.

// Headless SVG renderer (livediagram/docs/specs/015-api/mcp-server.md §5): per-element drawers + renderElementsToSvg,
// shared by the in-app export and the api's server-side renders.
export * from './svg-render';
export { borderOf } from '@liveworkspace/element-model/svg-render-border';
export { ELEMENT_FIELD_VALUES, fieldValueIssue } from './element-field-values';
export {
  inlineIconGap,
  inlineIconMetrics,
} from '@liveworkspace/element-model/svg-render-inline-icon';
export { SKETCH_ART_FILTER_ID, SKETCH_FACE_FILTER, svgSketchArtFilter } from './svg-render-sketch';
// The SVG face kit's marks (text, line fitting, colour mixing), for drawings made outside this package.
export {
  fitLine as svgFitLine,
  mixHex,
  text as svgText,
  wrapLines as svgWrapLines,
} from './svg-render-face-kit';

// Theme engine (docs/specs/011-theme/multicolour-themes.md, /42, /44, /48): theme catalogue + types + the pure
// recolour / switch / reset / preset transforms, shared by the editor and the api.
// The viewer-appearance wrappers stay in apps/editor/lib/themes.ts.
export * from './theme-graph';
export * from './themes';
export * from './theme-halves';
export * from './label-backdrop';
// A tab as one appearance sees it, for exports and the Explorer's previews.
export * from './tab-as-seen';
export * from './theme-presets';

// Human-readable name for an element's kind ('Square', 'Table', 'Icon', ...),
// used by selection captions and any surface that names what's selected.
export * from './element-kind-label';

// The name a boxed element goes by in a list of elements (the Collaborate
// Panel's rows, the Inbox's rows): its label, a table's first cell,
// or "Untitled".
export * from './element-display-label';

// An element's body for pointer tests.
export * from './shape-outline';
export * from '@liveworkspace/model-core/svg-path-outline';
// The band a shape's label sits in (docs/specs/008-canvas/canvas-and-palette.md "Shape primitives").
export * from './indicator-placement';
export * from './geometry';
export * from '@liveworkspace/element-model/element-grid';
// The grid over this product's own elements (the shared grid is generic over any element union).
export type ElementGrid = SharedElementGrid<Element>;
import type { ElementGrid as SharedElementGrid } from '@liveworkspace/element-model/element-grid';
// Tab + document name length cap (docs/specs/006-document/name-length.md).
export * from '@liveworkspace/model-core/names';
export * from './geometry-snapping';
export * from '@liveworkspace/element-model/geometry-guides';

// Layer order + union bounds, and the load-time migration of documents saved
// while groups existed (docs/specs/009-elements/web-components-and-no-groups.md).
export * from '@liveworkspace/element-model/layer-order';
export * from './legacy-groups';
export * from './stored-elements';
export { isSafeColourValue } from '@liveworkspace/element-model/unsafe-colours';
export * from './stored-tab';
export { settleTabFields } from '@liveworkspace/model-core/tab-fields';
export { retiredSchemeOf, migrateRetiredScheme } from './retired-schemes';
// The retired themes' upgrade on its own, and the Pages and Plan drops.
export {
  dropCustomTheme,
  isRetiredCustomThemeId,
} from '@liveworkspace/element-model/retired-custom-themes';
export { dropRetiredPages, isRetiredPagesElement } from './retired-pages';
export { dropRetiredPlan, isRetiredPlanElement } from './retired-plan';

// The order a tab's elements paint in (docs/specs/006-document/layers.md "Stacking"), and the drop of the layers a
// tab saved before they were removed may carry.
export { paintOrder } from './paint-order';
export { dropRetiredLayers } from './retired-layers';
// The retired Vote's stored dot vote, dropped on read (docs/specs/002-project-scope/not-in-livehuddle.md "The Vote").
export { dropRetiredVote } from './retired-vote';
// The retired Session strip's tab timer, dropped on read (docs/specs/002-project-scope/not-in-livehuddle.md "The Session
// strip's Timer").
export { dropRetiredTimer } from './retired-timer';
// The retired tab lock, dropped on read (docs/specs/002-project-scope/not-in-livehuddle.md "Element and Tab Locking").
export { dropRetiredLocks } from './retired-locks';
// Element locking (docs/specs/008-canvas/element-locking.md).
export { isLocked, lockedElementIds, withLock } from './element-lock';
export { dropRetiredDoorSwing } from './retired-door-swing';
// The retired texts and sticky notes, dropped on read (docs/specs/002-project-scope/not-in-livehuddle.md "The Write
// category").
export { dropRetiredNoteElements, dropRetiredNotes, isRetiredNote } from './retired-notes';

// Element-level realtime ops (docs/specs/012-collaboration/realtime-conflict-resolution.md): the ElementOp type + the pure
// diff/apply functions the realtime room uses to merge concurrent edits.
export * from './element-ops';
export * from './participant-content';
export * from '@liveworkspace/model-core/adder';
export * from './element-fingerprint';

// Per-element deltas for the fields many participants write at once
// (docs/specs/012-collaboration/collab-race-hardening.md): checklist ticks and comments.
export * from './element-deltas';

// The room's record of those deltas, merged into each save so D1 keeps what
// the room saw (docs/specs/012-collaboration/collab-race-hardening.md phase 3).
export * from './collab-ledger';

// Tab-folder grouping + order normalization (docs/specs/006-document/tab-folders.md). One home
// shared by the tab-bar renderer, the client save path, and the
// server route so the contiguous-run invariant has a single
// implementation.
export * from '@liveworkspace/element-model/tab-folders';

// The Timer and Stopwatch pieces (docs/specs/009-elements/timer-and-stopwatch.md): their clock and drawings.
export * from './timer-pieces';
// The Arcade Machine's High Scores (docs/specs/009-elements/social-pieces.md "High Scores").
export * from './arcade-scores';
export * from './whiteboard-kinds';
export * from './whiteboard-marks';
export * from './office-whiteboard';
// The gathering pieces (docs/specs/009-elements/gathering-pieces.md): their kinds, shared state and acts, the board
// games and their rules, the karaoke songs and the garden's growth.
export * from './gathering-kinds';
export * from './piece-play';
export * from './board-game';
export * from './board-rules/chess';
export * from './board-rules/draughts';
export * from './karaoke-songs';
export * from './team-garden';
// The name a pinned note or a posted score carries: the sender's, as the room stamps it.
export * from './sender-names';

// The curated typefaces (docs/specs/004-interface-design/fonts.md): the catalogue, the id -> CSS stack
// resolver, and the Google Fonts stylesheet href. Lives here rather than in
// apps/editor because the EXPORTS need it too — the SVG / PNG renderers have
// to paint a label in the face the canvas painted it in, and they run in the
// mcp worker as well as the browser.
export * from '@liveworkspace/model-core/fonts';

// Slide decks (docs/specs/012-collaboration/presentation-mode.md): the Slide / Deck types plus the pure resolution
// helpers a presentation is built from. Kept here rather than in apps/editor
// because the api and the MCP worker can answer the same questions.
export * from './slide-deck';
// Refs, slug ids, kind words, the content origin and the style keys (docs/specs/024-agents/document-views.md):
// how views, edit operations and the lint name and place elements alike.
export * from './element-refs';
export * from './content-origin';
export * from '@liveworkspace/model-core/style-keys';
export * from '@liveworkspace/model-core/tab-names';
export * from '@liveworkspace/model-core/drawn-count';
// The a / an rule for copy built around a name, shared with every package above this one.
export { indefiniteArticle, withArticle } from '@liveworkspace/model-core/indefinite-article';
// Slug ids (element refs, and anything else that mints a readable id from a name).
export { cutSlug, slugText, uniqueSlug } from '@liveworkspace/model-core/slug';
// A day in milliseconds, for day arithmetic.
export * from '@liveworkspace/model-core/civil-dates';
// SHA-256 in every runtime, secure context or not.
export { sha256, sha256Fallback } from '@liveworkspace/model-core/sha256';
export * from './team-utility-kinds';
export * from './office-team-utility';
export * from './care-kinds';
export * from './office-care';
