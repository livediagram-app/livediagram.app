// Which features carry the work: the palette and canvas modes, look and feel, search, dialogs, chrome, notes, actions, organisation (docs/specs/017-telemetry/telemetry.md).
// Part of the metric catalogue: import from ../metric-catalogue.

import { isHelpArticleType, isSettingsCategory } from '../../_shared/opened-types';
import { SELECTION_MODES } from '../palette-types';
import { NON_PATTERN_CANVAS_TYPES } from '../../_shared/look-feel-types';
import { isNonThemePick } from '../palette-types';
import type { Metric, MetricStack } from '../../_shared/metric-series';
import { chart } from '../../_shared/catalogue-helpers';
import { elementTourTokens } from '../element-tour-kinds';
import { LOGO_TOOL_TYPES } from '../logo-types';

// The one layer event still sent since the Layers panel went (2026-11-08, docs/specs/006-design/layers.md
// "Retired: the Layers panel"): a layer named from the first labelled element put on it (smart naming).
export const LAYERS_NAMED = chart(
  'Layer',
  'Renamed',
  'Layers Named',
  'A layer named automatically from the first labelled element put on it (smart naming).',
  { types: ['Adopted'] },
);

export const FOLDERS_RENAMED = chart(
  'Folder',
  'Renamed',
  'Folders Renamed',
  'A folder renamed, in your Explorer or a team library.',
);

export const NOTES_DELETED = chart(
  'Note',
  'Deleted',
  'Notes Deleted',
  'A note cleared from an element.',
  { rising: 'neutral' },
);

export const ACTIONS_EDITED = chart(
  'Action',
  'Changed',
  'Actions Edited',
  'An assigned action edited or reassigned.',
);

export const ACTIONS_OPENED = chart(
  'Action',
  'Opened',
  'Actions Opened',
  'An element’s actions opened.',
);

export const ACTIONS_DELETED = chart(
  'Action',
  'Deleted',
  'Actions Deleted',
  'An assigned action removed.',
  { rising: 'neutral' },
);

// The long tail, found by metric-emitters.test's every-event check.
export const ACTIONS_MOVED_TO_TEAM = chart(
  'Action',
  'Moved',
  'Actions Moved to a Team',
  'An action’s design moved into a team so the assignee can reach it.',
);

export const ACTIONS_REOPENED = chart(
  'Action',
  'Unresolved',
  'Actions Reopened',
  'A completed action marked not done again.',
  { rising: 'neutral' },
);

export const NOTES_EDITED = chart('Note', 'Changed', 'Notes Edited', 'A written note changed.');

export const NOTE_FORMATTING = chart(
  'Note',
  'Used',
  'Note Formatting',
  'Rich-text formatting used inside a note.',
);

export const TABS_UNFILED = chart(
  'Tab',
  'Removed',
  'Tabs Unfiled',
  'A tab taken out of a tab folder.',
  { types: ['Folder'], rising: 'neutral' },
);

export const MODE_OPTIONS = chart(
  'UI',
  'Changed',
  'Mode Options',
  'Settings inside a canvas mode: eraser, laser, spotlight and format painter options.',
  { typeIn: (t) => /^(Eraser|Laser|Spotlight|Format)/.test(t ?? '') },
);

// The markers (docs/specs/023-draw-mode/drawing-tools.md), on a logo page's Draw tab: how people
// tune them and recognise shapes with them. All settings.
export const WHITEBOARD_SETTINGS = chart(
  'Draw',
  'Changed',
  'Marker Colours and Widths',
  "A marker's colour or width changed.",
);

export const WHITEBOARD_RECOGNITION = chart(
  'Draw',
  'Toggled',
  'Shape Recognition',
  'A stroke flipped between ink and a shape while drawing.',
);

// Pages mode's A4 page turned portrait or landscape (docs/specs/007-editor/pages-mode.md).
export const PAGE_ORIENTATION = chart(
  'Tab',
  'Changed',
  'Page Orientations Set',
  "A Pages tab's A4 page turned to portrait or landscape, from the page's settings.",
  { types: ['PagePortrait', 'PageLandscape'] },
);

// Pages added after the last one, or deleted (docs/specs/007-editor/pages-mode.md "The pages").
export const PAGES = chart(
  'Tab',
  'Changed',
  'Pages Added and Deleted',
  'A page added to a Pages tab from the plus after its last page (an infographic page, a logo, a wireframe, a photo or a 3D model), or deleted from its settings.',
  {
    types: [
      'PageAdded',
      'PageRemoved',
      'PageKindInfographic',
      'LogoPageAdded',
      'PageKindLogo',
      'WireframePageAdded',
      'PageKindWireframe',
      'PageAddedLikeLast',
      'PhotoPageAdded',
      'PageKindPhoto',
      'ModelPageAdded',
      'PageKindModel',
    ],
  },
);

// A wireframe page's device and frame chosen (docs/specs/007-editor/wireframe-pages.md).
export const WIREFRAME_DEVICES_CHOSEN = chart(
  'Tab',
  'Changed',
  'Wireframe Devices',
  'The device a wireframe page was framed as, chosen as it was added or afterwards, and its frame look.',
  {
    types: [
      'WireframeDeviceIphone',
      'WireframeDeviceIphoneDuo',
      'WireframeDeviceAndroid',
      'WireframeDeviceIpad',
      'WireframeDeviceAndroidTablet',
      'WireframeDeviceLaptop',
      'WireframeDeviceDesktop',
      'WireframeDeviceBrowser',
      'WireframeDeviceWatch',
      'WireframeFrameTheme',
      'WireframeFrameDark',
      'WireframeFrameLight',
      'WireframeFrameOutline',
    ],
  },
);

// A wireframe page's system bars turned on or off.
export const WIREFRAME_SYSTEM_BARS = chart(
  'UI',
  'Toggled',
  'Wireframe System Bars',
  'A wireframe page’s status bar and home indicator turned on or off.',
  { types: ['WireframeSystemBarsOn', 'WireframeSystemBarsOff'] },
);

// A logo page's tools (docs/specs/007-editor/logo-pages.md): shapes combined into one, Mirror
// Copy, and wordmark type set on a text.
export const LOGO_TOOLS = chart(
  'Element',
  'Changed',
  'Logo Tools Used',
  'On a logo page: shapes combined (Unite, Subtract, Intersect, Exclude), a Mirror Copy, and wordmark type (tracking, weight, case, arc) set on a text.',
  { types: [...LOGO_TOOL_TYPES] },
);

// Photo pages (docs/specs/031-photo/photo-pages.md "Telemetry"): photos started and their size changed.
export const PHOTO_PAGES = chart(
  'Tab',
  'Changed',
  'Photos Started and Resized',
  'A photo page started from a picture or blank, made from an image (Edit as Photo), copied into social sizes (Make Sizes), resized, its canvas changed, turned, flipped, cropped or trimmed.',
  {
    types: [
      'PhotoStartedFromPicture',
      'PhotoStartedBlank',
      'PhotoEditAsPhoto',
      'PhotoMakeSizes',
      'PhotoImageSize',
      'PhotoCanvasSize',
      'PhotoRotated',
      'PhotoFlipped',
      'PhotoCropped',
      'PhotoTrimmed',
    ],
  },
);

// Each use of a photo tool: a stroke, a fill, a selection, a press.
export const PHOTO_TOOLS = chart(
  'Element',
  'Used',
  'Photo Tools Used',
  'Each use of a tool on a photo page: a brush stroke, a selection, a fill, a crop, a press of the Eyedropper.',
  { typeIn: (type) => !!type && type.startsWith('Photo') },
);

// 3D model pages (docs/specs/032-model/model-pages.md "Telemetry"): each part added and each edit, and drawings pasted in.
export const MODEL_EDITS = chart(
  'Element',
  'Used',
  '3D Model Edits',
  'On a 3D model page: a part added from the palette (a shape, text, a symbol, a hole or a fixing) or imported, and each edit (turned, sized, grouped, mirrored, aligned, dropped, optimised).',
  { typeIn: (type) => !!type && type.startsWith('Model') },
);

export const MODEL_PASTED = chart(
  'Tab',
  'Changed',
  'Drawings Pasted into 3D Models',
  'An SVG drawing pasted onto a 3D model page, made into a raised part.',
  { types: ['ModelPasted'] },
);

// Adjustments, filters and layer operations on a photo page.
export const PHOTO_EDITS = chart(
  'Element',
  'Changed',
  'Photo Edits',
  'On a photo page: an adjustment or a filter applied, and each layer operation (a new layer, a merge, a mask, an effect).',
  { typeIn: (type) => !!type && type.startsWith('Photo') },
);

// How someone views a photo page: the pixel grid toggled.
export const PHOTO_VIEW = chart(
  'UI',
  'Changed',
  'Photo View',
  'On a photo page: the pixel grid, shown past eight screen pixels a photo pixel, turned on or off.',
  { types: ['PhotoPixelGrid'] },
);

// Drawing with Mirror on: each drawing that got its reflected twin.
export const LOGO_MIRROR_TWINS = chart(
  'Element',
  'Created',
  'Mirrored Drawings',
  'A shape, path or stroke drawn on a logo page with Mirror While Drawing on, so it got a reflected twin.',
  { types: ['MirrorTwin'] },
);

// A logo page's own switches, each person's (Show Guides is a Setting, charted there).
export const LOGO_SWITCHES = chart(
  'UI',
  'Toggled',
  'Logo Mirror Switched',
  'Mirror While Drawing turned on or off on a logo page.',
  { types: ['LogoMirrorOn', 'LogoMirrorOff'] },
);

// How a logo page mirrors (docs/specs/007-editor/logo-pages.md "Mirror"): the axis, a radial
// mirror's copies and Merge Into One, from the Mirror popover.
export const LOGO_MIRROR_SETTINGS = chart(
  'UI',
  'Changed',
  'Logo Mirror Set Up',
  "A logo page's mirror axis, radial copies or Merge Into One changed in its Mirror popover.",
  {
    types: [
      'LogoMirrorAxisVertical',
      'LogoMirrorAxisHorizontal',
      'LogoMirrorAxisBoth',
      'LogoMirrorAxisRadial',
      'LogoMirrorCopies3',
      'LogoMirrorCopies4',
      'LogoMirrorCopies5',
      'LogoMirrorCopies6',
      'LogoMirrorCopies8',
      'LogoMirrorMergeOn',
      'LogoMirrorMergeOff',
    ],
  },
);

// A page's own settings (docs/specs/007-editor/pages-mode.md).
export const PAGE_SETUP = chart(
  'Tab',
  'Changed',
  'Pages Set Up',
  "A page's size, name, background or pattern changed from its panel (or a background given to every page of its kind, or painted from another page), or a page locked or unlocked.",
  {
    types: [
      'PageSize',
      'PageRenamed',
      'PageBackground',
      'PageBackgroundImage',
      'PageBackgroundImageBlur',
      'PageBackgroundAnimated',
      'PageBackgroundAnimatedSpeed',
      'PageBackgroundAppliedToAll',
      'PageBackgroundPainted',
      // Tab Style's New Page Background (docs/specs/011-theme/canvas-and-theme-dialog.md).
      'NewPageBackground',
      'NewPageBackgroundCarried',
      'NewPageBackgroundToEveryPage',
      'PagePattern',
      'PageLocked',
      'PageUnlocked',
    ],
  },
);

// Contents (docs/specs/007-editor/pages-mode.md "Contents"): a press on a page in the list,
// going there, or a page dragged to a new place in it.
export const PAGE_CONTENTS_JUMPS = chart(
  'UI',
  'Used',
  'Contents Jumps and Reorders',
  "A page pressed in Pages mode's Contents list (the canvas gliding to it), or dragged to a new place there.",
  { types: ['PageContentsJump', 'PageContentsReorder'], rising: 'neutral' },
);

// The view rests on a page (docs/specs/007-editor/pages-mode.md "Getting around the pages"): a
// short pan or a flick from a page seen whole turning to its neighbour.
export const PAGE_SWIPES = chart(
  'UI',
  'Used',
  'Page Swipes',
  'A short pan or flick in Pages mode that turned the view to the next or previous page.',
  { types: ['PageSwipe'], rising: 'neutral' },
);

// Building pages: a layout placed, a page duplicated or moved.
export const PAGE_BUILDING = chart(
  'Tab',
  'Changed',
  'Pages Built',
  'A layout put onto a page, a page duplicated, moved or split, or a board put onto a page.',
  {
    types: [
      'PageLayout',
      'PageLayoutSurprise',
      'PageDuplicated',
      'PageMoved',
      'PagesLaidOut',
      'PageFitToContent',
    ],
  },
);

// An empty infographic page's in-page layout card hidden (docs/specs/007-editor/pages-mode.md
// "Layouts"): set beside Page Layout to see whether the card helps or gets in the way.
export const EMPTY_PAGE_LAYOUTS_HIDDEN = chart(
  'UI',
  'Closed',
  'Empty Page Layouts Hidden',
  'Someone hid the Start From a Layout card an empty page shows inside itself, or chose Start From Scratch on it.',
  { types: ['EmptyPageLayouts', 'EmptyPageLayoutsBlank'] },
);

// Pages (docs/specs/007-editor/pages-mode.md): pages made and set up, logos and wireframes.
export const PAGE_WORK: MetricStack = {
  stack: true,
  title: 'Pages',
  blurb:
    "Pages added and set up, logo and wireframe tools, and the drawing dock's pens, erasers, backgrounds and recognition.",
  members: [
    PAGE_ORIENTATION,
    PAGES,
    PAGE_SETUP,
    PAGE_BUILDING,
    PAGE_CONTENTS_JUMPS,
    PAGE_SWIPES,
    LOGO_TOOLS,
    LOGO_MIRROR_TWINS,
    LOGO_SWITCHES,
    LOGO_MIRROR_SETTINGS,
    WIREFRAME_DEVICES_CHOSEN,
    WIREFRAME_SYSTEM_BARS,
    PHOTO_PAGES,
    PHOTO_TOOLS,
    MODEL_EDITS,
    MODEL_PASTED,
    PHOTO_EDITS,
    PHOTO_VIEW,
    EMPTY_PAGE_LAYOUTS_HIDDEN,
    WHITEBOARD_SETTINGS,
    WHITEBOARD_RECOGNITION,
  ],
  headline: PAGES,
};

// ---- Editing tab -------------------------------------------------------------
// Tools that organise the work rather than draw it. Tab folders (docs/specs/006-design/tab-folders.md) are
// typed rather than bare because the bare Tab/Folder events belong to
// different subjects: see the type note in docs/specs/017-telemetry/telemetry.md's Folder entry.

export const NOTES_ADDED: Metric = {
  category: 'Note',
  action: 'Added',
  type: null,
  title: 'Notes Added',
  blurb: "An element's note went from empty to written.",
};

export const NOTES_OPENED: Metric = {
  category: 'Note',
  action: 'Opened',
  type: null,
  title: 'Notes Opened',
  blurb: 'The note popover was opened, to read as well as to write.',
};

export const ACTIONS_ASSIGNED: Metric = {
  category: 'Action',
  action: 'Created',
  allTypes: true,
  title: 'Actions Assigned',
  blurb: 'Work on an element assigned to a teammate, with or without the email notification.',
};

export const ACTIONS_EMAILED: Metric = {
  category: 'Action',
  action: 'Created',
  type: 'EmailOn',
  title: 'Actions Emailed',
  blurb:
    'Actions assigned with the notify-by-email box ticked. Part of Actions Assigned. Counts the box, not a sent email: sends are Action Notifications in the Emails Sent stack on the Dashboard.',
};

export const ACTIONS_COMPLETED: Metric = {
  category: 'Action',
  action: 'Resolved',
  // Won't Do closes an action without it being done: its own card, below.
  typeIn: (type) => type !== 'WontDo',
  title: 'Actions Completed',
  blurb: 'Read against actions assigned: the follow-through rate on the feature.',
};

export const ACTIONS_WONT_DO: Metric = {
  category: 'Action',
  action: 'Resolved',
  type: 'WontDo',
  title: 'Actions Closed as Won’t Do',
  blurb:
    'Actions someone decided against: closed without being done, from the canvas or the Actions board.',
};

export const FOLDERS_CREATED: Metric = {
  category: 'Folder',
  action: 'Created',
  typeIn: (type) => type !== 'Tab',
  title: 'Folders Created',
  blurb: 'Folders of designs, in your own Explorer or a team library.',
};

export const FOLDERS_RE_PARENTED: Metric = {
  category: 'Folder',
  action: 'Moved',
  allTypes: true,
  title: 'Folders Re-parented',
  blurb: 'A folder nested under another, or promoted back to the root.',
};

export const FOLDERS_DELETED = chart(
  'Folder',
  'Deleted',
  'Folders Deleted',
  'A folder removed, in your Explorer or a team library.',
  { rising: 'neutral' },
);

// Default folders (docs/specs/013-workspace/default-folders.md "Telemetry"): by what the default is for, a kind of
// design or one template (Kind, Template).
export const DEFAULT_FOLDERS_SET = chart(
  'Folder',
  'Changed',
  'Default Folders Set',
  'A folder chosen as where new designs of one kind or template land: from a folder menu or Settings.',
  { rising: 'good' },
);

export const DEFAULT_FOLDERS_CLEARED = chart(
  'Folder',
  'Cleared',
  'Default Folders Cleared',
  'A default folder cleared, so new designs of that kind land in My Work again.',
  { rising: 'neutral' },
);

export const TAB_FOLDERS_CREATED: Metric = {
  category: 'Folder',
  action: 'Created',
  type: 'Tab',
  title: 'Tab Folders Created',
  blurb: 'A collapsible folder of tab pills created inside one design.',
};

export const TABS_FILED: Metric = {
  category: 'Tab',
  action: 'Moved',
  type: 'Folder',
  title: 'Tabs Filed',
  blurb:
    'A tab filed into a tab folder, by the ellipsis menu or by a drag (both report identically).',
};

export const DESIGNS_FILED: Metric = {
  category: 'Document',
  action: 'Moved',
  // The Offline Mode conversions are Document·Moved too, charted in their own
  // stack (Taken Offline, Saved to Cloud).
  typeIn: (type) => type !== 'TakenOffline' && type !== 'SavedToCloud',
  title: 'Designs Filed',
  blurb: 'A design moved into a folder, or back to the top level.',
};

export const NOTES: MetricStack = {
  stack: true,
  title: 'Notes',
  blurb: 'Notes written on elements, and opened to read or edit.',
  members: [NOTES_ADDED, NOTES_OPENED, NOTES_DELETED, NOTES_EDITED, NOTE_FORMATTING],
  headline: NOTES_ADDED,
};

export const ASSIGNED_ACTIONS: MetricStack = {
  stack: true,
  title: 'Assigned Actions',
  blurb: 'Work on an element assigned to a teammate, emailed about, and completed.',
  members: [
    ACTIONS_ASSIGNED,
    ACTIONS_EMAILED,
    ACTIONS_COMPLETED,
    ACTIONS_WONT_DO,
    ACTIONS_EDITED,
    ACTIONS_OPENED,
    ACTIONS_DELETED,
    ACTIONS_REOPENED,
    ACTIONS_MOVED_TO_TEAM,
  ],
  headline: ACTIONS_ASSIGNED,
};

// The Explorer sidebar and the editor's Explorer panel (docs/specs/013-workspace/explorer-structure.md):
// UI·Selected·Sidebar.<Row> / ExplorerPanel.<Row>, one per row activated, by kind (never a name).
export const EXPLORER_SIDEBAR_PICKS = chart(
  'UI',
  'Selected',
  'Explorer Sidebar Picks',
  "A row picked in the Explorer sidebar or the editor's Explorer panel: Home, Inbox, Timeline, a space or folder, Offline, the Library pages, or Trash. Picks of the Activity row, the Inbox's old name, still count here as history.",
  {
    typeIn: (type) =>
      (type ?? '').startsWith('Sidebar.') || (type ?? '').startsWith('ExplorerPanel.'),
    rising: 'neutral',
  },
);

// The Explorer's filters (docs/specs/013-workspace/explorer-filters.md "Telemetry"):
// Explorer·Selected·<Facet>, one per filter that gained a value, by kind (never what was picked).
export const EXPLORER_FILTERS_PICKED = chart(
  'Explorer',
  'Selected',
  'Explorer Filters Used',
  'A filter reached for in the Explorer, by kind: words, Opens in, Kind, Template, Made by AI, Edited, People or Space, from a chip, a suggestion or a typed token.',
  { rising: 'good' },
);

export const ORGANISATION: MetricStack = {
  stack: true,
  title: 'Organisation',
  blurb:
    'Folders made and nested, tab folders, tabs and designs filed, tags, default folders, layers named from their labels, the Explorer sidebar and its filters.',
  members: [
    FOLDERS_CREATED,
    FOLDERS_RE_PARENTED,
    FOLDERS_DELETED,
    DEFAULT_FOLDERS_SET,
    DEFAULT_FOLDERS_CLEARED,
    TAB_FOLDERS_CREATED,
    TABS_FILED,
    DESIGNS_FILED,
    FOLDERS_RENAMED,
    LAYERS_NAMED,
    TABS_UNFILED,
    EXPLORER_SIDEBAR_PICKS,
    EXPLORER_FILTERS_PICKED,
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
      type === 'ToolbarSearchOtherModes',
  },
);

export const TOOLBAR_CATEGORY = chart(
  'UI',
  'Changed',
  'Toolbar Category',
  'The Toolbar layout switched to another category.',
  { types: ['ToolbarCategory'] },
);

// Tab Style's Element Colours row (docs/specs/011-theme/canvas-and-theme-dialog.md): whether a look or theme pick
// recolours the design's elements or leaves them as they are.
export const TAB_STYLE_ELEMENT_COLOURS = chart(
  'UI',
  'Changed',
  'Tab Style Element Colours',
  "Tab Style's Element Colours row switched between following the theme and keeping a design's colours as they are.",
  { types: ['TabStyleElementColours'] },
);

export const PALETTE_USE: MetricStack = {
  stack: true,
  title: 'Palette Use',
  blurb: 'How the palette gets used beyond adding elements: searches, groups, and the toolbar.',
  members: [PALETTE_SEARCHES, PALETTE_GROUPS_OPENED, TOOLBAR_CATEGORY],
  seeAlso: { tab: 'palette', label: 'See Each Element on the Palette Tab' },
};

// The canvas selection modes, one chart per mode, and the options set inside
// them (Canvas Modes tab has the rankings).
const MODE_TITLES: Record<string, string> = {
  Laser: 'Laser',
  Spotlight: 'Spotlight',
  Eraser: 'Eraser',
  FormatPainter: 'Format Painter',
};

export const MODE_METRICS: readonly Metric[] = SELECTION_MODES.map((mode) =>
  chart(
    'Canvas',
    'Used',
    MODE_TITLES[mode] ?? mode,
    `The ${(MODE_TITLES[mode] ?? mode).toLowerCase()} mode switched on from the palette.`,
    { types: [mode] },
  ),
);

// Prototype mode (livedesign/docs/specs/007-editor/wireframe-pages.md "Prototype mode"): a wireframe tab played from
// the header's Prototype or a prototype link.
export const PROTOTYPES_PLAYED = chart(
  'Canvas',
  'Used',
  'Prototypes Played',
  'A wireframe tab played in Prototype mode, from the header or a prototype link.',
  { types: ['Prototype'] },
);

export const CANVAS_MODES: MetricStack = {
  stack: true,
  title: 'Canvas Modes',
  blurb:
    'Ways of working on the canvas picked from the palette (and Prototype, from the header), and the options set inside them.',
  members: [...MODE_METRICS, PROTOTYPES_PLAYED, MODE_OPTIONS],
  // Modes switched into; tweaking an option inside one is not another use.
  headline: [...MODE_METRICS, PROTOTYPES_PLAYED],
  seeAlso: { tab: 'modes', label: 'See Each Mode on the Modes Tab' },
};

// Editor chrome: layout and navigation.
export const CANVAS_ZOOMS = chart(
  'Canvas',
  'Zoomed',
  'Canvas Zooms',
  'Zoomed in or out, to fit, to a preset, or on a double-tapped spot.',
);

export const ZEN_MODE = chart('UI', 'Toggled', 'Zen Mode', 'Zen mode switched on or off.', {
  types: ['ZenModeOn', 'ZenModeOff'],
  rising: 'neutral',
});

export const LANDSCAPE_BARS = chart(
  'UI',
  'Toggled',
  'Landscape Bars',
  'The header and tabs shown or folded from the handle on a phone held sideways.',
  { types: ['LandscapeBarsOn', 'LandscapeBarsOff'], rising: 'neutral' },
);

export const PANELS_DOCKED = chart(
  'UI',
  'Moved',
  'Panels Docked',
  'A panel dragged into a corner dock, or out of one.',
  { types: ['PanelDock'], rising: 'neutral' },
);

export const EXPLORER_VIEW = chart(
  'UI',
  'Toggled',
  'Explorer View',
  'The Explorer switched between cards and a list.',
  { typeIn: (type) => (type ?? '').startsWith('ExplorerView'), rising: 'neutral' },
);

// The Flow view on a wireframe tab (livedesign/docs/specs/007-editor/wireframe-pages.md "Flow view"): the prototype's
// arrows drawn on the canvas, turned on or off.
export const FLOW_VIEW = chart(
  'UI',
  'Toggled',
  'Flow View',
  'The Flow view, arrows from linked elements to their screens on a wireframe tab, turned on or off.',
  { types: ['FlowViewOn', 'FlowViewOff'], rising: 'neutral' },
);

export const EDITOR_CHROME: MetricStack = {
  stack: true,
  title: 'Editor Chrome',
  blurb:
    'Getting around and arranging the workspace: zoom, zen mode, the bars on a phone held sideways, panel layout, the Explorer view, the Flow view.',
  members: [CANVAS_ZOOMS, ZEN_MODE, LANDSCAPE_BARS, PANELS_DOCKED, EXPLORER_VIEW, FLOW_VIEW],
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

// Ask AI in the footer's Tools (liveworkspace/docs/specs/020-ask/ask.md): questions asked of the open design, and an
// answer's sources looked at. Never a question, an answer or which AI.
export const ASK_AI_QUESTIONS = chart(
  'UI',
  'Used',
  'Ask AI Questions',
  'A question asked of the open design in Ask AI, in Tools.',
  { types: ['AskAi'] },
);

export const ASK_AI_SOURCES_OPENED = opened(
  'Ask AI Sources Opened',
  'An answer’s Sources opened in Ask AI, or one of them followed to its place in the design.',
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

// Model AI on a model tab (docs/specs/032-model/model-ai.md "Telemetry"): the panel opened, a turn sent, each ask
// of the AI, and a turn's change undone. A change made counts with the 3D Model Edits. Never an instruction, a reply
// or which AI.
export const MODEL_AI_OPENED = opened(
  'Model AI Opened',
  'The Ask AI panel opened from a 3D model tab’s bottom-right corner.',
  (t) => t === 'ModelAi',
);

// On a phone, the Part panel opened from a model page's Appearance (docs/specs/032-model/model-pages.md "The 3D tools").
export const MODEL_PART_SHEET_OPENED = opened(
  'Model Part Sheet Opened',
  'The Part panel opened on a phone from a 3D model page’s Appearance.',
  (t) => t === 'ModelPartSheet',
);

export const MODEL_AI_TURNS = chart(
  'UI',
  'Used',
  'Model AI Turns',
  'A question or instruction sent to Ask AI on a 3D model tab.',
  { types: ['ModelAi'] },
);

export const MODEL_AI_ASKS = chart(
  'UI',
  'Ran',
  'Model AI Asks',
  'The AI asked for a turn on a 3D model tab: once, or twice when its first answer could not be read.',
  { types: ['ModelAi'] },
);

export const MODEL_AI_UNDONE = chart(
  'UI',
  'Undone',
  'Model AI Changes Undone',
  'A change Ask AI made to a 3D model taken back with the Undo under its turn.',
  { types: ['ModelAi'], rising: 'neutral' },
);

export const SETTINGS_CATEGORIES_VISITED = opened(
  'Settings Categories Visited',
  'A category picked inside the open Settings dialog: Appearance, Editor, Account and the rest.',
  isSettingsCategory,
);

export const SHARE_OPENED = opened(
  'Share Opened',
  'The Share dialog or the collaborators list opened.',
  (t) => t === 'Share' || t === 'Collaborators',
);

export const PICKERS_OPENED = opened(
  'Theme & Canvas Pickers',
  'The theme picker or the canvas style panel opened.',
  (t) => t === 'ThemePicker' || t === 'CanvasStyle',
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

// The Pages tour's offer (docs/specs/007-editor/pages-tour.md); charted in its funnel on the Visitors tab.
export const PAGES_TOUR_OFFERED = opened(
  'Pages Tour Offered',
  'The Pages tour offered, the first time someone works in Pages mode. Since 25 October 2026, the Start Tour button in the footer showing it.',
  (t) => t === 'PagesTourOffer',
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
  'An open editor heard the server serves a newer design format, and offered a reload.',
  (t) => t === 'NewVersionPrompt',
);

export const ACTION_SIGN_IN_NUDGE = opened(
  'Assign Action Nudge',
  'A guest opened Assign Action and was asked to sign in, since actions need an account.',
  (t) => t === 'ActionSignInNudge',
);

// The move prompt after signing in (docs/specs/014-identity/auth-and-guest-access.md "Moving designs kept Offline
// after signing in"); charted with Offline Mode on the Dashboard.
export const LOCAL_MOVE_OFFERED = opened(
  'Move Prompt Shown',
  'Someone signed in with designs kept only in this browser and was offered to move them to the account.',
  (t) => t === 'LocalMovePrompt',
);

OPENED_HOMES.push(PALETTE_GROUPS_OPENED.typeIn!);

// Send to Plan's picker and chips have their own stack (_shared/send-to-plan-metrics.ts).
// Start a Call Here has its own stack too (_shared/item-call-metrics.ts).
OPENED_HOMES.push((t) => t === 'SendToPlan' || t === 'SentCard' || t === 'SendToDiagram');
// Send to Knowledge Base's code is shared too (_shared/send-to-knowledge-metrics.ts).
OPENED_HOMES.push((t) => t === 'SendToKnowledge');
OPENED_HOMES.push((t) => t === 'ItemCall' || t === 'Meetings' || t === 'MeetingSummary');

export const OTHER_OPENED = chart(
  'UI',
  'Opened',
  'Other Panels Opened',
  'Any other dialog or panel opened.',
  { typeIn: (t) => !OPENED_HOMES.some((home) => home(t)) },
);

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
    MODEL_AI_OPENED,
    MODEL_PART_SHEET_OPENED,
    MODEL_AI_TURNS,
    MODEL_AI_ASKS,
    MODEL_AI_UNDONE,
    SETTINGS_CATEGORIES_VISITED,
    SHARE_OPENED,
    PICKERS_OPENED,
    HELP_FROM_EDITOR,
    SHORTCUTS_OPENED,
    OTHER_OPENED,
  ],
  seeAlso: { tab: 'editing', label: 'See Each Dialog on the Editing Tab' },
};

// Look and feel (Look & Feel tab has the rankings).
export const TEMPLATES_USED = chart(
  'Template',
  'Used',
  'Templates Used',
  'A template picked to start a design or seed a tab.',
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

// The quick style panel's own palette (docs/specs/008-canvas/quick-style-panel.md): a swatch replaced with
// a colour of your own, or put back to the theme's.
export const CUSTOM_SWATCHES = chart(
  'UI',
  'Changed',
  'Custom Swatches',
  'A quick style panel swatch replaced with a colour of your own, or put back to the theme colour.',
  { types: ['QuickSwatchCustom', 'QuickSwatchReset'], rising: 'neutral' },
);

// The Highlighter's next-stroke settings (docs/specs/008-canvas/highlighter.md "Settings"), chosen in
// the quick style panel while its tile is armed. Restyling a drawn highlight is an Element change.
export const HIGHLIGHTER_SETTINGS = chart(
  'UI',
  'Changed',
  'Highlighter Settings',
  "The Highlighter's colour or width changed for the next stroke, in the quick style panel.",
  { types: ['HighlighterColour', 'HighlighterWidth'], rising: 'neutral' },
);

// The Tab Style popover's Finish filter beside its Looks carousel (docs/specs/011-theme/
// canvas-and-theme-dialog.md).
export const LOOKS_FILTERED = chart(
  'UI',
  'Changed',
  'Looks Filtered',
  "The Tab Style popover's Looks narrowed to one finish with its Finish filter, or switched to the seasonal looks with its Seasonal toggle.",
  { types: ['LooksFinishFilter', 'LooksSeasonal'], rising: 'neutral' },
);

// A template's example content cleared or kept (docs/specs/006-design/template-examples.md, Work Tracker 1181):
// how often people start a template fresh rather than over its examples.
export const TEMPLATE_EXAMPLES = chart(
  'Template',
  'Changed',
  'Template Examples',
  "A template's example content cleared (Clear Example Content) or kept as the person's own (Keep It).",
  { types: ['ExampleCleared', 'ExampleKept'], rising: 'neutral' },
);

export const LOOK_AND_FEEL: MetricStack = {
  stack: true,
  title: 'Look & Feel',
  blurb:
    'The visual presets people reach for: templates, themes and canvas styles. Headed by themes and canvas styles picked: a template also applies its theme, so adding templates would count that pick twice.',
  members: [
    TEMPLATES_USED,
    TEMPLATE_EXAMPLES,
    THEMES_CHOSEN,
    CANVAS_STYLES_PICKED,
    CANVAS_CONTROLS_TWEAKED,
    CUSTOM_SWATCHES,
    LOOKS_FILTERED,
    TAB_STYLE_ELEMENT_COLOURS,
    HIGHLIGHTER_SETTINGS,
  ],
  headline: [THEMES_CHOSEN, CANVAS_STYLES_PICKED],
  seeAlso: { tab: 'lookfeel', label: 'See Each Preset on the Look & Feel Tab' },
};
