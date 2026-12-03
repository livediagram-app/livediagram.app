// Pre-assigned layers for templates whose scaffold stays put while
// their content moves (docs/specs/006-document/layers.md "Layered templates"). A layered
// template's builder stamps these ids onto the elements it returns,
// and `templateCanvasOverrides` ships the matching `Tab.layers` array,
// so every application path (editor picker, /new, MCP) lands scaffold
// and layers in one commit without carrying any layer logic itself.
//
// Every layered template shares the same TWO fixed sentinel ids (the
// `layer:default` pattern), not random uuids: re-applying a template
// converges, and elements copied between any two layered-template tabs
// keep their band, even across template kinds. Only the display names
// vary per template ("Board" / "Cards", "Axes" / "Items", ...). The
// content layer is LAST (top), so it's the default active layer and
// everything the user adds lands with the content, never under the
// scaffold. Scaffold layers ship named but unlocked; locking is one
// click in the panel.

import type { Layer } from '@livediagram/document';
import { eventStormingLayers } from '@livediagram/document';
import type { TemplateKind } from './templates';

export const TEMPLATE_SCAFFOLD_LAYER_ID = 'layer:template:scaffold';
export const TEMPLATE_CONTENT_LAYER_ID = 'layer:template:content';

// Bottom → top, matching Tab.layers order (docs/specs/006-document/layers.md). Built fresh per
// call so a caller mutating its tab can't corrupt the catalogue.
const layered = (scaffoldName: string, contentName: string): Layer[] => [
  { id: TEMPLATE_SCAFFOLD_LAYER_ID, name: scaffoldName },
  { id: TEMPLATE_CONTENT_LAYER_ID, name: contentName },
];

// The layers a template ships with, or undefined for the templates
// without a meaningful scaffold / content split (single-plane
// node-and-arrow diagrams, tables, lockups).
export function templateLayers(kind: TemplateKind): Layer[] | undefined {
  switch (kind) {
    // Boards: the stationary lanes / quadrants / axes under the cards,
    // stickies and items users drag around.
    case 'retrospective':
    case 'start-stop-continue':
    case 'mad-sad-glad':
    case 'four-ls':
    case 'sailboat':
    case 'brainstorm':
    case 'workshop-board':
      return layered('Board', 'Stickies');
    case 'incident-postmortem':
      return layered('Report', 'Findings');
    case 'opportunity-solution-tree':
      return layered('Levels', 'Tree');
    case 'crazy-eights':
      return layered('Sheet', 'Sketches');
    case 'stakeholder-map':
      return layered('Grid', 'Stakeholders');
    case 'risk-matrix':
      return layered('Matrix', 'Risks');
    case 'wardley-map':
      return layered('Map', 'Components');
    case 'threat-model':
      return layered('Model', 'Threats');
    case 'service-blueprint':
      return layered('Blueprint', 'Service');
    case 'metric-tree':
      return layered('Levels', 'Tree');
    case 'value-proposition-canvas':
      return layered('Canvas', 'Notes');
    case 'family-tree':
      return layered('Generations', 'People');
    case 'value-stream-map':
      return layered('Map', 'Stream');
    case 'user-persona':
      return layered('Card', 'Details');
    case 'meeting-agenda':
      return layered('Board', 'Notes');
    case 'objectives-planner':
      return layered('Planner', 'Objectives');
    case 'prioritization-matrix':
      return layered('Axes', 'Items');
    case 'affinity-map':
      return layered('Board', 'Stickies');
    case 'user-story-map':
      return layered('Backbone', 'Stories');
    case 'roadmap':
      return layered('Lanes', 'Cards');
    // Fixed grids / frameworks with sliding or fill-in content.
    case 'gantt':
      return layered('Grid', 'Bars');
    case 'swot':
      return layered('Quadrants', 'Notes');
    case 'business-model-canvas':
    case 'lean-canvas':
      return layered('Canvas', 'Notes');
    case 'five-forces':
      return layered('Forces', 'Findings');
    case 'empathy-map':
      return layered('Quadrants', 'Notes');
    case 'sequence-diagram':
      return layered('Lifelines', 'Messages');
    // The board grids (template-builders-board-grid.ts): panels, headers and prompts under the notes.
    case 'eisenhower-matrix':
      return layered('Matrix', 'Tasks');
    case 'pestle-analysis':
      return layered('Lenses', 'Notes');
    case 'kwl-chart':
      return layered('Chart', 'Notes');
    case 'onboarding-plan':
      return layered('Plan', 'Goals');
    case 'network-diagram':
      return layered('Tiers', 'Network');
    case 'c4-context':
      return layered('Context', 'Systems');
    case 'c4-container':
      return layered('Boundary', 'Containers');
    case 'c4-component':
      return layered('Boundary', 'Components');
    case 'architecture-decision-record':
      return layered('Record', 'Decision');
    case 'sprint-planning':
      return layered('Board', 'Stories');
    case 'interview-synthesis':
      return layered('Board', 'Notes');
    // Tier lanes stay put while components and their wiring move.
    case 'system-architecture':
      return layered('Tiers', 'Components');
    case 'timeline':
    case 'milestone-timeline':
    case 'milestone-timeline-vertical':
      return layered('Spine', 'Milestones');
    case 'journey':
      return layered('Stages', 'Notes');
    // Event storming (docs/specs/021-event-storming/event-storming.md) is the one four-layer template: a hidden
    // Timeline-rail scaffold under three workshop-stage bands (Big picture /
    // Process / Design) that the editor's view switcher toggles. The layer
    // set lives in @livediagram/document beside the note catalogue so the
    // switcher and the template read one definition.
    case 'event-storming':
      return eventStormingLayers();
    default:
      return undefined;
  }
}
