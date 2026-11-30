import { describe, expect, it } from 'vitest';
import { metricKey, type TelemetrySummary } from '@livehuddle/api-schema';
import { dropRetiredEvents as dropRetired } from '../_shared/retired-events';
import { isRetiredEvent } from './retired-events';

const dropRetiredEvents = (summary: TelemetrySummary) => dropRetired(summary, isRetiredEvent);

// docs/specs/017-telemetry/telemetry.md "Retired features": the removed Activity panel's events never
// reach a chart.

describe('isRetiredEvent', () => {
  it('retires what livehuddle let go, not what a Space still sends', () => {
    expect(isRetiredEvent('UI', 'Started', 'Presentation')).toBe(true);
    expect(isRetiredEvent('UI', 'Changed', 'Presentation-Transition')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'Presentation-LoopOn')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'SessionVote')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'LayerPreviewOff')).toBe(true);
    expect(isRetiredEvent('UI', 'Changed', 'WhiteboardDockPositionTop')).toBe(true);
    expect(isRetiredEvent('Canvas', 'Used', 'LanesSettled')).toBe(true);
    expect(isRetiredEvent('Element', 'Added', 'EntityField')).toBe(true);
    expect(isRetiredEvent('Element', 'Changed', 'Cardinality')).toBe(true);
    expect(isRetiredEvent('Canvas', 'Used', 'Sit')).toBe(false);
    expect(isRetiredEvent('Canvas', 'Used', 'PingPong')).toBe(false);
    expect(isRetiredEvent('UI', 'Toggled', 'JoinLeaveSoundsOn')).toBe(false);
    expect(isRetiredEvent('Element', 'Changed', 'Room')).toBe(false);
  });

  it('retires the Activity panel events', () => {
    expect(isRetiredEvent('Document', 'Reverted', null)).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'Activity')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'SettingsActivity')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'ActivityPanelOff')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'ActivityRevertPreviewOn')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'reverting-changes')).toBe(true);
    expect(isRetiredEvent('Help', 'View', 'what-it-is')).toBe(true);
    expect(isRetiredEvent('Help', 'Helpful', 'activity-panel')).toBe(true);
  });

  it('retires the Eraser', () => {
    expect(isRetiredEvent('Canvas', 'Used', 'Eraser')).toBe(true);
    expect(isRetiredEvent('Element', 'Deleted', 'Eraser')).toBe(true);
    expect(isRetiredEvent('UI', 'Changed', 'EraserSize')).toBe(true);
    expect(isRetiredEvent('Draw', 'Changed', 'EraserStroke')).toBe(true);
    expect(isRetiredEvent('Element', 'Deleted', 'Key')).toBe(false);
    expect(isRetiredEvent('Draw', 'Changed', 'PenWidth')).toBe(true);
  });

  // Owner, 2026-11-27: the Format Painter, the Map, corner docking, Tab Style, the 3D View switch, swinging a Door and
  // the Send to a Plan suggestion left a Space.
  it('retires what left a Space on 2026-11-27, not what carries on', () => {
    expect(isRetiredEvent('Canvas', 'Used', 'FormatPainter')).toBe(true);
    expect(isRetiredEvent('UI', 'Changed', 'FormatCopies')).toBe(true);
    expect(isRetiredEvent('UI', 'Changed', 'FormatMode')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'MapDimOn')).toBe(true);
    expect(isRetiredEvent('UI', 'Changed', 'MapSize')).toBe(true);
    expect(isRetiredEvent('UI', 'Moved', 'PanelDock')).toBe(true);
    expect(isRetiredEvent('UI', 'Started', 'TabStyleTour')).toBe(true);
    expect(isRetiredEvent('Canvas', 'Used', 'Space3DView')).toBe(true);
    expect(isRetiredEvent('Canvas', 'Used', 'Door')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'SuggestSendToPlan')).toBe(true);
    expect(isRetiredEvent('Canvas', 'Used', 'Space3DTurn')).toBe(false);
    expect(isRetiredEvent('Canvas', 'Used', 'AvatarMode')).toBe(false);
    expect(isRetiredEvent('UI', 'Started', 'ShareTour')).toBe(false);
    expect(isRetiredEvent('UI', 'Opened', 'SendToPlan')).toBe(false);
  });

  // Work Tracker #625: tab locking left livehuddle; element locking came back on 2026-11-28 and left again on
  // 2026-11-30 (not-in-livehuddle.md "Element locking, again"); the facilitator's unlock is another feature.
  it('retires tab and element locking, not the facilitator baton', () => {
    expect(isRetiredEvent('Element', 'Locked', 'Selection')).toBe(true);
    expect(isRetiredEvent('Element', 'Unlocked', 'Single')).toBe(true);
    expect(isRetiredEvent('Element', 'Unlocked', 'All')).toBe(true);
    expect(isRetiredEvent('Tab', 'Locked', null)).toBe(true);
    expect(isRetiredEvent('Tab', 'Unlocked', null)).toBe(true);
    expect(isRetiredEvent('Facilitator', 'Changed', 'Unlocked')).toBe(false);
    expect(isRetiredEvent('Element', 'Changed', 'AspectLock')).toBe(false);
  });

  it('retires the palette Favourites events', () => {
    expect(isRetiredEvent('UI', 'Added', 'PaletteFavourite')).toBe(true);
    expect(isRetiredEvent('UI', 'Removed', 'PaletteFavourite')).toBe(true);
    expect(isRetiredEvent('UI', 'Changed', 'PaletteFavourite')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'PaletteFavouritesEdit')).toBe(true);
    expect(isRetiredEvent('UI', 'Searched', 'PaletteSearch')).toBe(true);
    expect(isRetiredEvent('Help', 'View', 'favourites')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'favourites')).toBe(true);
    // The palette's other searches carry on.
    expect(isRetiredEvent('UI', 'Searched', 'IconSearch')).toBe(false);
    expect(isRetiredEvent('Help', 'View', 'popular')).toBe(false);
  });

  it("retires the wizard's Location step and the Quick Start, not their successors", () => {
    for (const type of [
      'SkipLocationStepOn',
      'SkipLocationStepOff',
      'TemplateShelfExpanded',
      'TemplateShelfCollapsed',
      'TemplateModeAll',
      'TemplateModeDiagram',
      'TemplateModeDraw',
      'TemplateModeWorkshop',
      'TemplateModePages',
      'TemplateModePlan',
    ])
      expect(isRetiredEvent('UI', 'Toggled', type)).toBe(true);
    expect(isRetiredEvent('UI', 'Used', 'StartOtherMode')).toBe(true);
    expect(isRetiredEvent('UI', 'Closed', 'NewDocument')).toBe(true);
    expect(isRetiredEvent('Template', 'Used', 'Kanban')).toBe(false);
  });

  it('retires Settings › Experimental and its mode switches, not the modes', () => {
    expect(isRetiredEvent('UI', 'Opened', 'SettingsExperimental')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'PagesModeOn')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'PagesModeOff')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'PlanModeOn')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'PlanModeOff')).toBe(true);
    expect(isRetiredEvent('Editor', 'Changed', 'ModeDraw')).toBe(true);
  });

  it('retires the in-editor AI assistant, not the photo import', () => {
    expect(isRetiredEvent('AI', 'Used', 'Ask')).toBe(true);
    expect(isRetiredEvent('AI', 'Used', 'Clean')).toBe(true);
    expect(isRetiredEvent('AI', 'Toggled', 'AiOn')).toBe(true);
    expect(isRetiredEvent('AI', 'Toggled', 'AiSuggestedPromptsOff')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'SettingsAi')).toBe(true);
    expect(isRetiredEvent('Help', 'View', 'ai-tools')).toBe(true);
    expect(isRetiredEvent('AI', 'Used', 'PhotoNotes')).toBe(true);
    expect(isRetiredEvent('AI', 'Used', 'PhotoDetectClassicalNoWorker')).toBe(false);
    expect(isRetiredEvent('Help', 'View', 'connect-ai-mcp')).toBe(false);
  });

  it('retires document tags, not card tags or the Explorer filters', () => {
    expect(isRetiredEvent('Explorer', 'Created', 'Tag')).toBe(true);
    expect(isRetiredEvent('Explorer', 'Added', 'Tag')).toBe(true);
    expect(isRetiredEvent('Explorer', 'Removed', 'Tag')).toBe(true);
    expect(isRetiredEvent('Explorer', 'Renamed', 'Tag')).toBe(true);
    expect(isRetiredEvent('Explorer', 'Changed', 'TagColour')).toBe(true);
    expect(isRetiredEvent('Explorer', 'Deleted', 'Tag')).toBe(true);
    expect(isRetiredEvent('UI', 'Selected', 'Sidebar.Tags')).toBe(true);
    expect(isRetiredEvent('UI', 'Selected', 'ExplorerPanel.Tags')).toBe(true);
    expect(isRetiredEvent('Help', 'View', 'tags')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'tags')).toBe(true);
    expect(isRetiredEvent('Element', 'Changed', 'TagColour')).toBe(false);
    expect(isRetiredEvent('Explorer', 'Selected', 'Text')).toBe(false);
    expect(isRetiredEvent('UI', 'Selected', 'Sidebar.Library')).toBe(false);
    expect(isRetiredEvent('Community', 'Selected', 'Tag')).toBe(false);
  });

  it('retires the Google Drive mirror it forked from livediagram, every Drive event', () => {
    for (const action of ['Linked', 'Unlinked', 'Changed', 'Created', 'Applied', 'Opened'])
      expect(isRetiredEvent('Drive', action, null)).toBe(true);
    expect(isRetiredEvent('Drive', 'Applied', 'Rename')).toBe(true);
    // Agent changesets share the Applied action, and carry on.
    expect(isRetiredEvent('Agent', 'Applied', 'Mcp')).toBe(false);
  });

  it('retires every MCP and CLI event: livehuddle has neither', () => {
    expect(isRetiredEvent('Mcp', 'Used', 'ReadDocument')).toBe(true);
    expect(isRetiredEvent('Mcp', 'Used', null)).toBe(true);
    expect(isRetiredEvent('Cli', 'Used', 'TabView')).toBe(true);
    // The tokens a CLI or an AI tool signed in with go too (Work Tracker #586); a token made by hand and an
    // agent's changes carry on.
    expect(isRetiredEvent('Token', 'Created', 'Cli')).toBe(true);
    expect(isRetiredEvent('Token', 'Created', 'MCP')).toBe(true);
    expect(isRetiredEvent('Token', 'Created', 'Manual')).toBe(false);
    expect(isRetiredEvent('Token', 'Removed', null)).toBe(false);
    expect(isRetiredEvent('Agent', 'Applied', 'Api')).toBe(false);
  });

  it('retires the Diagram, Workshop, Draw and Avatar tours, not the element or Show Me tours', () => {
    for (const type of ['Tour', 'TourOffer', 'TourStepPalette', 'TourCompleted', 'TourSeenOn'])
      expect(isRetiredEvent('UI', 'Started', type), type).toBe(true);
    for (const type of [
      'WorkshopTour',
      'WorkshopTourFromWelcome',
      'DrawTourStepShapes',
      'DrawTourSeenOff',
    ])
      expect(isRetiredEvent('UI', 'View', type), type).toBe(true);
    // The Avatar tour went for the Receptionist; his events and the tour's shared switch carry on.
    expect(isRetiredEvent('UI', 'Started', 'AvatarTour')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'AvatarTourOffer')).toBe(true);
    expect(isRetiredEvent('UI', 'View', 'AvatarTourStepPick')).toBe(true);
    expect(isRetiredEvent('UI', 'Ended', 'AvatarTourSkipped')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'ReceptionistWelcome')).toBe(false);
    expect(isRetiredEvent('UI', 'View', 'ReceptionistTopicRooms')).toBe(false);
    expect(isRetiredEvent('UI', 'Toggled', 'AvatarTourSeenOff')).toBe(false);
    expect(isRetiredEvent('UI', 'View', 'PortalTourStepOpen')).toBe(false);
    expect(isRetiredEvent('UI', 'Toggled', 'ElementToursSeenOff')).toBe(true);
  });

  it('retires the Show Me tours of surfaces livehuddle lacks, not Share', () => {
    for (const type of [
      'CardTypeTour',
      'DashboardTourOffer',
      'PhotoReviewTourSkipped',
      'SankeyFlowsTour',
    ])
      expect(isRetiredEvent('UI', 'Started', type), type).toBe(true);
    expect(isRetiredEvent('UI', 'Started', 'ShareTour')).toBe(false);
    // Tab Style's tour went with its popover (owner, 2026-11-27).
    expect(isRetiredEvent('UI', 'Ended', 'TabStyleTourCompleted')).toBe(true);
  });

  it('retires the Laser, Spotlight and Diagram or Draw opening modes, not the other tools', () => {
    expect(isRetiredEvent('Canvas', 'Used', 'Laser')).toBe(true);
    expect(isRetiredEvent('Canvas', 'Used', 'Spotlight')).toBe(true);
    expect(isRetiredEvent('UI', 'Changed', 'LaserColour')).toBe(true);
    expect(isRetiredEvent('UI', 'Changed', 'SpotlightDim')).toBe(true);
    expect(isRetiredEvent('Tab', 'Changed', 'OpensInDiagram')).toBe(true);
    expect(isRetiredEvent('Tab', 'Changed', 'OpensInDraw')).toBe(true);
    expect(isRetiredEvent('Canvas', 'Used', 'AvatarMode')).toBe(false);
    expect(isRetiredEvent('UI', 'Changed', 'Laser')).toBe(false);
    expect(isRetiredEvent('Tab', 'Changed', 'Renamed')).toBe(false);
    expect(isRetiredEvent('Draw', 'Toggled', 'BreakShapeChip')).toBe(true);
  });

  // Work Tracker #714 (livehuddle/docs/specs/002-project-scope/not-in-livehuddle.md "Comments, actions, links and notes").
  it('retires comments, notes, actions, the Inbox and their Settings rows', () => {
    expect(isRetiredEvent('Comment', 'Added', null)).toBe(true);
    expect(isRetiredEvent('Note', 'Opened', null)).toBe(true);
    expect(isRetiredEvent('Action', 'Created', 'EmailOn')).toBe(true);
    expect(isRetiredEvent('Activity', 'Opened', null)).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'CollaboratePanelOff')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'NotifyMentionsOn')).toBe(true);
    expect(isRetiredEvent('UI', 'Changed', 'ElementIndicatorsFooter')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'ActionSignInNudge')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'HideCursorsOn')).toBe(false);
    expect(isRetiredEvent('UI', 'Toggled', 'NotifyDocumentJoinOn')).toBe(false);
  });

  it('keeps everything that still exists', () => {
    expect(isRetiredEvent('Document', 'Undone', null)).toBe(false);
    expect(isRetiredEvent('Help', 'View', 'undo')).toBe(false);
    expect(isRetiredEvent('UI', 'Opened', 'undo')).toBe(false);
    expect(isRetiredEvent('UI', 'Opened', 'Settings')).toBe(false);
  });

  it('retires Pages mode, not the Slide Deck or the other modes', () => {
    expect(isRetiredEvent('Editor', 'Changed', 'ModePages')).toBe(true);
    expect(isRetiredEvent('Tab', 'Changed', 'OpensInPages')).toBe(true);
    expect(isRetiredEvent('Tab', 'Changed', 'PageLayout')).toBe(true);
    expect(isRetiredEvent('Tab', 'Changed', 'WireframeDeviceIphone')).toBe(true);
    expect(isRetiredEvent('Element', 'Added', 'ArticleImage')).toBe(true);
    expect(isRetiredEvent('Element', 'Created', 'MirrorTwin')).toBe(true);
    expect(isRetiredEvent('Document', 'Exported', 'LogoKit')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'LogoGuidesOn')).toBe(true);
    expect(isRetiredEvent('UI', 'View', 'PagesTourStepAddPage')).toBe(true);
    expect(isRetiredEvent('UI', 'Started', 'SlideTour')).toBe(true);
    expect(isRetiredEvent('Help', 'View', 'pages-mode')).toBe(true);
    expect(isRetiredEvent('Mcp', 'Used', 'WriteArticle')).toBe(true);
    expect(isRetiredEvent('UI', 'Started', 'TabWindowTour')).toBe(true);
    expect(isRetiredEvent('Element', 'Changed', 'TabWindowTab')).toBe(true);
    expect(isRetiredEvent('Cli', 'Used', 'PageSet')).toBe(true);
    expect(isRetiredEvent('Editor', 'Changed', 'ModeDiagram')).toBe(true);
    // The Slide Deck carried on past Pages mode, then left livehuddle with presenting.
    expect(isRetiredEvent('UI', 'Opened', 'SlideDeck')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'SlideHidden')).toBe(true);
  });

  it('retires the Pages leftovers: exports, wordmark controls, page buttons and page slides', () => {
    for (const t of ['GIF', 'PagesPNG', 'PagesPDFPages', 'PagesGIF', 'PagesSVGPages'])
      expect(isRetiredEvent('Document', 'Exported', t), t).toBe(true);
    for (const t of ['TextTracking', 'TextWeight', 'TextCase', 'TextArc', 'StrokesTidiedUp'])
      expect(isRetiredEvent('Element', 'Changed', t), t).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'PageBackgroundButton')).toBe(true);
    expect(isRetiredEvent('UI', 'Added', 'PageSlide')).toBe(true);
    expect(isRetiredEvent('Tab', 'Changed', 'ArticlesToPages')).toBe(true);
    expect(isRetiredEvent('Agent', 'Viewed', 'Pages')).toBe(true);
    // Still sent: the other export formats, the other slides and the agents' other views.
    expect(isRetiredEvent('Document', 'Exported', 'PNG')).toBe(false);
    expect(isRetiredEvent('UI', 'Added', 'Slide')).toBe(true);
    expect(isRetiredEvent('Agent', 'Viewed', 'Outline')).toBe(false);
    expect(isRetiredEvent('Element', 'Changed', 'FormatPainter')).toBe(false);
    expect(isRetiredEvent('Help', 'View', 'slide-deck')).toBe(false);
    expect(isRetiredEvent('Element', 'Added', 'Page')).toBe(false);
  });

  it('retires Plan mode, not the other modes or the Slide Deck', () => {
    expect(isRetiredEvent('Plan', 'Added', 'Task')).toBe(true);
    expect(isRetiredEvent('Sheet', 'Changed', 'Cell')).toBe(true);
    expect(isRetiredEvent('Form', 'Created', 'Feedback')).toBe(true);
    expect(isRetiredEvent('Editor', 'Changed', 'ModePlan')).toBe(true);
    expect(isRetiredEvent('Tab', 'Changed', 'OpensInPlan')).toBe(true);
    expect(isRetiredEvent('Tab', 'Changed', 'PageBackgroundAnimated')).toBe(true);
    expect(isRetiredEvent('UI', 'Added', 'BoardSlide')).toBe(true);
    expect(isRetiredEvent('UI', 'View', 'PlanTourStepBoard')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'NotifyFormResponsesOn')).toBe(true);
    expect(isRetiredEvent('Action', 'Linked', 'Board')).toBe(true);
    expect(isRetiredEvent('Mcp', 'Used', 'AddSheet')).toBe(true);
    expect(isRetiredEvent('Cli', 'Used', 'ItemAdd')).toBe(true);
    expect(isRetiredEvent('Help', 'View', 'plan-mode')).toBe(true);
    expect(isRetiredEvent('Editor', 'Changed', 'ModeWorkshop')).toBe(true);
    expect(isRetiredEvent('Tab', 'Changed', 'Locked')).toBe(false);
    expect(isRetiredEvent('UI', 'Added', 'Slide')).toBe(true);
    expect(isRetiredEvent('UI', 'View', 'ElementTourStepPick')).toBe(false);
    expect(isRetiredEvent('Help', 'View', 'editor-modes')).toBe(false);
  });
});

describe('dropRetiredEvents', () => {
  const reverted = metricKey('Document', 'Reverted', null);
  const undone = metricKey('Document', 'Undone', null);
  const summary = {
    enabled: true,
    generatedAt: 0,
    windows: {
      today: {
        total: 5,
        rows: [
          { category: 'Document', action: 'Reverted', type: null, count: 2 },
          { category: 'Document', action: 'Undone', type: null, count: 3 },
        ],
      },
      last7: { total: 3, rows: [{ category: 'Document', action: 'Undone', type: null, count: 3 }] },
      last30: {
        total: 3,
        rows: [{ category: 'Document', action: 'Undone', type: null, count: 3 }],
      },
    },
    daily: {
      days: [1, 2],
      totals: [4, 6],
      byCategory: { Document: [4, 6] },
      byMetric: { [reverted]: [1, 2], [undone]: [3, 4] },
    },
  } as unknown as TelemetrySummary;

  it('takes retired rows out of the windows and their totals', () => {
    const out = dropRetiredEvents(summary);
    expect(out.windows.today.rows.map((r) => r.action)).toEqual(['Undone']);
    expect(out.windows.today.total).toBe(3);
    expect(out.windows.last7).toBe(summary.windows.last7);
  });

  it('takes retired series out of the daily lines', () => {
    const daily = dropRetiredEvents(summary).daily!;
    expect(Object.keys(daily.byMetric)).toEqual([undone]);
    expect(daily.byCategory.Document).toEqual([3, 4]);
    expect(daily.totals).toEqual([3, 4]);
  });
});

// docs/specs/017-telemetry/telemetry.md: a deployment with telemetry off answers `{ enabled: false }` alone, and the
// dashboard shows that it is off. Dropping retired events from it threw, which read as a failed request.
describe('dropRetiredEvents on a deployment with telemetry off', () => {
  it('hands the summary back as it came', () => {
    const off = { enabled: false } as unknown as TelemetrySummary;
    expect(() => dropRetiredEvents(off)).not.toThrow();
    expect(dropRetiredEvents(off)).toBe(off);
  });

  // Work Tracker #602: what livehuddle's code no longer sends is retired by name, and the history rows stay.
  it('retires what livehuddle no longer sends, not what it still does or keeps as history', () => {
    expect(isRetiredEvent('Draw', 'Changed', 'PenColour')).toBe(true);
    expect(isRetiredEvent('Home', 'Selected', 'Hero.Documents')).toBe(true);
    expect(isRetiredEvent('Tab', 'Started', 'CountdownTimer')).toBe(true);
    expect(isRetiredEvent('Tab', 'Imported', 'Drawio')).toBe(true);
    expect(isRetiredEvent('Document', 'Duplicated', null)).toBe(true);
    expect(isRetiredEvent('Document', 'Duplicated', 'Copy')).toBe(false);
    expect(isRetiredEvent('UI', 'Selected', 'Sidebar.Activity')).toBe(false);
    expect(isRetiredEvent('Element', 'Used', 'BringFocus')).toBe(false);
  });
});
