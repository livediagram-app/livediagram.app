// What a `-f` file holds (docs/specs/015-api/blueprints/cli.md CLI71), and the changeset body it becomes:
// edit operations send `{ operations }`; a graph, Mermaid, elements or a whole `replace` send `{ replace }`. PlantUML
// is read here, on the caller's machine (docs/specs/020-import-export/plantuml-import.md), and sends the graph it makes
// with the lines it skipped as notes; one with nothing to draw is `unreadable`, with the reader's words.

import type { ChangesetRequest } from '@livediagram/api-schema';
import { VerbRefusal, type VerbContext } from './define';
import {
  isRecord,
  plantUmlNotes,
  readPlantUml,
  startsWithMermaidHeader,
  startsWithPlantUml,
} from '@livediagram/document';

type SourceKind = 'operations' | 'graph' | 'mermaid' | 'elements' | 'replace';

type Body = Pick<ChangesetRequest, 'operations' | 'replace'>;

type ClassifiedSource =
  | { kind: SourceKind; body: Body }
  | { kind: 'plantuml'; body: Body; notes: string[] }
  | { kind: 'unreadable'; error: string }
  | { kind: 'unknown' };

const isOperation = (value: unknown) => isRecord(value) && 'op' in value;

function wholeJson(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

export function classifySource(text: string): ClassifiedSource {
  if (text.trim() === '') return { kind: 'unknown' };
  const json = wholeJson(text);
  if (json.ok) {
    const { value } = json;
    if (Array.isArray(value))
      return value.length > 0 && value.every(isOperation)
        ? { kind: 'operations', body: { operations: value } }
        : { kind: 'elements', body: { replace: { elements: value } } };
    if (!isRecord(value)) return { kind: 'unknown' };
    if ('nodes' in value) return { kind: 'graph', body: { replace: { graph: value } } };
    if (isRecord(value.replace)) return { kind: 'replace', body: { replace: value.replace } };
    if (isOperation(value)) return { kind: 'operations', body: { operations: [value] } };
    return { kind: 'unknown' };
  }
  if (startsWithPlantUml(text)) {
    const read = readPlantUml(text);
    if (!read.ok) return { kind: 'unreadable', error: read.error };
    return {
      kind: 'plantuml',
      body: { replace: { graph: read.graph } },
      notes: plantUmlNotes(read),
    };
  }
  if (startsWithMermaidHeader(text))
    return { kind: 'mermaid', body: { replace: { mermaid: text } } };
  return { kind: 'operations', body: { operations: text } };
}

/** A PlantUML file's reading said: its refusal thrown in the reader's words, its skipped lines as notices (stderr). */
export function sayPlantUml(
  ctx: Pick<VerbContext, 'notice'>,
  source: ClassifiedSource,
  named: string,
  hint: string,
): asserts source is Exclude<ClassifiedSource, { kind: 'unreadable' }> {
  if (source.kind === 'unreadable')
    throw new VerbRefusal({
      status: 400,
      code: 'invalid_value',
      message: `${named}: ${source.error}`,
      hint,
    });
  if (source.kind === 'plantuml') for (const note of source.notes) ctx.notice(note);
}
