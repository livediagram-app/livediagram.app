// Which features carry the work: the photo import, layers, the palette and canvas modes, look and feel, search, dialogs, chrome, organisation (docs/specs/017-telemetry/telemetry.md).
// Part of the metric catalogue: import from ../metric-catalogue.

import { isHelpArticleType, isSettingsCategory } from '../../_shared/opened-types';
import { SELECTION_MODES } from '../palette-types';
import { NON_PATTERN_CANVAS_TYPES } from '../../_shared/look-feel-types';
import { isNonThemePick } from '../palette-types';
import type { Metric, MetricStack } from '../../_shared/metric-series';
import { chart } from '../../_shared/catalogue-helpers';
import { elementTourTokens } from '../element-tour-kinds';

export const FOLDERS_DELETED = chart(
  'Folder',
  'Deleted',
  'Folders Deleted',
  'A folder removed, in your Explorer or a team library.',
  { rising: 'neutral' },
);

export const FOLDERS_RENAMED = chart(
  'Folder',
  'Renamed',
  'Folders Renamed',
  'A folder renamed, in your Explorer or a team library.',
);

// The long tail, found by metric-emitters.test's every-event check.
export const TABS_UNFILED = chart(
  'Tab',
  'Removed',
  'Tabs Unfiled',
  'A tab taken out of a tab folder.',
  { types: ['Folder'], rising: 'neutral' },
);

// ---- Editing tab -------------------------------------------------------------
// Tools that organise the work rather than draw it. Tab folders (docs/specs/006-document/tab-folders.md) are
// typed rather than bare because the bare Tab/Folder events belong to
// different subjects: see the type note in docs/specs/017-telemetry/telemetry.md's Folder entry.

export const FOLDERS_CREATED: Metric = {
  category: 'Folder',
  action: 'Created',
  typeIn: (type) => type !== 'Tab',
  title: 'Folders Created',
  blurb: 'Folders of documents, in your own Explorer or a team library.',
};

export const FOLDERS_RE_PARENTED: Metric = {
  category: 'Folder',
  action: 'Moved',
  allTypes: true,
  title: 'Folders Re-parented',
  blurb: 'A folder nested under another, or promoted back to the root.',
};

export const TAB_FOLDERS_CREATED: Metric = {
  category: 'Folder',
  action: 'Created',
  type: 'Tab',
  title: 'Tab Folders Created',
  blurb: 'A collapsible folder of tab pills created inside one document.',
};

export const TABS_FILED: Metric = {
  category: 'Tab',
  action: 'Moved',
  type: 'Folder',
  title: 'Tabs Filed',
  blurb:
    'A tab filed into a tab folder, by the ellipsis menu or by a drag (both report identically).',
};

// The Explorer's filters (docs/specs/013-workspace/explorer-filters.md "Telemetry"):
// Explorer·Selected·<Facet>, one per filter that gained a value, by kind (never what was picked).
export const EXPLORER_FILTERS_PICKED = chart(
  'Explorer',
  'Selected',
  'Explorer Filters Used',
  'A filter reached for in the Explorer, by kind: words, Opens in, Kind, Template, Made by AI, Edited, People or Space, from a chip, a suggestion or a typed token.',
  { rising: 'good' },
);

// Default folders (docs/specs/013-workspace/default-folders.md "Telemetry"): one type per key.
export const DEFAULT_FOLDERS_SET = chart(
  'Folder',
  'Changed',
  'Default Folders Set',
  'A folder chosen as where new documents of one kind land: from a folder menu, the New Document wizard or Settings.',
  { rising: 'good' },
);

export const DEFAULT_FOLDERS_CLEARED = chart(
  'Folder',
  'Cleared',
  'Default Folders Cleared',
  'A default folder cleared, so new documents of that kind land in My Work again.',
  { rising: 'neutral' },
);

export const ORGANISATION: MetricStack = {
  stack: true,
  title: 'Organisation',
  blurb:
    'Folders made and nested, tab folders, tabs and documents filed, tags, default folders, the Explorer sidebar and its filters.',
  members: [
    FOLDERS_CREATED,
    FOLDERS_RE_PARENTED,
    TAB_FOLDERS_CREATED,
    TABS_FILED,
    FOLDERS_DELETED,
    FOLDERS_RENAMED,
    TABS_UNFILED,
    EXPLORER_FILTERS_PICKED,
    DEFAULT_FOLDERS_SET,
    DEFAULT_FOLDERS_CLEARED,
  ],
};

// The editor's search panel.
export const SEARCH_OPENED = chart(
  'Search',
  'Opened',
  'Search Opened',
  'The editor search panel opened.',
);

export const SEARCH_QUERIES = chart(
  'Search',
  'Searched',
  'Searches',
  'A query typed into the panel, once per open.',
);

export const SEARCH_RESULTS_PICKED = chart(
  'Search',
  'Selected',
  'Results Picked',
  'A command, element or help result chosen.',
);

export const EDITOR_SEARCH: MetricStack = {
  stack: true,
  title: 'Editor Search',
  blurb: 'The search panel: opened, searched, and a result picked.',
  members: [SEARCH_OPENED, SEARCH_QUERIES, SEARCH_RESULTS_PICKED],
  headline: SEARCH_OPENED,
};

// The palette beyond adding elements (Palette tab has the rankings).
export const PALETTE_SEARCHES = chart(
  'UI',
  'Searched',
  'Palette Searches',
  'Searches inside the palette, its icons, technology marks and behaviours.',
);

export const PALETTE_GROUPS_OPENED = chart(
  'UI',
  'Opened',
  'Palette Groups Opened',
  'A palette group, toolbar overflow or toolbar search opened.',
  {
    typeIn: (type) =>
      (type ?? '').endsWith('Group') ||
      type === 'ToolbarMore' ||
      type === 'ToolbarExplorer' ||
      type === 'PhoneApps' ||
      type === 'ToolbarSearch' ||
      type === 'ToolbarSearchOtherModes' ||
      type === 'ToolbarSearchUnavailable',
  },
);

export const TOOLBAR_CATEGORY = chart(
  'UI',
  'Changed',
  'Toolbar Category',
  'The Toolbar layout switched to another category.',
  { types: ['ToolbarCategory'] },
);

export const PALETTE_USE: MetricStack = {
  stack: true,
  title: 'Palette Use',
  blurb: 'How the palette gets used beyond adding elements: searches, groups, and the toolbar.',
  members: [PALETTE_SEARCHES, PALETTE_GROUPS_OPENED, TOOLBAR_CATEGORY],
  seeAlso: { tab: 'palette', label: 'See Each Element on the Palette Tab' },
};

// The canvas selection modes, one chart per mode (Canvas Modes tab has the rankings). The Format Painter left with its
// options (owner, 2026-11-27; retired-events.ts), so no mode has options to chart.
const MODE_TITLES: Record<string, string> = {
  AvatarMode: 'Avatar Mode',
};

export const MODE_METRICS: readonly Metric[] = SELECTION_MODES.map((mode) =>
  chart(
    'Canvas',
    'Used',
    MODE_TITLES[mode] ?? mode,
    `The ${(MODE_TITLES[mode] ?? mode).toLowerCase().replace(/ mode$/, '')} mode switched on from the palette.`,
    { types: [mode] },
  ),
);

// The office's machines (docs/specs/009-elements/office.md "Using it"): a drink taken in Avatar mode.
export const OFFICE_DRINKS = chart(
  'Canvas',
  'Used',
  'Office Drinks',
  'A drink taken at a water cooler, a coffee machine, a drinks cabinet or a drinks fridge in Avatar mode.',
  { types: ['WaterCooler', 'CoffeeMachine', 'DrinksCabinet', 'DrinksFridge'] },
);

// The workday pieces (docs/specs/009-elements/workday-pieces.md "Telemetry"): a Reception Desk's bell rung, the office
// dog patted.
export const WORKDAY_PIECES_USED = chart(
  'Canvas',
  'Used',
  'Bells and Pats',
  "A Reception Desk's bell rung, or the office dog on a Pet Bed patted, in Avatar mode.",
  { types: ['ReceptionBell', 'PatPet'] },
);

// A ping-pong game played to its end (docs/specs/009-elements/social-pieces.md "Telemetry"), counted once, by the
// left player's screen.
export const PING_PONG_GAMES = chart(
  'Canvas',
  'Used',
  'Ping-Pong Games',
  'A game of ping-pong played to its end at a Ping-Pong Table in a Space.',
  { types: ['PingPong'] },
);

// A Moon Mail run ended at an Arcade Machine, by Game Over or by closing its panel mid-run
// (docs/specs/009-elements/social-pieces.md "Telemetry"), from the player's screen. Never the score or the name.
export const ARCADE_RUNS = chart(
  'Canvas',
  'Used',
  'Moon Mail Runs',
  'A run of Moon Mail played on an Arcade Machine in a Space, to Game Over or closed mid-run.',
  { types: ['Arcade'] },
);

// The gathering pieces (livehuddle docs/specs/009-elements/gathering-pieces.md "Telemetry"): a board game played to
// its end, counted by the screen whose act ended it; a burst; a song started (never the song); a watering.
export const BOARD_GAMES = chart(
  'Canvas',
  'Used',
  'Board Games Played',
  'A game of chess or draughts played to its end at a Chess Table in a Space.',
  { types: ['Chess', 'Draughts'] },
);

export const CELEBRATIONS = chart(
  'Canvas',
  'Used',
  'Celebrations',
  'Balloons in a Space burst into confetti, by a crowd gathering round them or a press of Celebrate.',
  { types: ['Celebrate'] },
);

export const KARAOKE_SONGS = chart(
  'Canvas',
  'Used',
  'Karaoke Songs',
  'A song started at a Karaoke Mic in a Space, its lyrics shown on the nearest Screen.',
  { types: ['Karaoke'] },
);

export const GARDENS_WATERED = chart(
  'Canvas',
  'Used',
  'Gardens Watered',
  'A Team Garden in a Space watered, giving its plants a little growth at once.',
  { types: ['WaterGarden'] },
);

// A Whiteboard's drawing view closed after drawing on it, and a board downloaded as a picture
// (docs/specs/009-elements/whiteboard.md "Telemetry"): never the drawing, never who.
export const WHITEBOARDS_DRAWN = chart(
  'Canvas',
  'Used',
  'Whiteboards Drawn On',
  'Someone drew, wrote or erased on a Whiteboard in a Space, counted once each time they closed it.',
  { types: ['Whiteboard'] },
);

export const WHITEBOARD_EXPORTS = chart(
  'Canvas',
  'Used',
  'Whiteboards Downloaded',
  'A Whiteboard downloaded as a PNG picture, from its drawing view or its menu.',
  { types: ['WhiteboardExport'] },
);

// A Screen opened large (docs/specs/009-elements/screen-and-room-sign.md).
export const SCREENS_OPENED = chart(
  'Canvas',
  'Used',
  'Screens Opened',
  'A Screen in a meeting room opened large to read what it shows.',
  { types: ['ScreenOpen'] },
);

// An app board opened large (docs/specs/009-elements/app-boards.md "Telemetry"): one per press, never per update,
// every app's board together.
export const PLAN_BOARDS_OPENED = chart(
  'Canvas',
  'Used',
  'App Boards Opened',
  "A Diagram, Plan, Docs, Design or Knowledge Board on a Space's wall opened large to read its file.",
  {
    types: [
      'DiagramBoardOpen',
      'PlanBoardOpen',
      'DocsBoardOpen',
      'DesignBoardOpen',
      'KnowledgeBoardOpen',
    ],
  },
);

// New <File> pressed in an app board's dialog (app-boards.md "Choosing what it shows"): the app's New flow opened.
export const BOARD_NEW_FILES = chart(
  'Canvas',
  'Used',
  'Board New Files',
  "New Canvas, New Plan and the rest pressed in a board's dialog, opening the app's New flow in this Space's place.",
  { types: ['BoardNewFile'] },
);

// An idle app board pressed by an Editor (app-boards.md "The face"): its dialog opened to make or attach a file.
export const BOARD_CHOOSES = chart(
  'Canvas',
  'Used',
  'Board Chooses',
  'An Editor pressing a board with no file, opening its dialog to make a new file or attach one they have.',
  { types: ['BoardChoose'] },
);

// Avatar Pad arrivals (docs/specs/009-elements/avatar-pad.md "Telemetry"): an entry into Avatar mode that started on a
// pad, once per entry, never per peer seen arriving.
export const AVATAR_PAD_ARRIVALS = chart(
  'Canvas',
  'Used',
  'Avatar Pad Arrivals',
  'An entry into Avatar mode that started on an Avatar Pad, the character beamed in.',
  { types: ['AvatarPadArrival'] },
);

// Avatar-mode speech bubbles (docs/specs/008-canvas/avatar-mode.md "Speech bubbles"): that somebody spoke, by
// either door, never what they said.
export const AVATAR_MESSAGES = chart(
  'Canvas',
  'Used',
  'Avatar Messages',
  'A message said in a speech bubble in Avatar mode, typed above the character or sent from the Avatar panel.',
  { types: ['AvatarMessage', 'AvatarMessagePanel'] },
);

// What people do in a Space with their characters (docs/specs/008-canvas/avatar-mode.md, docs/specs/009-elements/
// chair.md, office.md, social-pieces.md, workday-pieces.md, room-builder.md, screen-and-room-sign.md): never who,
// never where, never which.
export const AVATAR_ACTIONS = chart(
  'Canvas',
  'Used',
  'Avatar Actions',
  'A move performed from the Avatar palette\u2019s Actions or its keys: a wave, a spin, a cheer, a dance or jumping jacks.',
  { types: ['AvatarAction'] },
);

export const AVATAR_REACTIONS = chart(
  'Canvas',
  'Used',
  'Avatar Reactions',
  'A burst played round the character from the Avatar palette\u2019s React: confetti, sparkles, hearts, applause or fireworks.',
  { types: ['AvatarReaction'] },
);

export const SITS = chart(
  'Canvas',
  'Used',
  'Sat Down',
  'A character sat on a seat: a chair, a sofa, a desk, a bench or any other piece with a seat.',
  { types: ['Sit'] },
);

// A quarter turn of the 3D view's camera (livehuddle docs/specs/008-canvas/3d-view.md "Turning the camera"): Turn Left
// or Turn Right, or [ and ].
export const SPACE_3D_TURN = chart(
  'Canvas',
  'Used',
  '3D View Turns',
  "The 3D view's camera turned a quarter, left or right, to look at the Space from another side.",
  { types: ['Space3DTurn'] },
);

// A press of the touch walk stick that steered (livehuddle docs/specs/008-canvas/avatar-mode.md "Walking"): never which
// way, how far or for how long.
export const WALK_STICK = chart(
  'Canvas',
  'Used',
  'Walk Stick Used',
  'A press of the on-screen walk stick on a phone or a tablet steered the character.',
  { types: ['WalkStick'] },
);

export const IN_THE_SPACE: MetricStack = {
  stack: true,
  title: 'In the Space',
  blurb:
    'What people do in a Space with their characters: arrive, talk, move, sit, get a drink, play and open the room\u2019s pieces.',
  members: [
    AVATAR_PAD_ARRIVALS,
    AVATAR_MESSAGES,
    AVATAR_ACTIONS,
    AVATAR_REACTIONS,
    SITS,
    SPACE_3D_TURN,
    WALK_STICK,
    OFFICE_DRINKS,
    WORKDAY_PIECES_USED,
    PING_PONG_GAMES,
    ARCADE_RUNS,
    BOARD_GAMES,
    CELEBRATIONS,
    KARAOKE_SONGS,
    GARDENS_WATERED,
    WHITEBOARDS_DRAWN,
    WHITEBOARD_EXPORTS,
    SCREENS_OPENED,
    PLAN_BOARDS_OPENED,
    BOARD_NEW_FILES,
    BOARD_CHOOSES,
  ],
};

export const CANVAS_MODES: MetricStack = {
  stack: true,
  title: 'Canvas Modes',
  blurb: 'Ways of working on the canvas picked from the palette.',
  members: [...MODE_METRICS],
  seeAlso: { tab: 'modes', label: 'See Each Mode on the Modes Tab' },
};

// Editor chrome: layout and navigation.
export const CANVAS_ZOOMS = chart(
  'Canvas',
  'Zoomed',
  'Canvas Zooms',
  'Zoomed in or out, to fit, to a preset, or on a double-tapped spot.',
);

export const LANDSCAPE_BARS = chart(
  'UI',
  'Toggled',
  'Landscape Bars',
  'The header and tabs shown or folded from the handle on a phone held sideways.',
  { types: ['LandscapeBarsOn', 'LandscapeBarsOff'], rising: 'neutral' },
);

export const EXPLORER_VIEW = chart(
  'UI',
  'Toggled',
  'Explorer View',
  'The Explorer switched between cards and a list.',
  { typeIn: (type) => (type ?? '').startsWith('ExplorerView'), rising: 'neutral' },
);

export const EDITOR_CHROME: MetricStack = {
  stack: true,
  title: 'Editor Chrome',
  blurb:
    'Getting around the workspace: zoom, zen mode, the bars on a phone held sideways, the Explorer view.',
  members: [CANVAS_ZOOMS, LANDSCAPE_BARS, EXPLORER_VIEW],
};

// Dialogs and panels opened (UI·Opened), split by what was opened.
const OPENED_HOMES: ((type: string | null) => boolean)[] = [];

const opened = (title: string, blurb: string, typeIn: (type: string | null) => boolean): Metric => {
  OPENED_HOMES.push(typeIn);
  return chart('UI', 'Opened', title, blurb, { typeIn });
};

export const SETTINGS_OPENED = opened(
  'Settings Opened',
  'The Settings dialog opened.',
  (t) => t === 'Settings',
);

// The source line on every AI feature (liveworkspace/docs/specs/003-accounts/ai-keys.md "The source line"): Settings
// opened from it, and a key of the person's own added after, from built-in AI. Never which key.
export const AI_SOURCE_SETTINGS_OPENED = opened(
  'Settings Opened From an AI Feature',
  'Setup Key, Change or Fix Key pressed on an AI feature’s source line, opening Settings › AI over it.',
  (t) => t === 'AiSourceSettings',
);

export const AI_SOURCE_KEYS_ADDED = chart(
  'UI',
  'Added',
  'Keys Added From an AI Feature',
  'A key of their own added in Settings › AI after opening it from an AI feature that ran on built-in AI.',
  { types: ['AiSourceKey'] },
);

// Ask AI in the footer's Tools (liveworkspace/docs/specs/020-ask/ask.md): questions asked of the open space, and an
// answer's sources looked at. Never a question, an answer or which AI.
export const ASK_AI_QUESTIONS = chart(
  'UI',
  'Used',
  'Ask AI Questions',
  'A question asked of the open space in Ask AI, in Tools.',
  { types: ['AskAi'] },
);

export const ASK_AI_SOURCES_OPENED = opened(
  'Ask AI Sources Opened',
  'An answer’s Sources opened in Ask AI, or one of them followed to its place in the space.',
  (t) => t === 'AskAiSources' || t === 'AskAiSource',
);

export const ASK_AI_ANSWERS_COPIED = chart(
  'UI',
  'Used',
  'Ask AI Answers Copied',
  'An Ask AI answer copied with Copy Answer.',
  { types: ['AskAiCopy'] },
);

export const ASK_AI_SWITCHED = chart(
  'UI',
  'Changed',
  'Ask AI Switched',
  'Answer With changed in Ask AI, to built-in AI or to a key.',
  { types: ['AskAiBuiltIn', 'AskAiKey'] },
);

export const SETTINGS_CATEGORIES_VISITED = opened(
  'Settings Categories Visited',
  'A category picked inside the open Settings dialog: Appearance, Editor, Account and the rest.',
  isSettingsCategory,
);

export const SHARE_OPENED = opened(
  'Share Opened',
  "The Share dialog, the collaborators list or a tab's Attendance opened.",
  (t) => t === 'Share' || t === 'Collaborators' || t === 'Attendance',
);

export const SPACE_SETTINGS_OPENED = opened(
  'Space Settings Opened',
  'Space Settings opened from the tab menu or the bottom-right button: a tab’s floor, weather and night and day.',
  (t) => t === 'SpaceSettings',
);

export const HELP_FROM_EDITOR = opened(
  'Help from the Editor',
  'A help article opened from inside the editor.',
  isHelpArticleType,
);

export const SHORTCUTS_OPENED = opened(
  'Shortcuts Opened',
  'The keyboard shortcuts list opened.',
  (t) => t === 'Shortcuts',
);

// The Receptionist's bubble opening (docs/specs/008-canvas/receptionist.md "Telemetry"); charted in his stack on the
// Visitors tab.
export const RECEPTIONIST_WELCOMES = opened(
  'Receptionist Welcomes',
  'The Receptionist\u2019s welcome opened, the first time someone arrives on his Avatar Pad.',
  (t) => t === 'ReceptionistWelcome',
);

export const RECEPTIONIST_ASKED = opened(
  'Receptionist Asked',
  'The Receptionist asked over, from a press on him or Ask Receptionist in the footer.',
  (t) => t === 'AskReceptionist',
);

export const RECEPTIONIST_BELLS = opened(
  'Bells Answered',
  'The Receptionist\u2019s bubble opened at a Reception Desk for the person who rang its bell.',
  (t) => t === 'ReceptionistBell',
);

// The element tours' offers (docs/specs/007-editor/element-tours.md), any `<Kind>TourOffer`; charted in their funnel on
// the Visitors tab, which names the kinds.
export const ELEMENT_TOURS_OFFERED = opened(
  'Element Tours Offered',
  'An element tour offered beside a selected element, once per kind per visit. Since 25 October 2026, the Start Tour button in the footer showing it.',
  (t) => elementTourTokens('Offer').includes(t ?? ''),
);

// The new version prompt (docs/specs/016-platform/new-version-prompt.md); charted with its reloads
// on the Visitors tab.
export const NEW_VERSION_OFFERED = opened(
  'New Version Offered',
  'An open editor heard the server serves a newer document format, and offered a reload.',
  (t) => t === 'NewVersionPrompt',
);

// The move prompt after signing in (docs/specs/014-identity/auth-and-guest-access.md "Moving documents kept Offline
// after signing in"); charted with Offline Mode on the Dashboard.
export const LOCAL_MOVE_OFFERED = opened(
  'Move Prompt Shown',
  'Someone signed in with documents kept only in this browser and was offered to move them to the account.',
  (t) => t === 'LocalMovePrompt',
);

// The Automations screen (docs/specs/013-workspace/automations.md "Telemetry"): the screen itself, its Sign In and Sync
// gates, Describe a Rule and each template, by its id.
export const AUTOMATIONS_OPENED = opened(
  'Automations Opened',
  'The Automations screen opened from Tools, or its Sign In or Sync gate, Describe a Rule or a template.',
  (t) => (t ?? '').startsWith('Automation'),
);

OPENED_HOMES.push(PALETTE_GROUPS_OPENED.typeIn!);

export const PANELS_OPENED: MetricStack = {
  stack: true,
  title: 'Dialogs & Panels',
  blurb: 'Which dialogs and panels people open, from Settings and Share to help articles.',
  members: [
    SETTINGS_OPENED,
    AI_SOURCE_SETTINGS_OPENED,
    AI_SOURCE_KEYS_ADDED,
    ASK_AI_QUESTIONS,
    ASK_AI_SOURCES_OPENED,
    ASK_AI_ANSWERS_COPIED,
    ASK_AI_SWITCHED,
    SETTINGS_CATEGORIES_VISITED,
    SHARE_OPENED,
    SPACE_SETTINGS_OPENED,
    HELP_FROM_EDITOR,
    SHORTCUTS_OPENED,
    AUTOMATIONS_OPENED,
  ],
  seeAlso: { tab: 'editing', label: 'See Each Dialog on the Editing Tab' },
};

// Look and feel (Look & Feel tab has the rankings).
export const TEMPLATES_USED = chart(
  'Template',
  'Used',
  'Templates Used',
  'A template picked to start a document or seed a tab.',
);

export const THEMES_CHOSEN = chart(
  'Theme',
  'Changed',
  'Themes Chosen',
  'A built-in theme picked, at creation or later.',
  { typeIn: (t) => !isNonThemePick(t) },
);

export const CANVAS_STYLES_PICKED = chart(
  'Canvas',
  'Changed',
  'Canvas Styles Picked',
  'A background pattern picked for the canvas.',
  { typeIn: (t) => !NON_PATTERN_CANVAS_TYPES.includes(t ?? '') },
);

export const CANVAS_CONTROLS_TWEAKED = chart(
  'Canvas',
  'Changed',
  'Canvas Controls Tweaked',
  'The canvas colour, opacity, pattern colour, scale or animation speed changed.',
  { types: NON_PATTERN_CANVAS_TYPES, rising: 'neutral' },
);

// Send to Plan's picker and chips have their own stack (_shared/send-to-plan-metrics.ts).
// Start a Call Here has its own stack too (_shared/item-call-metrics.ts).
OPENED_HOMES.push((t) => t === 'SendToPlan' || t === 'SentCard' || t === 'SendToDiagram');
// Send to Knowledge Base's code is shared too (_shared/send-to-knowledge-metrics.ts).
OPENED_HOMES.push((t) => t === 'SendToKnowledge');
OPENED_HOMES.push((t) => t === 'CallItem');

export const LOOK_AND_FEEL: MetricStack = {
  stack: true,
  title: 'Look & Feel',
  blurb:
    "The visual presets people reach for: templates (and those found in another mode by a start's search), themes and canvas styles. Headed by themes and canvas styles picked: a template also applies its theme, so adding templates would count that pick twice.",
  members: [TEMPLATES_USED, THEMES_CHOSEN, CANVAS_STYLES_PICKED, CANVAS_CONTROLS_TWEAKED],
  headline: [THEMES_CHOSEN, CANVAS_STYLES_PICKED],
  seeAlso: { tab: 'lookfeel', label: 'See Each Preset on the Look & Feel Tab' },
};
