// Events of features that no longer exist (docs/specs/017-telemetry/telemetry.md "Retired features").
// The stored rows stay in D1 until retention ages them out, but the dashboard
// treats the feature as gone: these events are dropped from the summary the
// moment it arrives, so no chart, stack, ranking or total ever renders them.
// Their explanation sentences stay in event-explanations.ts, except for the features livehuddle inherited from
// livediagram and never had as its own (Work Tracker #586): nothing renders a retired event, so theirs went.

import { isRetiredExplorerEvent } from '../_shared/retired-explorer';
import { isRetiredSignInBannerEvent } from '../_shared/retired-sign-in-banner';

// The editor's Activity panel (removed 2026-10-03, docs/specs/012-collaboration/README.md "Removed: the
// Activity panel"): its per-entry revert, the panel opening, its Settings
// rows, and its help articles. The Undo and Redo articles kept their slugs
// when they moved to Canvas, so their series carry on and are not listed.
const ACTIVITY_PANEL_HELP_IDS = new Set([
  'activity-panel',
  'what-it-is',
  'how-it-works',
  'reverting-changes',
]);
const ACTIVITY_PANEL_UI_TYPES = new Set([
  'Activity',
  'SettingsActivity',
  'ActivityPanelOn',
  'ActivityPanelOff',
  'ActivityRevertPreviewOn',
  'ActivityRevertPreviewOff',
]);

// The palette's Favourites (removed 2026-10-03, docs/specs/010-palette/palette-favourites.md): its
// curation (add, remove, reorder or reset, the Edit / Reorder modes), its cross-category search,
// and its help article (now Popular's, at a new address).
const PALETTE_FAVOURITES_UI = new Set([
  'Added|PaletteFavourite',
  'Removed|PaletteFavourite',
  'Changed|PaletteFavourite',
  'Toggled|PaletteFavouritesEdit',
  'Searched|PaletteSearch',
]);
const PALETTE_FAVOURITES_HELP_ID = 'favourites';

// Settings › Experimental (removed 2026-10-06, docs/specs/007-editor/editor-modes.md "Every mode,
// always offered"): the category opening and its Pages Mode and Plan Mode switches. Every mode
// is always offered now; the modes themselves, and their own events, carry on.
const EXPERIMENTAL_SETTINGS_UI = new Set([
  'Opened|SettingsExperimental',
  'Toggled|PagesModeOn',
  'Toggled|PagesModeOff',
  'Toggled|PlanModeOn',
  'Toggled|PlanModeOff',
]);

// The New Document wizard's Location step and the editor's Quick Start (removed 2026-10-16,
// docs/specs/007-editor/new-document-route.md "One-step wizard"): "Always save new documents in <place> and skip this
// step" and Settings' Turn Off, the Quick Start shelf's expand toggle and its mode filter. Templates are picked on each
// mode's start now, whose search reaches the other modes (UI·Used·StartOtherMode).
const LOCATION_STEP_AND_QUICK_START_UI = new Set([
  'Toggled|SkipLocationStepOn',
  'Toggled|SkipLocationStepOff',
  'Toggled|TemplateShelfExpanded',
  'Toggled|TemplateShelfCollapsed',
  'Toggled|TemplateModeAll',
  'Toggled|TemplateModeDiagram',
  'Toggled|TemplateModeDraw',
  'Toggled|TemplateModeWorkshop',
  'Toggled|TemplateModePages',
  'Toggled|TemplateModePlan',
]);

// Pages mode (removed 2026-10-22; its pages, articles, slide pages, infographics, logos and wireframes moved to
// livedocuments.app): switching a tab to Pages or opening it there, every page and article change, a logo page's
// tools and guides, a wireframe page's device, Contents, the Pages tour and each page kind's Show Me tour, the Tab Window (a live view of a tab on a slide or page) and its tour, the
// agents' page tools, the Pages help articles, a logo page's wordmark controls (tracking, weight, case, arc) and Tidy
// Up, a page's title-bar buttons, a page added to a deck as a slide, the agents' Pages view, and the Pages export
// formats (every page as PNG, SVG, PDF or GIF, the animated GIF and the logo kit). The Slide Deck, which presents a
// canvas, carries on. A form's cover took the animated background over until Plan mode left too, so those two
// Tab·Changed tokens are retired with it.
const PAGES_MODE_EDITOR_TYPES = new Set(['ModePages', 'LeavePagesConfirmed']);
const PAGES_MODE_TAB_TYPE =
  /^(OpensInPages|Page[A-Z]|Pages[A-Z]|Articles?[A-Z]|SlidePage|LogoPage|Wireframe[A-Z])/;
const PAGES_MODE_ELEMENT_TYPE =
  /^(Article[A-Z]|TabWindow|MirrorCopy$|MirrorTwin$|Shapes(United|Subtracted|Intersected|Excluded)$|Text(Tracking|Weight|Case|Arc)$|StrokesTidiedUp$)/;
const PAGES_MODE_UI_TYPE =
  /^(Logo[A-Z]|Wireframe[A-Z]|TabWindow|PagesTour|SlidesTour|SlideTour|InfographicTour|ArticleTour|Contents(Placement|Side)|EmptyPage|PageContents|PageSwipe|PageSlide$|AllPageSlides$|Page(ArticleStyle|ArticleText|Background|Layouts|Notes)Button$)/;
const PAGES_MODE_EXPORT_TYPE = /^(LogoKit|GIF|Pages(PNG|SVG|PDF|GIF)(Pages)?)$/;
// The agents' page tools: the MCP's change_pages and write_article, and the CLI's page and article verbs.
const PAGES_MODE_AGENT_TYPES = new Set([
  'Mcp|ChangePages',
  'Mcp|WriteArticle',
  'Cli|PageLs',
  'Cli|PageSet',
  'Cli|ArticleGet',
  'Cli|ArticleSet',
]);
const PAGES_MODE_HELP_IDS = new Set([
  'pages-mode',
  'infographic-layouts',
  'logo-pages',
  'wireframe-pages',
  'articles',
  'pages-tour',
  'exporting-pages',
  'slide-pages',
  'tab-windows',
]);

function isPagesModeEvent(category: string, action: string, type: string | null): boolean {
  const t = type ?? '';
  if (category === 'Editor') return PAGES_MODE_EDITOR_TYPES.has(t);
  if (category === 'Tab') return PAGES_MODE_TAB_TYPE.test(t);
  if (category === 'Element') return PAGES_MODE_ELEMENT_TYPE.test(t);
  if (category === 'Document') return action === 'Exported' && PAGES_MODE_EXPORT_TYPE.test(t);
  if (category === 'Agent') return action === 'Viewed' && t === 'Pages';
  if (category === 'Help') return PAGES_MODE_HELP_IDS.has(t);
  if (category === 'Mcp' || category === 'Cli')
    return PAGES_MODE_AGENT_TYPES.has(`${category}|${t}`);
  if (category === 'UI') {
    if (action === 'Opened' && PAGES_MODE_HELP_IDS.has(t)) return true;
    return PAGES_MODE_UI_TYPE.test(t);
  }
  return false;
}

// Plan mode (removed 2026-10-23; its boards, cards, Sheets, dashboards and forms moved to liveplanner.app): every
// Plan, Sheet, Form and Item event, switching a tab to Plan or opening it there, a card or a board added to a deck as
// a slide, a card opened from the Inbox, the Plan and Forms tours and their Settings rows, the form-response email
// switch, the agents' item, board, card-type, sheet and form tools, and the Plan help articles.
const PLAN_MODE_CATEGORIES = new Set(['Plan', 'Sheet', 'Form', 'Item']);
const PLAN_MODE_EDITOR_TYPES = new Set(['ModePlan']);
const PLAN_MODE_TAB_TYPES = new Set(['OpensInPlan']);
const PLAN_MODE_UI_TYPE =
  /^(PlanTour|FormTour|BoardsTour|SheetsTour|DashboardsTour|ItemSlide$|BoardSlide$|NotifyFormResponses)/;
const PLAN_MODE_AGENT_TYPE =
  /^(Mcp\|(ListItems|ChangeItems|AddBoard|ChangeBoard|ChangeCardTypes|ListSheets|ReadSheet|ChangeSheet|AddSheet|ReadForm|AddForm|ChangeForm|ShareForm|TryForm)|Cli\|(Item|Board|Sheet|Form|Type)[A-Z]\w*)$/;
const PLAN_MODE_HELP_IDS = new Set([
  'plan-mode',
  'items',
  'boards',
  'cards',
  'card-types',
  'plan-tour',
  'forms',
  'dashboards',
  'sheets',
  'sheet-functions',
  'visualisations',
  'plan-sheets-images',
]);

function isPlanModeEvent(category: string, action: string, type: string | null): boolean {
  const t = type ?? '';
  if (PLAN_MODE_CATEGORIES.has(category)) return true;
  if (category === 'Editor') return PLAN_MODE_EDITOR_TYPES.has(t);
  if (category === 'Tab') return PLAN_MODE_TAB_TYPES.has(t);
  if (category === 'Action') return action === 'Linked' && t === 'Board';
  if (category === 'Help') return PLAN_MODE_HELP_IDS.has(t);
  if (category === 'Mcp' || category === 'Cli')
    return PLAN_MODE_AGENT_TYPE.test(`${category}|${t}`);
  if (category === 'UI') {
    if (action === 'Opened' && PLAN_MODE_HELP_IDS.has(t)) return true;
    return PLAN_MODE_UI_TYPE.test(t);
  }
  return false;
}

// The in-editor AI assistant (removed 2026-10-23, docs/specs/021-event-storming/note-reader.md): its Ask and Clean
// requests, its Settings switches (the assistant and its suggested prompts), the AI Tools Settings category, and its
// help article. The sticky-note photo import still sends AI·Used under its Photo* types, and carries on.
const AI_ASSISTANT_USED_TYPES = new Set(['Ask', 'Clean']);
const AI_ASSISTANT_HELP_ID = 'ai-tools';

function isAiAssistantEvent(category: string, action: string, type: string | null): boolean {
  const t = type ?? '';
  if (category === 'AI') return action === 'Toggled' || AI_ASSISTANT_USED_TYPES.has(t);
  if (category === 'Help') return t === AI_ASSISTANT_HELP_ID;
  if (category === 'UI' && action === 'Opened')
    return t === 'SettingsAi' || t === AI_ASSISTANT_HELP_ID;
  return false;
}

// Tags (removed 2026-10-23, docs/specs/013-workspace/tags.md): coloured labels people put on their documents. A tag
// made, put on or taken off, renamed, recoloured or deleted, the sidebar's and the Explorer panel's Tags rows, and
// the Tags help article. Card tags on a canvas card are a different feature (Element·Changed·TagColour), and carry on.
const TAG_EXPLORER_TYPES = new Set(['Tag', 'TagColour']);
const TAG_SIDEBAR_TYPES = new Set([
  'Sidebar.Tags',
  'Sidebar.Tag',
  'ExplorerPanel.Tags',
  'ExplorerPanel.Tag',
]);
const TAGS_HELP_ID = 'tags';

function isTagsEvent(category: string, action: string, type: string | null): boolean {
  const t = type ?? '';
  if (category === 'Explorer') return TAG_EXPLORER_TYPES.has(t);
  if (category === 'Help') return t === TAGS_HELP_ID;
  if (category === 'UI') {
    if (action === 'Selected') return TAG_SIDEBAR_TYPES.has(t);
    return action === 'Opened' && t === TAGS_HELP_ID;
  }
  return false;
}

// The Google Drive mirror livehuddle forked from livediagram (removed 2026-10-25,
// liveworkspace/docs/specs/005-drive/drive.md "Coming from livediagram's mirror"): every Drive event. Google Drive sync is liveworkspace's now, for every app, and sends none of these.
const DRIVE_MIRROR_CATEGORY = 'Drive';

// livehuddle's MCP server and CLI (dropped with Work Tracker #562, #563): every Mcp and Cli event, so the calls and
// commands already stored stay out of every chart.
const AGENT_DOOR_CATEGORIES = new Set(['Mcp', 'Cli']);

// The tokens a CLI or an AI tool signed in with (Work Tracker #586): accounts counts one under the app its owner
// signed up through, and livehuddle has neither door now, so its AI Tools Connected and CLI Sign-ins charts went.
const AGENT_DOOR_TOKEN_TYPES = new Set(['Cli', 'MCP']);

// Diagram, Workshop and Draw modes' tours (removed with those modes, Work Tracker #329, #514; retired here by #586):
// the Diagram tour (the welcome tour until October 2026: `Tour`, its offer, steps, ends and Settings switch), and
// every `WorkshopTour*` and `DrawTour*` event, Show me Workshop on the old welcome tour's last card among them.
const MODE_TOUR_TYPES = new Set([
  'Tour',
  'TourOffer',
  'TourCompleted',
  'TourSkipped',
  'TourSeenOn',
  'TourSeenOff',
]);
const MODE_TOUR_PREFIX = /^(TourStep|WorkshopTour|DrawTour)/;

// The Show Me tours of surfaces livehuddle does not have: Plan's card types and dashboards, the sticky-note photo
// review and a Sankey's Flows dialog (Work Tracker #586). The Share and Tab Style tours carry on.
const GONE_SHOW_ME_PREFIX = /^(CardTypeTour|DashboardTour|PhotoReviewTour|SankeyFlowsTour)/;

// A tab set to open in Diagram or Draw mode for everyone (the modes left with Work Tracker #329, #514).
const MODE_OPENS_IN_TYPES = new Set(['OpensInDiagram', 'OpensInDraw']);

// The Laser pointer and Spotlight (removed in livehuddle's meeting-place pass, PR #1323): switching either on and
// their panels' options.
const POINTER_TOOL_TYPES = new Set(['Laser', 'Spotlight']);
const POINTER_TOOL_OPTION = /^(Laser|Spotlight)[A-Z]/;

// The Eraser (left as a mode with the Selection Mode picker, owner 2026-11-06; livehuddle/docs/specs/
// 002-project-scope/not-in-livehuddle.md "Hand, Eraser and Format as modes"): picking it up, its panel's options, what
// it deleted, and the whiteboard eraser's stroke modes.
const ERASER_OPTION = /^Eraser[A-Z]/;

function isEraserEvent(category: string, action: string, type: string | null): boolean {
  const t = type ?? '';
  if (category === 'Canvas') return action === 'Used' && t === 'Eraser';
  if (category === 'Element') return action === 'Deleted' && t === 'Eraser';
  if (category === 'UI' || category === 'Draw')
    return action === 'Changed' && ERASER_OPTION.test(t);
  return false;
}

// The diagram, slide and workshop features livehuddle let go (docs/specs/002-project-scope/not-in-livehuddle.md), whose
// charts left the dashboard in the telemetry review of 2026-11-07 because nothing sends them any more: presenting and
// the Slide Deck, data models, the mind map's outline, the Session strip's Timer, Vote and Poll buttons, Zen mode,
// the canvas gestures of the diagram notes and lanes, and the Settings rows of the diagram editor (Quick-Add on
// Hover, Auto-Attach Arrows, the Layers panel's options, the whiteboard dock, the panel layout).
const LEFT_LIVEHUDDLE_UI = new Set([
  'Started|Presentation',
  'Closed|Presentation',
  'Moved|Slide',
  'Changed|SlideNotes',
  'Toggled|SlideShown',
  'Toggled|SlideHidden',
  'Opened|SlideDeck',
  'Opened|PresentationSettings',
  'Opened|MindOutline',
  'Opened|SessionTimer',
  'Opened|SessionVote',
  'Opened|SessionPoll',
  'Toggled|ZenModeOn',
  'Toggled|ZenModeOff',
  'Toggled|QuickAddHoverOn',
  'Toggled|QuickAddHoverOff',
  'Toggled|AutoRebindOn',
  'Toggled|AutoRebindOff',
  'Toggled|LayerPreviewOn',
  'Toggled|LayerPreviewOff',
  'Toggled|LayerCountOn',
  'Toggled|LayerCountOff',
  'Toggled|LayerHoverPreviewOn',
  'Toggled|LayerHoverPreviewOff',
]);
const LEFT_LIVEHUDDLE_UI_PREFIX =
  /^(Changed|Toggled)\|(Presentation-|WhiteboardDockPosition|PanelLayout)/;
const LEFT_LIVEHUDDLE_CANVAS_TYPES = new Set([
  'InsertBetween',
  'AddNextNote',
  'ChangeNoteKind',
  'LanesSettled',
]);
const LEFT_LIVEHUDDLE_ELEMENT = new Set([
  'Added|EntityField',
  'Changed|Entity',
  'Changed|Cardinality',
]);

function isLeftLivehuddleEvent(category: string, action: string, type: string | null): boolean {
  const key = `${action}|${type ?? ''}`;
  if (category === 'UI') return LEFT_LIVEHUDDLE_UI.has(key) || LEFT_LIVEHUDDLE_UI_PREFIX.test(key);
  if (category === 'Canvas')
    return action === 'Used' && LEFT_LIVEHUDDLE_CANVAS_TYPES.has(type ?? '');
  if (category === 'Element') return LEFT_LIVEHUDDLE_ELEMENT.has(key);
  return false;
}

// The Avatar tour (replaced 2026-11-08 by the Receptionist, livehuddle/docs/specs/008-canvas/receptionist.md): its
// offer, start, steps and ends. Its Settings switch carries on as the Receptionist's Welcome (the same preference).
const AVATAR_TOUR_UI = new Set([
  'Opened|AvatarTourOffer',
  'Closed|AvatarTourOffer',
  'Started|AvatarTour',
  'Ended|AvatarTourCompleted',
  'Ended|AvatarTourSkipped',
]);
const AVATAR_TOUR_STEP = /^AvatarTourStep/;

// Tab Locking (removed 2026-11-07, Work Tracker #625; livehuddle/docs/specs/002-project-scope/not-in-livehuddle.md
// "Element and Tab Locking"): a tab locked or unlocked. Element locking came back on 2026-11-28 and left again on
// 2026-11-30 ("Element locking, again"), so Element·Locked / Unlocked are retired too. The facilitator's own
// Facilitator·Changed·Unlocked is another feature, and carries on.
const LOCKING_CATEGORIES = new Set(['Element', 'Tab']);
const LOCKING_ACTIONS = new Set(['Locked', 'Unlocked']);

// The offer to move an offline document's retired parts (Pages, Plan, designs) to the other apps (removed
// 2026-11-08, livehuddle/docs/specs/006-document/offline-mode.md): livehuddle never held such parts. The offer shown,
// taken or put off, and a document whose parts moved.
const RETIRED_PARTS_OFFER_TYPE = 'RetiredPartsOffer';

// What livehuddle inherited from livediagram and never had as its own, per the above.
// Comments, assigned actions, links and notes, and the Explorer's Inbox (Work Tracker #714, livehuddle/docs/specs/
// 002-project-scope/not-in-livehuddle.md "Comments, actions, links and notes"): every Comment, Note, Action and Inbox
// (Activity) event, the Settings rows of the Collaborate Panel, the element indicators and the three emails about
// them, and the Assign Action dialog's sign-in nudge. Nothing in livehuddle sends any of them now.
const COLLAB_CATEGORIES = new Set(['Comment', 'Note', 'Action', 'Activity']);
const COLLAB_UI = new Set([
  'Toggled|CollaboratePanelOn',
  'Toggled|CollaboratePanelOff',
  'Toggled|NotifyCommentsOn',
  'Toggled|NotifyCommentsOff',
  'Toggled|NotifyActionAssignedOn',
  'Toggled|NotifyActionAssignedOff',
  'Toggled|NotifyMentionsOn',
  'Toggled|NotifyMentionsOff',
  'Opened|ActionSignInNudge',
]);
const COLLAB_UI_PREFIX = /^Changed\|ElementIndicators/;

function isCollabEvent(category: string, action: string, type: string | null): boolean {
  if (COLLAB_CATEGORIES.has(category)) return true;
  if (category !== 'UI') return false;
  const key = `${action}|${type ?? ''}`;
  return COLLAB_UI.has(key) || COLLAB_UI_PREFIX.test(key);
}

// Events livehuddle's code no longer sends (Work Tracker #602): the vocabulary still accepts them, and their
// explanation sentences are kept, but nothing in the editor, the api or the shared packages emits them, so each is
// retired by name here and the dashboard drops it. Most came with the fork from livediagram (Draw mode, the home
// page, tables, arrows, the importers, the element tours of the diagram kinds); the rest are leftovers of features
// livehuddle let go. event-explanation.test.ts holds the line: every exact explanation key is an event the scan finds
// being sent (computed-emitters.ts names each computed site's values) or one of these.

// Draw mode's pens, fills, backgrounds, cursors, recognition and shape search (the Draw mode left, and its mode switch with it).
const UNSENT_DRAW_MODE = new Set([
  'Canvas|Used|Highlighter',
  'Draw|Changed|BackgroundDots',
  'Draw|Changed|BackgroundGrid',
  'Draw|Changed|BackgroundPlain',
  'Draw|Changed|CursorCrosshair',
  'Draw|Changed|CursorDot',
  'Draw|Changed|FillColour',
  'Draw|Changed|FillMissed',
  'Draw|Changed|PenColour',
  'Draw|Changed|PenReset',
  'Draw|Changed|PenWidth',
  'Draw|Changed|ShapePinned',
  'Draw|Changed|ShapeUnpinned',
  'Draw|Changed|SnapColours',
  'Draw|Created|NewTab',
  'Draw|Created|Template',
  'Draw|Selected|Fill',
  'Draw|Selected|Main',
  'Draw|Selected|Path',
  'Draw|Selected|Second',
  'Draw|Selected|ShapeSearch',
  'Draw|Selected|Third',
  'Draw|Toggled|BreakShapeChip',
  'Draw|Toggled|BreakShapeKey',
  'Draw|Toggled|RecogniseOnceChip',
  'Draw|Toggled|RecogniseOnceKey',
  'Draw|Toggled|RecognitionOff',
  'Draw|Toggled|RecognitionOn',
  'Editor|Changed|ModeDiagram',
  'Editor|Changed|ModeDraw',
  'Editor|Changed|ModeWorkshop',
  'UI|Changed|HighlighterColour',
  'UI|Changed|HighlighterWidth',
]);

// The Timer and Stopwatch session tools, the Vote and the Poll (the pieces are livehuddle's now, and send Element events).
const UNSENT_SESSION_TOOLS = new Set([
  'Element|Removed|Vote',
  'Tab|Changed|TimerExtended',
  'Tab|Changed|TimerReset',
  'Tab|Cleared|Vote',
  'Tab|Ended|CountdownTimer',
  'Tab|Ended|Poll',
  'Tab|Ended|StopwatchTimer',
  'Tab|Ended|Vote',
  'Tab|Ended|VoteReview',
  'Tab|Started|CountdownTimer',
  'Tab|Started|Poll',
  'Tab|Started|PrivateVote',
  'Tab|Started|StopwatchTimer',
  'Tab|Started|Vote',
  'Tab|Toggled|TimerPaused',
  'Tab|Toggled|TimerResumed',
]);

// Table, arrow, mind map, entity and imported-board events (tables, arrows and the importers left).
const UNSENT_DIAGRAM_LEAVINGS = new Set([
  'Element|Created|RelatedEntity',
  'Element|Deleted|TableColumn',
  'Element|Deleted|TableRow',
  'Element|Imported|Excalidraw',
  'Element|Linked|ArrowPoint',
  'Element|Reordered|TableColumn',
  'Element|Reordered|TableRow',
  'Element|Selected|MindBranch',
  'Element|Toggled|TableHeaderColumn',
  'Element|Toggled|TableHeaderRow',
  'Element|Toggled|TableZebra',
  'Tab|Aligned|FlowchartDown',
  'Tab|Aligned|FlowchartRight',
  'Tab|Aligned|Mindmap',
  'Tab|Aligned|Tree',
  'Tab|Imported|Drawio',
  'Tab|Imported|Excalidraw',
  'Tab|Imported|ExcalidrawPng',
  'Tab|Imported|ExcalidrawSvg',
  'Tab|Imported|MicrosoftWhiteboard',
]);

// The home page's hero and Jump Back In rows, and the Welcome card (the home page went into the Explorer).
const UNSENT_HOME_PAGE = new Set([
  'Home|Selected|Hero.Documents',
  'Home|Selected|Hero.Inbox',
  'Home|Selected|Hero.NewDocument',
  'Home|Selected|JumpBackIn.MostUsed',
  'Home|Selected|JumpBackIn.Recent',
  'Home|Selected|JumpBackIn.SeeMore',
  'UI|Closed|NewDocument',
  'UI|Closed|SignInBanner',
  'UI|Selected|SignInBanner',
  'UI|Used|StartOtherMode',
]);

// Everything else livehuddle's code no longer sends: docks and panels, the Isometric view, the Activity row, team folders and invites, workbench sessions, the minimap's bare size and the other leftovers.
const UNSENT_OTHER_UNSENT = new Set([
  'AI|Used|PhotoNotes',
  'Agent|Viewed|Lint',
  'Canvas|Used|Dock',
  'Canvas|Used|DockAdd',
  'Canvas|Used|Isometric',
  'Canvas|Used|TimelineLanesOff',
  'Canvas|Used|TimelineLanesOn',
  'Canvas|Used|Undock',
  'Document|Duplicated|',
  'Document|Moved|',
  'Element|Grouped|',
  'Element|Ungrouped|',
  'Element|Used|ReactionPad',
  'Element|Used|Video',
  'Error|Warning|AiQuota.BrowserReader',
  'Explorer|Selected|Kind',
  'Folder|Deleted|Team',
  'Folder|Moved|Team',
  'Folder|Renamed|Team',
  'Session|Opened|Workbench',
  'Session|Opened|WorkbenchWorkspace',
  'Team|Removed|Rejected',
  'Token|Linked|Workbench',
  'Trash|Opened|Settings',
  'UI|Added|Slide',
  'UI|Copied|TeamInviteLink',
  'UI|Ended|TourDeclined',
  'UI|Removed|Slide',
  'UI|Searched|BehaviourSearch',
  'UI|Selected|Sidebar.TrashDropDocument',
  'UI|Selected|Sidebar.TrashDropFolder',
  'UI|Toggled|HiddenLayersExport',
  'UI|Toggled|IsometricExport',
  'UI|Toggled|MinimalPanelsOff',
  'UI|Toggled|MinimalPanelsOn',
]);

// The element tours of the diagram kinds (the Boundary, Chart, Chevrons, Cycle, Diagram Key, Entity, Flowchart,
// Funnel, Hub, Lane, Layer Stack, Mind Map, Onion, Org Chart, Pyramid, Sankey, Sequence, Stack and Timeline tours):
// each token's Started, step views, Offer, Completed, Skipped and Seen switches. The Portal tour is the one livehuddle
// has (element-tour-kinds.ts), so it carries on.
const DIAGRAM_ELEMENT_TOUR =
  /^(Boundary|Chart|Chevrons|Cycle|DiagramKey|Entity|Flowchart|Funnel|Hub|Lane|LayerStack|MindMap|Onion|OrgChart|Pyramid|Sankey|Sequence|Stack|Timeline)Tour|^ElementToursSeen/;

// The UI·Opened, Help·View and Page·View events livehuddle no longer sends (Work Tracker 789): computed-emitters.ts now
// lists the exact values of those three families, so each sentence for a value outside them is retired by name. Page
// views of an Explorer address (livehuddle's /explorer opens liveworkspace's own Explorer now), the diagram app's
// feature pages, a help article and a sign-in callback livehuddle has none of, the panels, groups and Settings category
// it let go, and help links to articles only livediagram has.
const UNSENT_OPEN_SET_LEFTOVERS = new Set([
  'Page|View|/explorer',
  'Page|View|/explorer/home',
  'Page|View|/explorer/activity',
  'Page|View|/explorer/inbox',
  'Page|View|/explorer/shared',
  'Page|View|/explorer/timeline',
  'Page|View|/features/foundations',
  'Page|View|/features/simple',
  'Page|View|/help/canvas/links',
  'Page|View|/sso-callback',
  'UI|Opened|Collaborate',
  'UI|Opened|TidyUp',
  'UI|Opened|BehaviourGroup',
  'UI|Opened|CollabGroup',
  'UI|Opened|PresenterNotes',
  'UI|Opened|SettingsControls',
  'UI|Opened|SignInReasons',
  'UI|Opened|SlideElementDetail',
  'UI|Opened|ToolbarSearchOtherModes',
  'UI|Opened|ToolbarSearchUnavailable',
  'UI|Opened|AvatarPanel',
  'UI|Opened|activity',
  'UI|Opened|connect-ai-mcp',
  'UI|Opened|your-first-diagram',
]);

// What left a Space on 2026-11-27 (owner; livehuddle/docs/specs/002-project-scope/not-in-livehuddle.md "Format Painter and
// Clear Styles", "The Map", "Quick Style", "Tab style", "The Write category"): the Format Painter and its Format panel's
// options, Quick Style's own swatches, the Map with its Settings rows and help article (its bare `MapSize` too, read by
// no chart now), corner docking, Tab Style's popover, Looks filter and Show Me tour, the theme and canvas style pickers
// and their help article, the 3D View switch and its camera rotation row (the 3D view is always on), a Door swung by
// hand (doors open on their own) and the "call ended with stickies" suggestion.
const UNSENT_SPACE_TRIMS = new Set([
  'Canvas|Used|FormatPainter',
  'Canvas|Used|Space3DView',
  'Canvas|Used|Door',
  'UI|Changed|MapSize',
  'UI|Changed|MapSizeShort',
  'UI|Changed|MapSizeMedium',
  'UI|Changed|MapSizeTall',
  'UI|Changed|QuickSwatchCustom',
  'UI|Changed|QuickSwatchReset',
  'UI|Changed|LooksFinishFilter',
  'UI|Changed|LooksSeasonal',
  'UI|Started|TabStyleTour',
  'UI|Ended|TabStyleTourCompleted',
  'UI|Ended|TabStyleTourSkipped',
  'UI|Moved|PanelDock',
  'UI|Opened|CanvasStyle',
  'UI|Opened|ThemePicker',
  'UI|Opened|changing-theme',
  'UI|Opened|minimap',
  'UI|Toggled|MapDimOn',
  'UI|Toggled|MapDimOff',
  'UI|Toggled|MinimapOn',
  'UI|Toggled|MinimapOff',
  'UI|Toggled|RotateIn3DOn',
  'UI|Toggled|RotateIn3DOff',
  'UI|Opened|SuggestSendToPlan',
  'UI|Used|SuggestSendToPlan',
  'UI|Closed|SuggestSendToPlan',
]);
// The Format panel's options (`UI·Changed·Format<Option>`), which went with the painter.
const FORMAT_PAINTER_OPTION = /^Format[A-Z]/;

// Sentences kept as history, not retired (docs/specs/017-telemetry/telemetry.md "Retired features"): nothing sends
// these now, but their stored rows still read on a chart or in Search, so the dashboard keeps showing them. `Activity`
// is the Inbox row's old name.
export const KEPT_AS_HISTORY = new Set([
  'UI|Selected|Sidebar.Activity',
  'UI|Selected|ExplorerPanel.Activity',
]);

const UNSENT_SETS = [
  UNSENT_DRAW_MODE,
  UNSENT_SESSION_TOOLS,
  UNSENT_DIAGRAM_LEAVINGS,
  UNSENT_HOME_PAGE,
  UNSENT_OTHER_UNSENT,
  UNSENT_OPEN_SET_LEFTOVERS,
  UNSENT_SPACE_TRIMS,
];

function isUnsentEvent(category: string, action: string, type: string | null): boolean {
  const key = `${category}|${action}|${type ?? ''}`;
  if (UNSENT_SETS.some((set) => set.has(key))) return true;
  if (category === 'UI' && action === 'Changed' && FORMAT_PAINTER_OPTION.test(type ?? ''))
    return true;
  return category === 'UI' && DIAGRAM_ELEMENT_TOUR.test(type ?? '');
}

export function isInheritedEvent(category: string, action: string, type: string | null): boolean {
  const t = type ?? '';
  if (isLeftLivehuddleEvent(category, action, type)) return true;
  if (category === 'Document' && action === 'Moved' && t === 'RetiredParts') return true;
  if (category === 'UI' && t === RETIRED_PARTS_OFFER_TYPE) return true;
  if (category === 'Token') return action === 'Created' && AGENT_DOOR_TOKEN_TYPES.has(t);
  if (category === 'Tab') return action === 'Changed' && MODE_OPENS_IN_TYPES.has(t);
  if (category === 'Canvas') return action === 'Used' && POINTER_TOOL_TYPES.has(t);
  if (category !== 'UI') return false;
  if (action === 'Changed' && POINTER_TOOL_OPTION.test(t)) return true;
  return MODE_TOUR_TYPES.has(t) || MODE_TOUR_PREFIX.test(t) || GONE_SHOW_ME_PREFIX.test(t);
}

export function isRetiredEvent(category: string, action: string, type: string | null): boolean {
  if (isRetiredExplorerEvent(category, action, type)) return true;
  if (isRetiredSignInBannerEvent(category, action, type)) return true;
  if (isUnsentEvent(category, action, type)) return true;
  if (isCollabEvent(category, action, type)) return true;
  if (AGENT_DOOR_CATEGORIES.has(category)) return true;
  if (isInheritedEvent(category, action, type)) return true;
  if (isEraserEvent(category, action, type)) return true;
  if (LOCKING_CATEGORIES.has(category) && LOCKING_ACTIONS.has(action)) return true;
  if (category === 'Document' && action === 'Reverted') return true;
  if (category === DRIVE_MIRROR_CATEGORY) return true;
  if (isTagsEvent(category, action, type)) return true;
  if (isAiAssistantEvent(category, action, type)) return true;
  if (isPagesModeEvent(category, action, type)) return true;
  if (isPlanModeEvent(category, action, type)) return true;
  if (category === 'UI' && AVATAR_TOUR_UI.has(`${action}|${type ?? ''}`)) return true;
  if (category === 'UI' && action === 'View' && AVATAR_TOUR_STEP.test(type ?? '')) return true;
  if (category === 'UI' && PALETTE_FAVOURITES_UI.has(`${action}|${type ?? ''}`)) return true;
  if (category === 'UI' && EXPERIMENTAL_SETTINGS_UI.has(`${action}|${type ?? ''}`)) return true;
  if (category === 'UI' && LOCATION_STEP_AND_QUICK_START_UI.has(`${action}|${type ?? ''}`))
    return true;
  if (category === 'Help') {
    return ACTIVITY_PANEL_HELP_IDS.has(type ?? '') || type === PALETTE_FAVOURITES_HELP_ID;
  }
  if (category === 'UI' && (action === 'Opened' || action === 'Toggled')) {
    if (ACTIVITY_PANEL_UI_TYPES.has(type ?? '')) return true;
    return (
      action === 'Opened' &&
      (ACTIVITY_PANEL_HELP_IDS.has(type ?? '') || type === PALETTE_FAVOURITES_HELP_ID)
    );
  }
  return false;
}
