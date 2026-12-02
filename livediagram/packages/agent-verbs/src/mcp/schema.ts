// The element-schema MCP resource (docs/specs/015-api/mcp-server.md §4.5) + the tools' zod input shapes.
// Element types + anchors come from packages/document (single source of truth);
// the design rules are curated guidance. Every tool argument that takes elements carries the format in brief
// (ELEMENT_SCHEMA_HINT), enough for a first call; the schema resource holds every field and value of it
// (docs/specs/015-api/mcp-server.md §4.18 "The element format, once").
// It states facts about the tools, never rules for the caller (§4.15). isValidTab in the document package stays
// the runtime guard: this string is guidance, not a second validator.
import {
  elementFormatPointer,
  styleFieldsBrief,
} from '@liveworkspace/agent-verbs/mcp/element-brief';
import { z } from 'zod';
import { themeIdSchema } from '@liveworkspace/agent-verbs/mcp/theme-id';
import { addTabFolder } from './tab-folder-tools';
import { findArchived } from './archive-tools';
import {
  FIND_QUERY_MAX_LENGTH,
  REF_INPUT_MAX_LENGTH,
  TAB_VIEW_NAMES,
  VIEW_BUDGET_MAX,
} from '@livediagram/api-schema';
import {
  ANCHORS,
  BADGE_LABEL_MAX,
  CARD_TAGS_MAX,
  ELEMENT_FIELD_VALUES,
  GREY_PEN_COLOUR,
  INK_PEN_COLOUR,
  PEN_COLOUR_NAMES,
  FINISHES,
  FONTS,
  type Finish,
  CODE_LANGUAGES,
  CODE_MAX_LENGTH,
  CODE_THEMES,
  ELEMENT_TYPES,
  ENTITY_MAX_FIELDS,
  GRAPH_LABEL_MAX,
  GROUP_NEST_MAX,
  GRAPH_LAYOUT_MAX_EDGES,
  GRAPH_LAYOUT_MAX_NODES,
  NAME_MAX_LENGTH,
  SANKEY_LINK_COLORS,
  SANKEY_MAX_FLOWS,
  SANKEY_NAME_MAX,
  SANKEY_UNIT_MAX,
  SANKEY_VALUE_LABELS,
  CREATABLE_SHAPE_KINDS,
  STEP_LABEL_MAX,
  STICKY_PRESETS,
  THEMES,
  truncateName,
  DIAGRAM_LOOK_IDS,
  DIAGRAM_LOOKS,
  diagramStyleGuideMarkdown,
} from '@livediagram/document';

export const SCHEMA_RESOURCE_URI = 'livediagram://schema/elements';

// The style guide (docs/specs/011-theme/style-guide.md): when to use each theme, finish and typeface, and the looks by
// kind of diagram that "style" takes.
export const STYLE_GUIDE_RESOURCE_URI = 'livediagram://guide/styles';

// A theme or typeface id as people read it, the id itself when it names none.
export const themeLabel = (id: string): string => THEMES.find((t) => t.id === id)?.label ?? id;
export const fontLabel = (id: string): string => FONTS.find((f) => f.id === id)?.label ?? id;

export function styleGuideDoc(): string {
  return diagramStyleGuideMarkdown({ theme: themeLabel, font: fontLabel });
}

// The looks in brief, for the instructions and the "style" field: `architecture (system, cloud ...)`.
const LOOKS_BRIEF = DIAGRAM_LOOKS.filter((l) => l.id !== 'everyday')
  .map((l) => `${l.id} (${l.occasion.split(',').slice(0, 2).join(',').toLowerCase()})`)
  .join('; ');

const types = [...ELEMENT_TYPES].join(', ');
const anchors = [...ANCHORS].join(', ');
const shapeKinds = [...CREATABLE_SHAPE_KINDS].join(', ');
const themeIds = THEMES.map((t) => t.id).join(', ');

// The content fields of the kinds that carry content (docs/specs/015-api/mcp-server.md §4.7a), as
// facts. One copy, shared by the tool argument and the schema resource; the
// vocabularies come from packages/document so they can't drift.
const stickyPairs = STICKY_PRESETS.map((p) => `${p.name.toLowerCase()} ${p.fill}/${p.text}`).join(
  ', ',
);
const CONTENT_KINDS =
  'Content-carrying kinds: ' +
  'type "sticky": a note whose "label" is its text; the theme never recolours it, so its own ' +
  `"fillColor" + "textColor" are kept (palette pairs, fill/text: ${stickyPairs}); unset it is ` +
  'the classic amber note. A sticky with "esKind" (domain-event, command, actor, policy, read-model, ' +
  'external-system, aggregate, hotspot) is an event-storming note of that kind (its paper, size and lane on a ' +
  'storm board): add one to a board with the edit `add sticky label="Courier" esKind=actor`. ' +
  'type "image": a picture from the user\'s gallery: "imageId" is an id from list_images (one not in the ' +
  'gallery is refused); without it the element is a placeholder the user fills in the editor. "objectFit" ' +
  'contain (default, the whole picture) or cover (fills the box, cropping); "alt" describes it. A box in the ' +
  "picture's own proportions (its width and height from list_images, scaled) shows it uncropped. " +
  'type "table": "cells" is rows of strings (ragged rows are padded), "headerRow" / ' +
  '"headerColumn" style the first row / column, "zebra" tints alternate rows. ' +
  `shape "code-block": "code" (up to ${CODE_MAX_LENGTH} chars), "codeLanguage" (` +
  `${CODE_LANGUAGES.join(', ')}), "codeTheme" (${CODE_THEMES.map((t) => t.id).join(', ')}; ` +
  'default midnight, dark), "codeWrap"; the block draws itself and shows no label. ' +
  'shape "entity": "label" is the title, "entityFields" is [{ "name", "type"?, "key"? }] rows (up to ' +
  `${ENTITY_MAX_FIELDS}; "key" is "pk", "fk", "pk-fk" or "uk"); the box grows to fit its rows. A pinned ` +
  'arrow end on an entity may add "field": a row index, with anchor "w" or "e", to join that field. ' +
  'shape "lane": a swimlane whose "label" is the title in its left strip; elements fully inside ' +
  'its box belong to it, lanes are placed one under another, and they paint behind everything. ' +
  // BPMN (docs/specs/009-elements/bpmn.md).
  'BPMN: "bpmn" marks a shape as a BPMN symbol drawn on its own kind: on a circle an event (start, ' +
  'start-message, start-timer, intermediate, intermediate-message, intermediate-timer, intermediate-error, end, ' +
  'end-message, end-error, end-terminate; about 48 px, its name a "text" under it), on a square a task (task, ' +
  'task-user, task-service, task-script, task-manual, task-send, task-receive, task-business-rule, subprocess; ' +
  'borderRadius md, its name the label), on a diamond a gateway (gateway, gateway-exclusive, gateway-parallel, ' +
  'gateway-inclusive, gateway-event, gateway-complex; about 56 px), data-object on a "document", data-store on a ' +
  '"cylinder". A pool is a lane. A message flow is an arrow with strokeStyle dashed, arrowEnds both, ' +
  'arrowheadStartShape circle-hollow and arrowheadShape triangle-hollow; an association is dotted with arrowEnds none. ' +
  'shape "bar-chart" / "pie-chart": "pieSlices" is [{ "label", "value" }]; categories show in ' +
  'the legend. shape "line-chart": "lineCategories" is the x labels, "lineSeries" is ' +
  '[{ "name", "values" }] with one value per category. "chartVariant" picks the chart type: ' +
  'on "bar-chart" "horizontal" draws a Bar chart (absent: upright columns); on "line-chart" "area" ' +
  'fills each series down to zero and "scatter" draws points only, at x = each category read as a ' +
  'number; on "pie-chart" "doughnut" opens the middle. "chartValues": true prints each mark\'s ' +
  "number on the chart (a pie's as percentages when its values add up to 100; a column chart also " +
  'names each column under it, so "chartLegend": false can drop the key). "chartAxis": true draws the value axis, ' +
  'round tick values and gridlines (not on a pie). A "lineSeries" entry with "axis": "right" is drawn against a ' +
  'scale of its own, labelled on the right, so a series in the thousands and one in the tens both read. ' +
  'A chart draws no title (a caption is a ' +
  'separate "text" element) and draws sample data when its data is empty. ' +
  'shape "sankey": a Sankey diagram, bands as wide as the amount they carry, laid out in columns ' +
  'by itself. "sankeyFlows" is [{ "from", "to", "value" }] with node NAMES (the nodes are the ' +
  `names; up to ${SANKEY_MAX_FLOWS} flows, names up to ${SANKEY_NAME_MAX} chars, values above ` +
  'zero; a flow back to an earlier node is hidden, as is one into itself). Options: ' +
  `"sankeyLinkColor" (${SANKEY_LINK_COLORS.join(', ')}; default gradient), "sankeyAlign" ` +
  '(justify: end nodes in the last column, the default; left: each at its own step), ' +
  `"sankeyValueLabel" (${SANKEY_VALUE_LABELS.join(', ')}), "sankeyUnit" (e.g. "£", "kWh"; up ` +
  `to ${SANKEY_UNIT_MAX} chars), "sankeyNodes" [{ "name", "color", "leftover": false }] to colour a node or switch ` +
  'off its own leftover, ' +
  '"sankeyLeftover" (show, the default: a middle node that sends on less than it receives draws ' +
  'the difference to a "Leftover" end node; hide: it does not), "sankeyLeftoverName" (that ' +
  "node's name; do not write leftover flows yourself). Make it " +
  'wide (about 2:1); it draws no title. ' +
  // The diagram-building kinds (docs/specs/015-api/mcp-server.md §4.7a).
  'shape "card": a node with a title, meta line and body; "pageTitle" is the title, "pageSubtitle" ' +
  'the meta (a product or runtime), "label" the body, "cardMedia" + "iconId" the glyph (a badge disc, a ' +
  `tile or an initial), "cardHeader" true for a coloured header band, "tags" up to ${CARD_TAGS_MAX} short ` +
  'facts. Use cards for service and component nodes. "callout" is accepted and stored as a card. ' +
  '"accentEdge" on a square, stadium or card draws a coloured strip on that side. ' +
  `shape "badge": a small label pill (up to ${BADGE_LABEL_MAX} chars); shape "step": a numbered disc ` +
  `("label" the number, up to ${STEP_LABEL_MAX} chars). Both take "chipLook"; with "attachedTo" (a node id) ` +
  'and "attachAt" they sit on that point of the node and move, copy and delete with it; no x / y needed. ' +
  'shape "boundary": a titled container ("label" the title, "pageSubtitle" a meta line such as a CIDR, ' +
  '"iconId" in its tab); elements whose centre is inside it belong to it; nest them for edge, region, ' +
  'VPC and subnet, "boundaryStyle" inset for a nested one, c4 for a C4 diagram. ' +
  'shape "layer-stack" / "pyramid" / "cycle": "conceptRows" is [{ "label", "note"? }] (a label up to 60 characters, a note up to 40: longer is refused): a stack 2 to 8 ' +
  '(note = a side note), a pyramid 2 to 6 (first row the apex; "pyramidVariant" funnel makes it a ' +
  'funnel and its note the row\'s value), a cycle 3 to 8 clockwise from the top (its "label" is the ' +
  'centre); "hub" 3 to 8 satellites round its "label" ("hubSpokes" false hides the lines), "onion" 2 to 6 ' +
  'rings from the core out, "chevrons" 2 to 8 stages left to right, "timeline-rail" 2 to 8 milestones ' +
  'left to right (label = what, note = when: a date, a quarter). They draw their own rows in the colour ramp; ' +
  'do not draw them from separate shapes. ' +
  // Round 2 (docs/specs/015-api/mcp-server.md §4.7a).
  'shape "pointer-note": a note ("label") with a leader to a tip; "pointerTip" { x, y } is relative to its ' +
  'top-left, or "attachedTo" + "attachAt" pins the tip to that point of a node. ' +
  'shape "diagram-key": a legend of the tab\'s arrow line styles and tag colours; its rows fill in by ' +
  'themselves, "keyMeanings" maps a row id ("line:dashed", "tag:<tag>") to what it means. ' +
  'shape "stack": a container that lines up the elements whose centre is inside it; "stackDirection", ' +
  '"stackColumns" (2 to 6, grid), "stackGap" and "stackPadding" (0 to 64), "stackAlign"; place children ' +
  'anywhere inside and the editor lays them out. ' +
  'An org chart is quickest as a graph with style "tree" and a "role" on each node (see the graph tool). ' +
  'shape "sequence": a UML sequence diagram in one element; "sequenceParticipants" is [{ "id", "label", ' +
  '"actor"? }] (2 to 12, left to right), "sequenceMessages" [{ "from", "to", "label", "kind": call | async | ' +
  'reply }] (up to 60, top to bottom, from === to a self-call), "sequenceNumbered" true numbers them. It lays ' +
  'itself out; prefer it over loose shapes and arrows for a sequence diagram you will edit.';

// The style fields a box or arrow takes beyond its geometry, as facts (docs/specs/015-api/mcp-server.md §4.7a "Style
// fields"): the closed vocabularies from the one list edit operations and the value check read, so they cannot drift.
const STYLE_FIELDS =
  'Style fields: ' +
  Object.entries(ELEMENT_FIELD_VALUES)
    .map(([key, values]) => `"${key}" (${values.join(', ')})`)
    .join(', ') +
  '; "textBold", "textItalic" (true/false); "colorPreset" (a shape\u2019s look from the theme, its border\u2019s ' +
  'width and style included, so it outranks a "strokeStyle" given with it; ghost and outline are dashed, dotted ' +
  'and dash-dot as named: theme, soft, ' +
  'tinted, solid, bold, ghost, paper, muted, slate, inked, hairline, outline, dotted, dash-dot, frame, info, ' +
  'success, warning, danger, highlight); "iconId" (an id from search_icons) with "iconPosition"; "note" (detail ' +
  'shown on the element); "statusUrl" on a shape (a public https status or health URL; while the document is ' +
  'open its badge shows Up, Degraded or Down; no IP address or internal host, never a secret); on text, wordmark type: "letterSpacing" (em between letters, -0.2 to 1), ' +
  '"fontWeight" (400, 500, 700), "textCase" (upper, lower), "textArc" (bends one line along a circle, -360 to ' +
  '360 degrees, positive bowing up: a badge\u2019s top line 180, its bottom -180); on an arrow "label", ' +
  '"strokeStyle", "arrowEnds", "arrowheadShape" (an ER line\u2019s ends: one, zero-or-one, many, zero-or-many, ' +
  'one-or-many), "arrowheadStartShape" (the start\u2019s, when it differs: a one at one table, a many at the ' +
  'other). A Mermaid erDiagram draws these ends itself. A field a type ' +
  'does not have, or a value off its list, is refused naming what it takes. ' +
  'Facilitation kinds and what they hold: "session-button" a "session" ({"tool": "timer" with "minutes", ' +
  '"stopwatch", "vote" with "dots", or "poll" with "question" and "options"}), drawn as what pressing it does ' +
  'unless it has a label; "agenda" its "agendaItems" ([{"label", "minutes"}]); "checklist" its "checklistItems" ' +
  '([{"text", "done"}]); a stat row its "stats" ([{"value", "caption"}]); a callout its "pageTitle" over its "label" ' +
  '(the body); a banner its "pageTitle" and "pageSubtitle"; "sticker" a "stickerId" (an emoji- id from search_icons). The entries of a "qa-board", ' +
  '"idea-box" and "temperature" are the people\u2019s, never an edit\u2019s: starter questions or ideas go on ' +
  'stickies beside them. ';

// The element format's core: every element's fields and the shape, text, freehand and arrow types. Each tool
// carries it whole, and the schema resource repeats it.
const ELEMENT_CORE =
  'Each element: { "id": a unique string, "type", ' +
  '"x", "y", "width", "height", and optional "label" }. ' +
  'type "shape" is a NODE (a labelled box) and also needs "shape", one of ' +
  `${shapeKinds}. The default box is "square" (there is NO "rectangle"); use ` +
  '"diamond" for a decision, "cylinder" for a datastore, "stadium" for start/end. ' +
  'type "text" is BARE text with no box; use it only for a title, caption, or ' +
  'legend, never for a node; it is centred in its box, so a left-aligned heading or caption sets ' +
  '"textAlignX": "left". type "freehand" is a HAND-DRAWN stroke: give "points" as canvas ' +
  'coordinates, [[x, y], ...] in drawing order (the box is taken from them), with "closed" true to ' +
  'close and fill the shape, and "penColour" (' +
  `${[INK_PEN_COLOUR, GREY_PEN_COLOUR, ...PEN_COLOUR_NAMES].join(', ')}` +
  '). A hand-drawn board starts from the "whiteboard" template, a tab in Draw mode: underline a ' +
  'heading, ring a word or draw a doodle with a few strokes, a point every 10 to 20 px along a ' +
  'curve; an arrow between boxes stays a pinned "arrow", which a "sketch" finish draws by hand and ' +
  'which stays attached. Any box may carry "rotation" in degrees, a small tilt (-4 to 4) reading as ' +
  'placed by hand. type "arrow" needs "from" and "to" endpoints, each ' +
  'either { "kind": "pinned", "elementId", "anchor" } (anchors: ' +
  `${anchors}; preferred, so arrows track their shapes) or ` +
  '{ "kind": "free", "x", "y" }; an arrow may carry a "label". ' +
  'The theme owns fill, stroke, and text colour on every element except a sticky. ' +
  'Any element may carry "finish" ("flexible", "professional", "sketch" or "marker") to be drawn ' +
  'differently from its tab. ';

// The kinds that carry content, by their main fields (docs/specs/015-api/mcp-server.md §4.18 "The element format,
// once"): every option of each one, and every style field's values, are in the schema resource.
const CONTENT_BRIEF =
  'Kinds that carry content, by their main fields: type "sticky" ("label" its text; it keeps its own ' +
  '"fillColor" and "textColor"); type "image" ("imageId" from list_images, "objectFit" contain or cover, ' +
  '"alt"); "esKind" on a sticky makes it an event-storming note; type "table" ("cells" rows of strings, ' +
  '"headerRow", "headerColumn", "zebra"); shape "code-block" ("code", "codeLanguage", "codeTheme"); shape ' +
  '"entity" ("label" its title, "entityFields" [{ "name", "type"?, "key"? }]); shape "lane" (a swimlane, ' +
  '"label" its title); "bpmn" on a circle, square or diamond (a BPMN event, task or gateway); shape ' +
  '"bar-chart" and "pie-chart" (each its data in "pieSlices" [{ "label", "value" }]) and "line-chart" ("lineCategories", ' +
  '"lineSeries" [{ "name", "values" }]), with "chartVariant", "chartValues", "chartLegend", "chartAxis"; ' +
  'shape "sankey" ("sankeyFlows" [{ "from", "to", "value" }] by node name); shape "card" ("pageTitle", ' +
  '"pageSubtitle", "label" the body, "tags"); shape "badge" / "step" ("label", with "attachedTo" and ' +
  '"attachAt" to sit on a node); shape "layer-stack", "pyramid", "cycle", "hub", "onion", "chevrons" or ' +
  '"timeline-rail" ("conceptRows" [{ "label", "note"? }], drawn as one element); shape "pointer-note" ' +
  '("pointerTip" or "attachedTo"); shape "stack" (lines up the elements inside it); shape "boundary" (a ' +
  'titled container, "boundaryStyle"); shape "diagram-key" ("keyMeanings"); shape "sequence" ' +
  '("sequenceParticipants", "sequenceMessages"); "session-button" ("session"), "agenda" ("agendaItems"), ' +
  '"checklist" ("checklistItems"), a stat row ("stats"), "sticker" ("stickerId"). ';

// The element argument of every tool that takes elements: the format in brief, enough for a first call, and where
// the rest of it is.
const ELEMENT_SCHEMA_HINT =
  'An array of element objects. ' +
  ELEMENT_CORE +
  styleFieldsBrief(ELEMENT_FIELD_VALUES) +
  CONTENT_BRIEF +
  elementFormatPointer(SCHEMA_RESOURCE_URI);

export function elementSchemaDoc(): string {
  return `# livediagram element schema

A tab is { name, elements: Element[] }. Every element needs a unique string "id".
A document has one or more tabs, each its own canvas. create_document makes a
document with one or more tabs at once; add_tab appends another tab to an existing
document (e.g. an overview tab, then a detail tab zooming into one subsystem).

## Element types
${types}

Boxed elements (shape, text, sticky, table, image, annotation) carry:
  id, type, x, y, width, height, and an optional "label" (string).
  - "shape" is the element for a NODE — a labelled box, the default building
    block of almost every diagram. It also needs "shape": one of
    ${shapeKinds}. The default box / process step is "square" (a rounded
    rectangle that fills its width × height) — there is NO "rectangle" kind.
    Use "diamond" for a decision, "cylinder" for a datastore, "stadium" for a
    start/end, "circle", "hexagon", "parallelogram" for I/O, and "frame" for a
    section container. An unknown kind is coerced to "square".
  - "text" is BARE text with no box, fill, or border. Use it ONLY for a
    free-standing title, caption, legend, or note — NEVER for a node. A node
    that has a label is a "shape" with a "label" (use shape: "square"), not a
    "text". Defaulting to "text" for nodes makes a diagram of floating words
    with no boxes; reach for "shape" unless you specifically want loose text.

## Content-carrying kinds
${CONTENT_KINDS}

## Style fields
${STYLE_FIELDS}

## Every element, in one paragraph
${ELEMENT_CORE}

## Arrows
type "arrow" with "from" and "to" endpoints. PREFER pinned endpoints so arrows
track their shapes when laid out or moved:
  from / to: { "kind": "pinned", "elementId": "<id>", "anchor": "<a>" }
  anchors: ${anchors}
A free endpoint is { "kind": "free", "x": number, "y": number }. Arrows may carry
an optional "label".

## Layout — your call
YOU decide the layout; the server does not override a real arrangement.
- For a deliberate shape, set explicit x/y and they are kept as given: a life
  CYCLE as a ring with an arrow looping back to the start, a hierarchy as a
  top-down tree, a comparison as a grid, a timeline as a row.
- For a simple flow you'd rather not position, leave coordinates rough or zero
  and the server arranges a clean graph (>= 3 nodes joined by pinned arrows).
- The "layout" tool argument forces it either way: "preserve" keeps your
  coordinates, "auto" re-lays-out the graph. Omitted = auto-detect (a real
  arrangement is kept; nodes left piled at one point get laid out).
- Supporting text (a per-node description, a caption, a title) is ALWAYS kept
  where you place it and never auto-arranged — so put it next to the node it
  describes, not in a loose pile.

## Graph layouts (a graph's "style")
${GRAPH_LAYOUTS}

## Themes (the look)
Set "theme" on create_document / add_tab to one of these presets and the server
paints the whole diagram + canvas with it (you still omit per-element colours):
  ${themeIds}
"finish" draws it Professional, Flexible, Sketch or Marker, and "font" letters it.
"style" sets all three in one choice, by kind of diagram: ${LOOKS_BRIEF}; everyday
is the plain default. Left out, the server picks the look from the diagram itself
(a C4 or cloud architecture lands Professional on steel, a mind map Marker on
rainbow, a retro Marker on sand); anything named wins, and the answer says what
was picked and why. The resource ${STYLE_GUIDE_RESOURCE_URI} says when to use each
theme, finish, font and look. Keep the tones together: system, data and business
diagrams read formal (Professional, a neutral or technical theme); workshops,
brainstorms and informal plans read by hand (Marker or Sketch, a friendly theme).
style_document changes any of them later.

## Design rules (diagrams that read well)
- Nodes are SHAPES, not text. Use type "shape" (shape: "square" by default,
  "diamond" for a decision, "cylinder" for a datastore) for every box in the
  diagram. Reserve type "text" for stand-alone titles / captions.
- Do NOT set colours. The theme owns fill / stroke / text colour; omit them and
  the diagram inherits a coherent palette. A sticky is the exception: it is not
  themed, so its own fillColor / textColor are kept.
- Size sibling nodes consistently (e.g. every box 160x64).
- Prefer pinned arrows (node -> node) so they track their shapes when moved.
- Give every node an id and a short, clear label.
- A node/edge diagram given as "graph" is laid out in the template look (sizes,
  elbows, side exits, loops round the outside, title, key). For an artefact that
  is not a graph (SWOT, roadmap, gantt, retrospective, ...) list_templates has
  hand-tuned scaffolds to pass as "template", then personalise with update_document.
`;
}

// Server-level instructions echo the essentials for clients that don't read
// resources (docs/specs/015-api/mcp-server.md §4.5). Phrased as facts about the server (what it does
// with what you send, and where the format is written down), not as rules for
// the calling model (docs/specs/015-api/mcp-server.md §4.15).
export const SERVER_INSTRUCTIONS = `Tools to find, view, create, add tabs to, edit, share, rename, archive and unarchive, delete (to the Trash) and restore the user's livediagram documents, export a tab (SVG, PNG, Mermaid), list and revert the changes agents made, and import Mermaid, Excalidraw or draw.io. An archived document is its owner's alone: it can't be read or changed until unarchive_document moves it out, and find_documents lists archived documents only with archived true.
The calling model produces the diagram elements AND decides their layout; this
server validates, persists, and renders them, and only auto-arranges the graph
when you ask it to (or leave nodes unplaced). Each tool's element argument carries the element format in
brief; every field and value of it is in the schema resource livediagram://schema/elements. The "graph" argument (nodes + edges by id, or the same as Mermaid text in
"mermaid") builds any node/edge diagram (flowchart, process, architecture, org chart, state machine, swimlanes, a
cycle, a mind map) in the template look with no coordinates: template-sized boxes, elbow lines, a decision's side
exit level beside it, loops and skipped ranks routed round the boxes, flowchart steps toned by their "shape" (a
stadium starts or ends, a diamond decides; a node's "role" is a person's job title, for an org chart), node tones and
icons, and a title, subtitle and shape key when given. Its styles: flow (layered), tree (hierarchy),
mindmap, lanes (each group a swimlane), cycle (a ring) and c4 (a level of the C4 model). A node's label is its heading (up to 40 characters,
longer ones shortened with the full text kept in the node's note). Raw "elements" are for content a graph cannot
express (charts, tables, stickies, free placement). Either way:
use a unique "id" per element, make nodes "shape" elements (a labelled box) NOT
"text" (text is only for titles/captions), prefer pinned arrows (node -> node),
and the theme owns colours (a sticky keeps its own). Stickies, tables, code blocks,
entities, lanes and charts carry content fields, documented on each tool's
element argument. For a standard artefact that is not a node/edge graph (swot, roadmap,
gantt, retrospective, ...) list_templates has hand-tuned scaffolds: pass its kind as
"template" on create_document / add_tab, then fill in real labels with
update_document. search_icons finds icon ids for "iconId" and a graph node's "icon".
The look (theme, finish, font) is chosen to fit the content: "style" names a whole look by kind of diagram
(${DIAGRAM_LOOK_IDS.filter((id) => id !== 'everyday').join(', ')}); left out, the server picks one from the diagram
(system, data and business diagrams Professional, workshops and brainstorms Marker or Sketch) and says which; anything
named wins, and style_document changes it later. ${STYLE_GUIDE_RESOURCE_URI} says when to use each theme, finish, font
and look. A crossing warning on a write names the call that fixes it; "tidy" untangles a graph. Improving or tidying
an existing tab is a targeted update_document edit ("ops" or "edits"), which keeps every element's icon and styling; a
"replace" rebuilds the whole tab.`;

// --- Tool input shapes (ZodRawShape). Element arrays are permissive; isValidTab
// is the real guard, so there's no second schema to drift. ---

const elementArray = z.array(z.record(z.string(), z.unknown())).describe(ELEMENT_SCHEMA_HINT);

const layoutField = z
  .enum(['auto', 'preserve'])
  .optional()
  .describe(
    'How to position elements. "preserve" keeps the exact x/y you give — use it for a deliberate shape (a cycle as a ring, a tree, a grid). "auto" arranges a clean directed graph for you. Omit to auto-detect: a real arrangement is kept; nodes left piled at one point get laid out. Supporting text is always kept in place either way.',
  );

// Template kinds are validated at runtime against the shared catalogue
// (@livediagram/templates) rather than a z.enum, so a new template is one
// catalogue entry with no schema churn; list_templates is the discovery
// surface.
const templateField = z
  .string()
  .optional()
  .describe(
    'Start from a hand-tuned template scaffold instead of providing elements: a template ' +
      'kind from list_templates (e.g. "swot", "flowchart", "gantt"). The server ' +
      'materialises its curated layout ("layout" is ignored for a template tab) and paints ' +
      'it with the chosen theme. Personalise the placeholder labels afterwards with ' +
      'update_document mode "ops". Elements given with a template are added to its tab, in canvas coordinates as ' +
      'update_document would add them (an arrow may pin to a template element); a graph or Mermaid is refused beside one.',
  );

const themeId = themeIdSchema(THEMES);

const themeField = themeId
  .optional()
  .describe(
    'Preset theme id that paints the whole diagram + canvas. One of: ' +
      `${themeIds}. Omit per-element colours and let the theme own them. Left out, the server picks one.`,
  );

const finishField = z
  .enum(FINISHES as unknown as [Finish, ...Finish[]])
  .optional()
  .describe(
    'How the tab is drawn: professional (crisp: system, data, business), flexible (soft corners), sketch (pencil ' +
      'by hand: drafts) or marker (felt-tip: workshops, brainstorms). Left out, the server picks one.',
  );

const fontIds = FONTS.map((f) => f.id).join(', ');

const fontField = z
  .string()
  .optional()
  .describe(`Typeface: ${fontIds}. Left out, the server picks one.`);

const styleField = z
  .string()
  .optional()
  .describe(
    `A whole look (theme, finish, font) by kind of diagram: ${DIAGRAM_LOOK_IDS.join(', ')}, or "auto". Parts named ` +
      'beside it win; left out, the server picks one.',
  );

const tidyField = z
  .boolean()
  .optional()
  .describe(
    'Untangle crossing arrows: every layout direction and line style is tried (raw elements: the server’s layout) ' +
      'and the one crossing least kept.',
  );

// Graph-first authoring (docs/specs/015-api/mcp-server.md §4.7): the LOW-BURDEN path. Give just the
// connection graph — nodes and edges by id — and the server builds the
// boxes + arrows and lays them out for you. Prefer this over hand-placing
// elements whenever the diagram is a node/edge graph (flowcharts, org
// charts, architecture, dependency graphs): no x/y/width/height, no
// anchors, far fewer mistakes. Use `elements` only when you need precise
// control (a deliberate ring/grid, mixed free-text, non-node content).
// The graph layouts in full, for the element schema resource; the "style" field names them in a line.
const GRAPH_LAYOUTS = [
  '- "flow" (layered, the default): the layout for processes and systems. A decision\u2019s side exit sits level',
  '  beside it and a loop back runs round the outside.',
  '- "tree": a tidy hierarchy, the layout for org charts.',
  '- "mindmap": radial around the first node.',
  '- "lanes": a swimlane diagram, each group a lane, the flow left to right across them.',
  '- "cycle": a ring in node order, clockwise from the top; a node with no edge sits at its centre.',
  '- "storm": an event-storming board. Each node a workshop note of its esKind, one column per domain event in',
  '  the order the edges imply, each kind on its own lane, no arrows; a new tab becomes an event-storming board.',
  '- "sequence": a sequence diagram. The nodes are the participants (a node shaped actor a stick figure), the',
  '  edges the messages in order (a dashed edge a reply). Mermaid sequenceDiagram text says more: activations,',
  '  notes, alt/loop fragments.',
  '- "c4": a level of the C4 model (System Context, Container or Component), laid out as flow, top down. Each',
  '  node a C4 card by its c4Kind with its tech and description, each group a C4 boundary (a system opened into',
  '  containers, or a container into components), a key of the kinds used; an edge label reads as what flows',
  '  and how ("Places orders \u00b7 HTTPS").',
  'With groups the layout is flow unless it is lanes or c4.',
].join('\n');

const graphField = z
  .object({
    nodes: z
      .array(
        z.object({
          id: z.string().describe('Unique id the edges reference.'),
          label: z
            .string()
            .optional()
            .describe(
              `The box's text, kept whole (it wraps; over ${GRAPH_LABEL_MAX} characters it is shortened into ` +
                'the note). Put detail in "note".',
            ),
          shape: z
            .string()
            .optional()
            .describe(
              `Shape kind (${shapeKinds}); default "square". Use "diamond" for a ` +
                'decision, "cylinder" for a datastore, "stadium" for start/end. A "circle" with no label is a ' +
                'small solid dot, a state machine\'s start; "final-state" is its end, a bullseye.',
            ),
          note: z
            .string()
            .optional()
            .describe(
              'Detail behind the heading: longer explanation, context or a description. ' +
                "Stored as the element's note, which the editor shows on the element.",
            ),
          role: z
            .string()
            .optional()
            .describe(
              "A person's role: the node draws as the org-chart template's person card, the label (their name) " +
                'in bold over the role, with a person icon unless "icon" names another.',
            ),
          group: z
            .string()
            .optional()
            .describe(
              "Id of the group this node sits in; the same as listing it in that group's members.",
            ),
          icon: z
            .string()
            .optional()
            .describe('An icon on the box: an id from search_icons ("database", "aws-lambda").'),
          esKind: z
            .enum([
              'domain-event',
              'command',
              'actor',
              'policy',
              'read-model',
              'external-system',
              'aggregate',
              'hotspot',
            ])
            .optional()
            .describe(
              'style "storm" only: the workshop note this node is (default domain-event). Its label is the ' +
                'note\u2019s text, kept whole.',
            ),
          c4Kind: z
            .enum(['person', 'system', 'container', 'component', 'database', 'external'])
            .optional()
            .describe(
              'style "c4" only: the C4 element this node is: person, system (the software system in focus), ' +
                'container, component, database (a cylinder) or external (an external system). Unset: an actor ' +
                'shape is a person, a cylinder a database, a node in a group a container, else a system.',
            ),
          tech: z
            .string()
            .optional()
            .describe(
              'style "c4" only: the technology, shown under the name ("Go", "React Native", "PostgreSQL"). ' +
                'Unset, the meta line names the kind ("Person", "Software system").',
            ),
          description: z
            .string()
            .optional()
            .describe(
              'style "c4" only: what the element does, one sentence on its card, at most 120 characters (a ' +
                'longer one is cut, its whole text kept in the note).',
            ),
          tone: z
            .enum(['strong', 'soft', 'muted', 'plain'])
            .optional()
            .describe(
              'How the box stands out: strong (filled in the accent), soft (tinted), muted (outlined and ' +
                'dashed: an exception or an optional step) or plain. Unset in a flowchart, a stadium the flow ' +
                'starts from is strong, one it ends on soft, and a diamond soft.',
            ),
        }),
      )
      .min(1)
      .max(GRAPH_LAYOUT_MAX_NODES)
      .describe(
        `The nodes (boxes), at most ${GRAPH_LAYOUT_MAX_NODES}. Each needs a unique id. ` +
          'A larger diagram is better split into several.',
      ),
    edges: z
      .array(
        z.object({
          from: z.string().describe('Source node or group id.'),
          to: z.string().describe('Target node or group id.'),
          label: z
            .string()
            .optional()
            .describe(
              `Optional text on the arrow, kept whole and wrapped on its line; over ${GRAPH_LABEL_MAX} characters ` +
                'it is shortened (a sequence message stays whole).',
            ),
          line: z
            .enum(['solid', 'dashed', 'thick'])
            .optional()
            .describe(
              'The stroke: solid (default), dashed (an event, a reply, an optional path) or thick.',
            ),
          ends: z
            .enum(['to', 'none', 'both', 'from'])
            .optional()
            .describe(
              'Which ends carry an arrowhead. Default: "to", except in a tree, whose lines show belonging and ' +
                'carry none.',
            ),
        }),
      )
      .max(GRAPH_LAYOUT_MAX_EDGES)
      .describe(
        `Directed connections between ids, at most ${GRAPH_LAYOUT_MAX_EDGES}. An edge to an ` +
          'unknown id is dropped.',
      ),
    groups: z
      .array(
        z.object({
          id: z.string().describe("Unique id, never also a node's (an edge may point at a group)."),
          label: z.string().optional().describe("The group's heading, drawn on its frame."),
          members: z
            .array(z.string())
            .optional()
            .describe(
              'The node ids inside this group (or set "group" on each node), and the ids of groups nested in it.',
            ),
          group: z
            .string()
            .optional()
            .describe(
              "Id of the group this group sits in; the same as listing it in that group's members.",
            ),
        }),
      )
      .optional()
      .describe(
        'Named clusters (e.g. "Frontend", "Backend"): each is drawn as a frame around its ' +
          `members and laid out as one block. Groups nest up to ${GROUP_NEST_MAX} deep (a VPC holding ` +
          'availability zones holding subnets): list a group among another\'s members, or set its "group". ' +
          'A node sits in one group, its innermost.',
      ),
    direction: z
      .enum(['down', 'right'])
      .optional()
      .describe(
        'Direction of a flow or a tree: "down" (top to bottom) or "right" (left to right). Default: ' +
          'auto (a tree runs down).',
      ),
    style: z
      .enum(['flow', 'tree', 'mindmap', 'lanes', 'cycle', 'storm', 'sequence', 'c4'])
      .optional()
      .describe(
        'Layout: "flow" (layered, the default: processes, systems), "tree" (a hierarchy, org charts), ' +
          '"mindmap" (radial), "lanes" (each group a swimlane), "cycle" (a ring in node order), "storm" (an ' +
          'event-storming board of esKind notes), "sequence" (participants and messages in order) or "c4" (a C4 ' +
          'level: c4Kind cards, groups as boundaries, edge labels "what \u00b7 how"). With groups the layout is ' +
          'flow unless lanes or c4. Each is described in livediagram://schema/elements.',
      ),
    lines: z
      .enum(['straight', 'angled', 'curved'])
      .optional()
      .describe(
        'Arrow routing. Default: angled (elbows) for flow, tree and lanes; curved for mindmap and cycle.',
      ),
    title: z
      .string()
      .max(120)
      .optional()
      .describe('A heading above the diagram, left aligned, as every template has.'),
    subtitle: z
      .string()
      .max(300)
      .optional()
      .describe('A muted caption under the title: what the diagram shows and how to read it.'),
    key: z
      .union([z.boolean(), z.record(z.string(), z.string().max(40))])
      .optional()
      .describe(
        'A key beside the diagram, one row per shape kind used: true names them by default; an object names ' +
          'them by shape ({"cylinder": "Database"}). Style "c4" draws one unless false, renamed by kind ' +
          '({"external": "Third party"}).',
      ),
  })
  .optional()
  .describe(
    'A node/edge graph the server turns into laid-out boxes + arrows — the ' +
      'easiest way to author. Provide one of graph, mermaid, elements or template.',
  );

// The same graph as Mermaid (docs/specs/015-api/mcp-server.md §4.7): parsed by the editor's own
// importer, so a model can write the notation it already knows.
const mermaidField = z
  .string()
  .optional()
  .describe(
    'The diagram as Mermaid text: a flowchart (graph / flowchart, with subgraphs), a state ' +
      "diagram (stateDiagram), an ER diagram (erDiagram: crow's-foot ends from the cardinality tokens, " +
      'an entity alias in brackets is its title, BOOK_AUTHOR[Book author]) or a sequence diagram (sequenceDiagram: ' +
      'participant / actor, ->> calls, -) async, -->> replies, +/- activations, Note over, alt/else, loop, ' +
      'opt, par, autonumber, title). Parsed into the same graph as the "graph" input: subgraphs become ' +
      'groups, the direction is kept, and the same label limit applies; a sequence diagram is drawn with ' +
      'lifelines, activation bars, notes and fragments. Front matter (---, title: Text, ---) titles any of them. ' +
      'Provide one of graph, mermaid, elements or template.',
  );

// Icon search (docs/specs/015-api/mcp-server.md §4.5a): the ids "iconId" takes, found by what they show.
export const searchIconsShape = {
  query: z
    .string()
    .min(1)
    .max(60)
    .describe('What the icon shows, in plain words ("database", "load balancer", "aws lambda").'),
  limit: z.number().int().min(1).max(50).optional().describe('At most this many (default 20).'),
};

export const findDocumentsShape = {
  query: z
    .string()
    .optional()
    .describe(
      "Only documents whose name, or whose folder's name, contains each word of this text (any case).",
    ),
  limit: z.number().int().min(1).max(50).optional().describe('Max results (default 20).'),
  archived: findArchived,
};

// What read_document fits every view to unless told otherwise (docs/specs/024-agents/document-views.md
// "Budgets", VW45).
export const READ_DOCUMENT_DEFAULT_BUDGET = 8000;

// The longest edit-operations text update_document takes: room for a few hundred lines.
const EDITS_MAX_CHARS = 40_000;

export const readDocumentShape = {
  documentId: z.string().describe('The document id (from find_documents).'),
  tabId: z.string().optional().describe('Which tab to read; defaults to the first.'),
  view: z
    .enum(TAB_VIEW_NAMES)
    .optional()
    .describe(
      'How to read the tab. outline (default): one line per element with its ref, label and arrows, ' +
        'nested by frame. graph: what connects to what. layout: where things sit. comments: open threads ' +
        'in full. show: one element in full (needs ref). find: elements holding some text (needs q).',
    ),
  budget: z
    .number()
    .int()
    .min(1)
    .max(VIEW_BUDGET_MAX)
    .optional()
    .describe(
      `Fit the view to about this many tokens (default ${READ_DOCUMENT_DEFAULT_BUDGET}); the last line says what was left out and how to see it.`,
    ),
  only: z
    .string()
    .min(1)
    .max(REF_INPUT_MAX_LENGTH)
    .optional()
    .describe('outline, layout: one element (a ref from a view) and what nests under it.'),
  ref: z
    .string()
    .min(1)
    .max(REF_INPUT_MAX_LENGTH)
    .optional()
    .describe('show: the element, by the ref a view printed, any unique prefix, or its id.'),
  q: z
    .string()
    .min(1)
    .max(FIND_QUERY_MAX_LENGTH)
    .optional()
    .describe('find: the text to look for, case-insensitive.'),
  coarse: z.boolean().optional().describe('layout: rows per frame instead of coordinates.'),
  all: z.boolean().optional().describe('comments: include resolved threads.'),
  style: z
    .boolean()
    .optional()
    .describe('outline: add the colours and line styles that differ from the defaults.'),
  format: z
    .enum(['view', 'json'])
    .optional()
    .describe("view (default) returns the text view; json returns the tab's elements as stored."),
  image: z
    .boolean()
    .optional()
    .describe('Also attach a PNG preview of the tab (costs about a thousand tokens).'),
};

// A document or tab name (docs/specs/006-document/name-length.md). Shortened with
// the same truncateName the api worker applies, so the name a tool reports back
// is the one stored; the cap is stated for the model in the description.
export const nameField = (what: string, schema: z.ZodString = z.string()) =>
  schema
    .describe(
      `${what} Keep it short: at most ${NAME_MAX_LENGTH} characters. A longer name is ` +
        'shortened at a word boundary with an ellipsis.',
    )
    .transform(truncateName);

export const createDocumentTab = z.object({
  name: nameField(
    'Name of the tab. Optional with a template (its own first tab name is used); otherwise "Tab n".',
  ).optional(),
  graph: graphField,
  mermaid: mermaidField,
  elements: elementArray.optional(),
  template: templateField,
  theme: themeId
    .optional()
    .describe('This tab’s theme, one of the theme ids above; the document’s theme when left out.'),
});

export const createDocumentShape = {
  name: nameField('Name for the new document.'),
  // `tabs` is preferred; `tab` is accepted as an alias for a single tab so a
  // client with a stale cached schema (or one that just sends `tab`) still works
  // — provide one or the other.
  tabs: z
    .array(createDocumentTab)
    .min(1)
    .max(20)
    .optional()
    .describe(
      'One or more tabs, each its own canvas. Preferred — pass several to create a multi-tab ' +
        'document in one call (e.g. an overview tab plus a detail tab per subsystem).',
    ),
  // The alias is checked against the tab shape by the tool, not listed here a second time: the shape carries the
  // whole element format, and a definition twice its size is one a client's tool search ranks out of sight.
  tab: z
    .unknown()
    .optional()
    .describe('A single tab, shaped as one item of "tabs"; accepted as an alias for tabs: [tab].'),
  layout: layoutField,
  theme: themeField,
  finish: finishField,
  font: fontField,
  style: styleField,
  tidy: tidyField,
  // Making a document is a use (docs/specs/015-api/mcp-server.md §4.3).
  markUsed: z
    .boolean()
    .optional()
    .describe(
      "Whether this document joins the user's Most Used and Recent on Home (their most used and recent documents) " +
        'at once. Default true. Pass false when making many documents in one go, so a batch ' +
        "never pushes the user's own work out of reach.",
    ),
};

export const addTabShape = {
  documentId: z
    .string()
    .describe('The document to add a tab to (from find_documents / read_document).'),
  name: nameField('Name of the new tab.'),
  folder: addTabFolder,
  graph: graphField,
  mermaid: mermaidField,
  elements: elementArray.optional(),
  template: templateField,
  layout: layoutField,
  theme: themeField,
  finish: finishField,
  font: fontField,
  style: styleField,
  tidy: tidyField,
};

export const updateDocumentShape = {
  documentId: z.string().describe('The document to edit (from find_documents / read_document).'),
  tabId: z.string().optional().describe('Which tab to edit; defaults to the first.'),
  mode: z
    .enum(['replace', 'ops', 'edits'])
    .describe(
      '"replace" the whole tab, or change it in place: "ops" (an ops list, or "edits" text); "edits" names the same ' +
        'mode by its text form.',
    ),
  rev: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe(
      'ops mode: the tab revision read_document returned. An element a person changed since is then a ' +
        'conflict, never silently overwritten; read again and redo the edit.',
    ),
  graph: graphField,
  mermaid: mermaidField,
  elements: elementArray
    .optional()
    .describe(
      `Replace mode: the full new element list; one matching an old one by id or label keeps its icon and text style. ${ELEMENT_SCHEMA_HINT}`,
    ),
  layout: layoutField,
  tidy: tidyField,
  ops: z
    .array(
      z.object({
        op: z
          .enum(['add', 'update', 'remove'])
          .describe('"add" a new element, "update" fields of an existing one, or "remove" one.'),
        element: z
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            'add: the full new element, with a unique id. update: only the fields to change, ' +
              'merged over the existing element. Not used by remove. Same format as "elements".',
          ),
        elementId: z
          .string()
          .optional()
          .describe(
            'update / remove: the existing element to change, by its id or the ref read_document prints.',
          ),
      }),
    )
    .optional()
    .describe('ops mode: ordered add / update / remove against existing elements, by id or ref.'),
  edits: z
    .string()
    .max(EDITS_MAX_CHARS)
    .optional()
    .describe(
      'ops mode, instead of "ops": edit operations, one a line, applied all or nothing. The language the lint ' +
        'fixes are written in. Operations: add <kind> [id=<id>] key=value… [placement]; set <sel> key=value… ' +
        '[all]; rm <sel> [all] [keep-arrows]; move <sel> <placement>|by=dx,dy; connect <a> -> <b> [label=…] ' +
        '[line=straight|angled|curved]; rewire <arrow> from=<x> to=<y>; insert <kind> key=value… between <a> <b> ' +
        '(puts a node on the a→b arrow and makes room); wrap <sel…> in frame|lane [label=…] [tidy]; unwrap ' +
        '<frame>; order <sel> front|back; layout <sel> [style=flow|tree|mindmap] [direction=down|right]. ' +
        'Selectors: a ref or id, "Label text", type:sticky, shape:diamond, in:<frame>, a->b, from:<x>, to:<x>, ' +
        'downstream:<x>. Placement: right-of:<x> left-of:<x> above:<x> below:<x> [gap:<n>], after:<x>, ' +
        'inside:<frame>, align:<x>, at:x,y; inside:<frame> right-of:<x> places beside x in that frame. A box placed ' +
        'beside one inside a frame or lane joins it (the container grows); to stay outside, place it against the ' +
        'frame itself (below:<frame>), with align:<x> to line it up with a member (below:<frame> align:<x>). ' +
        'Keys: label= note= shape= fill=theme|red|orange|yellow|green|blue|' +
        'violet (a sticky: classic|lemon|peach|rose|lilac|sky|mint|teal|slate) text=sm|md|lg border=solid|dashed|' +
        'dotted line=…, or any stored field by name. Values with spaces are quoted: label="Sign in". ' +
        'Coordinates are relative to the content origin, as the layout view prints them.',
    ),
};

export const shareDocumentShape = {
  documentId: z.string().describe('The document to share (from find_documents / read_document).'),
  role: z
    .enum(['view', 'participate', 'edit'])
    .optional()
    .describe(
      'What the link grants. "participate" (default): recipients add stickies, write and vote ' +
        'but cannot reshape it; right for a retro or a workshop. "view": they only look, ' +
        'with no comments or votes. "edit": they can change anything. No sign-in is needed to open any unless requireSignIn or domains says so.',
    ),
  expiry: z
    .enum(['never', 'week', 'month', 'sixMonths'])
    .optional()
    .describe('When the link stops working. Defaults to "never" (until revoked).'),
  requireSignIn: z
    .boolean()
    .optional()
    .describe(
      'Only people signed in to a liveworkspace account can open the document\u2019s links: no guests. One ' +
        'setting for every link to the document, as in the Share dialog. Omitted: left as it is.',
    ),
  domains: z
    .array(z.string().max(253))
    .max(20)
    .optional()
    .describe(
      'Only accounts with a verified email at these domains (such as "acme.com") can open the ' +
        'document\u2019s links; implies requireSignIn. One setting for every link. An empty list removes ' +
        'the domains. Omitted: left as it is.',
    ),
};

export const deleteDocumentShape = {
  documentId: z.string().describe('The document to delete (from find_documents / read_document).'),
  tabId: z
    .string()
    .optional()
    .describe(
      'Delete only this ONE tab instead of the whole document. A document must keep at ' +
        'least one tab, so deleting the last remaining tab is refused. A tab is deleted ' +
        'outright; it does not go to the Trash.',
    ),
};

// The Trash (docs/specs/013-workspace/trash.md): restore one document by id.
export const restoreDocumentShape = {
  documentId: z.string().describe('The document to restore (from list_trash).'),
};

// Listing the Trash takes no arguments: it is everything the user may restore.
export const listTrashShape = {};

export const renameDocumentShape = {
  documentId: z.string().describe('The document to rename (from find_documents / read_document).'),
  name: nameField('The new name.', z.string().min(1)),
  tabId: z
    .string()
    .optional()
    .describe('Rename this tab within the document instead of the document itself.'),
};

// Restyle an existing tab (docs/specs/015-api/mcp-server.md §4.9f): its theme, finish and font, as the Tab Style dialog
// sets them. At least one is required; the MCP refuses an unknown id naming the valid ones.
export const styleDocumentShape = {
  documentId: z.string().describe('The document to restyle (from find_documents / read_document).'),
  tabId: z
    .string()
    .optional()
    .describe('The tab to restyle; every tab of the document when left out.'),
  theme: z
    .string()
    .optional()
    .describe(
      'A theme id, as create_document takes: recolours the tab, keeping colours set by hand.',
    ),
  finish: finishField,
  font: z
    .string()
    .optional()
    .describe(`The tab's typeface, one of: ${fontIds}, or "default" to clear it.`),
  style: styleField,
};
