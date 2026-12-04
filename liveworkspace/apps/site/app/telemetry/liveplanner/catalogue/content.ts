// What gets made: projects, tabs, elements added and edited, undo, export and import (docs/specs/017-telemetry/telemetry.md).
// Part of the metric catalogue: import from ../metric-catalogue.

import { PALETTE_TELEMETRY_TYPES, SHEET_CHANGE_KINDS } from '@liveplanner/api-schema';
import { FORM_STARTERS, QUESTION_TYPE_TELEMETRY } from '@liveplanner/forms';
import { TRACKER_SOURCE_NAMES } from '@liveplanner/items';
import { canonicalElementType, PALETTE_KINDS, type PaletteTab } from '../palette-types';
import type { Metric, MetricStack } from '../../_shared/metric-series';
import { chart } from '../../_shared/catalogue-helpers';
import { ANIMATED_BACKGROUNDS, LOCAL_MOVE_OFFERED, TIDY_UP_OPENED } from './features';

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
  'A project made straight from a template link into /new.',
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
  'A link put on an element or a table cell: a web address, another project, another tab, or a file in another app.',
  { types: ['Url', 'Project', 'Tab', 'App'] },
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
  'Everything on a tab removed at once. (A discarded dot vote is counted under Votes Discarded instead.)',
  { typeIn: (t) => t === null, rising: 'neutral' },
);

export const TABS_LOCKED = chart(
  'Tab',
  'Locked',
  'Tabs Locked & Unlocked',
  'A tab locked against edits, or unlocked.',
  { actionIn: ['Unlocked'] },
);

// Project lifecycle.
export const PROJECTS_LOADED: Metric = {
  category: 'Project',
  action: 'Loaded',
  type: null,
  title: 'Projects Loaded',
  blurb:
    'A project was opened, counted on every open (including a page refresh), not just the first time. Includes the first open of every new project, straight after it is created.',
};

export const PROJECTS_CREATED: Metric = {
  category: 'Project',
  action: 'Created',
  allTypes: true,
  title: 'Projects Created',
  blurb: 'New projects from the New Project wizard, stored in the cloud or Offline.',
};

export const PROJECTS_RENAMED: Metric = {
  category: 'Project',
  action: 'Renamed',
  type: null,
  title: 'Projects Renamed',
};

export const PROJECTS_DELETED: Metric = {
  rising: 'neutral',
  category: 'Project',
  action: 'Deleted',
  type: null,
  title: 'Projects Deleted',
};

export const PROJECTS_DUPLICATED: Metric = {
  category: 'Project',
  action: 'Duplicated',
  allTypes: true,
  title: 'Projects Duplicated',
  blurb: 'A project copied from the Explorer, or a shared project cloned into your own account.',
};

// Offline Mode (docs/specs/006-project/offline-mode.md): a project kept only in this browser, and the two
// conversions between the stores. Created Offline is a subset of Projects
// Created, so it sits in Project Actions outside the headline as well as
// heading its own stack.
export const CREATED_OFFLINE = chart(
  'Project',
  'Created',
  'Created Offline',
  'A new project kept only in this browser (Offline Mode), never sent to the server. Part of Projects Created.',
  { types: ['Offline'] },
);

export const TAKEN_OFFLINE = chart(
  'Project',
  'Moved',
  'Taken Offline',
  'A cloud project converted to Offline Mode with Take Offline, so it now lives only in this browser.',
  { types: ['TakenOffline'] },
);

export const SAVED_TO_CLOUD = chart(
  'Project',
  'Moved',
  'Saved to Cloud',
  'A project kept Offline synced up to the server with Sync Project, so it can be shared.',
  { types: ['SavedToCloud'], rising: 'neutral' },
);

// The move prompt after signing in (docs/specs/014-identity/auth-and-guest-access.md "Moving projects kept Offline
// after signing in"): offered (homed with the other opens, features.ts), taken, or put off.
// Each project it moves is a Saved to Cloud.
export const LOCAL_MOVE_ACCEPTED = chart(
  'UI',
  'Selected',
  'Move Prompt Accepted',
  'Move, pressed on that prompt. Each project it moved also counts in Saved to Cloud.',
  { types: ['LocalMovePrompt'] },
);

export const LOCAL_MOVE_DISMISSED = chart(
  'UI',
  'Closed',
  'Move Prompt Put Off',
  'Not Now on that prompt: asked again only when there are more projects to move.',
  { types: ['LocalMovePrompt'], rising: 'neutral' },
);

export const OFFLINE_MODE: MetricStack = {
  stack: true,
  title: 'Offline Mode',
  blurb:
    'Projects kept only in this browser (where a guest starts): made there, taken offline from the cloud, synced back up, and the offer to move them after signing in.',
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
  title: 'Tabs Loaded',
  blurb:
    "A tab's content was fetched for viewing, counted each time (the first tab when a project opens, then each tab switched to).",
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
  category: 'Project',
  action: 'Exported',
  allTypes: true,
  title: 'Exports',
  blurb:
    'A tab or selection exported, across every format (PNG, SVG, PDF, JSON, Markdown). For the text formats, copying to the clipboard counts as an export too.',
};

// The project + tab lifecycle as stacks (Dashboard). Loaded is the opens
// signal (every open, including a page refresh and a new project's first),
// read against the once-per-object Created beside it. It is a different unit
// from the changes, and counts every new project a second time, so neither
// head adds it in: each totals the changes made.
export const PROJECT_ACTIONS: MetricStack = {
  stack: true,
  title: 'Project Actions',
  blurb:
    'Projects opened, made, renamed, deleted and duplicated, and how new ones were started: a template link, or Offline (both part of Projects Created).',
  members: [
    PROJECTS_LOADED,
    PROJECTS_CREATED,
    PROJECTS_RENAMED,
    PROJECTS_DELETED,
    PROJECTS_DUPLICATED,
    TEMPLATE_LINKS,
    CREATED_OFFLINE,
  ],
  headline: [PROJECTS_CREATED, PROJECTS_RENAMED, PROJECTS_DELETED, PROJECTS_DUPLICATED],
};

// The Trash (docs/specs/013-workspace/trash.md): the backstop behind every
// project delete. Whether anyone comes back for a deleted project is the
// question, so restores lead; each chart counts every Trash (Personal, Team).
// The Trash itself is the One Explorer's; the editor opens it from Settings and
// restores the open project from its deleted page.
export const PROJECTS_RESTORED = chart(
  'Trash',
  'Restored',
  'Projects Restored',
  'A deleted project brought back from the Trash, from the Trash itself or from its deleted page.',
);

export const PROJECTS_DELETED_FOR_GOOD = chart(
  'Trash',
  'Deleted',
  'Deleted for Good',
  'A project in the Trash deleted permanently, ahead of its time.',
  { rising: 'neutral' },
);

export const TRASH_EMPTIED = chart(
  'Trash',
  'Cleared',
  'Trash Emptied',
  'Empty Trash on one group: your projects or a team’s.',
  { rising: 'neutral' },
);

export const TRASH: MetricStack = {
  rising: 'neutral',
  stack: true,
  title: 'Trash',
  blurb:
    'Deleted projects wait in the Trash for 7 days on Free or 30 on Pro. Opening it, restoring from it, deleting for good, and emptying it.',
  members: [PROJECTS_RESTORED, PROJECTS_DELETED_FOR_GOOD, TRASH_EMPTIED],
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
  TABS_LOCKED,
  TABS_CLEARED,
];

export const TAB_ACTIONS: MetricStack = {
  stack: true,
  title: 'Tab Actions',
  blurb:
    'Tabs opened, then everything done to one: made, renamed, deleted, duplicated, restyled, auto-arranged, reordered, locked and cleared.',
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

// This app's own (connected-tabs.md "From the tab bar", "A tab's own name"): the tab bar's Connect a File pressed,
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
  'Temperature checks, decisions, comment and action panels.',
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

export const OTHER_ELEMENTS_ADDED: Metric = {
  category: 'Element',
  action: 'Added',
  typeIn: (type) => !PALETTE_KINDS.has(canonicalElementType(type)) && !isTablePart(type),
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
export const ELEMENTS_CHANGED = chart(
  'Element',
  'Changed',
  'Elements Changed',
  'Restyled or edited: colour, text, arrow ends, size, presets and more.',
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
    ELEMENTS_DELETED,
    ELEMENTS_DUPLICATED,
    ELEMENTS_COPIED,
    ARROW_ENDS_ATTACHED,
    ELEMENTS_REORDERED,
    ELEMENT_OPTIONS_TOGGLED,
    ELEMENTS_LOCKED,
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

// Undo and redo. (Project·Reverted, the removed Activity panel's per-entry revert, is a
// retired event: dropped before any chart, see retired-events.ts.)
export const UNDOS = chart('Project', 'Undone', 'Undos', 'A change undone.', {
  rising: 'neutral',
});

export const REDOS = chart('Project', 'Redone', 'Redos', 'An undo redone.', { rising: 'neutral' });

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
  'Image export options: the canvas pattern, hidden layers.',
  { types: ['PatternExport', 'HiddenLayersExport'] },
);

export const TAB_IMPORTS = chart(
  'Tab',
  'Imported',
  'Tabs Imported',
  'A tab imported from a liveplanner JSON export.',
);

// A board imported from another tool (docs/specs/026-plan/tracker-import.md), by the tool it came from.
export const PLAN_BOARDS_IMPORTED = chart(
  'Plan',
  'Imported',
  'Boards Imported',
  'A Board tab made from a Trello, Asana, Jira or Linear export in the Import dialog.',
  { types: Object.values(TRACKER_SOURCE_NAMES) },
);

// A whole plan imported from its .liveplanner file (docs/specs/026-plan/plan-tabs.md "The Import dialog").
export const PLANS_IMPORTED = chart(
  'Plan',
  'Imported',
  'Plans Imported',
  'A new plan made from a whole plan’s .liveplanner file in the Import dialog.',
  { types: ['Liveplanner'] },
);

export const EXPORT_AND_IMPORT: MetricStack = {
  stack: true,
  title: 'Export & Import',
  blurb:
    'Diagrams leaving liveplanner as files and text, tabs coming back in from JSON exports, boards from other tools, and whole plans from their own files.',
  members: [EXPORTS, EXPORT_OPTIONS, TAB_IMPORTS, PLAN_BOARDS_IMPORTED, PLANS_IMPORTED],
  seeAlso: { tab: 'editing', label: 'See Each Export Format on the Editing Tab' },
};

// Plan mode (docs/specs/026-plan/plan-mode.md "Telemetry"): items made, moved, opened, voted on and
// deleted, and boards set up and revealed. Whether boards are used for work, not just drawn.
export const PLAN_ITEMS_ADDED = chart(
  'Plan',
  'Added',
  'Items Added',
  'An item made on a Plan board, or a Plan card placed from the palette or dragged off a board.',
);

export const PLAN_ITEMS_MOVED = chart(
  'Plan',
  'Moved',
  'Cards Moved',
  'A card moved to another column, row or place on a Plan board, or to the archive (Archive).',
);

export const PLAN_CARDS_LINKED = chart(
  'Plan',
  'Linked',
  'Cards Linked',
  'An existing card linked to this one from a Linked as section (Link Existing), whether newly linked or moved from another card.',
  { types: ['LinkedCard', 'LinkedCardMoved'] },
);

export const PLAN_ITEMS_RESTORED = chart(
  'Plan',
  'Restored',
  'Cards Restored',
  'An archived card brought back onto the boards.',
  { rising: 'neutral' },
);

export const PLAN_REMOVED = chart(
  'Plan',
  'Removed',
  'Filters Removed',
  "A filter taken off a Card Search view, or one of a board's saved filters deleted.",
  // A hidden value removed is Hidden Values'.
  { rising: 'neutral', typeIn: (type) => type !== 'HiddenValue' },
);

// A card's Hidden tab (docs/specs/026-plan/item-types.md "The Hidden tab", in the liveplanner folder): opened, and the
// values copied into a field of the card's type or removed. Never a field or a value.
export const PLAN_HIDDEN_VALUES = chart(
  'Plan',
  'Opened',
  'Hidden Values',
  "A card's Hidden tab opened, and the values it lists copied into one of the card's fields (Copy To Field) or removed.",
  { actionIn: ['Copied', 'Removed'], types: ['HiddenValues', 'HiddenValue'], rising: 'neutral' },
);

export const PLAN_CARDS_SELECTED = chart(
  'Plan',
  'Selected',
  'Cards Selected',
  'A selection of several cards started on a board, to move or change them together. Once per selection, not per card.',
);

export const PLAN_SAVED_FILTERS_USED = chart(
  'Plan',
  'Used',
  'Saved Filters Applied',
  "One of a board's saved filters applied by pressing its chip.",
  { types: ['SavedFilter'] },
);

// Card templates (docs/specs/026-plan/item-types.md "Where a card is added, its templates are offered", in the
// liveplanner folder): a card started from one of its type's templates in Add a Card. Never the template's name.
export const PLAN_CARD_TEMPLATES_USED = chart(
  'Plan',
  'Used',
  'Cards From Templates',
  'A card started from one of its card type’s templates in Add a Card (a column’s Add Card, a chip, New {Type} or a Gantt chart’s Add Card).',
  { types: ['CardTemplate'] },
);

export const PLAN_SAVED_FILTERS_RENAMED = chart(
  'Plan',
  'Renamed',
  'Saved Filters Renamed',
  "One of a board's saved filters renamed.",
  { rising: 'neutral' },
);

export const PLAN_ITEMS_OPENED = chart(
  'Plan',
  'Opened',
  'Items Opened',
  'An item opened in the item panel, from a board or a Plan card.',
  // A card's Hidden tab opened is Hidden Values'.
  { typeIn: (type) => type !== 'HiddenValues' },
);

export const PLAN_ITEMS_DELETED = chart(
  'Plan',
  'Deleted',
  'Items Deleted',
  'An item deleted from the item panel or with the keyboard.',
  { rising: 'neutral' },
);

export const PLAN_FLAGS = chart(
  'Plan',
  'Toggled',
  'Cards Flagged',
  'A card flagged for attention, or its flag taken off, from its menu or the item panel.',
  { types: ['FlagOn', 'FlagOff'] },
);

export const PLAN_MAXIMISED = chart(
  'Plan',
  'Toggled',
  'Boards Maximised',
  'A board or a view maximised to fill the screen from its header, or restored to the canvas.',
  {
    types: [
      'BoardMaximised',
      'ViewMaximised',
      'SheetMaximised',
      'BoardRestored',
      'ViewRestored',
      'SheetRestored',
    ],
    rising: 'neutral',
  },
);

export const PLAN_FOCUSED = chart(
  'Plan',
  'Toggled',
  'Boards and Sheets Focused',
  "A board's or a Sheet's Focus pressed in its header: the view glides to fit it (or, pressed again, the whole tab).",
  { types: ['BoardFocused', 'SheetFocused'], rising: 'neutral' },
);

export const PLAN_FILL_TAB = chart(
  'Plan',
  'Toggled',
  'Boards and Sheets Filling a Tab',
  'A board or Sheet set to fill its tab for everyone (the rest of its canvas deleted), or put back on the canvas.',
  { types: ['FillTabOn', 'FillTabOff', 'SheetFillTabOn', 'SheetFillTabOff'], rising: 'neutral' },
);

export const PLAN_CARD_ACTIVITY = chart(
  'Plan',
  'Toggled',
  'Card Activity Opened',
  "The Activity tab of a card's panel picked to read the card's history (before it, the Activity section opened).",
  { types: ['ActivityOn'], rising: 'neutral' },
);

export const PLAN_CARD_REPEATS = chart(
  'Plan',
  'Toggled',
  'Cards Repeating',
  "A card set to repeat from its panel's menu (a fresh copy on each day its rule names), or stopped repeating.",
  { types: ['RepeatOn', 'RepeatOff'], rising: 'neutral' },
);

// Automations (docs/specs/026-plan/automations.md "Telemetry", in the liveplanner folder): rules made, turned on
// and off, tried with Test on a Card, and started by hand with Run Rule. The kind only, never a rule's text.
export const PLAN_AUTOMATION_RULES = chart(
  'Plan',
  'Created',
  'Automation Rules Made',
  'A rule saved for the first time from New Rule on the Automations screen.',
  { types: ['AutomationRule'] },
);

export const PLAN_AUTOMATIONS_TOGGLED = chart(
  'Plan',
  'Toggled',
  'Automation Rules Turned On and Off',
  "A rule's switch flipped, on the Rules list or in the rule builder.",
  { types: ['AutomationOn', 'AutomationOff'], rising: 'neutral' },
);

export const PLAN_AUTOMATIONS_TESTED = chart(
  'Plan',
  'Tested',
  'Automation Rules Tested',
  'A rule tried with Test on a Card: it shows what the rule would do and changes nothing.',
  { types: ['AutomationRule'] },
);

export const PLAN_AUTOMATIONS_RAN = chart(
  'Plan',
  'Ran',
  'Automation Rules Run by Hand',
  "A Run from a Card rule started from a card's menu, under Run Rule.",
  { types: ['AutomationManual'] },
);

export const PLAN_AUTOMATIONS_CROSS_APP = chart(
  'Plan',
  'Ran',
  'Automation Steps in Other Apps',
  "A rule's step in another app (a card, a page, a post, a tab, a notice), by how it ended: done, stopped on lost access, skipped on a loop or the chain's hops, skipped at a day's cap, or failed.",
  {
    types: ['CrossAppDone', 'CrossAppNoAccess', 'CrossAppLoop', 'CrossAppCapped', 'CrossAppFailed'],
  },
);

export const PLAN_AUTOMATIONS_TAKEN_OVER = chart(
  'Plan',
  'Toggled',
  'Automation Rules Taken Over',
  "A rule paused on a step in another app's lost access, saved as someone else's with Take Over Rule and turned back on.",
  { types: ['AutomationTakenOver'], rising: 'neutral' },
);

export const PLAN_AUTOMATIONS_AI = chart(
  'Plan',
  'Ran',
  'Automation AI Steps',
  "An automation rule's AI action asking Workers AI: Summarise Card, Suggest Card Type or Triage, each one call.",
  {
    types: ['AutomationAiSummarise', 'AutomationAiCardType', 'AutomationAiTriage'],
    rising: 'neutral',
  },
);

export const PLAN_AUTOMATIONS_AI_FAILED = chart(
  'Plan',
  'Ran',
  'Automation AI Steps Failed or Capped',
  "An AI action that couldn't write its answer (the model erred, was slow or answered something unusable), or one the plan's 100 a day skipped.",
  { types: ['AutomationAiFailed', 'AutomationAiCapped'], rising: 'bad' },
);

// Snapshot steps (docs/specs/026-plan/automations.md "Snapshot steps", in the liveplanner folder), counted by the api.
export const PLAN_AUTOMATION_SNAPSHOTS = chart(
  'Plan',
  'Ran',
  'Automation Snapshot Steps',
  "A rule's Take Snapshot saving the whole plan, its Revert to Snapshot putting the plan back, or either failing (a snapshot gone, or the plan's snapshots full).",
  {
    types: ['AutomationSnapshotTaken', 'AutomationSnapshotReverted', 'AutomationSnapshotFailed'],
    rising: 'neutral',
  },
);

// Automatic runs (docs/specs/026-plan/automations.md "Telemetry", in the liveplanner folder): what each run a wake
// made came to, the trigger that started it, the trouble the engine met, and Incoming Webhook calls. Counted by the api.
export const PLAN_AUTOMATION_RUN_RESULTS = chart(
  'Plan',
  'Ran',
  'Automation Runs',
  "Rules running on their own, by result: Done, Waiting (held by a Wait), Skipped, Failed, or No Match when the card didn't meet the rule's conditions.",
  {
    types: [
      'AutomationDone',
      'AutomationWaiting',
      'AutomationSkipped',
      'AutomationFailed',
      'AutomationNoMatch',
    ],
    rising: 'neutral',
  },
);

export const PLAN_AUTOMATION_RUN_TRIGGERS = chart(
  'Plan',
  'Ran',
  'Automation Runs by Trigger',
  'What started each run: a card moved, a field changed, a time, a webhook call, a pull request and the rest.',
  { typeIn: (t) => t?.startsWith('AutomationTrigger.') ?? false, rising: 'neutral' },
);

export const PLAN_AUTOMATION_TROUBLE = chart(
  'Plan',
  'Ran',
  'Automation Trouble',
  'A rule paused after failing again and again, a run that broke, a burst of changes too big to queue, a time moment missed, a wake that failed and tried again, or one that gave up after failing 12 times in a row.',
  {
    types: [
      'AutomationPaused',
      'AutomationCrashed',
      'AutomationQueueFull',
      'AutomationTimeMissed',
      'AutomationWakeFailed',
      'AutomationWakeGaveUp',
    ],
    rising: 'bad',
  },
);

export const PLAN_AUTOMATION_HOOK_CALLS = chart(
  'Plan',
  'Ran',
  'Incoming Webhook Calls',
  "Calls to a rule's webhook address: accepted, or refused for a wrong secret, too many a minute, the day's runs spent, the owner's month of runs used, or a body that couldn't be read.",
  {
    types: [
      'AutomationHookAccepted',
      'AutomationHookUnauthorized',
      'AutomationHookRateLimited',
      'AutomationHookBudget',
      'AutomationHookMonthUsed',
      'AutomationHookInvalid',
    ],
    rising: 'neutral',
  },
);

// Describe a Rule (docs/specs/026-plan/automations.md "Describe a Rule", in the liveplanner folder): each ask the api
// made, the requests that weren't a rule, and the drafts opened in the builder. Never the words or the reply.
export const PLAN_AUTOMATION_DRAFTS = chart(
  'Plan',
  'Ran',
  'Describe a Rule Asks',
  "Describe a Rule asking Workers AI to draft a rule from someone's words (a draft that didn't read is asked once more), and the requests it answered weren't a rule.",
  { types: ['AutomationAiDraft', 'AutomationAiOffTopic'], rising: 'neutral' },
);

// Describe a Plan (docs/specs/026-plan/describe-a-plan.md, in the liveplanner folder): each ask the api made and the
// requests that weren't a plan. Never the words or the reply.
export const PLAN_DESCRIBE_DRAFTS = chart(
  'Plan',
  'Ran',
  'Describe a Plan Asks',
  "Describe a Plan asking Workers AI to draft a board's columns and card types from someone's words on Start Planning (a draft that didn't read is asked once more), and the requests it answered weren't a plan.",
  { types: ['PlanAiDraft', 'PlanAiOffTopic'], rising: 'neutral' },
);

export const PLAN_DESCRIBE_MADE = chart(
  'Plan',
  'Created',
  'Plans Made from a Description',
  'A board and its card types made with Make Plan from a draft Describe a Plan wrote and the person checked.',
  { types: ['PlanDraft'] },
);

export const PLAN_DESCRIBE_RULES_MADE = chart(
  'Plan',
  'Created',
  'Starter Rules Made from a Description',
  'An Automations rule made with Make Plan from the starter rules Describe a Plan drafted with a plan.',
  { types: ['PlanDraftRule'] },
);

export const PLAN_AUTOMATION_DRAFTS_OPENED = chart(
  'Plan',
  'Created',
  'Drafted Rules Opened',
  'A rule Describe a Rule drafted, opened in the rule builder unsaved and off for someone to check and save.',
  { types: ['AutomationDraft'] },
);

// Incoming Webhook secrets (docs/specs/026-plan/automations.md "Incoming Webhook", in the liveplanner folder): made,
// regenerated, and copied from the field that shows a new one once. Never the secret.
export const PLAN_AUTOMATION_SECRETS_MADE = chart(
  'Plan',
  'Created',
  'Webhook Secrets Made',
  'A secret made for an Incoming Webhook rule with Make Secret, so another tool can start it.',
  { types: ['AutomationSecret'] },
);

export const PLAN_AUTOMATION_SECRETS_REGENERATED = chart(
  'Plan',
  'Changed',
  'Webhook Secrets Regenerated',
  "An Incoming Webhook rule's secret replaced with Regenerate: the old one stops at once.",
  { types: ['AutomationSecret'], rising: 'neutral' },
);

export const PLAN_AUTOMATION_SECRETS_COPIED = chart(
  'Plan',
  'Copied',
  'Webhook Secrets Copied',
  'A new secret copied from the field that shows it once.',
  { types: ['AutomationSecret'] },
);

// GitHub in Automations (docs/specs/026-plan/github-pull-requests.md "Telemetry", in the liveplanner folder): connects
// started, finished and not, disconnects, and rules made with a GitHub trigger. Never a repository or a title.
export const PLAN_GITHUB_CONNECTS = chart(
  'Plan',
  'Started',
  'GitHub Connects Started',
  'Connect GitHub pressed in Automations, on its way to GitHub to install the App.',
  { types: ['GithubConnect'] },
);

export const PLAN_GITHUB_CONNECTED = chart(
  'Plan',
  'Linked',
  'Plans Connected to GitHub',
  'Someone came back from GitHub with the plan connected.',
  { types: ['Github'] },
);

export const PLAN_GITHUB_NOT_CONNECTED = chart(
  'Plan',
  'Ended',
  'GitHub Connects Not Finished',
  "Someone came back from GitHub without a connection: it failed, or an organisation's owner must approve the install.",
  { types: ['GithubConnectFailed', 'GithubConnectRequested'], rising: 'bad' },
);

export const PLAN_GITHUB_DISCONNECTED = chart(
  'Plan',
  'Unlinked',
  'Plans Disconnected from GitHub',
  'Disconnect pressed, and confirmed, in the GitHub view of Automations.',
  { types: ['Github'], rising: 'neutral' },
);

export const PLAN_GITHUB_RULES = chart(
  'Plan',
  'Created',
  'GitHub Automation Rules Made',
  'A rule with a GitHub trigger (a pull request opened, merged or closed, or its checks finished) saved for the first time.',
  { types: ['AutomationRuleGithub'] },
);

// Subscribe to Calendar (docs/specs/026-plan/calendar-feed.md "Telemetry", in the liveplanner folder): links made,
// reset, copied and handed to a calendar, options changed and links turned off (its dialog opening is a Dialogs &
// Panels chart, features.ts), a plan's feed and the My Work feed together. Never a plan, a board or a link.
export const PLAN_CALENDAR_FEEDS_MADE = chart(
  'Plan',
  'Created',
  'Calendar Links Made',
  "Make Calendar Link pressed: a private link to a plan's card dates, or to the cards assigned to the person (My Work), for their own calendar.",
  { types: ['CalendarFeed', 'MyWorkCalendarFeed'] },
);

export const PLAN_CALENDAR_FEEDS_RESET = chart(
  'Plan',
  'Changed',
  'Calendar Links Reset',
  'Reset Link confirmed: a new calendar link, and the old one stopped at once.',
  { types: ['CalendarFeedLink', 'MyWorkCalendarFeedLink'], rising: 'neutral' },
);

export const PLAN_CALENDAR_FEED_OPTIONS = chart(
  'Plan',
  'Changed',
  'Calendar Link Options Changed',
  'What a calendar link shows changed (a board, only my cards, done cards), the link kept.',
  { types: ['CalendarFeedOptions'], rising: 'neutral' },
);

export const PLAN_CALENDAR_FEEDS_COPIED = chart(
  'Plan',
  'Copied',
  'Calendar Links Copied',
  'A new calendar link copied from the field that shows it once.',
  { types: ['CalendarFeed', 'MyWorkCalendarFeed'] },
);

export const PLAN_CALENDAR_FEEDS_HANDED_ON = chart(
  'Plan',
  'Shared',
  'Calendar Links Added to a Calendar',
  'A new calendar link handed to Google Calendar or Apple Calendar from its button.',
  {
    types: [
      'CalendarFeedGoogle',
      'CalendarFeedApple',
      'MyWorkCalendarFeedGoogle',
      'MyWorkCalendarFeedApple',
    ],
  },
);

export const PLAN_CALENDAR_FEEDS_TURNED_OFF = chart(
  'Plan',
  'Ended',
  'Calendar Links Turned Off',
  'Turn Off confirmed: the calendar link stopped answering.',
  { types: ['CalendarFeed', 'MyWorkCalendarFeed'], rising: 'neutral' },
);

// Publish Roadmap (docs/specs/026-plan/public-roadmap.md "Telemetry", in the liveplanner folder): roadmaps
// published, their settings changed, their links copied and roadmaps unpublished (its dialog opening is a Dialogs &
// Panels chart, features.ts). Never a plan, a board, a column or a link.
export const PLAN_ROADMAPS_PUBLISHED = chart(
  'Plan',
  'Created',
  'Roadmaps Published',
  'Publish Roadmap pressed: a board published as a public page of its chosen columns, card types and fields.',
  { types: ['Roadmap'] },
);

export const PLAN_ROADMAPS_CHANGED = chart(
  'Plan',
  'Changed',
  'Roadmap Settings Changed',
  "A published roadmap's settings changed (its title, columns, card types, fields, voting or suggestion form), the link kept.",
  { types: ['Roadmap'], rising: 'neutral' },
);

export const PLAN_ROADMAPS_COPIED = chart(
  'Plan',
  'Copied',
  'Roadmap Links Copied',
  "A published roadmap's link copied from Publish Roadmap.",
  { types: ['Roadmap'] },
);

export const PLAN_ROADMAPS_UNPUBLISHED = chart(
  'Plan',
  'Ended',
  'Roadmaps Unpublished',
  'Unpublish confirmed: the roadmap link stopped answering at once.',
  { types: ['Roadmap'], rising: 'neutral' },
);

// Email to Board (docs/specs/026-plan/email-to-board.md "Telemetry", in the liveplanner folder): addresses turned on,
// re-addressed, their senders changed, copied and turned off, and the cards mail made (the api's own count). Its
// dialog opening is a Dialogs & Panels chart (features.ts). Never a plan, a board, an address or a sender.
export const PLAN_EMAIL_INTAKES_ON = chart(
  'Plan',
  'Created',
  'Board Addresses Turned On',
  'Turn On pressed in Email to Board: a board given its own secret address, mail to which becomes cards.',
  { types: ['EmailIntake'] },
);

export const PLAN_EMAIL_INTAKES_READDRESSED = chart(
  'Plan',
  'Changed',
  'Board Addresses Replaced',
  'New Address confirmed: a board given a new address, the old one refusing mail at once.',
  { types: ['EmailIntakeAddress'], rising: 'neutral' },
);

export const PLAN_EMAIL_INTAKE_SENDERS = chart(
  'Plan',
  'Changed',
  'Who Can Send Changed',
  "A board address's Who Can Send changed between Plan Members and Anyone with the Address.",
  { types: ['EmailIntakeSenders'], rising: 'neutral' },
);

export const PLAN_EMAIL_INTAKES_COPIED = chart(
  'Plan',
  'Copied',
  'Board Addresses Copied',
  "A board's address copied from Email to Board.",
  { types: ['EmailIntake'] },
);

export const PLAN_EMAIL_INTAKES_OFF = chart(
  'Plan',
  'Ended',
  'Board Addresses Turned Off',
  'Turn Off confirmed: a board address refusing mail from then on.',
  { types: ['EmailIntake'], rising: 'neutral' },
);

export const PLAN_EMAIL_CARDS = chart(
  'Plan',
  'Created',
  'Cards Made from Email',
  "A card made by mail to a board's address that passed its checks, counted by the api.",
  { types: ['EmailCard'] },
);

export const PLAN_COLUMNS_COLLAPSED = chart(
  'Plan',
  'Toggled',
  'Columns Collapsed',
  "A board column folded to a narrow strip from its header, or opened again: each person's own view.",
  { types: ['ColumnCollapsed', 'ColumnExpanded'], rising: 'neutral' },
);

export const PLAN_CARD_TYPES_DUPLICATED = chart(
  'Plan',
  'Duplicated',
  'Card Types Duplicated',
  'A new card type made by duplicating an existing one in the Card Types panel.',
  { rising: 'neutral' },
);

export const PLAN_CARD_TYPES_INHERITED = chart(
  'Plan',
  'Linked',
  'Card Types Inherited',
  'A card type saved inheriting its fields, tabs, states and display from another type.',
  { types: ['CardTypeBase'], rising: 'neutral' },
);

export const PLAN_CARD_TYPES_DETACHED = chart(
  'Plan',
  'Unlinked',
  'Card Types Detached',
  'A card type saved detached from the type it inherited from, keeping a copy of its settings.',
  { types: ['CardTypeBase'], rising: 'neutral' },
);

export const PLAN_SETUP_CHANGED = chart(
  'Plan',
  'Changed',
  'Boards Set Up',
  "A Plan board's set-up changed: columns, WIP limits, rows, scope, card fields, voting or hide writing.",
);

export const PLAN_CALENDAR_MOVES = chart(
  'Plan',
  'Changed',
  'Cards Moved on a Calendar',
  "A card's date moved on a Due Calendar or a Start Calendar, dragged to another day or moved with Alt and the arrow keys.",
  { types: ['CalendarDue', 'CalendarStart'] },
);

export const PLAN_STATUS_FROM_HEADER = chart(
  'Plan',
  'Changed',
  'Cards Moved From the Status Pill',
  "A card moved to another column from the status pill in a phone's card header.",
  { types: ['StatusFromHeader'] },
);

export const PLAN_TABS_CREATED = chart(
  'Plan',
  'Created',
  'Plan Tabs Started',
  'A Board, Sheet, Dashboard, Visualisation or Session tab started from Start Planning, or a dashboard it suggested.',
  {
    types: [
      'BoardTab',
      'SheetTab',
      'DashboardTab',
      'VisualisationTab',
      'SessionTab',
      'SuggestedDashboard',
    ],
  },
);

// Session tabs (docs/specs/026-plan/session-tabs.md "Telemetry", in the liveplanner folder): each card's outcome as
// the facilitator decides it. Never the card or the plan.
export const PLAN_SESSION_OUTCOMES = chart(
  'Plan',
  'Used',
  'Session Outcomes',
  'A card decided in a Session tab: Refined (moved on to its next stage), Skipped, Flagged, Committed into a sprint in Sprint Planning, Accepted or Closed in Bug Triage, Reviewed in Sprint Review, a person marked Done in a Stand-up; a decision undone; and a follow-up card made in Sprint Review.',
  {
    types: [
      'SessionRefined',
      'SessionSkipped',
      'SessionFlagged',
      'SessionCommitted',
      'SessionAccepted',
      'SessionClosed',
      'SessionReviewed',
      'SessionDiscussed',
      'SessionUndone',
      'SessionFollowUp',
    ],
  },
);

export const PLAN_REVEALED = chart(
  'Plan',
  'Revealed',
  'Boards Revealed',
  'Reveal pressed on a board hiding writing, turning every card face up.',
);

export const PLAN_CSV_IMPORTED = chart(
  'Plan',
  'Imported',
  'Boards From CSV',
  "A CSV file read into a board's cards from a Board tab's Import CSV (each row a new card).",
  { types: ['Csv'] },
);

export const PLAN_CSV_EXPORTED = chart(
  'Plan',
  'Exported',
  'Boards Downloaded as CSV',
  "A board's cards downloaded as a CSV file from a Board tab's Download CSV.",
  { types: ['Csv'] },
);

export const PLAN_VIEW_STATUSES = chart(
  'Plan',
  'Changed',
  'Chart Statuses Chosen',
  'The statuses a chart of the cards counts were chosen from its settings cog (Cards by Field, Priority by Status).',
  { types: ['ViewStatuses'] },
);

export const PLAN_VIEW_RANGE = chart(
  'Plan',
  'Changed',
  'Flow Chart Ranges Changed',
  "A flow chart's range (Last 14, 30, 90 or 180 Days) changed from its settings cog or its View flyout (Cycle Time, Throughput, Cumulative Flow).",
  { types: ['ViewRange'] },
);

export const PLAN_CARD_STYLES = chart(
  'Plan',
  'Changed',
  'Dashboard Cards Styled',
  "A card on a Dashboard tab styled from its Slot Options' Style row: a preset, a colour, its border or its shadow. One per change.",
  { types: ['DashboardCardStyle'] },
);

// Time Spent fields (docs/specs/026-plan/item-types.md "Time Spent"): timers run on cards and time added by hand.
export const PLAN_TIMERS_STARTED = chart(
  'Plan',
  'Started',
  'Card Timers Started',
  'A timer started on a card’s Time Spent field. Read against Card Timers Stopped to see how many get discarded.',
  { types: ['Timer'] },
);

export const PLAN_TIMERS_STOPPED = chart(
  'Plan',
  'Ended',
  'Card Timers Stopped',
  'A card’s timer stopped, recording its time as an entry (one stopped in under half a minute records nothing).',
  { types: ['Timer'] },
);

export const PLAN_TIME_ENTRIES = chart(
  'Plan',
  'Added',
  'Time Added by Hand',
  'Time someone worked typed into a card’s Time Spent field with Add Time, rather than timed.',
  { types: ['TimeEntry'] },
);

export const SHEET_CHANGES = chart(
  'Sheet',
  'Changed',
  'Sheet Changes',
  'A change to a Sheet: a cell or formula saved, formatting, rows or columns, a sort, filter, paste or fill. One per change, never what was typed.',
  { types: [...SHEET_CHANGE_KINDS] },
);

export const SHEET_FUNCTIONS = chart(
  'Sheet',
  'Used',
  'Sheet Functions Used',
  'A function used in a Sheet formula for the first time in that formula, by name.',
);

export const SHEET_FUNCTIONS_SEARCHED = chart(
  'Sheet',
  'Searched',
  'Sheet Function Searches',
  "A search of the functions a Sheet formula can use, from the toolbar's function picker. Never what was typed.",
  { types: ['Function'] },
);

export const SHEET_FIND = chart(
  'Sheet',
  'Opened',
  'Sheet Panels Opened',
  "Find, or a Sheet's settings cog, opened on a Sheet.",
  { types: ['Find', 'Settings'] },
);

export const SHEET_LINKS = chart(
  'Sheet',
  'Opened',
  'Sheet Links Opened',
  "A HYPERLINK cell's link opened, by Ctrl/⌘ and a click or the cell menu's Open Link. Never the address.",
  { types: ['Hyperlink'] },
);

export const SHEET_CREATED = chart(
  'Sheet',
  'Created',
  'Sheets Set Up and Charts Made',
  'A Sheet set up from Setup Sheet (by how it started: blank, a template, cards or a CSV), or a chart made from its cells.',
  {
    types: [
      'Blank',
      'Budget',
      'Tracker',
      'Timesheet',
      'Contacts',
      'Invoice',
      'ExpenseReport',
      'SalesPipeline',
      'Inventory',
      'ThreatRegister',
      'DriverModel',
      'ValueStream',
      'GuestList',
      'GradeBook',
      'HabitTracker',
      'LoanCalculator',
      'Cards',
      'Csv',
      'Chart',
    ],
  },
);

export const SHEET_CSV_IMPORTED = chart(
  'Sheet',
  'Imported',
  'Sheets From CSV',
  'A Sheet filled from a CSV file: Import CSV, or a CSV dropped on the canvas in Plan mode.',
  { types: ['Csv'] },
);

export const SHEET_DELETED = chart(
  'Sheet',
  'Deleted',
  'Sheets Deleted With Their Element',
  'Deleting a Sheet element whose sheet nothing else used asked first: Confirmed deleted the sheet too, Cancelled kept both.',
  { types: ['Confirmed', 'Cancelled'] },
);

export const SHEET_CSV_EXPORTED = chart(
  'Sheet',
  'Exported',
  'Sheets Downloaded as CSV',
  "A Sheet's cells downloaded as a CSV file.",
  { types: ['Csv'] },
);

export const SHEETS: MetricStack = {
  stack: true,
  title: 'Sheets',
  blurb:
    'Work in Sheets, the spreadsheet tabs on Plan tabs: setup, changes, functions, charts, panels and CSV.',
  members: [
    SHEET_CREATED,
    SHEET_CHANGES,
    SHEET_FUNCTIONS,
    SHEET_FUNCTIONS_SEARCHED,
    SHEET_FIND,
    SHEET_LINKS,
    SHEET_CSV_IMPORTED,
    SHEET_CSV_EXPORTED,
    SHEET_DELETED,
  ],
};

// Forms (docs/specs/030-forms/forms.md "Telemetry"): forms started and built, published, opened and closed, and the
// responses and reports their links take. Never a form's words.
export const FORMS_CREATED = chart(
  'Form',
  'Created',
  'Forms Started',
  "A Form tab started from Start Planning, by its starter, made from a board's cog, or made by Publish Roadmap's Create a Suggestion Form.",
  { types: [...FORM_STARTERS.map((s) => s.telemetry), 'FromBoard', 'Roadmap'] },
);

export const FORM_QUESTIONS_ADDED = chart(
  'Form',
  'Added',
  'Form Questions Added',
  "A question or content block added to a form, by its type, or all at once from a card type's fields.",
  { types: [...Object.values(QUESTION_TYPE_TELEMETRY), 'FromCardType'] },
);

// A form's cover or picture block (docs/specs/030-forms/forms.md "Pictures"), by where the picture came from.
export const FORM_PICTURES_ADDED = chart(
  'Form',
  'Added',
  'Form Pictures Added',
  "A picture put on a form's cover or a picture block: uploaded, taken from Your Images, or found by Search.",
  { types: ['PictureUpload', 'PictureGallery', 'PictureSearch'] },
);

// Searches run in a form picture's Search tab, for openly licensed pictures.
export const FORM_PICTURE_SEARCHES = chart(
  'Element',
  'Searched',
  'Form Picture Searches',
  "Searches run in a form picture's Search tab, for openly licensed pictures.",
  { types: ['Image'] },
);

export const FORMS_CONNECTED = chart(
  'Form',
  'Linked',
  'Forms Connected',
  'A form connected from the box above its title while its responses went nowhere: to a new board, to a new sheet, or Responses Go To opened to choose one.',
  { types: ['ConnectNewBoard', 'ConnectNewSheet', 'ConnectChoose'] },
);

export const FORMS_PUBLISHED = chart(
  'Form',
  'Shared',
  'Forms Published',
  "A form published: its public link made from Share Form, or copied from the form's pill on a board.",
  { types: ['Link', 'BoardCopy'] },
);

export const FORMS_SHARED_MORE = chart(
  'Form',
  'Shared',
  'More Ways to Share',
  "A published form shared from Share Form's More Ways to Share: its QR code downloaded as a PNG or an SVG, its embed code copied, or a pre-filled link copied.",
  { types: ['QrPng', 'QrSvg', 'Embed', 'Prefilled'] },
);

export const FORM_FIELDS_FROM_QUESTIONS = chart(
  'Form',
  'Added',
  'Card Type Fields from Questions',
  "Fields added to a form's card type for its questions at once, so each answer lands in a field rather than the card's description.",
  { types: ['FieldsFromQuestions'] },
);

// Describe a Form (docs/specs/030-forms/describe-a-form.md, in the liveplanner folder): each ask the api made, the
// requests that weren't a form, and the forms made from a checked draft. Never the words or the reply.
export const FORM_DESCRIBE_DRAFTS = chart(
  'Form',
  'Ran',
  'Describe a Form Asks',
  "Describe a Form asking Workers AI to draft a form's questions and where responses go from someone's words (a draft that didn't read is asked once more), and the requests it answered weren't a form.",
  { types: ['FormAiDraft', 'FormAiOffTopic'], rising: 'neutral' },
);

export const FORM_DESCRIBE_MADE = chart(
  'Form',
  'Created',
  'Forms Made from a Description',
  'A form made with Create Form from a draft Describe a Form wrote and the person checked, with the board or sheet its responses go to.',
  { types: ['FormDraft'] },
);

export const FORMS_OPENED_CLOSED = chart(
  'Form',
  'Toggled',
  'Forms Opened and Closed',
  'Accepting Responses switched on or off for a published form.',
  { types: ['Open', 'Closed'] },
);

export const FORMS_NOT_TAKING_OPENED = chart(
  'Form',
  'Opened',
  'Not Taking Responses Pressed',
  "A published form's red Not Taking Responses warning pressed, by why it takes none: suspended, paused, switched off, past its Close On time, at its Response Limit, or its project full.",
  {
    types: [
      'NotTakingSuspended',
      'NotTakingPaused',
      'NotTakingSwitchedOff',
      'NotTakingClosesAt',
      'NotTakingLimit',
      'NotTakingFull',
    ],
  },
);

export const FORMS_SUMMARY_OPENED = chart(
  'Form',
  'Opened',
  'Form Summaries Opened',
  "A form's Summary opened from its status bar: its responses summed up question by question.",
  { types: ['Summary'] },
);

export const FORMS_SYNCED_TO_SHARE = chart(
  'Form',
  'Moved',
  'Projects Synced to Share a Form',
  'A project kept Offline synced from Share Form, so its form could be published.',
  { types: ['SyncedToShare'] },
);

export const FORM_RESPONSES = chart(
  'Form',
  'Sent',
  'Form Responses',
  "A response sent through a form link and made into a card (Response), or dropped because it filled the form's hidden field (Dropped), counted by the api; or a card made by trying the form in the builder's Preview (Preview).",
  { types: ['Response', 'Dropped', 'Preview'] },
);

export const FORM_REPORTS = chart(
  'Form',
  'Reported',
  'Forms Reported',
  'A form reported by someone it was sent to, by the reason given. Three networks reporting one link suspend it.',
  { types: ['Spam', 'Phishing', 'Offensive', 'Other'] },
);

export const FORMS: MetricStack = {
  stack: true,
  title: 'Forms',
  blurb:
    'Form tabs: forms started and built, published, opened and closed, and the responses and reports their links take.',
  members: [
    FORMS_CREATED,
    FORM_DESCRIBE_MADE,
    FORM_DESCRIBE_DRAFTS,
    FORM_QUESTIONS_ADDED,
    FORM_PICTURES_ADDED,
    FORM_PICTURE_SEARCHES,
    FORM_FIELDS_FROM_QUESTIONS,
    FORMS_CONNECTED,
    FORMS_PUBLISHED,
    FORMS_SHARED_MORE,
    FORMS_OPENED_CLOSED,
    FORMS_NOT_TAKING_OPENED,
    FORMS_SUMMARY_OPENED,
    FORMS_SYNCED_TO_SHARE,
    ANIMATED_BACKGROUNDS,
    FORM_RESPONSES,
    FORM_REPORTS,
  ],
};

const PLAN_BOARDS_MEMBERS = [
  PLAN_TABS_CREATED,
  PLAN_ITEMS_ADDED,
  PLAN_CARD_TEMPLATES_USED,
  PLAN_ITEMS_MOVED,
  PLAN_CARDS_LINKED,
  PLAN_ITEMS_OPENED,
  PLAN_ITEMS_DELETED,
  PLAN_ITEMS_RESTORED,
  PLAN_REMOVED,
  PLAN_HIDDEN_VALUES,
  PLAN_CARDS_SELECTED,
  PLAN_SAVED_FILTERS_USED,
  PLAN_SAVED_FILTERS_RENAMED,
  PLAN_FLAGS,
  PLAN_MAXIMISED,
  PLAN_FOCUSED,
  PLAN_FILL_TAB,
  PLAN_CARD_ACTIVITY,
  PLAN_CARD_REPEATS,
  PLAN_AUTOMATION_RULES,
  PLAN_AUTOMATIONS_TOGGLED,
  PLAN_AUTOMATIONS_TESTED,
  PLAN_AUTOMATIONS_RAN,
  PLAN_AUTOMATIONS_CROSS_APP,
  PLAN_AUTOMATIONS_TAKEN_OVER,
  PLAN_AUTOMATIONS_AI,
  PLAN_AUTOMATIONS_AI_FAILED,
  PLAN_AUTOMATION_SNAPSHOTS,
  PLAN_AUTOMATION_RUN_RESULTS,
  PLAN_AUTOMATION_RUN_TRIGGERS,
  PLAN_AUTOMATION_TROUBLE,
  PLAN_AUTOMATION_HOOK_CALLS,
  PLAN_AUTOMATION_DRAFTS,
  PLAN_AUTOMATION_DRAFTS_OPENED,
  PLAN_DESCRIBE_DRAFTS,
  PLAN_DESCRIBE_MADE,
  PLAN_DESCRIBE_RULES_MADE,
  PLAN_AUTOMATION_SECRETS_MADE,
  PLAN_AUTOMATION_SECRETS_REGENERATED,
  PLAN_AUTOMATION_SECRETS_COPIED,
  PLAN_GITHUB_CONNECTS,
  PLAN_GITHUB_CONNECTED,
  PLAN_GITHUB_NOT_CONNECTED,
  PLAN_GITHUB_DISCONNECTED,
  PLAN_GITHUB_RULES,
  PLAN_CALENDAR_FEEDS_MADE,
  PLAN_CALENDAR_FEEDS_RESET,
  PLAN_CALENDAR_FEED_OPTIONS,
  PLAN_CALENDAR_FEEDS_COPIED,
  PLAN_CALENDAR_FEEDS_HANDED_ON,
  PLAN_CALENDAR_FEEDS_TURNED_OFF,
  PLAN_ROADMAPS_PUBLISHED,
  PLAN_ROADMAPS_CHANGED,
  PLAN_ROADMAPS_COPIED,
  PLAN_ROADMAPS_UNPUBLISHED,
  PLAN_EMAIL_INTAKES_ON,
  PLAN_EMAIL_INTAKES_READDRESSED,
  PLAN_EMAIL_INTAKE_SENDERS,
  PLAN_EMAIL_INTAKES_COPIED,
  PLAN_EMAIL_INTAKES_OFF,
  PLAN_EMAIL_CARDS,
  PLAN_COLUMNS_COLLAPSED,
  PLAN_SETUP_CHANGED,
  PLAN_CALENDAR_MOVES,
  PLAN_STATUS_FROM_HEADER,
  PLAN_VIEW_STATUSES,
  PLAN_VIEW_RANGE,
  PLAN_CARD_STYLES,
  PLAN_TIMERS_STARTED,
  PLAN_TIMERS_STOPPED,
  PLAN_TIME_ENTRIES,
  PLAN_CARD_TYPES_DUPLICATED,
  PLAN_CARD_TYPES_INHERITED,
  PLAN_CARD_TYPES_DETACHED,
  PLAN_REVEALED,
  PLAN_SESSION_OUTCOMES,
  PLAN_CSV_IMPORTED,
  PLAN_CSV_EXPORTED,
];

export const PLAN_BOARDS: MetricStack = {
  stack: true,
  title: 'Plan boards',
  blurb: 'Work on Plan boards: items made, moved, opened, voted on and deleted, and boards set up.',
  members: PLAN_BOARDS_MEMBERS,
  // Calendar moves, status pill moves, chart statuses, flow chart ranges, card styles, webhook secrets regenerated, calendar links reset or
  // changed and roadmap settings changed are slices of Boards Set Up (every
  // Plan·Changed), and time added by hand a slice of Items Added (every Plan·Added), so the head counts them once. A
  // card from a template is already one of Items Added.
  headline: PLAN_BOARDS_MEMBERS.filter(
    (m) =>
      m !== PLAN_CARD_TEMPLATES_USED &&
      m !== PLAN_CALENDAR_MOVES &&
      m !== PLAN_STATUS_FROM_HEADER &&
      m !== PLAN_AUTOMATION_SECRETS_REGENERATED &&
      m !== PLAN_CALENDAR_FEEDS_RESET &&
      m !== PLAN_CALENDAR_FEED_OPTIONS &&
      m !== PLAN_ROADMAPS_CHANGED &&
      m !== PLAN_EMAIL_INTAKES_READDRESSED &&
      m !== PLAN_EMAIL_INTAKE_SENDERS &&
      m !== PLAN_VIEW_STATUSES &&
      m !== PLAN_VIEW_RANGE &&
      m !== PLAN_CARD_STYLES &&
      m !== PLAN_TIME_ENTRIES,
  ),
};
