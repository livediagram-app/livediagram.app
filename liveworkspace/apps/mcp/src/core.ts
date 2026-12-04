// The core verbs, always listed (liveworkspace/docs/specs/021-mcp/mcp.md "Three layers"): nine tools that work on
// any item by its ref, each mapped onto the app's own tools, plus the two that reach an app's editing tools.
import { APPS, CREATE_KINDS, KINDS, appOfKind, parseRef, refOf, type AppSpec } from './apps';
import { nameRewriter, rewriteUnquoted, type AppCatalogue, type ListedTool } from './catalogue';
import { TokenRefused, type ToolResult } from './app-client';

// What a core verb needs from the request: the apps this connection may reach, each one's catalogue, and a call
// to an app's own tool by its own name.
export type CoreContext = {
  allowed: readonly AppSpec[];
  catalogue: (spec: AppSpec) => Promise<AppCatalogue>;
  call: (spec: AppSpec, appTool: string, args: Record<string, unknown>) => Promise<ToolResult>;
  // The app's own MCP guidance, for list_app_tools; absent (the eval), none is given.
  guide?: (spec: AppSpec) => Promise<string>;
};

const REF = {
  type: 'string',
  description:
    'The item’s ref, "<kind>:<id>" (such as "diagram:Ab3dE"), as find_items or create_item answer it.',
};

const KIND_LIST =
  'diagram (livediagram), doc (livedocuments: slide decks, articles, infographics), plan (liveplanner: boards of ' +
  'cards, sheets, forms, dashboards), design (livedesign: logos, social posts, mockups), knowledgebase ' +
  '(liveknowledge: a team wiki)';

const APP_TOOL_INPUT = {
  type: 'object',
  properties: {
    tool: { type: 'string', description: 'The tool’s name, as list_app_tools gives it.' },
    arguments: { type: 'object', description: 'Its arguments, as its input schema says.' },
    ref: {
      type: 'string',
      description:
        'The item it works on, as a ref ("plan:<id>"): it goes in as the tool’s own id argument, so that can be left out.',
    },
  },
  required: ['tool'],
  additionalProperties: false,
};

export const CORE_TOOLS: readonly ListedTool[] = [
  {
    name: 'find_items',
    title: 'Find items',
    description:
      'Find the person’s items by name across their liveworkspace apps: ' +
      KIND_LIST +
      '. Answers each match with its ref ("diagram:<id>"), which every other tool takes. Pass kind to look in one ' +
      'app only, and where "archived" or "trash" to look there. Not for what a knowledgebase says: for that, ' +
      'search_knowledge_pages (list_app_tools with kind "knowledgebase").',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Words in the item’s name. Left out: the most recent.',
        },
        kind: { type: 'string', enum: [...KINDS], description: 'Only this kind of item.' },
        where: {
          type: 'string',
          enum: ['library', 'archived', 'trash'],
          description: 'Where to look: the library (default), archived items, or the Trash.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          description: 'At most this many per app (default 20).',
        },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'read_item',
    title: 'Read an item',
    description:
      'Read one item by its ref: a diagram’s, doc’s, plan’s or design’s tabs and what is on them; ' +
      'a knowledgebase’s page tree. For more detail use the kind’s own tools from list_app_tools: a plan’s ' +
      'cards (list_cards), a sheet’s cells (read_sheet), a knowledgebase page (read_knowledge_page).',
    inputSchema: {
      type: 'object',
      properties: {
        ref: REF,
        tabId: { type: 'string', description: 'Only this tab (not for a knowledgebase).' },
      },
      required: ['ref'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'create_item',
    title: 'Create an item',
    description:
      'Make a new item: a diagram, a slide deck, an article, an infographic, a plan, a design or a knowledgebase. ' +
      'It starts blank (a plan from the kanban template), or from a template (each kind’s list_*_templates tool lists them; list_app_tools). ' +
      'Answers its ref. To fill it (boxes and arrows, slides, article text, cards, pages) use the kind’s editing ' +
      'tools: list_app_tools.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: {
          type: 'string',
          enum: Object.keys(CREATE_KINDS),
          description:
            'What to make. A deck, an article and an infographic are docs (livedocuments).',
        },
        name: { type: 'string', description: 'Its name. Keep it short: at most 60 characters.' },
        template: {
          type: 'string',
          description: 'Start from this template kind instead (not for a knowledgebase page tree).',
        },
        theme: { type: 'string', description: 'A preset theme id (not for a knowledgebase).' },
        style: {
          type: 'string',
          description:
            'A doc or diagram only: its whole look in one choice, "auto" to suit its name, or a recipe: for a doc ' +
            'such as formal-report, product-pitch, keynote, technical, workshop (livedocuments://guide/styles), for a ' +
            'diagram such as architecture, process, business, mind-map, workshop (livediagram://guide/styles). A theme ' +
            'given wins over the recipe’s. A diagram left without one is dressed to suit its name.',
        },
        font: {
          type: 'string',
          description: 'A doc or diagram only: its typeface, such as inter, lora, poppins.',
        },
      },
      required: ['kind', 'name'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'share_item',
    title: 'Share an item',
    description:
      'Make or change an item’s share link: what it grants ("participate" by default, or "view", "edit") and ' +
      'when it stops working. Answers the link.',
    inputSchema: {
      type: 'object',
      properties: {
        ref: REF,
        role: {
          type: 'string',
          enum: ['participate', 'view', 'edit'],
          description: 'What the link grants: "participate" (default), "view" or "edit".',
        },
        expiry: {
          type: 'string',
          enum: ['never', 'week', 'month', 'sixMonths'],
          description: 'When the link stops working: "never" (default).',
        },
      },
      required: ['ref'],
      additionalProperties: false,
    },
    // A link opens the item to anyone who has it (an edit link to change or delete it), so a client asks first.
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
  {
    name: 'rename_item',
    title: 'Rename an item',
    description: 'Rename an item by its ref.',
    inputSchema: {
      type: 'object',
      properties: { ref: REF, name: { type: 'string', description: 'The new name.' } },
      required: ['ref', 'name'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'style_item',
    title: 'Restyle an item',
    description:
      'Change an item’s theme (and font, finish) at any time, on one tab or all; colours set by hand stay. ' +
      'A doc or diagram also takes a whole look.',
    inputSchema: {
      type: 'object',
      properties: {
        ref: REF,
        tab: { type: 'string', description: 'One tab’s id; every tab when left out.' },
        theme: { type: 'string', description: 'A preset theme id.' },
        font: { type: 'string', description: 'A font id.' },
        finish: {
          type: 'string',
          enum: ['flexible', 'professional', 'sketch', 'marker'],
          description: 'How shapes are drawn (not a knowledgebase).',
        },
        style: {
          type: 'string',
          description: 'A doc or diagram only: a whole look, as create_item’s, or "auto".',
        },
      },
      required: ['ref'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'trash_item',
    title: 'Move an item to the Trash',
    description: 'Move an item to the Trash. restore_item brings it back.',
    inputSchema: {
      type: 'object',
      properties: { ref: REF },
      required: ['ref'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
  {
    name: 'restore_item',
    title: 'Restore an item',
    description: 'Bring an item back from the Trash (find_items with where "trash" lists them).',
    inputSchema: {
      type: 'object',
      properties: { ref: REF },
      required: ['ref'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'list_app_tools',
    title: 'List a kind’s editing tools',
    description:
      'The editing tools for one kind of item, beyond these core ones: a diagram’s boxes and arrows, a doc’s ' +
      'slides and article text, a plan’s cards, sheets and forms, a design’s pages, a knowledgebase’s ' +
      'pages, plus each kind’s comments, templates, pictures and automations. Without tools: each tool’s ' +
      'name, what it does and whether it only reads. With tools: those tools’ full descriptions and input ' +
      'schemas. read_with_app_tool runs a tool that only reads; change_with_app_tool runs one that changes something.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: [...KINDS], description: KIND_LIST },
        tools: {
          type: 'array',
          items: { type: 'string' },
          maxItems: 10,
          description: 'Tool names (from the list without this) to describe in full.',
        },
      },
      required: ['kind'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'read_with_app_tool',
    title: 'Read with an editing tool',
    description:
      'Call one of the tools list_app_tools marks readOnly (list_cards, read_plan_sheet, search_knowledge_pages, ' +
      'view_diagram_tab...) with its arguments, as its input schema says. It only reads; a tool that changes ' +
      'something runs through change_with_app_tool.',
    inputSchema: APP_TOOL_INPUT,
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'change_with_app_tool',
    title: 'Change with an editing tool',
    description:
      'Call one of the tools list_app_tools marks as changing something (update_diagram, change_cards, ' +
      'write_article, change_plan_sheet, write_knowledge_page...) with its arguments, as its input schema says. ' +
      'A tool that only reads runs through read_with_app_tool.',
    inputSchema: APP_TOOL_INPUT,
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
];

export const CORE_NAMES: ReadonlySet<string> = new Set(CORE_TOOLS.map((t) => t.name));

export function textResult(value: unknown, isError = false): ToolResult {
  return {
    content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }],
    ...(isError ? { isError: true } : {}),
  };
}

const refused = (message: string) => textResult(message, true);

function allowedSpec(ctx: CoreContext, spec: AppSpec | null): AppSpec | null {
  return spec && ctx.allowed.some((a) => a.app === spec.app) ? spec : null;
}

function notAllowed(kind: string): ToolResult {
  return refused(
    `This connection may not reach ${kind} items: they were left unticked when it was approved. Connect again to tick them.`,
  );
}

function byRef(ctx: CoreContext, args: Record<string, unknown>) {
  const parsed = parseRef(args.ref);
  if (!parsed)
    return {
      error: refused(
        `ref must be "<kind>:<id>", the kind one of ${KINDS.join(', ')} (find_items answers refs).`,
      ),
    };
  if (!allowedSpec(ctx, parsed.spec)) return { error: notAllowed(parsed.spec.kind) };
  return { spec: parsed.spec, id: parsed.id };
}

// The matches an app's find, list_trash or create tool answered, each marked with its ref: the first array of
// objects with an id in its structured answer, or the answer itself when it is one item.
function withRefs(spec: AppSpec, result: ToolResult): Record<string, unknown>[] {
  const structured = result.structuredContent ?? parseText(result);
  if (!structured) return [];
  for (const value of Object.values(structured)) {
    if (Array.isArray(value) && value.every((v) => v && typeof v === 'object'))
      return (value as Record<string, unknown>[]).map((entry) => mark(spec, entry));
  }
  return [];
}

function mark(spec: AppSpec, entry: Record<string, unknown>): Record<string, unknown> {
  const id =
    typeof entry.id === 'string'
      ? entry.id
      : typeof entry[spec.idParam] === 'string'
        ? entry[spec.idParam]
        : null;
  return id
    ? { ref: refOf(spec, id as string), kind: spec.kind, ...entry }
    : { kind: spec.kind, ...entry };
}

function parseText(result: ToolResult): Record<string, unknown> | null {
  const text = result.content.find((c) => c.type === 'text')?.text;
  if (!text) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function errorText(result: ToolResult): string {
  return result.content.find((c) => c.type === 'text')?.text ?? 'failed';
}

// An app's Trash narrowed as find_items narrows a library: list_trash takes no query or limit, so the words (each in
// the name, case aside) and a limit asked for are applied here, or the whole Trash came back whatever was asked.
function inTrash(
  items: Record<string, unknown>[],
  query: unknown,
  limit: number | undefined,
): Record<string, unknown>[] {
  const words = typeof query === 'string' ? query.toLowerCase().split(/\s+/).filter(Boolean) : [];
  const found = words.length
    ? items.filter((item) => {
        const name = typeof item.name === 'string' ? item.name.toLowerCase() : '';
        return words.every((word) => name.includes(word));
      })
    : items;
  return limit ? found.slice(0, limit) : found;
}

async function findItems(ctx: CoreContext, args: Record<string, unknown>): Promise<ToolResult> {
  const kind = typeof args.kind === 'string' ? args.kind : null;
  const only = kind ? allowedSpec(ctx, appOfKind(kind)) : null;
  if (kind && !only)
    return appOfKind(kind) ? notAllowed(kind) : refused(`kind must be one of ${KINDS.join(', ')}.`);
  const specs = only ? [only] : ctx.allowed;
  const where = args.where === 'trash' || args.where === 'archived' ? args.where : 'library';
  const limit =
    typeof args.limit === 'number' ? Math.min(50, Math.max(1, Math.floor(args.limit))) : undefined;
  const answers = await Promise.all(
    specs.map(async (spec) => {
      try {
        const result =
          where === 'trash'
            ? await ctx.call(spec, spec.core.listTrash, {})
            : await ctx.call(spec, spec.core.find, {
                ...(typeof args.query === 'string' && args.query ? { query: args.query } : {}),
                ...(where === 'archived' ? { archived: true } : {}),
                ...(limit ? { limit } : {}),
              });
        if (result.isError) return { spec, error: errorText(result) };
        const found = withRefs(spec, result);
        return { spec, items: where === 'trash' ? inTrash(found, args.query, limit) : found };
      } catch (err) {
        if (err instanceof TokenRefused) throw err;
        return { spec, error: err instanceof Error ? err.message : 'failed' };
      }
    }),
  );
  const items = answers.flatMap((a) => a.items ?? []);
  const failed = answers.filter((a) => a.error).map((a) => ({ kind: a.spec.kind, error: a.error }));
  const value = { count: items.length, items, ...(failed.length ? { failed } : {}) };
  return { ...textResult(value), structuredContent: value };
}

async function createItem(ctx: CoreContext, args: Record<string, unknown>): Promise<ToolResult> {
  const made = typeof args.kind === 'string' ? CREATE_KINDS[args.kind] : undefined;
  if (!made) return refused(`kind must be one of ${Object.keys(CREATE_KINDS).join(', ')}.`);
  const spec = allowedSpec(ctx, appOfKind(made.kind));
  if (!spec) return notAllowed(made.kind);
  const template =
    typeof args.template === 'string' && args.template ? args.template : made.template;
  const theme = typeof args.theme === 'string' && args.theme ? args.theme : undefined;
  // A doc's or a diagram's look, as their create tools take it; no other app has one.
  const look =
    spec.kind === 'doc' || spec.kind === 'diagram'
      ? {
          ...(typeof args.style === 'string' && args.style ? { style: args.style } : {}),
          ...(typeof args.font === 'string' && args.font ? { font: args.font } : {}),
        }
      : {};
  const appArgs: Record<string, unknown> =
    spec.kind === 'knowledgebase'
      ? { name: args.name, ...(template ? { template } : {}) }
      : {
          name: args.name,
          // An app makes nothing without a tab: a blank one when no template is named.
          tabs: [template ? { template } : { elements: [] }],
          ...(theme ? { theme } : {}),
          ...look,
        };
  const result = await ctx.call(spec, spec.core.create, appArgs);
  if (result.isError) return inCoreWords(ctx, spec, result);
  return withRef(spec, result);
}

// An answer about one item, with its ref added where the answer names the item's id.
function withRef(spec: AppSpec, result: ToolResult): ToolResult {
  const structured = result.structuredContent ?? parseText(result);
  const id = structured?.[spec.idParam] ?? structured?.id;
  if (!structured || typeof id !== 'string') return result;
  const value = { ref: refOf(spec, id), ...structured };
  return { ...textResult(value), structuredContent: value };
}

async function listAppTools(ctx: CoreContext, args: Record<string, unknown>): Promise<ToolResult> {
  const kind = typeof args.kind === 'string' ? args.kind : '';
  const spec = allowedSpec(ctx, appOfKind(kind));
  if (!spec)
    return appOfKind(kind) ? notAllowed(kind) : refused(`kind must be one of ${KINDS.join(', ')}.`);
  const catalogue = await ctx.catalogue(spec);
  const asked = Array.isArray(args.tools) ? args.tools.filter((t) => typeof t === 'string') : [];
  if (asked.length === 0) {
    const tools = catalogue.tools.map((t) => ({
      name: t.name,
      does: firstSentence(t.description ?? ''),
      readOnly: isReadOnly(t),
    }));
    // The app's own guidance, as its MCP gives every client; a failure to read it leaves it out.
    const guide = ctx.guide
      ? await ctx.guide(spec).catch((err: unknown) => {
          if (err instanceof TokenRefused) throw err;
          return '';
        })
      : '';
    const value = {
      kind: spec.kind,
      app: spec.app,
      ...(guide ? { guide } : {}),
      tools,
      next: 'list_app_tools with tools: [names] for their input schemas, then read_with_app_tool (readOnly) or change_with_app_tool.',
    };
    return { ...textResult(value), structuredContent: value };
  }
  const found = catalogue.tools.filter((t) => asked.includes(t.name));
  const unknown = asked.filter((name) => !found.some((t) => t.name === name));
  const value = {
    kind: spec.kind,
    tools: found.map((t) => ({
      name: t.name,
      description: t.description,
      readOnly: isReadOnly(t),
      inputSchema: t.inputSchema,
    })),
    ...(unknown.length
      ? {
          unknown,
          // A guessed name still finds its tool in this one call: every name this kind has.
          available: catalogue.tools.map((t) => ({ name: t.name, readOnly: isReadOnly(t) })),
        }
      : {}),
  };
  return { ...textResult(value), structuredContent: value };
}

/**
 * The core verbs, with list_app_tools naming every editing tool each kind has (read-only ones apart), so an assistant
 * can ask for the schemas it needs in one call rather than listing the names first. Without catalogues: as they are.
 */
export function coreToolsWith(catalogues: readonly AppCatalogue[]): ListedTool[] {
  if (catalogues.length === 0) return [...CORE_TOOLS];
  const lines = catalogues.map((c) => {
    const reads = c.tools.filter(isReadOnly).map((t) => t.name);
    const changes = c.tools.filter((t) => !isReadOnly(t)).map((t) => t.name);
    return `${c.spec.kind}: reads ${reads.join(', ')}; changes ${changes.join(', ')}.`;
  });
  return CORE_TOOLS.map((tool) =>
    tool.name === 'list_app_tools'
      ? {
          ...tool,
          description: `${tool.description} Each kind’s tools, to name in tools:\n${lines.join('\n')}`,
        }
      : tool,
  );
}

// The item an editing tool works on, said as the app wants it: a ref (on the verb, in the arguments, or under the
// kind's own name) becomes the tool's id argument, and a ref given as that id loses its "<kind>:" prefix.
function withAppId(
  spec: AppSpec,
  tool: ListedTool,
  given: Record<string, unknown>,
  ref: unknown,
): Record<string, unknown> {
  const properties =
    (tool.inputSchema as { properties?: Record<string, unknown> }).properties ?? {};
  if (!(spec.idParam in properties)) return given;
  const args = { ...given };
  const current = args[spec.idParam];
  const asRef = (value: unknown) => {
    const parsed = parseRef(value);
    return parsed && parsed.spec.app === spec.app ? parsed.id : null;
  };
  if (typeof current === 'string') {
    const id = asRef(current);
    if (id) args[spec.idParam] = id;
    return args;
  }
  for (const key of ['ref', spec.kind, 'id']) {
    const value = args[key];
    if (typeof value !== 'string' || key in properties) continue;
    args[spec.idParam] = asRef(value) ?? value;
    delete args[key];
    return args;
  }
  const id = asRef(ref);
  if (id) args[spec.idParam] = id;
  return args;
}

// What a tool does, in a line: its description's first sentence after the "For a ..." opening.
function firstSentence(description: string): string {
  const body = description.replace(/^For [^.]*\(\w+\)\.\s*/, '');
  const end = body.search(/[.!?](\s|$)/);
  const sentence = end === -1 ? body : body.slice(0, end + 1);
  return sentence.length > 200 ? `${sentence.slice(0, 199)}…` : sentence;
}

/** Which app an editing tool's name belongs to, among the allowed apps. */
export async function appOfTool(
  ctx: CoreContext,
  name: string,
): Promise<{ spec: AppSpec; appTool: string; readOnly: boolean; tool: ListedTool } | null> {
  for (const spec of ctx.allowed) {
    // An app that can't be reached has no tools to find; the others are still looked through.
    const catalogue = await ctx.catalogue(spec).catch((err: unknown) => {
      if (err instanceof TokenRefused) throw err;
      return null;
    });
    const appTool = catalogue?.toApp.get(name);
    const listed = catalogue?.tools.find((t) => t.name === name);
    if (appTool && listed) return { spec, appTool, readOnly: isReadOnly(listed), tool: listed };
  }
  return null;
}

/** Whether an app tool only reads, as its own annotations say. */
function isReadOnly(tool: ListedTool): boolean {
  return tool.annotations?.readOnlyHint === true;
}

async function callEditingTool(
  ctx: CoreContext,
  verb: 'read_with_app_tool' | 'change_with_app_tool',
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const name = typeof args.tool === 'string' ? args.tool : '';
  if (CORE_NAMES.has(name)) return refused(`${name} is a core tool: call it directly.`);
  const found = await appOfTool(ctx, name);
  if (!found)
    return refused(`No tool named "${name}" here. list_app_tools lists each kind’s tools.`);
  // Reading and changing never share a tool (Claude's connector directory refuses one that does both).
  const readOnly = found.readOnly;
  if (verb === 'read_with_app_tool' && !readOnly)
    return refused(`${name} changes something: call it through change_with_app_tool.`);
  if (verb === 'change_with_app_tool' && readOnly)
    return refused(`${name} only reads: call it through read_with_app_tool.`);
  const toolArgs =
    args.arguments && typeof args.arguments === 'object'
      ? (args.arguments as Record<string, unknown>)
      : {};
  return ctx.call(found.spec, found.appTool, withAppId(found.spec, found.tool, toolArgs, args.ref));
}

/**
 * A core verb's refusal in this server's words: the app's tools it names for what a core verb does (`restore_doc`,
 * `find_docs`) become that verb, so an assistant is pointed at the tool it just used the family of. Quoted words
 * (a name someone gave) stay; an answer that is not a refusal is as the app gave it.
 */
async function inCoreWords(
  ctx: CoreContext,
  spec: AppSpec,
  result: ToolResult,
): Promise<ToolResult> {
  if (!result.isError) return result;
  const catalogue = await ctx.catalogue(spec).catch((err: unknown) => {
    if (err instanceof TokenRefused) throw err;
    return null;
  });
  if (!catalogue) return result;
  const here = new Map([...catalogue.toApp].map(([name, own]) => [own, name]));
  const core: [string, string][] = [
    [spec.core.find, 'find_items'],
    [spec.core.listTrash, 'find_items'],
    [spec.core.create, 'create_item'],
    [spec.core.share, 'share_item'],
    [spec.core.rename, 'rename_item'],
    [spec.core.trash, 'trash_item'],
    [spec.core.restore, 'restore_item'],
    [spec.core.style, 'style_item'],
  ];
  const renames = new Map<string, string>();
  for (const [own, verb] of core) {
    renames.set(own, verb);
    const name = here.get(own);
    if (name) renames.set(name, verb);
  }
  const rewrite = nameRewriter(renames);
  return {
    ...result,
    content: result.content.map((part) =>
      part.type === 'text' && typeof part.text === 'string'
        ? { ...part, text: rewriteUnquoted(part.text, rewrite) }
        : part,
    ),
  };
}

/** Runs a core verb; null when the name is not one. */
export async function runCore(
  ctx: CoreContext,
  name: string,
  args: Record<string, unknown>,
): Promise<ToolResult | null> {
  switch (name) {
    case 'find_items':
      return findItems(ctx, args);
    case 'create_item':
      return createItem(ctx, args);
    case 'list_app_tools':
      return listAppTools(ctx, args);
    case 'read_with_app_tool':
    case 'change_with_app_tool':
      return callEditingTool(ctx, name, args);
    case 'read_item':
    case 'share_item':
    case 'rename_item':
    case 'trash_item':
    case 'style_item':
    case 'restore_item': {
      const target = byRef(ctx, args);
      if ('error' in target) return target.error!;
      const { spec, id } = target as { spec: AppSpec; id: string };
      return inCoreWords(ctx, spec, await coreCall(ctx, name, spec, id, args));
    }
    default:
      return null;
  }
}

const STYLE_FIELDS = ['theme', 'font', 'finish', 'style'] as const;

// style_item as the app's own style tool: a knowledgebase has one look and no finish, only a doc or diagram takes a
// whole look.
function styleCall(
  ctx: CoreContext,
  spec: AppSpec,
  idArg: Record<string, string>,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const given = Object.fromEntries(
    STYLE_FIELDS.filter((k) => typeof args[k] === 'string').map((k) => [k, args[k]]),
  );
  const refuse = (text: string) =>
    Promise.resolve({ content: [{ type: 'text' as const, text }], isError: true });
  if (Object.keys(given).length === 0)
    return refuse('Give at least one of theme, font, finish and style.');
  if (given.style !== undefined && spec.kind !== 'doc' && spec.kind !== 'diagram')
    return refuse(
      '"style" (a whole look) is a doc’s or a diagram’s: give a theme, font or finish instead.',
    );
  if (spec.kind === 'knowledgebase' && (given.finish !== undefined || typeof args.tab === 'string'))
    return refuse(
      'A knowledgebase has one look and no finish: give its theme or font (style_knowledgebase, by list_app_tools, takes its sizes too).',
    );
  return ctx.call(spec, spec.core.style, {
    ...idArg,
    ...(typeof args.tab === 'string' ? { tabId: args.tab } : {}),
    ...given,
  });
}

// One of the verbs on a single item, as its app's own tool.
function coreCall(
  ctx: CoreContext,
  name: string,
  spec: AppSpec,
  id: string,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const idArg = { [spec.idParam]: id };
  if (name === 'read_item')
    return ctx.call(spec, spec.core.read, {
      ...idArg,
      ...(typeof args.tabId === 'string' && spec.kind !== 'knowledgebase'
        ? { tabId: args.tabId }
        : {}),
    });
  if (name === 'share_item')
    return ctx.call(spec, spec.core.share, {
      ...idArg,
      ...(typeof args.role === 'string' ? { role: args.role } : {}),
      ...(typeof args.expiry === 'string' ? { expiry: args.expiry } : {}),
    });
  if (name === 'rename_item')
    return ctx.call(spec, spec.core.rename, { ...idArg, name: args.name });
  if (name === 'trash_item') return ctx.call(spec, spec.core.trash, idArg);
  if (name === 'style_item') return styleCall(ctx, spec, idArg, args);
  return ctx.call(spec, spec.core.restore, idArg);
}

export { APPS };
