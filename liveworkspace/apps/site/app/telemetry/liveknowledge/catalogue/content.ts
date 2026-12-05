// What gets made: documents, tabs, elements added and edited, undo, export and import (docs/specs/017-telemetry/telemetry.md).
// Part of the metric catalogue: import from ../metric-catalogue.

import { PALETTE_TELEMETRY_TYPES } from '@liveknowledge/api-schema';
import { canonicalElementType, type PaletteTab } from '../palette-types';
import type { Metric, MetricStack } from '../../_shared/metric-series';
import { chart } from '../../_shared/catalogue-helpers';
import { LOCAL_MOVE_OFFERED } from './features';

// The Element types that are a table's rows and columns, not elements, and
// the table's own switches (docs/specs/017-telemetry/telemetry.md).
const TABLE_PARTS: readonly string[] = ['TableRow', 'TableColumn'];
const TABLE_TOGGLES: readonly string[] = ['TableHeaderRow', 'TableHeaderColumn', 'TableZebra'];
const isTablePart = (type: string | null): boolean => TABLE_PARTS.includes(type ?? '');

// Filling out existing stacks.
export const TEMPLATE_LINKS = chart(
  'UI',
  'Used',
  'Template Links',
  'A knowledgebase made straight from a template link into /new: a structure from the landing gallery or Home, or an older single-page template link.',
  { types: ['TemplateLink'] },
);

// Knowledgebase Style (docs/specs/030-knowledgebase/page-surface.md "Knowledgebase Style"): one style for every page,
// sent as the platform's Tab Style events.
export const TAB_LOOKS_PICKED = chart(
  'Tab',
  'Changed',
  'Knowledgebase Style',
  'The style every page is drawn in changed: a look picked, a random Mashup rolled or a seasonal look, or its text or colours set.',
  { types: ['Look', 'Mashup', 'SeasonalLook', 'Text', 'Colours'] },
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
  'Pages Reordered',
  'Pages dragged into a new order.',
);

export const LINKS_ADDED = chart(
  'Element',
  'Linked',
  'Links Added',
  'A link put on an element or a table cell: a web address, another document, or another tab.',
  { types: ['Url', 'Document', 'Tab'] },
);

export const LINKS_REMOVED = chart(
  'Element',
  'Unlinked',
  'Links Removed',
  'A link taken off an element or a table cell.',
  { rising: 'neutral' },
);

export const TABS_CLEARED = chart(
  'Tab',
  'Cleared',
  'Tabs Cleared',
  'Everything on a tab removed at once.',
  { rising: 'neutral' },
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

// Blank Knowledgebase picked on a new knowledgebase's start (docs/specs/030-knowledgebase/knowledgebases-and-pages.md), its
// other choices being a template, Describe to Set Up and Import.
export const STARTED_BLANK = chart(
  'UI',
  'Used',
  'Started Blank',
  'Blank Knowledgebase picked on a new knowledgebase’s start, to write from an empty first page.',
  { types: ['StartBlank'] },
);

// The welcome wizard after a new knowledgebase's start (docs/specs/030-knowledgebase/welcome-wizard.md): finished,
// saving its theme, AI Editing and Review Period, or skipped, keeping the defaults.
export const WELCOME_WIZARD = chart(
  'UI',
  'Used',
  'Welcome Wizard',
  'A new knowledgebase’s welcome wizard finished (its choices saved) or skipped (the defaults kept).',
  { types: ['KnowledgeWelcomeFinished', 'KnowledgeWelcomeSkipped'], rising: 'neutral' },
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
  // Automations' rules, drafts and secrets are Created too, charted with Automations, never counted as documents.
  typeIn: (t) => !t?.startsWith('Automation'),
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

export const OFFLINE_MODE: MetricStack = {
  stack: true,
  title: 'Offline Mode',
  blurb:
    'Documents kept only in this browser (where a guest starts): made there, taken offline from the cloud, synced back up, and the offer to move them after signing in.',
  members: [
    CREATED_OFFLINE,
    TAKEN_OFFLINE,
    SAVED_TO_CLOUD,
    LOCAL_MOVE_OFFERED,
    LOCAL_MOVE_ACCEPTED,
    LOCAL_MOVE_DISMISSED,
  ],
};

// Tab lifecycle.
export const TABS_LOADED: Metric = {
  category: 'Tab',
  action: 'Loaded',
  type: null,
  title: 'Pages Loaded',
  blurb:
    "A page's content was fetched for reading, counted each time (the first page when a knowledgebase opens, then each page opened).",
};

// A page added by hand. The pages made from an answer, an unanswered question, a link or Describe to Set Up carry
// their source as the type and are charted in New Pages by Source (./knowledge.ts).
export const TABS_CREATED: Metric = {
  category: 'Tab',
  action: 'Created',
  typeIn: (type) => type === null,
  title: 'Pages Added',
  blurb: 'A page added by hand, from the page tree or a page’s menu.',
};

export const TABS_RENAMED: Metric = {
  category: 'Tab',
  action: 'Renamed',
  type: null,
  title: 'Pages Renamed',
};

// A page deleted. A connected file's row taken out of the tree carries `Connected` and is charted in Connected Tabs.
export const TABS_DELETED: Metric = {
  rising: 'neutral',
  category: 'Tab',
  action: 'Deleted',
  typeIn: (type) => type === null,
  title: 'Pages Deleted',
};

export const TABS_DUPLICATED: Metric = {
  category: 'Tab',
  action: 'Duplicated',
  type: null,
  title: 'Pages Duplicated',
};

// Exports sit in the Export & Import stack below.

export const EXPORTS: Metric = {
  category: 'Document',
  action: 'Exported',
  allTypes: true,
  title: 'Exports',
  blurb:
    'A tab or selection exported, across every format (PNG, SVG, PDF, JSON, Markdown). For the text formats, copying to the clipboard counts as an export too.',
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
    'Knowledgebases opened, made, renamed, deleted and duplicated, and how new ones were started: from a template link, blank, or Offline.',
  members: [
    DOCUMENTS_LOADED,
    DOCUMENTS_CREATED,
    DOCUMENTS_RENAMED,
    DOCUMENTS_DELETED,
    DOCUMENTS_DUPLICATED,
    TEMPLATE_LINKS,
    STARTED_BLANK,
    WELCOME_WIZARD,
    CREATED_OFFLINE,
  ],
  headline: [DOCUMENTS_CREATED, DOCUMENTS_RENAMED, DOCUMENTS_DELETED, DOCUMENTS_DUPLICATED],
};

// The Trash (docs/specs/013-workspace/trash.md): the backstop behind every
// document delete. Whether anyone comes back for a deleted document is the
// question, so restores lead; each chart counts every Trash (Personal, Team).
// The Trash itself is the shared Explorer's; the editor opens it from Settings
// and restores the open document from its deleted page.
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
  'Empty Trash on one group: your documents or a team’s.',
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
  TAB_LOOKS_PICKED,
  TABS_ARRANGED,
  TABS_REORDERED,
  TABS_LINKED,
  TABS_LOCKED,
  TABS_CLEARED,
];

export const TAB_ACTIONS: MetricStack = {
  stack: true,
  title: 'Page Actions',
  blurb:
    'Pages opened, then everything done to one: added, renamed, deleted, duplicated, the knowledgebase restyled, auto-arranged, reordered, linked into another knowledgebase, locked and cleared.',
  headline: TAB_CHANGES,
  members: [
    TABS_LOADED,
    TABS_CREATED,
    TABS_RENAMED,
    TABS_DELETED,
    TABS_DUPLICATED,
    TAB_LOOKS_PICKED,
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

// A knowledgebase shows a connected file as a row in its page tree (links-and-embeds.md "Connected files in the
// sidebar"), which opens the file itself, so its open is the row's, not the shared connected tab page's.
export const CONNECTED_TABS_OPENED: Metric = {
  category: 'UI',
  action: 'Used',
  type: 'OpenConnectedFile',
  title: 'Connected Files Opened',
  blurb:
    'Someone opened a connected file from its row in the page tree. Read against files connected.',
};

export const CONNECTED_FILES_REMOVED: Metric = {
  rising: 'neutral',
  category: 'Tab',
  action: 'Deleted',
  type: 'Connected',
  title: 'Connected Files Removed',
  blurb:
    'A connected file’s row taken out of the page tree with Remove from Sidebar; the file stays as it is.',
};

export const CONNECTED_TABS: MetricStack = {
  stack: true,
  title: 'Connected Tabs',
  blurb:
    'Files from other apps (or this one) connected as rows in the page tree, how often people follow them, and rows removed.',
  headline: FILES_CONNECTED,
  members: [
    FILES_CONNECTED,
    FILES_CONNECTED_BOTH_WAYS,
    FILES_CONNECTED_AGAIN,
    FILES_EMBED_CONNECTED,
    CONNECTED_TABS_OPENED,
    CONNECTED_FILES_REMOVED,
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
  'Boxes, circles, stars, speech bubbles and other primitives.',
);

export const TOOLS_ADDED = addedFrom(
  'tools',
  'Tools Added',
  'Text, arrows, stickies, tables, charts and other building blocks.',
);

export const COMPONENTS_ADDED = addedFrom(
  'components',
  'Components Added',
  'Blocks that lay themselves out: cards, badges, step numbers, banners, callouts, stat rows, heroes.',
);

export const ICONS_ADDED = addedFrom('icons', 'Icons Added', 'Line-art and technology icons.');

// The palette tabs a knowledgebase page's drawings reach. The concept graphics and device frames are tiles of the
// palette kinds cut from the fork (docs/specs/002-project-scope/not-in-liveknowledge.md), so any that arrive (pasted
// from another app) count as other elements.
const CHARTED_TABS: readonly PaletteTab[] = ['shapes', 'tools', 'components', 'icons'];
const CHARTED_KINDS: ReadonlySet<string> = new Set(
  CHARTED_TABS.flatMap((tab) => PALETTE_TELEMETRY_TYPES[tab] as readonly string[]),
);

export const OTHER_ELEMENTS_ADDED: Metric = {
  category: 'Element',
  action: 'Added',
  // Article inserts (`Article…`) are their own card (Article Inserts, features.ts).
  typeIn: (type) =>
    !CHARTED_KINDS.has(canonicalElementType(type)) &&
    !isTablePart(type) &&
    !/^Article[A-Z]/.test(type ?? ''),
  title: 'Other Elements Added',
  blurb:
    'Kinds the palette’s Shapes, Tools, Components and Icons do not list, such as pasted images. Table rows and columns are in Tables.',
};

export const ELEMENTS_ADDED: MetricStack = {
  stack: true,
  title: 'Elements Added',
  blurb:
    'Everything put on a canvas, by the palette tab it comes from. Copies count too: a duplicate or paste adds one per element.',
  members: [SHAPES_ADDED, TOOLS_ADDED, COMPONENTS_ADDED, ICONS_ADDED, OTHER_ELEMENTS_ADDED],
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
  // An article's writing formatted (`Article…`) is its own card (Article Formatting, features.ts).
  {
    typeIn: (t) => !LIVE_DATA_TYPES.includes(t ?? '') && !/^Article[A-Z]/.test(t ?? ''),
  },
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
  'Using an element in place: playing a video, or filling an image placeholder.',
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
    LINKS_ADDED,
    LINKS_REMOVED,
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
  'Image export options: the canvas pattern.',
  { types: ['PatternExport'] },
);

export const TAB_IMPORTS = chart(
  'Tab',
  'Imported',
  'Tabs Imported',
  'A tab imported from a Markdown document (as an article) or a liveknowledge JSON export.',
);

export const EXPORT_AND_IMPORT: MetricStack = {
  stack: true,
  title: 'Export & Import',
  blurb:
    'Knowledgebases leaving liveknowledge as files and text, and pages coming in from Markdown documents and JSON exports.',
  members: [EXPORTS, EXPORT_OPTIONS, TAB_IMPORTS],
  seeAlso: { tab: 'editing', label: 'See Each Export Format on the Editing Tab' },
};
