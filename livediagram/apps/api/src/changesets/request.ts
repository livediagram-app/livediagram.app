import {
  CHANGESET_MAX_OPERATIONS,
  CHANGESET_SUMMARY_MAX,
  type ChangesetBase,
  type EditRejection,
  type EditRejectionCode,
} from '@livediagram/api-schema';
import {
  formatRejections,
  parseEditOperations,
  validateEditOperations,
  type EditLog,
  type EditOperation,
  type ReplaceBody,
} from '@livediagram/edit-operations';
import {
  isFinish,
  isRecord,
  tabStyleIssue,
  ELEMENT_FINGERPRINT_LENGTH,
  type Finish,
  type GraphInput,
  type TabStyle,
} from '@livediagram/document';

// A changeset request as the route receives it (docs/specs/024-agents/blueprints/agent-changesets.md
// "Interfaces and contracts"), checked member by member before anything is read. Pure.

export type ChangesetBody =
  | { kind: 'operations'; operations: EditOperation[] }
  | {
      kind: 'replace';
      replace: ReplaceBody;
      theme?: string;
      finish?: Finish;
      font?: string;
      name?: string;
      // The tab's sources record as sent; the engine checks it (diagram-sources.md "Writing the record").
      sources?: unknown;
    }
  // An existing tab restyled (agent-changesets.md "A style restyles an existing tab").
  | { kind: 'style'; style: TabStyle };

export type ParsedChangeset = {
  body: ChangesetBody;
  base?: ChangesetBase;
  strict: boolean;
  summary: string | null;
};

type Refusal = { status: number; body: Record<string, unknown> };

type ParseResult = { ok: true; value: ParsedChangeset } | { ok: false; refusal: Refusal };

const REPLACE_SOURCES = ['graph', 'mermaid', 'template', 'elements'] as const;
const STYLE_FIELDS = ['theme', 'finish', 'font'] as const;
const FINGERPRINT = new RegExp(`^[0-9a-f]{${ELEMENT_FINGERPRINT_LENGTH}}$`);

const refuse = (status: number, body: Record<string, unknown>): ParseResult => ({
  ok: false,
  refusal: { status, body },
});

// The HTTP status of an engine rejection (CS9).
export function rejectionStatus(code: EditRejectionCode): number {
  if (code === 'parse_error' || code === 'unknown_operation') return 400;
  if (code === 'too_large') return 413;
  return 422;
}

// The refusal for an engine rejection: the first code names the error, the formatter's text says
// why and what to do.
export function engineRefusal(errors: readonly EditRejection[]): Refusal {
  const code = errors[0]?.code ?? 'invalid_result';
  return {
    status: rejectionStatus(code),
    body: { error: code, errors, text: formatRejections(errors).join('\n') },
  };
}

// `log` takes the engine's parse lines (`[edit-ops] parsed`, `[edit-ops] parse-rejected`).
export function parseChangesetRequest(raw: unknown, log: EditLog = () => {}): ParseResult {
  if (!isRecord(raw))
    return refuse(400, { error: 'invalid_body', message: 'expected a JSON object' });
  const hasOps = raw.operations !== undefined;
  const hasReplace = raw.replace !== undefined;
  const hasStyle = raw.style !== undefined;
  if (Number(hasOps) + Number(hasReplace) + Number(hasStyle) !== 1) {
    return refuse(400, {
      error: 'invalid_body',
      message: 'send exactly one of "operations", "replace" or "style"',
    });
  }
  const strict = raw.strict === true;
  if (raw.strict !== undefined && typeof raw.strict !== 'boolean') {
    return refuse(400, { error: 'invalid_body', message: '"strict" must be a boolean' });
  }
  const summary = parseSummary(raw.summary);
  if (!summary.ok) {
    return summary.refused === 'too_long'
      ? refuse(422, {
          error: 'invalid_value',
          message: `"summary" holds at most ${CHANGESET_SUMMARY_MAX} characters`,
          cap: CHANGESET_SUMMARY_MAX,
        })
      : refuse(400, { error: 'invalid_body', message: '"summary" must be a string' });
  }
  const base = parseBase(raw.base);
  if (base === 'invalid') {
    return refuse(400, {
      error: 'invalid_base',
      message:
        '"base" is { rev: a non-negative integer, elements?: { <element id>: <16 hex fingerprint> } }',
    });
  }
  const body = hasOps
    ? parseOperations(raw.operations, log)
    : hasReplace
      ? parseReplace(raw.replace)
      : parseStyle(raw.style);
  if ('refusal' in body) return { ok: false, refusal: body.refusal };
  return { ok: true, value: { body, ...(base ? { base } : {}), strict, summary: summary.text } };
}

// The operations in either form: a string of lines (the line form, JSON objects allowed on a line) or
// an array of operation objects.
function parseOperations(raw: unknown, log: EditLog): ChangesetBody | { refusal: Refusal } {
  if (typeof raw === 'string') {
    const parsed = parseEditOperations(raw, log);
    if ('errors' in parsed) return { refusal: engineRefusal(parsed.errors) };
    return { kind: 'operations', operations: parsed.operations };
  }
  if (!Array.isArray(raw)) {
    return {
      refusal: {
        status: 400,
        body: {
          error: 'invalid_body',
          message: '"operations" is an array of operation objects, or the line form as a string',
        },
      },
    };
  }
  if (raw.length > CHANGESET_MAX_OPERATIONS) {
    return {
      refusal: {
        status: 413,
        body: {
          error: 'too_large',
          cap: CHANGESET_MAX_OPERATIONS,
          message: `${raw.length} operations; the cap is ${CHANGESET_MAX_OPERATIONS}`,
        },
      },
    };
  }
  const parsed = validateEditOperations(raw);
  if ('errors' in parsed) return { refusal: engineRefusal(parsed.errors) };
  return { kind: 'operations', operations: parsed.operations };
}

function parseReplace(raw: unknown): ChangesetBody | { refusal: Refusal } {
  const bad = (message: string) => ({
    refusal: { status: 400, body: { error: 'invalid_body', message } },
  });
  if (!isRecord(raw)) return bad('"replace" must be an object');
  const sources = REPLACE_SOURCES.filter((s) => raw[s] !== undefined);
  if (sources.length !== 1)
    return bad('"replace" takes exactly one of graph, mermaid, template or elements');
  if (raw.layout !== undefined && raw.layout !== 'auto' && raw.layout !== 'preserve') {
    return bad('"replace.layout" is "auto" or "preserve"');
  }
  if (raw.theme !== undefined && typeof raw.theme !== 'string')
    return bad('"replace.theme" must be a string');
  if (raw.finish !== undefined && !isFinish(raw.finish))
    return bad('"replace.finish" is "flexible", "professional", "sketch" or "marker"');
  if (raw.font !== undefined && tabStyleIssue({ font: raw.font }))
    return bad(`"replace.font" is one of ${tabStyleIssue({ font: raw.font })!.valid.join(', ')}`);
  if (raw.name !== undefined && typeof raw.name !== 'string')
    return bad('"replace.name" must be a string');
  const layout = raw.layout === 'auto' || raw.layout === 'preserve' ? raw.layout : undefined;
  // The engine checks each source's shape itself (applyReplace), naming what is wrong.
  const replace = replaceBodyOf(sources[0]!, raw, layout);
  if (!replace) return bad(`"replace.${sources[0]}" has the wrong type`);
  return {
    kind: 'replace',
    replace,
    ...(typeof raw.theme === 'string' ? { theme: raw.theme } : {}),
    ...(isFinish(raw.finish) ? { finish: raw.finish } : {}),
    ...(typeof raw.font === 'string' ? { font: raw.font } : {}),
    ...(typeof raw.name === 'string' ? { name: raw.name } : {}),
    ...(raw.sources !== undefined ? { sources: raw.sources } : {}),
  };
}

// A style: at least one of theme, finish and font, each a known id. An unknown id names the ones that field takes, so
// the caller can pick again without a second read.
function parseStyle(raw: unknown): ChangesetBody | { refusal: Refusal } {
  const bad = (message: string) => ({
    refusal: { status: 400, body: { error: 'invalid_body', message } },
  });
  if (!isRecord(raw)) return bad('"style" must be an object');
  const given = STYLE_FIELDS.filter((key) => raw[key] !== undefined);
  if (given.length === 0) return bad('"style" takes at least one of theme, finish or font');
  const wrongType = given.find((key) => typeof raw[key] !== 'string');
  if (wrongType) return bad(`"style.${wrongType}" must be a string`);
  const issue = tabStyleIssue(raw);
  if (issue) {
    return {
      refusal: {
        status: 422,
        body: {
          error: 'invalid_value',
          message: `"style.${issue.field}" ${JSON.stringify(raw[issue.field])} is not one of: ${issue.valid.join(', ')}`,
          field: issue.field,
          valid: issue.valid,
        },
      },
    };
  }
  const style: TabStyle = {};
  if (typeof raw.theme === 'string') style.theme = raw.theme;
  if (isFinish(raw.finish)) style.finish = raw.finish;
  if (typeof raw.font === 'string') style.font = raw.font;
  return { kind: 'style', style };
}

function replaceBodyOf(
  source: (typeof REPLACE_SOURCES)[number],
  raw: Record<string, unknown>,
  layout: 'auto' | 'preserve' | undefined,
): ReplaceBody | null {
  switch (source) {
    case 'graph':
      return isRecord(raw.graph) ? { graph: raw.graph as GraphInput } : null;
    case 'mermaid':
      return typeof raw.mermaid === 'string' ? { mermaid: raw.mermaid } : null;
    case 'template':
      return typeof raw.template === 'string' ? { template: raw.template } : null;
    case 'elements':
      return Array.isArray(raw.elements)
        ? { elements: raw.elements, ...(layout ? { layout } : {}) }
        : null;
  }
}

// A summary is free text, so a refusal is told apart from it rather than spelled like one.
type SummaryResult =
  { ok: true; text: string | null } | { ok: false; refused: 'too_long' | 'invalid' };

function parseSummary(raw: unknown): SummaryResult {
  if (raw === undefined || raw === null) return { ok: true, text: null };
  if (typeof raw !== 'string') return { ok: false, refused: 'invalid' };
  const clean = withoutControls(raw).trim();
  if (clean === '') return { ok: true, text: null };
  return [...clean].length > CHANGESET_SUMMARY_MAX
    ? { ok: false, refused: 'too_long' }
    : { ok: true, text: clean };
}

function parseBase(raw: unknown): ChangesetBase | undefined | 'invalid' {
  if (raw === undefined || raw === null) return undefined;
  if (!isRecord(raw) || !isRevision(raw.rev)) return 'invalid';
  if (raw.elements === undefined) return { rev: raw.rev };
  if (!isRecord(raw.elements)) return 'invalid';
  const elements: Record<string, string> = {};
  for (const [id, fp] of Object.entries(raw.elements)) {
    if (typeof fp !== 'string' || !FINGERPRINT.test(fp)) return 'invalid';
    elements[id] = fp;
  }
  return { rev: raw.rev, elements };
}

// C0 controls and DEL, removed from a summary (CS10).
function withoutControls(text: string): string {
  return [...text]
    .filter((ch) => {
      const code = ch.codePointAt(0)!;
      return code >= 0x20 && code !== 0x7f;
    })
    .join('');
}

function isRevision(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
