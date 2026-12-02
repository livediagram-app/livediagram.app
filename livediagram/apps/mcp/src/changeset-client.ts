// The MCP's door to agent changesets (docs/specs/015-api/mcp-server.md §4.3a and §4.4; blueprint
// docs/specs/024-agents/blueprints/agent-changesets.md "MCP"): no tool does a whole-tab save. Every
// tab write is one changeset through the api, which applies it, relays it live to anyone with the
// tab open and keeps it through their next save.

import {
  CLIENT_HEADER,
  type ChangesetReplaceBody,
  type ChangesetRequest,
  type ChangesetResponse,
} from '@livediagram/api-schema';
import {
  computeRefs,
  elementFingerprint,
  resolveRef,
  type Element,
  type Finish,
  type Tab,
} from '@livediagram/document';
import { READ_ONLY_TOKEN_CODE, READ_ONLY_TOKEN_WORDS } from '@liveworkspace/api-client';
import { ApiError, apiJson } from './api';
import { idsOf, resolveArrowEnds } from './arrow-ends';
import { elementsIssue } from './element-values';
import { packFreehandPoints } from './freehand-points';
import type { Env } from '@liveworkspace/mcp-kit/env';

export async function submitChangeset(
  env: Env,
  token: string,
  documentId: string,
  tabId: string,
  body: ChangesetRequest,
): Promise<ChangesetResponse> {
  return apiJson<ChangesetResponse>(
    env,
    token,
    `/documents/${encodeURIComponent(documentId)}/tabs/${encodeURIComponent(tabId)}/changesets`,
    {
      method: 'POST',
      headers: { [CLIENT_HEADER]: 'mcp' },
      body: JSON.stringify(body),
    },
  );
}

// The api's result text as the model reads it: its footer's revert line names the CLI command, which no
// MCP tool runs, so it is left off rather than sending the model to a command it cannot reach. Its `@x,y`
// positions are from the content's top-left as it was read, while an element's x and y are canvas coordinates:
// when the two differ, a closing line says how to get from one to the other, as the layout view does.
export function mcpResultText(
  text: string,
  origin: { x: number; y: number } = { x: 0, y: 0 },
): string {
  const plain = text.replace(/ · revert: livediagram changeset revert \S+ \S+/g, '');
  const [ox, oy] = [Math.round(origin.x), Math.round(origin.y)];
  if ((ox === 0 && oy === 0) || !/@-?\d+,-?\d+/.test(plain)) return plain;
  const plus = (n: number) => (n < 0 ? `- ${-n}` : `+ ${n}`);
  return `${plain}\n@x,y above are from the content's top-left: an element's x, y = @x ${plus(ox)}, @y ${plus(oy)}.`;
}

// One op of `update_document`'s ops mode, as the model sends it.
type McpOp = {
  op: 'add' | 'update' | 'remove';
  element?: Record<string, unknown>;
  elementId?: string;
};

// The element an op's `elementId` names: its id, or a ref as read_document prints it (a unique prefix,
// `id:"…"`), resolved as the api resolves it.
function namedIn(current: Tab): (elementId: string) => Element | undefined {
  const byId = new Map<string, Element>(current.elements.map((e) => [e.id, e]));
  const refs = computeRefs(current.elements.map((e) => e.id));
  return (elementId) => {
    const found = resolveRef(elementId, refs);
    return found.kind === 'found' ? byId.get(found.id) : undefined;
  };
}

// The selector an op targets: the element it names, by the always-safe `id:"…"` ref, so no id reads
// as a keyword or a term; a word naming nothing goes as given, for the api to refuse with candidates.
function targetOf(elementId: string, named: Element | undefined): string {
  return named ? `id:${JSON.stringify(named.id)}` : elementId;
}

// The JSON form of the edit operations an ops list means: `add` takes the whole element, `update` is
// `set` on the element it names with the fields it gives, `remove` is `rm` (pinned arrows go too and
// are listed). An `id` or `type` the model repeats unchanged in an update is dropped, since neither
// can change.
export function mcpOpsToEditOperations(ops: readonly McpOp[], current: Tab): unknown[] | string {
  const named = namedIn(current);
  // The ids an arrow end may name: the tab's, and every element this call adds.
  const known = [
    ...current.elements.map((e) => e.id),
    ...idsOf(ops.flatMap((op) => (op.op === 'add' && op.element ? [op.element] : []))),
  ];
  const withEnds = (element: Record<string, unknown>): Record<string, unknown> | string => {
    const resolved = resolveArrowEnds([element], known);
    return 'error' in resolved ? resolved.error : (resolved.elements[0] as Record<string, unknown>);
  };
  const out: unknown[] = [];
  for (const [i, op] of ops.entries()) {
    const n = i + 1;
    if (op.op === 'add') {
      if (!op.element) return `ops[${n}]: add needs "element"`;
      const drawn = packFreehandPoints([op.element], 'the added element');
      if ('error' in drawn) return `ops[${n}]: ${drawn.error}`;
      const given = drawn.elements[0] as Record<string, unknown>;
      const valueIssue = elementsIssue([given], 'the added element');
      if (valueIssue) return `ops[${n}]: ${valueIssue}`;
      const element = withEnds(given);
      if (typeof element === 'string') return `ops[${n}]: ${element}`;
      out.push({ op: 'add', element });
    } else if (op.op === 'update') {
      if (!op.elementId || !op.element) return `ops[${n}]: update needs "elementId" and "element"`;
      const stored = named(op.elementId);
      // New points for a stroke are packed as an added one's are: its box and its block, together.
      let given = op.element;
      if (stored?.type === 'freehand' && given.points !== undefined) {
        const drawn = packFreehandPoints(
          [{ ...given, type: 'freehand' }],
          `element "${op.elementId}"`,
        );
        if ('error' in drawn) return `ops[${n}]: ${drawn.error}`;
        const { x, y, width, height, packedPoints } = drawn.elements[0] as Record<string, unknown>;
        const { points: _points, ...rest } = given;
        given = { ...rest, x, y, width, height, packedPoints };
      }
      const ended = withEnds(stored?.type === 'arrow' ? { type: 'arrow', ...given } : given);
      if (typeof ended === 'string') return `ops[${n}]: ${ended}`;
      const fields = { ...ended };
      if (stored?.type === 'arrow' && given.type === undefined) delete fields.type;
      if (stored && fields.id === stored.id) delete fields.id;
      if (stored && fields.type === stored.type) delete fields.type;
      out.push({ op: 'set', target: targetOf(op.elementId, stored), fields });
    } else {
      if (!op.elementId) return `ops[${n}]: remove needs "elementId"`;
      out.push({ op: 'rm', target: targetOf(op.elementId, named(op.elementId)) });
    }
  }
  return out;
}

// The base of an ops changeset: the revision the model read (`read_document`'s `rev`, else the
// tab as loaded now) and the fingerprint of every existing element its ops name, by id or ref, taken
// from the tab as loaded now, so a person's change since is overwritten only on the fields the ops set.
export function baseFor(ops: readonly McpOp[], current: Tab & { rev: number }, rev?: number) {
  const named = namedIn(current);
  const elements: Record<string, string> = {};
  for (const op of ops) {
    const el = op.elementId ? named(op.elementId) : undefined;
    if (el) elements[el.id] = elementFingerprint(el);
  }
  return { rev: rev ?? current.rev, elements };
}

// The base of an edits changeset: the revision the model read, and every element as loaded now, since the text may
// name any of them; a person's change since is overwritten only on the fields the edits set.
export function editsBase(current: Tab & { rev: number }, rev?: number) {
  const elements: Record<string, string> = {};
  for (const el of current.elements) elements[el.id] = elementFingerprint(el);
  return { rev: rev ?? current.rev, elements };
}

// A whole-tab body from the tool's graph, Mermaid, template or elements input.
export function replaceBodyFrom(args: {
  graph?: unknown;
  mermaid?: string;
  template?: string;
  elements?: unknown[];
  layout?: 'auto' | 'preserve';
  theme?: string;
  finish?: Finish;
  font?: string;
  name?: string;
}): ChangesetReplaceBody {
  const source = args.graph
    ? { graph: args.graph }
    : args.mermaid
      ? { mermaid: args.mermaid }
      : args.template
        ? { template: args.template }
        : { elements: args.elements ?? [] };
  return {
    ...source,
    ...(args.layout ? { layout: args.layout } : {}),
    ...(args.theme ? { theme: args.theme } : {}),
    ...(args.finish ? { finish: args.finish } : {}),
    ...(args.font ? { font: args.font } : {}),
    ...(args.name ? { name: args.name } : {}),
  };
}

// What the model reads when the api refuses a changeset: the route's own text (the engine's
// rejection, a conflict, a held element), never reported as an Error (it is model-correctable).
export function changesetErrorText(err: ApiError): string {
  try {
    const body = JSON.parse(err.body) as {
      error?: string;
      text?: string;
      message?: string;
      held?: { id: string; by: { name: string } }[];
      conflicts?: { id: string; reason: string }[];
    };
    if (body.error === READ_ONLY_TOKEN_CODE)
      return `${READ_ONLY_TOKEN_CODE}: ${READ_ONLY_TOKEN_WORDS}`;
    if (body.text) return body.text;
    if (body.held?.length) {
      const who = body.held.map((h) => `${h.id} (held by ${h.by.name})`).join(', ');
      return `elements_held: a person has selected ${who}. Leave those elements out, or try again once they let go.`;
    }
    if (body.conflicts?.length) {
      const what = body.conflicts.map((c) => `${c.id} ${c.reason}`).join(', ');
      return `changeset_conflict: changed since you read it: ${what}. Read the tab again (read_document) and redo the edit.`;
    }
    return [body.error, body.message].filter(Boolean).join(': ') || `api ${err.status}`;
  } catch {
    return err.message;
  }
}

// A 4xx from the changeset route is the model's to correct; anything else is a fault.
export function isChangesetRefusal(err: unknown): err is ApiError {
  return err instanceof ApiError && err.status >= 400 && err.status < 500;
}
