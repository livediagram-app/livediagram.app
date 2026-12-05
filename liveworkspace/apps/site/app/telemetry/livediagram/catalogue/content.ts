// What gets made: documents, tabs, elements added and edited, undo, export and import (docs/specs/017-telemetry/telemetry.md).
// Part of the metric catalogue: import from ../metric-catalogue.

import { PALETTE_TELEMETRY_TYPES } from '@livediagram/api-schema';
import { canonicalElementType, PALETTE_KINDS, type PaletteTab } from '../palette-types';
import type { Metric, MetricStack } from '../../_shared/metric-series';
import { chart } from '../../_shared/catalogue-helpers';
import { LOCAL_MOVE_OFFERED, RETIRED_PARTS_OFFERED, TIDY_UP_OPENED } from './features';

// The Element types that are a table's rows and columns, not elements, and
// the table's own switches (docs/specs/017-telemetry/telemetry.md).
const TABLE_PARTS: readonly string[] = ['TableRow', 'TableColumn'];
const TABLE_TOGGLES: readonly string[] = ['TableHeaderRow', 'TableHeaderColumn', 'TableZebra'];
const isTablePart = (type: string | null): boolean => TABLE_PARTS.includes(type ?? '');

// Filling out existing stacks.
export const JUST_DRAW = chart(
  'UI',
  'Used',
  'Start Blank',
  'Straight to a blank canvas, skipping the wizard: the Start Blank shortcut into /new, or Start Blank in the template picker.',
  { types: ['JustDraw'] },
);

// Escape in the New Document wizard: back to where they came from, nothing made
// (docs/specs/007-editor/new-document-route.md "Escape backs out").
export const NEW_DOCUMENT_BACKED_OUT = chart(
  'UI',
  'Closed',
  'New Document Backed Out',
  'Escape or the X in the New Document wizard went back to the page that opened it, creating nothing.',
  { types: ['NewDocument'] },
);

export const TEMPLATE_LINKS = chart(
  'UI',
  'Used',
  'Template Links',
  'A document made straight from a template link into /new, skipping the wizard.',
  { types: ['TemplateLink'] },
);

export const TAB_TEXT_DEFAULTS = chart(
  'Tab',
  'Changed',
  'Tab Text Defaults',
  'A tab’s font or default text size changed.',
  { types: ['Font', 'DefaultTextSize'] },
);

export const TAB_FINISH = chart(
  'Tab',
  'Changed',
  'Tab Finish',
  'A tab’s finish changed (Flexible, Professional, Sketch or Marker).',
  { types: ['Finish'] },
);

export const TAB_LOOKS_PICKED = chart(
  'Tab',
  'Changed',
  'Tab Looks',
  'A look picked in Tab Style: theme, finish, font and canvas pattern set at once, a random Mashup rolled, a seasonal look picked, or one tab’s style applied to all tabs.',
  { types: ['Look', 'Mashup', 'SeasonalLook', 'AllTabs'] },
);

export const TABS_ARRANGED = chart(
  'Tab',
  'Aligned',
  'Tabs Auto-Arranged',
  'A tab laid out automatically (tree, flowchart or mindmap), or an infographic page tidied.',
);

export const TABS_REORDERED = chart(
  'Tab',
  'Reordered',
  'Tabs Reordered',
  'Tab pills dragged into a new order.',
);

export const LINKS_ADDED = chart(
  'Element',
  'Linked',
  'Links Added',
  'A link put on an element or a table cell: a web address, another document, another tab, or a file in another app.',
  { types: ['Url', 'Document', 'Tab', 'App'] },
);

export const LINKS_REMOVED = chart(
  'Element',
  'Unlinked',
  'Links Removed',
  'A link taken off an element or a table cell.',
  { rising: 'neutral' },
);

// Live service status (livediagram/docs/specs/009-elements/live-status.md "Telemetry"): a shape bound to a public
// status URL, or its binding removed. Never the URL or its host.
export const LIVE_STATUS_BINDINGS = chart(
  'Element',
  'Linked',
  'Live Status Bindings',
  'A shape bound to a service’s public status URL, so its badge shows Up, Degraded or Down while the canvas is open, or that binding removed.',
  { types: ['LiveStatus'], actionIn: ['Cleared'] },
);

export const TABS_CLEARED = chart(
  'Tab',
  'Cleared',
  'Tabs Cleared',
  'Everything on a tab removed at once. (A discarded dot vote is counted under Votes Discarded instead.)',
  { typeIn: (t) => t === null, rising: 'neutral' },
);

export const TABS_LINKED = chart(
  'Tab',
  'Linked',
  'Tabs Linked',
  'A tab linked into another document, so both documents share it and edits in either show in both.',
);

export const TABS_LOCKED = chart(
  'Tab',
  'Locked',
  'Tabs Locked & Unlocked',
  'A tab locked against edits, or unlocked.',
  { actionIn: ['Unlocked'] },
);

// Document lifecycle.
export const DOCUMENTS_LOADED: Metric = {
  category: 'Document',
  action: 'Loaded',
  type: null,
  title: 'Documents Loaded',
  blurb:
    'A document was opened, counted on every open (including a page refresh), not just the first time. Includes the first open of every new document, straight after it is created.',
};

export const DOCUMENTS_CREATED: Metric = {
  category: 'Document',
  action: 'Created',
  // A new document is typed by where it is kept; Automations' rules, drafts and secrets are Created too, charted
  // below, never counted as documents.
  typeIn: (t) => t === 'Cloud' || t === 'Offline',
  title: 'Documents Created',
  blurb: 'New documents from the New Document wizard, stored in the cloud or Offline.',
};

export const DOCUMENTS_RENAMED: Metric = {
  category: 'Document',
  action: 'Renamed',
  type: null,
  title: 'Documents Renamed',
};

export const DOCUMENTS_DELETED: Metric = {
  rising: 'neutral',
  category: 'Document',
  action: 'Deleted',
  // Untyped: an automation rule's deletion is typed, and charted with Automations.
  typeIn: (t) => t === null,
  title: 'Documents Deleted',
};

export const DOCUMENTS_DUPLICATED: Metric = {
  category: 'Document',
  action: 'Duplicated',
  allTypes: true,
  title: 'Documents Duplicated',
  blurb: 'A document copied from the Explorer, or a shared document cloned into your own account.',
};

// Offline Mode (docs/specs/006-document/offline-mode.md): a document kept only in this browser, and the two
// conversions between the stores. Created Offline is a subset of Documents
// Created, so it sits in Document Actions outside the headline as well as
// heading its own stack.
export const CREATED_OFFLINE = chart(
  'Document',
  'Created',
  'Created Offline',
  'A new document kept only in this browser (Offline Mode), never sent to the server. Part of Documents Created.',
  { types: ['Offline'] },
);

export const TAKEN_OFFLINE = chart(
  'Document',
  'Moved',
  'Taken Offline',
  'A cloud document converted to Offline Mode with Take Offline, so it now lives only in this browser.',
  { types: ['TakenOffline'] },
);

export const SAVED_TO_CLOUD = chart(
  'Document',
  'Moved',
  'Saved to Cloud',
  'A document kept Offline synced up to the server with Sync Document, so it can be shared.',
  { types: ['SavedToCloud'], rising: 'neutral' },
);

// The move prompt after signing in (docs/specs/014-identity/auth-and-guest-access.md "Moving documents kept Offline
// after signing in"): offered (homed with the other opens, features.ts), taken, or put off.
// Each document it moves is a Saved to Cloud.
export const LOCAL_MOVE_ACCEPTED = chart(
  'UI',
  'Selected',
  'Move Prompt Accepted',
  'Move, pressed on that prompt. Each document it moved also counts in Saved to Cloud.',
  { types: ['LocalMovePrompt'] },
);

export const LOCAL_MOVE_DISMISSED = chart(
  'UI',
  'Closed',
  'Move Prompt Put Off',
  'Not Now on that prompt: asked again only when there are more documents to move.',
  { types: ['LocalMovePrompt'], rising: 'neutral' },
);

// The offer to move retired parts to the other apps (docs/specs/006-document/offline-mode.md "Moving retired parts to
// the other apps"): offered (homed with the other opens, features.ts), taken, or put off, and the documents it moved.
export const RETIRED_PARTS_ACCEPTED = chart(
  'UI',
  'Selected',
  'Retired Parts Accepted',
  'Move Them, pressed on that offer.',
  { types: ['RetiredPartsOffer'] },
);

export const RETIRED_PARTS_DISMISSED = chart(
  'UI',
  'Closed',
  'Retired Parts Put Off',
  'Not Now on that offer.',
  { types: ['RetiredPartsOffer'], rising: 'neutral' },
);

export const RETIRED_PARTS_MOVED = chart(
  'Document',
  'Moved',
  'Retired Parts Moved',
  'A document whose retired parts moved to the other apps, one per document.',
  { types: ['RetiredParts'] },
);

export const OFFLINE_MODE: MetricStack = {
  stack: true,
  title: 'Offline Mode',
  blurb:
    'Documents kept only in this browser (where a guest starts): made there, taken offline from the cloud, synced back up, and the offer to move them after signing in, and the offer to move parts that now belong to the other apps.',
  members: [
    CREATED_OFFLINE,
    TAKEN_OFFLINE,
    SAVED_TO_CLOUD,
    LOCAL_MOVE_OFFERED,
    LOCAL_MOVE_ACCEPTED,
    LOCAL_MOVE_DISMISSED,
    RETIRED_PARTS_OFFERED,
    RETIRED_PARTS_ACCEPTED,
    RETIRED_PARTS_DISMISSED,
    RETIRED_PARTS_MOVED,
  ],
};

// Tab lifecycle.
export const TABS_LOADED: Metric = {
  category: 'Tab',
  action: 'Loaded',
  type: null,
  title: 'Tabs Loaded',
  blurb:
    "A tab's content was fetched for viewing, counted each time (the first tab when a document opens, then each tab switched to).",
};

export const TABS_CREATED: Metric = {
  category: 'Tab',
  action: 'Created',
  type: null,
  title: 'Tabs Created',
};

export const TABS_RENAMED: Metric = {
  category: 'Tab',
  action: 'Renamed',
  type: null,
  title: 'Tabs Renamed',
};

export const TABS_DELETED: Metric = {
  rising: 'neutral',
  category: 'Tab',
  action: 'Deleted',
  type: null,
  title: 'Tabs Deleted',
};

export const TABS_DUPLICATED: Metric = {
  category: 'Tab',
  action: 'Duplicated',
  type: null,
  title: 'Tabs Duplicated',
};

// Exports sit in the Export & Import stack below.

export const EXPORTS: Metric = {
  category: 'Document',
  action: 'Exported',
  allTypes: true,
  title: 'Exports',
  blurb:
    'A tab or selection exported, across every format (PNG, SVG, PDF, JSON, Mermaid, Markdown, Excalidraw). For the text formats, copying to the clipboard counts as an export too.',
};

// The document + tab lifecycle as stacks (Dashboard). Loaded is the opens
// signal (every open, including a page refresh and a new document's first),
// read against the once-per-object Created beside it. It is a different unit
// from the changes, and counts every new document a second time, so neither
// head adds it in: each totals the changes made.
export const DOCUMENT_ACTIONS: MetricStack = {
  stack: true,
  title: 'Document Actions',
  blurb:
    'Documents opened, made, renamed, deleted and duplicated, and how new ones were started: Start Blank, a template link, or Offline (those three are part of Documents Created), and how often the wizard was backed out of with Escape.',
  members: [
    DOCUMENTS_LOADED,
    DOCUMENTS_CREATED,
    DOCUMENTS_RENAMED,
    DOCUMENTS_DELETED,
    DOCUMENTS_DUPLICATED,
    JUST_DRAW,
    TEMPLATE_LINKS,
    CREATED_OFFLINE,
    NEW_DOCUMENT_BACKED_OUT,
  ],
  headline: [DOCUMENTS_CREATED, DOCUMENTS_RENAMED, DOCUMENTS_DELETED, DOCUMENTS_DUPLICATED],
};

// The Trash (docs/specs/013-workspace/trash.md): the backstop behind every
// document delete. Whether anyone comes back for a deleted document is the
// question, so restores lead; each chart counts every Trash (Personal, Team,
// Local).
export const DOCUMENTS_RESTORED = chart(
  'Trash',
  'Restored',
  'Documents Restored',
  'A deleted document brought back from the Trash, from the Trash itself or from its deleted page.',
);

export const DOCUMENTS_DELETED_FOR_GOOD = chart(
  'Trash',
  'Deleted',
  'Deleted for Good',
  'A document in the Trash deleted permanently, ahead of its time.',
  { rising: 'neutral' },
);

export const TRASH_EMPTIED = chart(
  'Trash',
  'Cleared',
  'Trash Emptied',
  'Empty Trash on one group: your documents, a team, or this browser.',
  { rising: 'neutral' },
);

export const TRASH: MetricStack = {
  rising: 'neutral',
  stack: true,
  title: 'Trash',
  blurb:
    'Deleted documents wait in the Trash for 7 days on Free or 30 on Pro. Opening it, restoring from it, deleting for good, and emptying it.',
  members: [DOCUMENTS_RESTORED, DOCUMENTS_DELETED_FOR_GOOD, TRASH_EMPTIED],
};

const TAB_CHANGES = [
  TABS_CREATED,
  TABS_RENAMED,
  TABS_DELETED,
  TABS_DUPLICATED,
  TAB_TEXT_DEFAULTS,
  TAB_FINISH,
  TAB_LOOKS_PICKED,
  TABS_ARRANGED,
  TABS_REORDERED,
  TABS_LINKED,
  TABS_LOCKED,
  TABS_CLEARED,
];

export const TAB_ACTIONS: MetricStack = {
  stack: true,
  title: 'Tab Actions',
  blurb:
    'Tabs opened, then everything done to one: made, renamed, deleted, duplicated, restyled, auto-arranged, reordered, linked into another document, locked and cleared.',
  headline: TAB_CHANGES,
  members: [
    TABS_LOADED,
    TABS_CREATED,
    TABS_RENAMED,
    TABS_DELETED,
    TABS_DUPLICATED,
    TAB_TEXT_DEFAULTS,
    TAB_FINISH,
    TAB_LOOKS_PICKED,
    TIDY_UP_OPENED,
    TABS_ARRANGED,
    TABS_REORDERED,
    TABS_LINKED,
    TABS_LOCKED,
    TABS_CLEARED,
  ],
};

// Side by side tabs (docs/specs/007-editor/split-view.md): a tab opened beside the one being
// edited (by dragging its pill to the right edge, or from the tab menu), the editor moved between
// the panes, and
// the split closed.
export const SIDE_BY_SIDE_OPENED: Metric = {
  category: 'Tab',
  action: 'Opened',
  typeIn: (type) => type === 'SideBySideDrag' || type === 'SideBySideMenu',
  title: 'Opened Side by Side',
  blurb: 'A tab opened beside the one being edited: dragged to the right edge, or from its menu.',
};

export const SIDE_BY_SIDE_FOCUSED: Metric = {
  category: 'Tab',
  action: 'Selected',
  typeIn: (type) => type === 'SideBySideClick' || type === 'SideBySideHover',
  title: 'Side by Side Switches',
  blurb:
    'The editor moved to the other pane: a click there, or the pointer resting there. Ranked by which.',
};

export const SIDE_BY_SIDE_CLOSED: Metric = {
  rising: 'neutral',
  category: 'Tab',
  action: 'Closed',
  type: 'SideBySide',
  title: 'Side by Side Closed',
};

export const SIDE_BY_SIDE: MetricStack = {
  stack: true,
  title: 'Side by Side',
  blurb: 'Two tabs on screen at once: how often a split is opened, worked across and closed.',
  headline: SIDE_BY_SIDE_OPENED,
  members: [SIDE_BY_SIDE_OPENED, SIDE_BY_SIDE_FOCUSED, SIDE_BY_SIDE_CLOSED],
};

// Connected tabs (liveworkspace/docs/specs/004-index/connected-tabs.md): a file from any app connected as a tab, one
// way or both, connected again, and a connected tab opened. Sent by the shared workbench code.
export const FILES_CONNECTED: Metric = {
  category: 'Tab',
  action: 'Added',
  type: 'Connected',
  title: 'Files Connected',
  blurb: 'A file from any liveworkspace app connected as a tab, one way.',
};

export const FILES_CONNECTED_BOTH_WAYS: Metric = {
  category: 'Tab',
  action: 'Added',
  type: 'ConnectedBoth',
  title: 'Connected Both Ways',
  blurb: 'A file connected with Connect both files, so it gained a tab back here too.',
};

export const FILES_CONNECTED_AGAIN: Metric = {
  category: 'Tab',
  action: 'Added',
  type: 'ConnectedAgain',
  title: 'Connected Again',
  blurb:
    'A connected tab mended with Connect Again, after its link was removed or it came with a copy.',
};

// Embed File (liveworkspace/docs/specs/004-index/live-embeds.md "Telemetry"): a file connected as the embed's tab as it
// was embedded, with the role Embed File asked. Counted in Files Connected too.
export const FILES_EMBED_CONNECTED: Metric = {
  category: 'Tab',
  action: 'Added',
  type: 'EmbedConnected',
  title: 'Connected by Embed File',
  blurb: 'A file connected as a tab by Embed File as it was embedded, with the role it asked.',
};

export const CONNECTED_TABS_OPENED: Metric = {
  category: 'Tab',
  action: 'Opened',
  type: 'Connected',
  title: 'Connected Tabs Opened',
  blurb: 'Someone opened the file a connected tab stands for. Read against files connected.',
};

// livediagram's own (connected-tabs.md "From the tab bar", "A tab's own name"): the tab bar's Connect a File pressed,
// and a connected tab given a name of its own or renamed back to following its file.
export const CONNECT_BUTTON_PRESSED: Metric = {
  category: 'Tab',
  action: 'Opened',
  type: 'ConnectButton',
  title: 'Connect Button Pressed',
  blurb:
    "The tab bar's Connect a File pressed, opening the Connect list. Read against files connected.",
};

export const CONNECTED_TABS_RENAMED: Metric = {
  category: 'Tab',
  action: 'Changed',
  type: 'ConnectedName',
  title: 'Connected Tabs Renamed',
  blurb: 'A connected tab given a name of its own; the file keeps its name.',
};

export const CONNECTED_TABS_RENAMED_BACK: Metric = {
  category: 'Tab',
  action: 'Changed',
  type: 'ConnectedNameReset',
  title: 'Connected Tabs Renamed Back',
  blurb: "A renamed connected tab renamed to nothing, so it follows its file's name again.",
};

export const CONNECTED_TABS: MetricStack = {
  stack: true,
  title: 'Connected Tabs',
  blurb: 'Files from other apps (or this one) connected as tabs, and how often people follow them.',
  headline: FILES_CONNECTED,
  members: [
    FILES_CONNECTED,
    FILES_CONNECTED_BOTH_WAYS,
    FILES_CONNECTED_AGAIN,
    FILES_EMBED_CONNECTED,
    CONNECTED_TABS_OPENED,
    CONNECT_BUTTON_PRESSED,
    CONNECTED_TABS_RENAMED,
    CONNECTED_TABS_RENAMED_BACK,
  ],
};

// Elements added, one chart per palette tab (Palette tab ranks inside each),
// plus every kind the catalogue doesn't list, so together they cover every
// Element·Added exactly once and the stack's total is every element added.
// Copies count: a duplicate or paste adds one per element it creates.
const addedFrom = (tab: PaletteTab, title: string, blurb: string): Metric => ({
  category: 'Element',
  action: 'Added',
  typeIn: (type) =>
    (PALETTE_TELEMETRY_TYPES[tab] as readonly string[]).includes(canonicalElementType(type)),
  title,
  blurb,
});

export const SHAPES_ADDED = addedFrom(
  'shapes',
  'Shapes Added',
  'Boxes, circles, flowchart symbols and other primitives.',
);

export const TOOLS_ADDED = addedFrom(
  'tools',
  'Tools Added',
  'Text, arrows, stickies, tables, charts and other building blocks.',
);

export const COLLABORATE_ADDED = addedFrom(
  'collaborate',
  'Collaborate Added',
  'Estimate cards, temperature checks, idea boxes, agendas, decisions and roll calls.',
);

export const COMPONENTS_ADDED = addedFrom(
  'components',
  'Components Added',
  'Blocks that lay themselves out: cards, badges, step numbers, banners, callouts, stat rows, heroes.',
);

export const CONCEPTS_ADDED = addedFrom(
  'concepts',
  'Concepts Added',
  'Concept graphics that lay out their own rows: layer stacks, pyramids, funnels and cycles.',
);

export const DEVICES_ADDED = addedFrom('devices', 'Devices Added', 'Device frames and mockups.');

export const ICONS_ADDED = addedFrom('icons', 'Icons Added', 'Line-art and technology icons.');

// The data-model types Data Models charts (docs/specs/009-elements/entity.md), kept out of the catch-alls.
const DATA_MODEL_ADDED = ['EntityField'];
const DATA_MODEL_CHANGED = ['Entity', 'Cardinality'];

export const OTHER_ELEMENTS_ADDED: Metric = {
  category: 'Element',
  action: 'Added',
  typeIn: (type) =>
    !PALETTE_KINDS.has(canonicalElementType(type)) &&
    !isTablePart(type) &&
    !DATA_MODEL_ADDED.includes(type ?? ''),
  title: 'Other Elements Added',
  blurb:
    'Kinds the palette catalogue does not list, such as pasted images. Table rows and columns are in Tables, entity fields in Data Models.',
};

export const ELEMENTS_ADDED: MetricStack = {
  stack: true,
  title: 'Elements Added',
  blurb:
    'Everything put on a canvas, by the palette tab it comes from. Copies count too: a duplicate or paste adds one per element.',
  members: [
    SHAPES_ADDED,
    TOOLS_ADDED,
    COLLABORATE_ADDED,
    COMPONENTS_ADDED,
    CONCEPTS_ADDED,
    DEVICES_ADDED,
    ICONS_ADDED,
    OTHER_ELEMENTS_ADDED,
  ],
  seeAlso: { tab: 'palette', label: 'See Each Element on the Palette Tab' },
};

// ---- Every other event, so nothing lands only in Search (docs/specs/017-telemetry/telemetry.md) ----------
// `metric-emitters.test` fails if an event the repo can send has no chart.

// Element editing: everything done to an element after it is placed.
// Live data from a plan (liveworkspace/docs/specs/004-index/live-data.md "Telemetry"): links made, by source and for
// tables, unlinks, Freeze and Unfreeze. Its own card, so Elements Changed leaves them out.
const LIVE_DATA_TYPES: readonly string[] = [
  'ChartSheetLink',
  'ChartBoardLink',
  'ChartMetricLink',
  'TableLiveLink',
  'ChartSheetUnlink',
  'LiveDataFreeze',
  'LiveDataUnfreeze',
];
export const LIVE_DATA = chart(
  'Element',
  'Changed',
  'Live Data',
  'A chart or table linked to a plan (a Sheet range, board counts or a Dashboard metric), unlinked, frozen or unfrozen.',
  { types: [...LIVE_DATA_TYPES] },
);

export const ELEMENTS_CHANGED = chart(
  'Element',
  'Changed',
  'Elements Changed',
  'Restyled or edited: colour, text, arrow ends, size, presets, the format painter and more.',
  // An entity's fields and a relationship's cardinality are Data Models'.
  { typeIn: (t) => !LIVE_DATA_TYPES.includes(t ?? '') && !DATA_MODEL_CHANGED.includes(t ?? '') },
);

export const ELEMENTS_DELETED = chart(
  'Element',
  'Deleted',
  'Elements Deleted',
  'Elements removed, by a delete or the eraser. One per gesture, however many it took. Table rows and columns are in Tables.',
  { typeIn: (t) => !isTablePart(t), rising: 'neutral' },
);

export const ELEMENTS_DUPLICATED = chart(
  'Element',
  'Duplicated',
  'Elements Duplicated',
  'A duplicate made in place.',
);

export const ELEMENTS_COPIED = chart(
  'Element',
  'Copied',
  'Elements Copied',
  'Copied to the clipboard.',
);

export const ARROW_ENDS_ATTACHED = chart(
  'Element',
  'Linked',
  'Arrow Ends Attached',
  'An arrow end dropped onto a shape so it follows it.',
  { types: ['ArrowPoint'] },
);

export const ELEMENTS_REORDERED = chart(
  'Element',
  'Reordered',
  'Elements Reordered',
  'Sent to the back or brought to the front. A table row or column moved is in Tables.',
  { typeIn: (t) => !isTablePart(t) },
);

export const ELEMENT_OPTIONS_TOGGLED = chart(
  'Element',
  'Toggled',
  'Element Options Toggled',
  'Per-element switches: bold, italic and other text styles, and aspect lock. Table header and zebra switches are in Tables.',
  { typeIn: (t) => !TABLE_TOGGLES.includes(t ?? '') },
);

export const ELEMENTS_LOCKED = chart(
  'Element',
  'Locked',
  'Locked & Unlocked',
  'Elements locked in place or unlocked.',
  { actionIn: ['Unlocked'] },
);

export const ELEMENT_ACTIONS_USED = chart(
  'Element',
  'Used',
  'Element Actions Used',
  'Using an element in place: a reaction pad, Bring into Focus, playing a video.',
  // Image search picks have their own chart below.
  { typeIn: (type) => type !== 'ImageSearch' },
);

// Image search (docs/specs/009-elements/image-search.md): searches run in the
// image picker, and the results attached to an image.
export const IMAGE_SEARCHES = chart(
  'Element',
  'Searched',
  'Image Searches',
  "Searches run in the image picker's Search tab, for openly licensed pictures.",
  { types: ['Image'] },
);

export const IMAGE_SEARCH_PICKS = chart(
  'Element',
  'Used',
  'Image Search Picks',
  'A searched picture attached to an image element.',
  { types: ['ImageSearch'] },
);

export const KEYBOARD_SELECTIONS = chart(
  'Element',
  'Selected',
  'Keyboard & Filter Selections',
  'Elements selected from the keyboard, or by selecting everything matching a filter.',
);

export const INSERTED_BETWEEN = chart(
  'Canvas',
  'Used',
  'Inserted Between',
  'A note dropped into the gap between two notes on an event-storming board, the board making room for it.',
  { types: ['InsertBetween'] },
);

export const NEXT_NOTES_ADDED = chart(
  'Canvas',
  'Used',
  'Next Notes Added',
  'A next-note tab beside an event-storming note clicked, adding the note the notation puts there.',
  { types: ['AddNextNote'] },
);

export const NOTE_KINDS_CHANGED = chart(
  'Canvas',
  'Used',
  'Note Kinds Changed',
  'An event-storming note turned into another kind, say a domain event into a hotspot.',
  { types: ['ChangeNoteKind'] },
);

export const LANES_SETTLED = chart(
  'Canvas',
  'Used',
  'Boards Lined Up On Lanes',
  'An older event-storming board opened for the first time since notes always sit on a lane, its stray notes lined up in one undoable step.',
  { types: ['LanesSettled'] },
);

export const ELEMENT_EDITING: MetricStack = {
  stack: true,
  title: 'Element Editing',
  blurb:
    'Everything done to an element after it is placed: changed, deleted, copied, attached, reordered.',
  members: [
    ELEMENTS_CHANGED,
    LIVE_DATA,
    ELEMENTS_DELETED,
    ELEMENTS_DUPLICATED,
    ELEMENTS_COPIED,
    ARROW_ENDS_ATTACHED,
    ELEMENTS_REORDERED,
    ELEMENT_OPTIONS_TOGGLED,
    ELEMENTS_LOCKED,
    ELEMENT_ACTIONS_USED,
    IMAGE_SEARCHES,
    IMAGE_SEARCH_PICKS,
    KEYBOARD_SELECTIONS,
    INSERTED_BETWEEN,
    NEXT_NOTES_ADDED,
    NOTE_KINDS_CHANGED,
    LANES_SETTLED,
    LINKS_ADDED,
    LINKS_REMOVED,
    LIVE_STATUS_BINDINGS,
  ],
  seeAlso: { tab: 'editing', label: 'See Each Formatting Control on the Editing Tab' },
};

// Tables: the row and column edits inside a table element. They are sent as
// Element events typed TableRow / TableColumn, and the element charts above
// leave them out, so a table row never counts as an element. The table
// itself (Element·Added·Table) stays in Tools Added, and cell and preset
// edits in Elements Changed with the other formatting controls.
export const TABLE_ROWS_ADDED = chart(
  'Element',
  'Added',
  'Rows & Columns Added',
  'A row or column inserted into a table.',
  { types: TABLE_PARTS },
);

export const TABLE_ROWS_REMOVED = chart(
  'Element',
  'Deleted',
  'Rows & Columns Removed',
  'A row or column taken out of a table.',
  { types: TABLE_PARTS, rising: 'neutral' },
);

export const TABLE_ROWS_MOVED = chart(
  'Element',
  'Reordered',
  'Rows & Columns Moved',
  'A table row or column dragged to a new position.',
  { types: TABLE_PARTS },
);

export const TABLE_STYLE_TOGGLES = chart(
  'Element',
  'Toggled',
  'Header & Zebra Toggles',
  'A table header row, header column or zebra striping switched on or off.',
  { types: TABLE_TOGGLES },
);

export const TABLES: MetricStack = {
  stack: true,
  title: 'Tables',
  blurb:
    'Editing inside a table: rows and columns added, removed and moved, and its header and zebra switches.',
  members: [TABLE_ROWS_ADDED, TABLE_ROWS_REMOVED, TABLE_ROWS_MOVED, TABLE_STYLE_TOGGLES],
};

// Data models (docs/specs/009-elements/entity.md): entities grown where they stand and joined into a model.
export const ENTITY_RELATED_ADDED = chart(
  'Element',
  'Created',
  'Related Entities Added',
  "An entity added from another's quick-connect ring, already joined to it by a foreign key.",
  { types: ['RelatedEntity'] },
);

export const ENTITY_FIELDS_STARTED = chart(
  'Element',
  'Added',
  'Entity Fields Started',
  "A new field started on an entity from its ring's Add Field.",
  { types: DATA_MODEL_ADDED },
);

export const ENTITY_FIELDS_SAVED = chart(
  'Element',
  'Changed',
  'Entity Fields Saved',
  "An entity's fields saved, in place on the canvas or from its Fields menu.",
  { types: ['Entity'] },
);

export const RELATIONSHIP_CARDINALITY = chart(
  'Element',
  'Changed',
  'Cardinality Set',
  "A relationship's cardinality picked from its toolbar (one to many, many to many and the rest).",
  { types: ['Cardinality'] },
);

export const DATA_MODELS: MetricStack = {
  stack: true,
  title: 'Data Models',
  blurb:
    'Entities grown into a model: related entities added, fields started and saved, and relationship cardinality set.',
  members: [
    ENTITY_RELATED_ADDED,
    ENTITY_FIELDS_STARTED,
    ENTITY_FIELDS_SAVED,
    RELATIONSHIP_CARDINALITY,
  ],
};

// Undo and redo. (Document·Reverted, the removed Activity panel's per-entry revert, is a
// retired event: dropped before any chart, see retired-events.ts.)
export const UNDOS = chart('Document', 'Undone', 'Undos', 'A change undone.', {
  rising: 'neutral',
});

export const REDOS = chart('Document', 'Redone', 'Redos', 'An undo redone.', { rising: 'neutral' });

export const UNDO_AND_REDO: MetricStack = {
  stack: true,
  title: 'Undo & Redo',
  blurb: 'Changes taken back with undo, or put back with redo.',
  members: [UNDOS, REDOS],
  rising: 'neutral',
};

// Export and import.
export const EXPORT_OPTIONS = chart(
  'UI',
  'Toggled',
  'Export Options',
  'Image export options: the canvas pattern, the isometric view, hidden layers.',
  { types: ['PatternExport', 'IsometricExport', 'HiddenLayersExport'] },
);

export const TAB_IMPORTS = chart(
  'Tab',
  'Imported',
  'Tabs Imported',
  'A tab imported from draw.io, Excalidraw, BPMN, Mermaid, Markdown or JSON.',
);

export const PASTES_FROM_EXCALIDRAW = chart(
  'Element',
  'Imported',
  'Pasted from Excalidraw',
  'Drawings copied in Excalidraw and pasted or dropped onto the canvas.',
);

export const EXPORT_AND_IMPORT: MetricStack = {
  stack: true,
  title: 'Export & Import',
  blurb:
    'Diagrams leaving livediagram as files and text, and tabs and drawings coming in from other tools.',
  members: [EXPORTS, EXPORT_OPTIONS, TAB_IMPORTS, PASTES_FROM_EXCALIDRAW],
  seeAlso: { tab: 'editing', label: 'See Each Export Format on the Editing Tab' },
};

// Automations (docs/specs/013-workspace/automations.md "Telemetry", in the livediagram folder): what an Editor does on
// the Automations screen. The kind only, never a rule's name, a message or a secret.
export const DOCUMENT_AUTOMATION_RULES = chart(
  'Document',
  'Created',
  'Automation Rules Made',
  'A rule saved for the first time on the Automations screen, or a rule Describe a Rule drafted opened in the builder, unsaved.',
  { types: ['AutomationRule', 'AutomationDraft'] },
);

export const DOCUMENT_AUTOMATIONS_TOGGLED = chart(
  'Document',
  'Toggled',
  'Automation Rules Turned On and Off',
  "A rule's switch flipped, on the Rules list or in the rule builder.",
  { types: ['AutomationOn', 'AutomationOff'], rising: 'neutral' },
);

export const DOCUMENT_AUTOMATIONS_DELETED = chart(
  'Document',
  'Deleted',
  'Automation Rules Deleted',
  'A rule deleted from the Automations screen.',
  { types: ['AutomationRule'], rising: 'neutral' },
);

export const DOCUMENT_AUTOMATIONS_TESTED = chart(
  'Document',
  'Tested',
  'Automation Rules Tested',
  'A rule tried with Test: it shows what the rule would do and changes nothing.',
  { types: ['AutomationRule'] },
);

export const DOCUMENT_AUTOMATIONS_RAN = chart(
  'Document',
  'Ran',
  'Automation Rules Run by Hand',
  'A Run by Hand rule started from the Automations screen.',
  { types: ['AutomationManual'] },
);

export const DOCUMENT_AUTOMATIONS_TAKEN_OVER = chart(
  'Document',
  'Toggled',
  'Automation Rules Taken Over',
  "A rule paused on a step in another app's lost access, saved as someone else's with Take Over Rule and turned back on.",
  { types: ['AutomationTakenOver'], rising: 'neutral' },
);

export const DOCUMENT_AUTOMATION_SECRETS = chart(
  'Document',
  'Created',
  'Incoming Webhook Secrets',
  "An Incoming Webhook rule's secret made for the first time.",
  { types: ['AutomationSecret'], rising: 'neutral' },
);

export const DOCUMENT_AUTOMATION_SECRETS_CHANGED = chart(
  'Document',
  'Changed',
  'Incoming Webhook Secrets Changed',
  "An Incoming Webhook rule's secret made again, which stops the old one working.",
  { types: ['AutomationSecret'], rising: 'neutral' },
);

export const DOCUMENT_AUTOMATION_SECRETS_COPIED = chart(
  'Document',
  'Copied',
  'Incoming Webhook Secrets Copied',
  "An Incoming Webhook rule's new secret copied, to paste into the service that calls it.",
  { types: ['AutomationSecret'], rising: 'neutral' },
);

export const DOCUMENT_AUTOMATIONS: MetricStack = {
  stack: true,
  title: 'Automations',
  blurb:
    'Rules a canvas runs on its own, as Editors make them on the Automations screen: saved, turned on and off, tested, run by hand and deleted, and the Incoming Webhook secrets they make and copy.',
  members: [
    DOCUMENT_AUTOMATION_RULES,
    DOCUMENT_AUTOMATIONS_TOGGLED,
    DOCUMENT_AUTOMATIONS_TESTED,
    DOCUMENT_AUTOMATIONS_RAN,
    DOCUMENT_AUTOMATIONS_TAKEN_OVER,
    DOCUMENT_AUTOMATIONS_DELETED,
    DOCUMENT_AUTOMATION_SECRETS,
    DOCUMENT_AUTOMATION_SECRETS_CHANGED,
    DOCUMENT_AUTOMATION_SECRETS_COPIED,
  ],
};
