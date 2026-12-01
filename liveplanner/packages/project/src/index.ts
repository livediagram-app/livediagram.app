// Shared domain types for projects. Consumed by the editor app's canvas today,
// and (later) by the persistence store, API workers, and any other code that
// handles project data. See docs/specs/006-project/project-structure.md and
// docs/specs/008-canvas/canvas-and-palette.md.

// The element union and the Tab type live in ./element-union and ./tab-type, re-exported below.
export type { Anchor, ArrowEnds, ArrowElement, Endpoint } from './arrow-types';
export type { ShapeKind } from './shape-kind';
export { SHAPE_GEOMETRY_KINDS } from './shape-kind';
export { ALL_ANCHORS } from './arrow-types';

export type {
  ChartLegendPosition,
  ShapeElement,
  TextElement,
  TextSizing,
  TableCellStyle,
  TableElement,
  StickyElement,
  ImageElement,
  FreehandElement,
  AnnotationElement,
  LinkCardMeta,
  LinkCardElement,
  VideoElement,
  PlanCardRef,
  PlanSheetRef,
  PlanViewRef,
} from './element-types';

// Arrow appearance preset types used by ArrowElement's fields below. The
// constants + accessors that go with them live in arrow-style.ts; type-only
// import so the index <-> arrow-style relationship stays erasable, and the
// whole module is re-exported lower down via `export * from '@liveworkspace/element-model/arrow-style'`.

// Border preset types used by the boxed-element + arrow field definitions
// below. The px / dasharray maps + defaults that go with them live in
// border-style.ts; type-only import (erasable), and the whole module is
// re-exported lower down via `export * from '@liveworkspace/model-core/border-style'`.

// Comment-thread type used by the boxed-element `commentThread` fields below.
// The Comment shape + createComment / activeCommentCount helpers live in
// comments.ts; type-only import (erasable), and the whole module is re-exported
// lower down via `export * from './comments'`.

// Projectary type aliases for ids that internal helpers thread
// around. Not exported because no caller outside this package
// imports them by name (they all just use plain `string`); keeping
// them internal lets the public surface stay focused on the rich
// element + tab types below without trailing along three trivial
// `string` aliases.
export type ProjectId = string;
// The model's plain vocabulary (ids, text size, padding, alignment, icon position, arrow flows,
// background patterns) is shared by every product: @liveworkspace/model-core/basics.
// This product's patterns: the shared ones but those it retired (./retired-patterns), which a stored tab moves off.
export {
  RETIRED_PATTERNS,
  isBackgroundPattern,
  migrateRetiredPattern,
  type BackgroundPattern,
} from './retired-patterns';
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

// The element union, the cross-tab link and the element guards (./element-union), and the Tab type
// (./tab-type). Every module here imports them from this root as before.
export * from './element-union';
export type { Tab } from './tab-type';
import type { Element } from './element-union';

// --- Type guards -----------------------------------------------------------

export {
  isPlanSheetRef,
  newPlanSheetId,
  PLAN_SHEET_ID_PATTERN,
  takesTypedLabel,
} from './element-types';
export {
  DEFAULT_TAB_KIND,
  PLAN_TAB_KINDS,
  isPlanTabKind,
  stampTabKind,
  tabKindOf,
  type PlanTabKind,
  type TabKind,
} from './tab-kind';
export * from '@liveworkspace/element-model/accent-edge';
export * from '@liveworkspace/element-model/arrow-free-ends';
export * from '@liveworkspace/element-model/card';
export * from '@liveworkspace/element-model/chip';
export * from '@liveworkspace/element-model/attachment';
export * from '@liveworkspace/element-model/pointer-note';
export * from '@liveworkspace/element-model/tag-colours';
export * from '@liveworkspace/element-model/diagram-key';
export * from '@liveworkspace/element-model/stack';
export * from '@liveworkspace/element-model/sequence-element';
export * from '@liveworkspace/element-model/sequence-text';
export { sequenceDrawing, type SequenceLook } from './svg-render-sequence';
export * from '@liveworkspace/element-model/person-node';
export * from '@liveworkspace/element-model/boundary';
export * from '@liveworkspace/element-model/concept';
export * from '@liveworkspace/element-model/concept-timeline';
export * from '@liveworkspace/element-model/concept-ramp';
export * from '@liveworkspace/element-model/shape-variants';
export * from '@liveworkspace/model-core/title-caption';
export * from './editor-mode';
export * from './tab-stats';
export * from './ink-legibility';
export * from './colour-background';
export * from '@liveworkspace/element-model/tab-window';
export * from './tab-has-drawing';

// --- Re-exported resource modules -----------------------------------------
export * from './animation';
export * from '@liveworkspace/model-core/arrow-avoidance';
export * from '@liveworkspace/element-model/nearest-towards';
export * from './flowchart';
export * from '@liveworkspace/element-model/flowchart-layout';
export * from './flowchart-grow';
export * from '@liveworkspace/element-model/flowchart-settle';
export * from '@liveworkspace/element-model/mind-flow';
export * from '@liveworkspace/element-model/mind-connector-route';
export * from './mind-map';
export * from './mind-layout';
export * from './mind-grow';
export * from './youtube';
export * from '@liveworkspace/element-model/arrow-path';
export * from '@liveworkspace/element-model/arrow-dash';
export * from '@liveworkspace/model-core/arrow-label';
export * from '@liveworkspace/element-model/arrow-label-layout';
export * from '@liveworkspace/model-core/arrow-label-wrap';
export * from '@liveworkspace/element-model/arrow-bend';
export * from '@liveworkspace/element-model/arrow-scale';
export * from '@liveworkspace/model-core/label-font';
export * from '@liveworkspace/model-core/table-cell-font';
export * from '@liveworkspace/element-model/lane-gutter';
export * from '@liveworkspace/element-model/arrow-style';
export * from '@liveworkspace/element-model/er-heads';
export * from '@liveworkspace/model-core/border-style';
// Element drop shadows (docs/specs/008-canvas/element-shadows.md): model, presets + render builders.
export * from '@liveworkspace/element-model/shadow';
export * from '@liveworkspace/element-model/finish';
export * from '@liveworkspace/element-model/sketch';
export * from '@liveworkspace/element-model/sketch-element';
export * from '@liveworkspace/element-model/sketch-backdrop';
export * from '@liveworkspace/element-model/marker';
export * from '@liveworkspace/element-model/marker-element';
// A face's own parts in its finish (docs/specs/008-canvas/finish.md "Faces").
export * from '@liveworkspace/model-core/face-finish';
export * from '@liveworkspace/element-model/marker-face';
export * from '@liveworkspace/element-model/hand-drawn';
export * from '@liveworkspace/element-model/drawn-outline-finish';
// Which elements can be rotated (an annotation marker cannot).
export * from '@liveworkspace/element-model/rotation';
export * from '@liveworkspace/model-core/shape-marker';
// The Behaviour elements' stored configuration (docs/specs/012-collaboration/session-button.md).
export * from './behaviour-config';
export * from './behaviour-skin';
export * from './comments';
export * from './comment-label';
export * from './collab-index-rows';
export * from './plan-board-rows';
export * from './cell-comments';
export * from '@liveworkspace/element-model/comment-thread';
export * from './card-threads';
export * from './imported-thread';
// The whole-project `liveplanner.project` envelope and the per-tab JSON and Markdown export (the editor and the
// CLI's pull files).
export * from './project-envelope';
export * from './project-file-summary';
export * from './export-tab-text';
export * from './export-tab-plan';
export * from './plan-board-layout';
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
export * from '@liveworkspace/element-model/data-shapes';
export * from '@liveworkspace/element-model/sankey-model';
export * from '@liveworkspace/element-model/sankey-layout';
export * from '@liveworkspace/element-model/sankey-frame';
export * from '@liveworkspace/element-model/sankey-text';
export * from '@liveworkspace/model-core/entity-geometry';
export * from '@liveworkspace/element-model/entity-fields';
export * from '@liveworkspace/element-model/entity-look';
export * from '@liveworkspace/model-core/code-themes';
export * from '@liveworkspace/element-model/chart-palettes';
export * from '@liveworkspace/element-model/chart-frame';
export * from '@liveworkspace/element-model/chart-types';
export * from '@liveworkspace/element-model/chart-marks';
export * from '@liveworkspace/element-model/chart-axis';
export * from '@liveworkspace/element-model/chart-values';
export * from './chart-source';
// Per-participant responses (docs/specs/012-collaboration/participant-responses.md) + the collaboration element family
// (docs/specs/012-collaboration/temperature-check.md, decision-record.md). Both leaf modules, for the factories cycle.
export * from './responses';
export * from './collab-shapes';
export * from '@liveworkspace/element-model/shape-geometry';
export * from '@liveworkspace/element-model/actor-figure';
export * from '@liveworkspace/model-core/color-wash';
export { labelOn } from '@liveworkspace/element-model/readable-colour';
export * from '@liveworkspace/element-model/quick-swatches';
export * from '@liveworkspace/element-model/quick-swatch-rederive';
// Reset to Theme for one element (docs/specs/008-canvas/canvas-and-palette.md, the Colours category).
export * from '@liveworkspace/element-model/reset-colours';
export * from '@liveworkspace/element-model/web-components';
// The Behaviours family (docs/specs/010-palette/palette-top-level-categories.md): which kinds are in it, and which of them
// draw their own `…` rather than taking the shared settings one.
export * from './behaviour-shapes';
export * from './colors';
export * from '@liveworkspace/element-model/cell-colours';
export * from '@liveworkspace/element-model/table-header-colours';
export * from '@liveworkspace/element-model/progress-colours';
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
export * from './whiteboard';
export * from '@liveworkspace/model-core/segment-geometry';
export * from './duplicate';
export * from './polyline';
export * from '@liveworkspace/element-model/pen-stroke';
export * from '@liveworkspace/model-core/stroke-points';
export * from '@liveworkspace/model-core/stroke-points-cache';
export * from '@liveworkspace/element-model/freehand-points';
export * from '@liveworkspace/model-core/stroke-points-debug';
export * from '@liveworkspace/element-model/pen-colours';
export * from '@liveworkspace/element-model/standard-colours';
export * from '@liveworkspace/element-model/custom-colours';
export * from '@liveworkspace/element-model/stock-colours';
export * from './component-factories';
export * from '@liveworkspace/element-model/table';

// Runtime structural validation for Element + Tab (the trust-boundary guard
// the API uses to vet incoming tabs / projects). See validate.ts.
export * from './validate';
export * from './savable';

// Every stored field per element type (docs/specs/024-agents/blueprints/edit-operations.md).
export * from './element-fields';

// Deterministic auto-layout (docs/specs/008-canvas/layout-cleanup.md).
export * from '@liveworkspace/element-model/auto-layout';
// The editor's Tidy Up profile (docs/specs/008-canvas/layout-cleanup.md): whether a style suits a tab.
export { tidyLayoutElements, tidyMindmapFits } from '@liveworkspace/element-model/auto-layout-tidy';

// The layout engine's gaps, which edit operations place and make room by.
export { LAYER_GAP, SIBLING_GAP } from '@liveworkspace/element-model/auto-layout-shared';

// Authoring input shared by the MCP, the api and the CLI (docs/specs/015-api/mcp-server.md §4.7,
// §4.7a): raw elements made safe and finished tabs built.
export * from './element-normalise';
export * from './tab-builders';

// Shared by the editor's text export + import and reusable by the api / MCP.

// Headless SVG renderer (docs/specs/015-api/mcp-server.md §5): per-element drawers + renderElementsToSvg,
// shared by the in-app export and the MCP package's inline image render.
export * from './svg-render';
export { borderOf } from '@liveworkspace/element-model/svg-render-border';
export {
  isSequenceDiagram,
  parseSequenceDiagram,
  SEQUENCE_MAX_ITEMS,
  SEQUENCE_MAX_PARTICIPANTS,
  type SequenceDiagram,
} from './mermaid-sequence';
export {
  ELEMENT_FIELD_KEPT_VALUES,
  ELEMENT_FIELD_VALUES,
  fieldValueIssue,
  type FieldValueWrite,
} from './element-field-values';
export {
  inlineIconGap,
  inlineIconMetrics,
} from '@liveworkspace/element-model/svg-render-inline-icon';
export {
  SKETCH_ART_FILTER_ID,
  SKETCH_FACE_FILTER,
  svgSketchArtFilter,
} from '@liveworkspace/element-model/svg-render-sketch';
export * from './svg-render-plan-sheet';
export * from '@liveworkspace/element-model/svg-render-table';
// The marks the editor's Plan tab images draw with (docs/specs/026-plan/plan-tabs.md "Export"): text, line fitting,
// people and card faces, so its plan view and dashboard pictures read like the boards beside them.
export {
  fitLine as svgFitLine,
  mixHex,
  text as svgText,
  wrapLines as svgWrapLines,
} from './svg-render-face-kit';

// Theme engine (docs/specs/011-theme/multicolour-themes.md, /42, /44, /48): theme catalogue + types + the pure
// recolour / switch / reset / preset transforms, shared by the editor and the
// MCP package (docs/specs/015-api/mcp-server.md). Custom-theme resolution stays in apps/editor/lib/themes.ts.
export * from './theme-graph';
export * from './themes';
export * from '@liveworkspace/element-model/theme-halves';
export * from './label-backdrop';
// A theme, a finish and a font applied to a whole tab, as the editor's pickers and the api's style changeset do.
export * from './tab-theme-apply';
export * from '@liveworkspace/element-model/theme-presets';
// A Form tab's look: its theme, finish and font as the builder and the form link's page draw them.
export * from './form-look';

// Human-readable name for an element's kind ('Square', 'Table', 'Icon', ...),
// used by selection captions and any surface that names what's selected.
export * from './element-kind-label';

// The name a boxed element goes by in a list of elements (the Collaborate
// Panel's rows, the Inbox's rows): its label, a table's first cell,
// or "Untitled".
export * from '@liveworkspace/element-model/element-display-label';

// Anchor table, outlines and side choice (docs/specs/008-canvas/arrow-anchors.md).
export * from '@liveworkspace/element-model/anchors';
export * from '@liveworkspace/element-model/anchor-layouts';
export * from '@liveworkspace/element-model/shape-outline';
export * from '@liveworkspace/model-core/svg-path-outline';
export * from './shape-hit';
// The band a shape's label sits in (docs/specs/008-canvas/canvas-and-palette.md "Shape primitives").
export * from '@liveworkspace/element-model/label-body';
export * from './indicator-placement';
export * from '@liveworkspace/element-model/anchor-choice';
export * from '@liveworkspace/element-model/arrow-body-drop';
export * from '@liveworkspace/element-model/geometry';
export * from '@liveworkspace/element-model/arrow-path-hits';
export * from './arrow-rebind';
export * from '@liveworkspace/element-model/arrow-endpoint-spread';
export * from '@liveworkspace/element-model/arrow-orthogonal';
// Arrows breaking around intervening boxes at render time (docs/specs/008-canvas/arrow-route-behind.md).
export * from '@liveworkspace/element-model/arrow-behind';
export * from '@liveworkspace/element-model/element-grid';
// The grid over this product's own elements (the shared grid is generic over any element union).
export type ElementGrid = SharedElementGrid<Element>;
export type ElementIndex = SharedElementIndex<Element>;
import type { ElementIndex as SharedElementIndex } from '@liveworkspace/element-model/geometry';
import type { ElementGrid as SharedElementGrid } from '@liveworkspace/element-model/element-grid';
// Tab + project name length cap (docs/specs/006-project/name-length.md).
export * from '@liveworkspace/model-core/names';
export * from '@liveworkspace/element-model/geometry-snapping';
export * from '@liveworkspace/element-model/arrow-snapping';
export * from '@liveworkspace/element-model/geometry-guides';

// Layer order + union bounds, and the load-time migration of projects saved
// while groups existed (docs/specs/009-elements/web-components-and-no-groups.md).
export * from '@liveworkspace/element-model/layer-order';
export * from './stored-elements';
export { isSafeColourValue } from '@liveworkspace/element-model/unsafe-colours';
export * from './stored-tab';
export { settleTabFields } from './tab-fields';

// Photoshop-style layers (docs/specs/006-project/layers.md): the Layer type used by the Tab field
// above, band-aware render ordering, and the pure layer operations.
export * from './layers';
export * from './layer-operations';

// Element-level realtime ops (docs/specs/012-collaboration/realtime-conflict-resolution.md): the ElementOp type + the pure
// diff/apply functions the realtime room uses to merge concurrent edits.
export * from './element-ops';
export * from './participant-content';
export * from '@liveworkspace/model-core/adder';
export * from './element-fingerprint';

// Per-element deltas for the fields many participants write at once
// (docs/specs/012-collaboration/collab-race-hardening.md): answers, checklist ticks, comments.
export * from './element-deltas';
export * from './plan-board-patch';

// The room's record of those deltas, merged into each save so D1 keeps what
// the room saw (docs/specs/012-collaboration/collab-race-hardening.md phase 3).
export * from './collab-ledger';

// Tab-folder grouping + order normalization (docs/specs/006-project/tab-folders.md). One home
// shared by the tab-bar renderer, the client save path, and the
// server route so the contiguous-run invariant has a single
// implementation.
export * from './tab-folders';

// Live session tools (docs/specs/012-collaboration/session-tools.md): the TabTimer / TabVote types used by the
// Tab fields above, plus the pure timer + vote helpers.
export * from './session';
export * from './session-tab';

// The curated typefaces (docs/specs/004-interface-design/fonts.md): the catalogue, the id -> CSS stack
// resolver, and the Google Fonts stylesheet href. Lives here rather than in
// apps/editor because the EXPORTS need it too — the SVG / PNG renderers have
// to paint a label in the face the canvas painted it in, and they run in the
// MCP package as well as the browser.
export * from '@liveworkspace/model-core/fonts';
// The faces liveplanner's own pickers offer (docs/specs/004-interface-design/fonts.md "Not offered in liveplanner").
export * from './planner-fonts';

// Refs, slug ids, kind words, derived containment and the style keys (docs/specs/024-agents/project-views.md):
// how views, edit operations and the lint name and place elements alike.
export * from './element-refs';
export * from './containment';
export * from '@liveworkspace/model-core/style-keys';
export * from './plan-palette';
export * from './plan-presets';
export * from './dashboard';
export * from './dashboard-cards';
export * from './dashboard-embed';
export * from './dashboard-card-style';
export * from './dashboard-patch';
export * from './dashboard-ledger';
export * from './slot-name';
export * from '@liveworkspace/model-core/tab-names';
export { planBoardFitHeight } from './svg-render-plan';
export * from './session-button-text';
export { lineChars } from '@liveworkspace/element-model/svg-render-web';
export * from './drawn-count';
// The a / an rule for copy built around a name, shared with every package above this one.
export { indefiniteArticle, withArticle } from '@liveplanner/items';
// A board's title and column name caps, for the agent write paths above this one (edit-operations).
export { PLAN_COLUMN_NAME_MAX, PLAN_TITLE_MAX } from '@liveplanner/items';
// The flow charts' view ids and ranges, and a plan view's settings check, for the agent doors above this one
// (edit-operations' element format and dashboard body, project-views' outline).
export {
  FLOW_RANGES,
  FLOW_RANGE_DEFAULT,
  FLOW_VIEWS,
  flowRangeOf,
  isFlowView,
  isPlanViewSettings,
} from '@liveplanner/items';
