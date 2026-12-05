// PlantUML -> livediagram (docs/specs/020-import-export/plantuml-import.md). Pure and Worker-safe: the text is cut to
// its first diagram's statements (plantuml-scan.ts), the kind read from them, and each kind's reader makes the graph
// input a Mermaid import makes (graph-input.ts): a sequence for the sequence look, records and arrows for a class
// diagram, a flowchart for a component or activity diagram. A statement a reader does not draw is skipped and
// counted, never an error; only a text with nothing to draw, a kind not read or a diagram past the layout's caps is
// refused.

import { GROUP_NEST_MAX } from './graph-authoring';
import type { GraphInput } from './graph-input';
import { graphTooLargeError } from './graph-limits';
import { readPlantUmlActivity } from './plantuml-activity';
import { readPlantUmlClass } from './plantuml-class';
import { readPlantUmlComponent } from './plantuml-component';
import { plantUmlKind, plantUmlStatements, type PlantUmlKind } from './plantuml-scan';
import { readPlantUmlSequence } from './plantuml-sequence';

export { startsWithPlantUml, type PlantUmlKind } from './plantuml-scan';

export type PlantUmlRead =
  | {
      ok: true;
      kind: PlantUmlKind;
      graph: GraphInput;
      // The statements read and not drawn, as written (a block by its first line).
      skipped: string[];
      // Packages nested past GROUP_NEST_MAX, folded into their outer frame.
      folded: number;
      // Diagrams after the first in a file of several, left out.
      laterDiagrams: number;
    }
  | { ok: false; error: string };

const KIND_NAMES =
  'sequence, class, component (with use case, deployment and state) and activity diagrams';

const NOTHING: Record<PlantUmlKind, string> = {
  sequence: 'The PlantUML sequence diagram names no participants.',
  class: 'The PlantUML class diagram has no classes.',
  component: 'The PlantUML diagram has no elements to draw.',
  activity: 'The PlantUML activity diagram has no steps.',
};

/** PlantUML text read into graph input, with what it skipped; or the words that say why nothing could be drawn. */
export function readPlantUml(text: string): PlantUmlRead {
  const scan = plantUmlStatements(text);
  if (scan.otherKind !== undefined)
    return {
      ok: false,
      error: `PlantUML @start${scan.otherKind} diagrams are not read yet: livediagram reads ${KIND_NAMES}.`,
    };
  if (scan.lines.length === 0) return { ok: false, error: 'The PlantUML text holds no diagram.' };
  const kind = plantUmlKind(scan.lines);
  const title = scan.title ? { title: scan.title.slice(0, 120) } : {};
  const done = (graph: GraphInput, skipped: string[], folded = 0): PlantUmlRead => {
    if (graph.style !== 'sequence') {
      if (graph.nodes.length === 0) return { ok: false, error: NOTHING[kind] };
      const tooLarge = graphTooLargeError(graph.nodes.length, graph.edges.length);
      if (tooLarge) return { ok: false, error: tooLarge };
    }
    return {
      ok: true,
      kind,
      graph: graph.style === 'sequence' ? graph : { ...title, ...graph },
      skipped: [...scan.skipped, ...skipped],
      folded,
      laterDiagrams: scan.laterDiagrams,
    };
  };

  switch (kind) {
    case 'sequence': {
      const read = readPlantUmlSequence(scan.lines);
      if (!read.ok) return read;
      return done(
        { nodes: [], edges: [], style: 'sequence', sequence: { ...title, ...read.diagram } },
        read.skipped,
      );
    }
    case 'class': {
      const read = readPlantUmlClass(scan.lines);
      return done(
        {
          nodes: read.graph.nodes,
          edges: read.graph.edges,
          ...(read.graph.clusters ? { groups: read.graph.clusters } : {}),
          direction: read.direction,
        },
        read.skipped,
        read.folded,
      );
    }
    case 'component': {
      const read = readPlantUmlComponent(scan.lines);
      return done(
        {
          nodes: read.graph.nodes,
          edges: read.graph.edges,
          ...(read.graph.clusters ? { groups: read.graph.clusters } : {}),
          direction: read.direction,
        },
        read.skipped,
        read.folded,
      );
    }
    case 'activity': {
      const read = readPlantUmlActivity(scan.lines);
      return done(
        {
          nodes: read.nodes,
          edges: read.edges,
          ...(read.groups.length ? { groups: read.groups } : {}),
          direction: 'down',
          ...(read.lanes ? { style: 'lanes' as const } : {}),
          // An activity reads in the order written: never folded into columns or bands.
          fold: false,
        },
        read.skipped,
      );
    }
  }
}

const SKIPPED_SHOWN = 5;
const SKIPPED_LINE_CHARS = 40;

// One statement quoted for a message, cut to a readable length.
function quoteLine(line: string): string {
  const cut = line.length > SKIPPED_LINE_CHARS ? `${line.slice(0, SKIPPED_LINE_CHARS - 1)}…` : line;
  return `“${cut}”`;
}

/** The skipped statements as one line, for the editor's report, the MCP's notes and the CLI: a few quoted, then how
 *  many more. */
export function skippedPlantUmlLines(skipped: readonly string[]): string {
  const shown = skipped.slice(0, SKIPPED_SHOWN).map(quoteLine).join(', ');
  const more = skipped.length - SKIPPED_SHOWN;
  return `Lines livediagram does not draw from PlantUML yet, skipped: ${shown}${more > 0 ? ` and ${more} more` : ''}`;
}

/** What a read could not keep, one line each: the skipped lines, the folded packages, the diagrams left out. */
export function plantUmlNotes(read: Extract<PlantUmlRead, { ok: true }>): string[] {
  return [
    ...(read.skipped.length
      ? [`${skippedPlantUmlLines(read.skipped)} (${read.skipped.length} in all).`]
      : []),
    ...(read.folded
      ? [
          `${read.folded} package${read.folded === 1 ? '' : 's'} nested deeper than ${GROUP_NEST_MAX} folded into ${read.folded === 1 ? 'its' : 'their'} outer group.`,
        ]
      : []),
    ...(read.laterDiagrams
      ? [
          `Only the first diagram was read: ${read.laterDiagrams} more after its @enduml ${read.laterDiagrams === 1 ? 'was' : 'were'} left out.`,
        ]
      : []),
  ];
}
