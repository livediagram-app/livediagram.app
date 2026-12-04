import { describe, expect, it } from 'vitest';
import { buildTemplate, buildTemplatedTab } from './template-builders';
import {
  BLANK_TEMPLATE_FOR_MODE,
  isBlankTemplate,
  templateEditorMode,
  TEMPLATES,
  TEMPLATE_CATEGORIES,
  TEMPLATE_CONTENT_LAYER_ID,
  TEMPLATE_SCAFFOLD_LAYER_ID,
  templateCanvasOverrides,
  templateCategory,
  templateLayers,
  untitledNameForTemplate,
  type TemplateKind,
} from '@livediagram/templates';
import { ES_BOARD_LAYER_ID, eventStormingLayers } from '@livediagram/document';
import { getTheme } from './themes';

// `buildTemplatedTab` is the seam between /live/new (the welcome
// flow) and the editor: a freshly chosen template + theme has to
// land in the editor as a fully styled tab, or the user opens an
// "Untitled" document that doesn't match the option they picked.
// The theming is the bit most likely to silently drift, so the
// tests below pin each element type's recolouring contract.

// The catalogue's shape (count + default/extra split + no kind
// drift) is load-bearing across both the picker and the marketing
// site. docs/specs/019-marketing/marketing-site.md pins "94 templates (10 default + 84 extra)" and
// docs/specs/008-canvas/canvas-and-palette.md catalogues the picker UX. These tests pin the array so
// either the spec or the catalogue can't silently drift away from
// the other.
describe('TEMPLATES catalogue', () => {
  // List of every TemplateKind union member, kept in lockstep with
  // the catalogue. If a new kind lands in the union, both this list
  // AND the catalogue must grow; the test below catches a drift in
  // either direction.
  const ALL_KINDS: TemplateKind[] = [
    'blank',
    'mindmap',
    'mindmap-tree',
    'mindmap-bubble',
    'orgchart',
    'retrospective',
    'flowchart',
    'swimlane',
    'decision-tree',
    'approval-workflow',
    'data-flow',
    'bpmn-process',
    'swot',
    'timeline',
    'milestone-timeline',
    'milestone-timeline-vertical',
    'venn',
    'journey',
    'fishbone',
    'pyramid',
    'flywheel',
    'gantt',
    'comparison-table',
    'system-architecture',
    'er-diagram',
    'sequence-diagram',
    'prioritization-matrix',
    'roadmap',
    'raci-matrix',
    'user-story-map',
    'affinity-map',
    'lean-coffee',
    'brainstorm',
    'workshop-board',
    'town-hall',
    'pub-quiz',
    'icebreaker-questions',
    'two-truths-and-a-lie',
    'would-you-rather',
    'people-bingo',
    'business-model-canvas',
    'empathy-map',
    'funnel',
    'sankey',
    'okr-tree',
    'sitemap',
    'cloud-architecture',
    'uml-class',
    'state-machine',
    'event-storming',
    'start-stop-continue',
    'mad-sad-glad',
    'four-ls',
    'sailboat',
    'incident-postmortem',
    'opportunity-solution-tree',
    'crazy-eights',
    'stakeholder-map',
    'risk-matrix',
    'wardley-map',
    'threat-model',
    'service-blueprint',
    'metric-tree',
    'value-proposition-canvas',
    'family-tree',
    'value-stream-map',
    'user-persona',
    'meeting-agenda',
    'objectives-planner',
    'whiteboard',
    'sketchnote',
    'rich-picture',
    'comic-strip',
    'doodle-warmup',
    'paper-prototype',
    'journey-doodle',
    'pre-mortem',
    'idea-garden',
    'eisenhower-matrix',
    'pestle-analysis',
    'kwl-chart',
    'onboarding-plan',
    'concept-map',
    'network-diagram',
    'c4-context',
    'c4-container',
    'c4-component',
    'architecture-decision-record',
    'sprint-planning',
    'interview-synthesis',
    'lean-canvas',
    'five-forces',
    'use-case-diagram',
    'blank-session',
  ];

  // Hidden templates are buildable but never listed, so every user-facing
  // count (docs/specs/019-marketing/marketing-site.md's "94 templates", the picker grids, the MCP catalogue)
  // is over the listed subset. The mechanism is generic; nothing ships
  // hidden today (the guided-tour sample used it until the
  // interactive tour, docs/specs/007-editor/editor-tour.md, superseded it).
  const listed = TEMPLATES.filter((t) => !t.hidden);

  it('lists exactly 94 templates (10 default + 84 extra, matches docs/specs/019-marketing/marketing-site.md and docs/specs/008-canvas/canvas-and-palette.md)', () => {
    expect(listed).toHaveLength(94);
  });

  it('splits cleanly into 10 default + 84 extra (`extra` is catalogue metadata; the picker browses by category)', () => {
    const defaults = listed.filter((t) => !t.extra);
    const extras = listed.filter((t) => t.extra);
    expect(defaults).toHaveLength(10);
    expect(extras).toHaveLength(84);
  });

  it('ships no hidden templates (the flag is generic; docs/specs/007-editor/editor-tour.md has no sample)', () => {
    expect(TEMPLATES.filter((t) => t.hidden)).toEqual([]);
  });

  it('has no duplicate kinds (guards against accidental copy-paste in the catalogue)', () => {
    const kinds = TEMPLATES.map((t) => t.kind);
    expect(new Set(kinds).size).toBe(kinds.length);
  });

  it('assigns every template but the six blanks to a known category (the picker groups templates by category)', () => {
    const known = new Set(TEMPLATE_CATEGORIES.map((c) => c.id));
    for (const t of TEMPLATES) {
      const category = templateCategory(t.kind);
      if (isBlankTemplate(t.kind)) expect(category, t.kind).toBeNull();
      else expect(category !== null && known.has(category), t.kind).toBe(true);
    }
  });

  it('lists every TemplateKind member exactly once', () => {
    const kinds = new Set(TEMPLATES.map((t) => t.kind));
    for (const kind of ALL_KINDS) {
      expect(kinds.has(kind)).toBe(true);
    }
    expect(kinds.size).toBe(ALL_KINDS.length);
  });

  it('every kind builds without throwing (the buildTemplate switch handles every union member)', () => {
    for (const kind of ALL_KINDS) {
      const tab = buildTemplatedTab(kind, 'brand', `tab-${kind}`, 'name');
      // 'blank' and 'whiteboard' are intentionally empty (docs/specs/007-editor/new-document-route.md,
      // docs/specs/023-draw-mode/draw-mode.md); every other kind seeds content. Either way the
      // switch must handle the union member.
      const empty =
        kind === 'blank' ||
        kind === 'whiteboard' ||
        // An empty session tab, in Workshop.
        kind === 'blank-session';
      expect(tab.elements.length).toBeGreaterThan(empty ? -1 : 0);
    }
  });
});

describe('templateCanvasOverrides', () => {
  it('makes a general tab that opens in Draw, on a Grid board', () => {
    // docs/specs/007-editor/editor-modes.md "Where the mode lives": the opening mode and the Grid
    // land on every creation path through here (the template, a new tab, Quick Start, the MCP
    // worker); the tab stays a general one.
    expect(templateCanvasOverrides('whiteboard')).toEqual({
      opensIn: 'draw',
      backgroundPattern: 'graph',
    });
  });

  it('makes an event-storming board already settled on its lanes', () => {
    // docs/specs/021-event-storming/event-storming.md "Always on a lane": the seed note is built on lane 0,
    // so a new board never needs the one-time settle.
    expect(templateCanvasOverrides('event-storming')).toMatchObject({
      kind: 'event-storming',
      esLanesSettled: true,
    });
  });

  it('gives mind maps a softer backdrop opacity (plus an explicit grid)', () => {
    // Mind maps sit on a slightly translucent canvas so the central
    // node reads as a focal point rather than competing with the
    // background pattern.
    expect(templateCanvasOverrides('mindmap')).toEqual({
      backgroundPattern: 'grid',
      backgroundOpacity: 0.8,
    });
  });

  it('gives alignment-heavy scaffolds a square graph paper backdrop', () => {
    expect(templateCanvasOverrides('flowchart')).toEqual({
      backgroundPattern: 'graph',
      backgroundOpacity: 0.4,
    });
    expect(templateCanvasOverrides('orgchart')).toEqual({
      backgroundPattern: 'graph',
      backgroundOpacity: 0.4,
    });
    // Layered templates (docs/specs/006-document/layers.md) additionally carry their Tab.layers.
    // A sticky-note board the room fills in opens in Workshop (docs/specs/007-editor/templates-by-mode.md).
    expect(templateCanvasOverrides('swot')).toEqual({
      backgroundPattern: 'graph',
      backgroundOpacity: 0.4,
      layers: templateLayers('swot'),
      opensIn: 'workshop',
    });
    expect(templateCanvasOverrides('gantt')).toEqual({
      backgroundPattern: 'graph',
      backgroundOpacity: 0.4,
      layers: templateLayers('gantt'),
    });
    expect(templateCanvasOverrides('sitemap')).toEqual({
      backgroundPattern: 'graph',
      backgroundOpacity: 0.4,
    });
  });

  it('gives clean radial layouts a blank backdrop', () => {
    expect(templateCanvasOverrides('venn')).toEqual({ backgroundPattern: 'blank' });
    expect(templateCanvasOverrides('flywheel')).toEqual({ backgroundPattern: 'blank' });
  });

  it('gives timelines ruled lines', () => {
    expect(templateCanvasOverrides('timeline')).toEqual({
      backgroundPattern: 'lines',
      backgroundOpacity: 0.6,
      layers: templateLayers('timeline'),
    });
    expect(templateCanvasOverrides('journey')).toEqual({
      backgroundPattern: 'lines',
      // The quieter of the lines rule (0.6) and the stage softening (0.8).
      backgroundOpacity: 0.6,
      layers: templateLayers('journey'),
      opensIn: 'workshop',
    });
  });

  it('leaves the blank template to inherit the theme backdrop', () => {
    expect(templateCanvasOverrides('blank')).toEqual({});
  });
});

// Layered templates (docs/specs/006-document/layers.md "Layered templates"): a layered template's
// builder pre-stamps `layerId` on every element, and the matching
// `Tab.layers` rides templateCanvasOverrides, so the two can't be
// allowed to drift apart — an element stamped with an id the layers
// array doesn't know would silently fall back to the default layer.
describe('layered templates (docs/specs/006-document/layers.md)', () => {
  it('keeps every builder in lockstep with templateLayers across the catalogue', () => {
    for (const kind of TEMPLATES.map((t) => t.kind)) {
      const layers = templateLayers(kind);
      const elements = buildTemplate(kind, 0, 0);
      if (!layers) {
        // Layerless templates must not stamp: a dangling layerId would
        // resolve to the implicit default layer but bloat the JSON.
        for (const el of elements) expect(el.layerId, kind).toBeUndefined();
        continue;
      }
      // Layered templates stamp EVERY element with a known layer id.
      const known = new Set(layers.map((l) => l.id));
      expect(known.size).toBe(layers.length); // ids unique
      for (const el of elements) {
        expect(el.layerId, `${kind} element without a known layerId`).toBeDefined();
        expect(known.has(el.layerId!), `${kind} stamped unknown id ${el.layerId}`).toBe(true);
      }
    }
  });

  // Band membership per layered template: scaffold count / content count,
  // plus the pair of display names (scaffold first, content on top). The
  // counts pin the ROLE split — a new element silently landing on the
  // wrong band shows up here as a count drift even though the lockstep
  // test above still passes.
  const LAYERED_BANDS: Partial<
    Record<TemplateKind, { names: [string, string]; scaffold: number; content: number }>
  > = {
    // A Workshop template's content includes its session kit (template-session-kit.ts): the "Run the session"
    // heading and, per tool its board lacks, the button and the line saying when to press it.
    // Board: 4 column containers, 4 headers, 4 hints, 4 glyphs, the
    // subtitle, the rail hint, and the numbers, From Sprint 13 and Shout-outs
    // headings. Stickies: the title, 24 notes, the mood check, 2 session
    // buttons, the stat row, the two checklists, the shout-out note and its
    // sticker.
    retrospective: { names: ['Board', 'Stickies'], scaffold: 21, content: 33 },
    // Axes: how-to, four quadrants of tile, glyph, name and rule, two axis
    // arrows and their six labels, three rail steps and the vote hint.
    // Items: title, eight ideas with their tally discs, and the vote button,
    // estimate card and commit checklist.
    'prioritization-matrix': { names: ['Axes', 'Items'], scaffold: 29, content: 23 },
    // Board: how-to, vote hint, two theme frames and the Unsorted label.
    // Stickies: title, vote button, 2 themes, 4 insights + tally discs, 12 notes.
    'affinity-map': { names: ['Board', 'Stickies'], scaffold: 5, content: 27 },
    // Backbone: how-to, journey arrow, three release lanes, three activities
    // and six tasks. Stories: title, the persona and its sticker, 20 stories.
    'user-story-map': { names: ['Backbone', 'Stories'], scaffold: 14, content: 28 },
    // Lanes: title, caption, goal pill, three horizon headers (name, timeframe,
    // three confidence dots) and the three theme lanes. Cards: nine cards of
    // body, title and outcome, plus the three Now status stickers.
    roadmap: { names: ['Lanes', 'Cards'], scaffold: 21, content: 35 },
    // Grid: title, caption, sheet, header band, Task / Owner, 3 months, 12
    // week dates, 3 group rows (band, glyph, name), 7 table rows (label or
    // glyph + label, avatar, name) and 13 rules. Bars: 3 summaries, 6
    // progress bars, the diamond with its date and rocket, 4 dependencies,
    // the AT RISK badge and the Today line + pill.
    gantt: { names: ['Grid', 'Bars'], scaffold: 65, content: 19 },
    // Quadrants: how-to, four axis labels, four quadrants of container,
    // header, glyph and prompt, and the So what? frame, glyph, heading and
    // hint. Notes: title, 12 stickies and four moves of card, chip and text.
    swot: { names: ['Quadrants', 'Notes'], scaffold: 25, content: 30 },
    // Canvas: nine blocks of container, header, glyph and fill-order chip,
    // plus the how-to and the four area-key chips. Notes: the title, 23
    // stickies and the value-proposition sticker.
    'business-model-canvas': { names: ['Canvas', 'Notes'], scaffold: 41, content: 30 },
    // Six blocks (4 quadrants + Pains / Gains) of container, header and
    // glyph, plus the persona card; notes are the 12 stickies plus the
    // persona's sticker, name and goal.
    'empathy-map': { names: ['Quadrants', 'Notes'], scaffold: 19, content: 20 },
    // Lifelines: the caption, the actor + its name, four headed boxes and
    // five lifelines. Messages: the title, five activation bars, ten
    // messages (one of them the self-call), the alt frame, its two guards
    // and divider, and the note + its anchor.
    'sequence-diagram': { names: ['Lifelines', 'Messages'], scaffold: 12, content: 22 },
    // Tiers: title, caption, four lanes with their blurb and glyph, and the key
    // (label plus two line samples with their words). Components: 15 nodes
    // and the 14 edges between them.
    'system-architecture': { names: ['Tiers', 'Components'], scaffold: 15, content: 29 }, // the key is one Diagram key (docs/specs/009-elements/diagram-key.md)
    // Title, caption, the two spine runs (done, to come) and the three-entry
    // status legend stay put; each of the six milestones brings a disc, its
    // glyph, a date, a title and a detail line, plus the Today marker + pill.
    timeline: { names: ['Spine', 'Milestones'], scaffold: 10, content: 32 },
    // Title, caption, four phase segments and the arrowhead stay put; each
    // of the six milestones brings a ring, a pinned stem, a date chip and a
    // callout card, and launch day its two stickers.
    'milestone-timeline': { names: ['Spine', 'Milestones'], scaffold: 13, content: 20 },
    // Title, caption and spine stay put; each of the seven chapters brings a
    // stem, a disc, its glyph, a callout card, the year and its month, plus
    // the trophy and cake stickers.
    'milestone-timeline-vertical': { names: ['Spine', 'Milestones'], scaffold: 3, content: 44 },
    // Title, five stage chips + their four arrows, five row bands + five
    // gutter labels, and the Feeling row's +/- cues. Content is the twenty
    // stickies, five mood faces and the four curve segments between them.
    journey: { names: ['Stages', 'Notes'], scaffold: 22, content: 34 },
    // The plan 0002 batch. Retro formats share the Retrospective's kit.
    // Start / Stop / Continue: how-to, rail note, 3 columns + actions panel,
    // 3 lamp discs + their glyphs, actions glyph, verbs, prompts, actions
    // header + hint, From Sprint 21 heading. Stickies: title, mood check,
    // timer + vote, 18 notes (6 per column), actions + last-sprint checklists.
    'start-stop-continue': { names: ['Board', 'Stickies'], scaffold: 22, content: 24 },
    // Mad / Sad / Glad: how-to, 3 columns + actions panel, 3 emoji stickers,
    // names, prompts, actions header, hint + glyph, check-in line, Kind words
    // heading. Stickies: title, mood check, idea box, timer + vote, 18 notes
    // (6 per column), kind-words note, checklist, heart sticker.
    'mad-sad-glad': { names: ['Board', 'Stickies'], scaffold: 19, content: 26 },
    // 4Ls: how-to, rail note, numbers heading, 4 quadrants + strip, glyphs,
    // names, prompts, strip header + hint. Stickies: title, rocket, mood
    // check, timer + vote, stat row, 24 notes (6 per quadrant), 2 checklists.
    'four-ls': { names: ['Board', 'Stickies'], scaffold: 23, content: 32 },
    // Sailboat: how-to, rail note, the drawn scene (sky, sea + wake, setting
    // sun, gulls, boat, rocks, island), 3 gust arrows, 4 zones of panel, name,
    // prompt and glyph, the anchor rope + drawn anchor, actions panel, header,
    // hint + glyph, island + Shout-outs headings. Stickies: title, mood check,
    // agenda, timer + vote, 32 zone notes (8 per zone), 3 shout-outs,
    // checklist, progress bar, clap sticker.
    sailboat: { names: ['Board', 'Stickies'], scaffold: 61, content: 43 },
    // Board: the subtitle, the question's paper and heading, the rail note, 4 column panels with their
    // header, glyph and hint. Stickies: the title, the question, the timer and vote, and 16 ideas.
    brainstorm: { names: ['Board', 'Stickies'], scaffold: 20, content: 20 },
    // Board: the subtitle, the icebreaker's paper and heading, 3 column panels with their header, glyph
    // and hint, the Out of scope and Parking lot headings and the note under the agenda. Stickies: the
    // title, the mood check, the icebreaker and its timer, the goals, 2 out-of-scope notes, the agenda,
    // the vote, 4 rules and a parked note.
    'workshop-board': { names: ['Board', 'Stickies'], scaffold: 18, content: 14 },
    // Report: caption, 4 section headings, 5 phase headers, the summary card,
    // the Blameless callout and 3 findings columns. Findings: title, 3 chips,
    // summary, stat row, 10 timeline cards, the impact spans, 5 whys, the
    // root cause, chain arrows, 9 stickies, the clover and the actions table.
    'incident-postmortem': { names: ['Report', 'Findings'], scaffold: 44, content: 89 },
    // Matrix: caption, 2 section headings, 25 score cells, 20 axis step
    // lines, 2 axis titles, 4 band chips, checklist + vote labels. Risks:
    // title, 2 chips, 7 markers (R1 to R6 + R1's residual), the residual
    // arrow, the register, the review sticky + sticker, checklist and vote.
    'risk-matrix': { names: ['Matrix', 'Risks'], scaffold: 60, content: 19 },
    // Levels: how-to, four level bands with rail tile, glyph, name and rule,
    // and the sub-opportunity rail note. Tree: title, outcome card + ring,
    // six opportunities with evidence chips, the target ribbon, three
    // solutions, six tests with verdict chips, and 15 rake lines.
    'opportunity-solution-tree': { names: ['Levels', 'Tree'], scaffold: 22, content: 52 },
    // Grid: how-to, four quadrants of tile, glyph, name and rule, two axis
    // arrows and six labels, the plan heading + note, the stance key. People:
    // title, nine people and the ghost, the move arrow, the plan table, the
    // next-step sticky and its pushpin.
    'stakeholder-map': { names: ['Grid', 'Stakeholders'], scaffold: 36, content: 18 },
    // Sheet: how-to, prompt card, the four steps, the sheet frame, 8 panel
    // frames + number chips, the invite line. Sketches: title + meta, prompt,
    // 2 stickers, timer + vote, done check, sheet name + status, the three
    // sketches and their captions, 5 empty-panel hints.
    'crazy-eights': { names: ['Sheet', 'Sketches'], scaffold: 35, content: 54 },
    // Card: how-to, the profile card's chrome, 5 panels of tint, header,
    // glyph and prompt, spectrum poles, channel glyphs, How we help band.
    // Details: title, profile facts, monogram, stat row, tags, quote, 9 notes,
    // 4 bars, 3 channels + rating, 3 needs + answers.
    'user-persona': { names: ['Card', 'Details'], scaffold: 49, content: 43 },
    // Board: how-to, 3 phase bands, 5 column heads, section labels, 4 house
    // rules, the parking bay and hints. Notes: title + sticker, purpose,
    // outcomes checklist, 5 attendees, the agenda, 4 parked stickies, 2
    // decision records, actions checklist, rating gauge, next-sync callout.
    'meeting-agenda': { names: ['Board', 'Notes'], scaffold: 37, content: 37 },
    // Planner: how-to, 3 phase bands, 3 column heads, why labels, the formula
    // guide + rewrite + SMART check, 3 card frames with section labels, the
    // check-in strip. Objectives: title + sticker, focus, 6 stickies, 2 corner
    // people, 3 objectives (chip, sticker, sentence, KRs + bars, steps,
    // support, rating) and the Today chip.
    'objectives-planner': { names: ['Planner', 'Objectives'], scaffold: 65, content: 47 },
    // The strategy and systems batch (canvas-and-palette.md "Templates").
    // Map: caption, 4 stage bands with name, trait and 3 rules, 2 axes and 4 axis words, 3 panel headings (3 each),
    // the legend's 5 labels and 5 samples. Components: title, the user, their line and name, 12 chips, 11 needs,
    // 2 ghosts and movements, the inertia bar and caption, 3 play markers, 3 play cards (4 each), the questions.
    'wardley-map': { names: ['Map', 'Components'], scaffold: 41, content: 52 },
    // Model: caption, 3 trust boundaries, 9 DFD nodes, 9 flows, the STRIDE heading and six rows (3 each), the other
    // two headings. Threats: title, 2 chips, 10 badges, 3 top-threat cards (4 each), the checklist.
    'threat-model': { names: ['Model', 'Threats'], scaffold: 49, content: 26 },
    // Blueprint: caption, 5 stage headers, 5 bands (3 each), 3 lines and their names, the legend's 3 samples and 3
    // labels. Service: title, 25 cards, 4 left-to-right and 15 downward arrows, 5 evidence links, 5 faces, 4 marks
    // and their notes, the star, the Fix first card (3).
    'service-blueprint': { names: ['Blueprint', 'Service'], scaffold: 33, content: 67 },
    // Levels: caption, 4 level bands with name and meaning. Tree: title, goal chip, 12 cards and their trend badges,
    // 7 input / carried tags, the ring, 11 connectors, 6 operators, the levers card.
    'metric-tree': { names: ['Levels', 'Tree'], scaffold: 13, content: 52 },
    // Canvas: caption, 2 titles, 3 sections, 3 headings (3 each), the circle, 2 chords, 3 headings (3 each), 3 rail
    // labels. Notes: title, 4 + 3 + 3 map notes, 12 profile notes and their ranks, 4 fit lines, the rail card,
    // timer, vote and rating.
    'value-proposition-canvas': { names: ['Canvas', 'Notes'], scaffold: 30, content: 43 },
    // Generations: caption, 3 bands with name, the key heading, 4 line rows (2 each), the has-died sample and label,
    // Family stories heading. People: title, 14 cards, 5 unions (dot, 2 lines, caption), 7 child lines, the how-to,
    // 3 stories and their pins.
    'family-tree': { names: ['Generations', 'People'], scaffold: 19, content: 51 },
    // Map: caption, 6 process headers, 5 push arrows, 2 information cards and 3 flows, 23 ladder rungs, the key's 4
    // samples and labels. Stream: title, 2 chips, 6 data boxes, 6 triangles and waits, 2 bursts and fixes, 12 rung
    // figures, the totals and the future state.
    'value-stream-map': { names: ['Map', 'Stream'], scaffold: 48, content: 39 },
    // The use-case batch's board grids (template-builders-board-grid.ts). The scaffold is the how-to, each panel and
    // its three header parts, the axis words, the rail's heading and steps, and the closing panel and its header;
    // the content the title, the notes, the rail's question and two tools, and the closing checklists.
    // Matrix: how-to, 4 axis words, 4 panels (4 each), the closing (4). Tasks: title, 16 notes, the checklist.
    'eisenhower-matrix': { names: ['Matrix', 'Tasks'], scaffold: 25, content: 18 },
    // Lenses: how-to, the rail's heading and steps, 6 lenses (4 each), the closing (4). Notes: title, the question,
    // timer and vote, 18 notes, the checklist.
    'pestle-analysis': { names: ['Lenses', 'Notes'], scaffold: 31, content: 23 },
    // Chart: how-to, the rail's heading and steps, 3 columns (4 each). Notes: title, the question, timer and vote,
    // 12 notes.
    'kwl-chart': { names: ['Chart', 'Notes'], scaffold: 15, content: 16 },
    // Plan: how-to, 3 stages (4 each), the closing (4). Goals: title, 12 goals, the check-ins in two checklists.
    'onboarding-plan': { names: ['Plan', 'Goals'], scaffold: 17, content: 15 },
    // Tiers: title and caption, 4 lanes with blurb and glyph, the key, the IP plan. Network: 3 VLAN boundaries,
    // 14 devices and 13 links.
    'network-diagram': { names: ['Tiers', 'Network'], scaffold: 16, content: 30 },
    // Context: header, the key and its swatches. Systems: four people, the platform, four externals, the links.
    'c4-context': { names: ['Context', 'Systems'], scaffold: 9, content: 17 },
    // Boundary: header, the boundary and its name, the key. Containers: the person, the containers, stores and
    // externals, and the links.
    'c4-container': { names: ['Boundary', 'Containers'], scaffold: 10, content: 25 },
    'c4-component': { names: ['Boundary', 'Components'], scaffold: 10, content: 19 },
    // Record: header, the panels and their headings. Decision: status chip, the copy, the options table, the
    // decision card, the before and after sketch, the consequences and the follow-ups.
    'architecture-decision-record': { names: ['Record', 'Decision'], scaffold: 17, content: 23 },
    // Board: the column containers and headers, the rail's panels. Stories: the goal, the capacity row, the mood
    // check, the timer and vote, and the stories, risks and done list.
    'sprint-planning': { names: ['Board', 'Stories'], scaffold: 21, content: 21 },
    // Board: the theme columns and headers, the rail's panels. Notes: the question, five participants, nine
    // quotes, three insights and three questions, and the timer and vote.
    'interview-synthesis': { names: ['Board', 'Notes'], scaffold: 16, content: 31 },
    // Canvas: how-to, the three key chips, nine blocks of container, header, glyph, prompt and fill-order chip, and
    // the three companion boxes' rule and heading. Notes: the title, 25 stickies, the sticker and the session kit's five.
    'lean-canvas': { names: ['Canvas', 'Notes'], scaffold: 55, content: 32 },
    // Forces: how-to, five panels of panel, glyph, name and questions, the four arrows, the rating key (two lines,
    // three chips and their meanings) and the strip's frame, glyph, heading and hint. Findings: the title, five
    // rating chips, 15 stickies, the market card (card, glyph, heading, text), three moves and the session kit's five.
    'five-forces': { names: ['Forces', 'Findings'], scaffold: 37, content: 39 },
  };

  it('pins each layered template’s names and scaffold / content split', () => {
    // Every layered kind has a table entry and vice versa, so adding a
    // layered template forces a deliberate row here. Event storming is the
    // one deliberate exception to the two-band shape — it ships FOUR stage
    // layers for the workshop views (docs/specs/021-event-storming/event-storming.md) and gets its own pin below.
    const layeredKinds = TEMPLATES.map((t) => t.kind).filter(
      (k) => k !== 'event-storming' && templateLayers(k),
    );
    expect(layeredKinds.sort()).toEqual(Object.keys(LAYERED_BANDS).sort());

    for (const [kind, expected] of Object.entries(LAYERED_BANDS) as [
      TemplateKind,
      NonNullable<(typeof LAYERED_BANDS)[TemplateKind]>,
    ][]) {
      const layers = templateLayers(kind)!;
      // Scaffold at the bottom, content LAST (top): the default active
      // layer, so new elements land with the content (docs/specs/006-document/layers.md). Scaffold
      // ships unlocked and visible: locking is one click away.
      expect(
        layers.map((l) => l.name),
        kind,
      ).toEqual(expected.names);
      expect(layers.map((l) => l.id)).toEqual([
        TEMPLATE_SCAFFOLD_LAYER_ID,
        TEMPLATE_CONTENT_LAYER_ID,
      ]);
      for (const l of layers) {
        expect(l.locked).toBeUndefined();
        expect(l.visible).toBeUndefined();
      }
      const elements = buildTemplate(kind, 0, 0);
      const scaffold = elements.filter((el) => el.layerId === TEMPLATE_SCAFFOLD_LAYER_ID);
      const content = elements.filter((el) => el.layerId === TEMPLATE_CONTENT_LAYER_ID);
      expect(scaffold.length, `${kind} scaffold`).toBe(expected.scaffold);
      expect(content.length, `${kind} content`).toBe(expected.content);
      expect(scaffold.length + content.length, kind).toBe(elements.length);
    }
  });

  // Event storming (docs/specs/021-event-storming/event-storming.md): three stage layers for the shared workshop
  // views — Big picture / Process / Design. The seed lives on Big picture
  // (the workshop's first stage).
  it('event storming ships ONE layer, with the whole seed on it', () => {
    const layers = templateLayers('event-storming')!;
    expect(layers).toEqual(eventStormingLayers());
    const elements = buildTemplate('event-storming', 0, 0);
    const onBoard = elements.filter((el) => el.layerId === ES_BOARD_LAYER_ID);
    // The one orange event, on the one board layer.
    expect(onBoard).toHaveLength(1);
    expect(onBoard.length).toBe(elements.length);
  });

  it('buildTemplatedTab lands the layers on the tab and theming keeps the stamps', () => {
    const tab = buildTemplatedTab('retrospective', 'slate', 'tab-1', 'retrospective');
    expect(tab.layers).toEqual(templateLayers('retrospective'));
    for (const el of tab.elements) {
      expect([TEMPLATE_SCAFFOLD_LAYER_ID, TEMPLATE_CONTENT_LAYER_ID]).toContain(el.layerId);
    }
  });
});

describe('buildTemplatedTab', () => {
  it('returns a Tab carrying the supplied id, name, and theme metadata', () => {
    const tab = buildTemplatedTab('blank', 'slate', 'tab-1', 'My tab');
    const slate = getTheme('slate');
    expect(tab.id).toBe('tab-1');
    expect(tab.name).toBe('My tab');
    expect(tab.theme).toBe('slate');
    expect(tab.backgroundColor).toBe(slate.backgroundColor);
    expect(tab.backgroundPattern).toBe(slate.backgroundPattern);
    expect(tab.patternColor).toBe(slate.patternColor);
    expect(tab.templateChosen).toBe(true);
  });

  it('applies the mindmap backdrop opacity override', () => {
    const tab = buildTemplatedTab('mindmap', 'brand', 'tab-1', 'mind map');
    expect(tab.backgroundOpacity).toBe(0.8);
  });

  it('steps loud patterns back behind the content and leaves quiet ones alone', () => {
    // Graph paper is the loudest, so it recedes furthest.
    expect(buildTemplatedTab('flowchart', 'brand', 'tab-1', 'flow').backgroundOpacity).toBe(0.4);
    // The dot grid is already quiet: no override.
    expect(
      buildTemplatedTab('retrospective', 'brand', 'tab-1', 'retro').backgroundOpacity,
    ).toBeUndefined();
  });

  it('recolours shape elements with the chosen theme palette', () => {
    // `flowchart` seeds plain shapes (the blank template is now empty,
    // docs/specs/007-editor/new-document-route.md), so its first preset-free shape pins the recolouring
    // contract: a single-colour theme writes the same fill / stroke / text
    // triple onto it. (Some flowchart shapes now carry a `colorPreset`
    // (docs/specs/010-palette/style-presets.md) whose colours are re-derived from the theme instead, so we
    // skip those here and assert the plain-recolour path on a bare shape.)
    const tab = buildTemplatedTab('flowchart', 'slate', 'tab-1', 'name');
    const slate = getTheme('slate');
    const shape = tab.elements.find((el) => el.type === 'shape' && !el.colorPreset);
    expect(shape).toBeDefined();
    if (shape && shape.type === 'shape') {
      expect(shape.fillColor).toBe(slate.elementFill);
      expect(shape.strokeColor).toBe(slate.elementStroke);
      expect(shape.textColor).toBe(slate.elementText);
    }
  });

  it('leaves shape colours untouched when the theme provides no overrides', () => {
    // The brand theme has all three element fields null, so recolouring is a
    // no-op: a preset-free shape keeps exactly the colours the raw builder
    // gave it. (Preset-carrying shapes (docs/specs/010-palette/style-presets.md) DO get re-derived colours
    // even under brand, so compare a bare shape to isolate the no-op path.)
    const raw = buildTemplate('flowchart', 0, 0).find(
      (el) => el.type === 'shape' && !el.colorPreset,
    );
    const tab = buildTemplatedTab('flowchart', 'brand', 'tab-1', 'name');
    const shape = tab.elements.find((el) => el.type === 'shape' && !el.colorPreset);
    expect(shape).toBeDefined();
    expect(raw).toBeDefined();
    if (shape?.type === 'shape' && raw?.type === 'shape') {
      expect(shape.fillColor).toBe(raw.fillColor);
      expect(shape.strokeColor).toBe(raw.strokeColor);
      expect(shape.textColor).toBe(raw.textColor);
    }
  });

  it('recolours arrow elements with the theme stroke colour only', () => {
    // Mind maps include arrows (central node to branches). The
    // recolouring loop only writes strokeColor on arrows, never a
    // fill or text colour, because arrows don't carry those.
    const tab = buildTemplatedTab('mindmap', 'slate', 'tab-1', 'mind map');
    const slate = getTheme('slate');
    const arrow = tab.elements.find((el) => el.type === 'arrow');
    expect(arrow).toBeDefined();
    if (arrow && arrow.type === 'arrow') {
      expect(arrow.strokeColor).toBe(slate.elementStroke);
    }
  });
});

// Wireframe templates that pair with the device-frame shapes
// (browser / monitor / laptop / phone / tablet). Each test pins
// the template's structural fingerprint, so a future change to the
// template's element count or shape choices either updates these
// expectations or fails CI loudly. None of the runtime helpers
// (theme recolouring, mindmap opacity, etc.) need to be exercised
// again here, they're covered above against the blank + flowchart
// templates.

describe('flywheel template', () => {
  it('flywheel is one Cycle of four stages round Momentum', () => {
    const tab = buildTemplatedTab('flywheel', 'brand', 'tab-1', 'fly');
    const cycles = tab.elements.filter(
      (el): el is Extract<(typeof tab.elements)[number], { type: 'shape' }> =>
        el.type === 'shape' && el.shape === 'cycle',
    );
    expect(cycles).toHaveLength(1);
    expect(cycles[0]!.label).toBe('Momentum');
    expect(cycles[0]!.conceptRows?.map((r) => r.label)).toEqual([
      'More subscribers',
      'More weekly orders',
      'Better farm deals',
      'Lower box prices',
    ]);
    // The cycle draws its own clockwise arcs; no loose arrows.
    expect(tab.elements.filter((el) => el.type === 'arrow')).toHaveLength(0);
  });
});

// Board templates moved to template-builders-boards.ts in commit
// 77f2859. Same kind of structural fingerprint as the slide deck
// above: a silent refactor that drops a column / lane / quadrant
// (or changes the framework-defining label set) compiles AND
// passes the catalogue "every kind builds non-empty" check, so
// these tests are the actual safety net.

describe('board templates', () => {
  it('retrospective runs from a mood check to owned action items', () => {
    const tab = buildTemplatedTab('retrospective', 'brand', 'tab-1', 'retro');
    const labels = tab.elements
      .map((el) => ('label' in el ? el.label : undefined))
      .filter((l): l is string => Boolean(l));
    // The three note columns plus the column that closes the retro out.
    for (const col of ['Went well', 'To improve', 'Ideas', 'Action items']) {
      expect(labels).toContain(col);
    }
    const shapes = tab.elements.filter(
      (el): el is Extract<(typeof tab.elements)[number], { type: 'shape' }> => el.type === 'shape',
    );
    // It opens on a fist-of-five and ships the two tools it is run with.
    expect(shapes.find((el) => el.shape === 'temperature')?.label).toBe('How did the sprint feel?');
    expect(shapes.filter((el) => el.shape === 'session-button').map((el) => el.session)).toEqual([
      { tool: 'timer', minutes: 5 },
      { tool: 'vote', dots: 3 },
    ]);
    // Every action names an owner and a day: "what · who · when".
    const actions = shapes.find((el) => el.shape === 'checklist')?.checklistItems ?? [];
    expect(actions.length).toBeGreaterThan(0);
    expect(actions.every((a) => a.text.split(' · ').length === 3 && !a.done)).toBe(true);
    // Last sprint's actions are checked in under this one's: one done.
    const last = shapes.filter((el) => el.shape === 'checklist')[1]?.checklistItems ?? [];
    expect(last.some((a) => a.done)).toBe(true);
    // Twenty-four column notes, eight per column, each in its column's hue,
    // plus the shout-out.
    const stickies = tab.elements.filter((el) => el.type === 'sticky');
    expect(stickies).toHaveLength(25);
    expect(new Set(stickies.map((el) => el.fillColor)).size).toBe(4);
  });

  // The full structure pins live in template-boards.test.ts; this checks
  // the themed path (buildTemplatedTab) keeps what carries meaning.
  it('swot keeps each quadrant’s sticky hue under a non-brand theme', () => {
    const tab = buildTemplatedTab('swot', 'slate', 'tab-1', 'swot');
    const notes = tab.elements.filter((el) => el.type === 'sticky') as Array<{
      fillColor?: string;
    }>;
    expect(notes).toHaveLength(12);
    expect(new Set(notes.map((n) => n.fillColor)).size).toBe(4);
  });
});

// Structural fingerprints for the later template batch (roadmap /
// canvases / workshops / hierarchies / funnel / UML / cloud /
// browser / storyboard / RACI). Same rationale as the wireframe and
// board suites above: the catalogue-level "builds non-empty" check
// can't tell a real scaffold from a gutted one, so each template pins
// the labels and element mix that define it.

const labelsOf = (kind: TemplateKind): string[] =>
  buildTemplatedTab(kind, 'brand', `tab-${kind}`, kind)
    .elements.map((el) => ('label' in el ? el.label : undefined))
    .filter((l): l is string => Boolean(l));

describe('planning + strategy templates', () => {
  it('roadmap drops Now / Next / Later horizons across theme swimlanes', () => {
    // The full structure pins live in template-planning.test.ts.
    const labels = labelsOf('roadmap');
    for (const horizon of ['Now', 'Next', 'Later']) expect(labels).toContain(horizon);
    for (const theme of ['Activation', 'Collaboration', 'Reliability']) {
      expect(labels).toContain(theme);
    }
  });

  // User story map and affinity map: pinned in template-boards.test.ts.

  it('business model canvas drops all nine classic blocks with starter notes', () => {
    const labels = labelsOf('business-model-canvas');
    for (const block of [
      'Key Partners',
      'Key Activities',
      'Key Resources',
      'Value Propositions',
      'Customer Relationships',
      'Channels',
      'Customer Segments',
      'Cost Structure',
      'Revenue Streams',
    ]) {
      expect(labels).toContain(block);
    }
    // Each block seeds at least two sticky notes.
    const tab = buildTemplatedTab('business-model-canvas', 'brand', 'tab-1', 'bmc');
    expect(tab.elements.filter((el) => el.type === 'sticky').length).toBeGreaterThanOrEqual(18);
    // One role glyph per block.
    const icons = tab.elements.filter((el) => el.type === 'shape' && el.shape === 'icon');
    expect(icons).toHaveLength(9);
  });

  it('empathy map puts a persona over the quadrants and a Pains / Gains strip', () => {
    const tab = buildTemplatedTab('empathy-map', 'brand', 'tab-1', 'empathy');
    const labels = labelsOf('empathy-map');
    for (const block of ['Says', 'Thinks', 'Does', 'Feels', 'Pains', 'Gains'])
      expect(labels).toContain(block);
    expect(tab.elements.filter((el) => el.type === 'sticky')).toHaveLength(12);
    expect(labels.some((l) => l.startsWith('Priya'))).toBe(true);
    // The persona sits above the grid, so nothing on the board overlaps a
    // block header (the centred circle it replaced covered "Feels").
    const texts = tab.elements.filter(
      (el): el is Extract<(typeof tab.elements)[number], { type: 'text' }> => el.type === 'text',
    );
    const personaName = texts.find((el) => el.label?.startsWith('Priya'))!;
    const headers = texts.filter((el) =>
      ['Says', 'Thinks', 'Does', 'Feels'].includes(el.label ?? ''),
    );
    expect(headers).toHaveLength(4);
    for (const h of headers) expect(personaName.y + personaName.height).toBeLessThan(h.y);
  });

  it('funnel is one Funnel element with a count rail', () => {
    const tab = buildTemplatedTab('funnel', 'brand', 'tab-1', 'funnel');
    const labels = labelsOf('funnel');
    const funnels = tab.elements.filter(
      (el): el is Extract<(typeof tab.elements)[number], { type: 'shape' }> =>
        el.type === 'shape' && el.shape === 'pyramid',
    );
    expect(funnels).toHaveLength(1);
    expect(funnels[0]!.pyramidVariant).toBe('funnel');
    expect(funnels[0]!.conceptRows?.map((r) => r.label)).toEqual([
      'Awareness',
      'Interest',
      'Decision',
      'Action',
    ]);
    expect(labels).toContain('12,400');
    expect(labels.filter((l) => l.includes('move on'))).toHaveLength(3);
  });
});

// The OKR tree and sitemap pins live in template-hierarchies.test.ts with the
// other hierarchy starters.

// The cloud architecture, class diagram and state machine are pinned in
// template-technical.test.ts with the rest of the technical starters.

describe('design + table templates (later batch)', () => {
  it('raci matrix drops the tasks-by-roles grid with one legend chip per letter', () => {
    const tab = buildTemplatedTab('raci-matrix', 'brand', 'tab-1', 'raci');
    const table = tab.elements.find(
      (el): el is Extract<(typeof tab.elements)[number], { type: 'table' }> => el.type === 'table',
    );
    expect(table).toBeDefined();
    expect(table!.headerRow).toBe(true);
    expect(table!.headerColumn).toBe(true);
    expect(table!.cells[0]).toEqual([
      'Task',
      'Product · Priya',
      'Design · Tom',
      'Engineering · Sam',
      'QA · Ana',
      'Marketing · Leo',
    ]);
    // Every body row assigns an accountable owner.
    for (const row of table!.cells.slice(1)) {
      expect(row.some((cell) => cell.includes('A'))).toBe(true);
    }
    const labels = labelsOf('raci-matrix');
    for (const chip of ['R · Responsible', 'A · Accountable', 'C · Consulted', 'I · Informed']) {
      expect(labels).toContain(chip);
    }
  });
});

describe('untitledNameForTemplate', () => {
  it('names a templated document in title case after its template title', () => {
    expect(untitledNameForTemplate('mindmap')).toBe('Untitled Mind Map');
    expect(untitledNameForTemplate('mindmap-tree')).toBe('Untitled Tree Mind Map');
  });
  it('keeps "Untitled canvas" for blank or no template', () => {
    expect(untitledNameForTemplate('blank')).toBe('Untitled canvas');
    expect(untitledNameForTemplate(null)).toBe('Untitled canvas');
  });
});

// Templates by mode (docs/specs/007-editor/templates-by-mode.md): the mode a card shows is the mode
// its tab opens in, and each mode's blank is of that mode.
describe('templateEditorMode', () => {
  it('is the mode every template opens in', () => {
    for (const t of TEMPLATES) {
      expect(templateEditorMode(t.kind), t.kind).toBe(
        templateCanvasOverrides(t.kind).opensIn ?? 'diagram',
      );
    }
  });

  it('gives every mode a blank of its own mode', () => {
    for (const [mode, kind] of Object.entries(BLANK_TEMPLATE_FOR_MODE)) {
      expect(templateEditorMode(kind)).toBe(mode);
    }
  });

  // A session tool shipped on a Diagram tab could be started but never watched or ended: Diagram has
  // no Session strip (docs/specs/012-collaboration/workshop-mode.md).
  it('opens every template carrying a session tool in Workshop', () => {
    for (const t of TEMPLATES) {
      if (buildTemplate(t.kind, 0, 0).some((e) => 'session' in e && e.session))
        expect(templateEditorMode(t.kind), t.kind).toBe('workshop');
    }
  });
});
