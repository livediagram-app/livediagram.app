// The route manifest: the single declarative description of the `/api/*` REST
// surface (docs/specs/015-api/api-documentation.md). Each entry names one endpoint's method, path template,
// auth mode, summary, request/response body, and meaningful status codes. The
// worker dispatch (index.ts → routes/*.ts) is segment-based and imperative, so
// THIS array is the declaration of the surface, and `route-parity.test.ts` pins
// it to the real handlers by probing the running dispatch: a path the worker
// serves without a manifest entry (or a manifest entry the worker doesn't
// serve) turns CI red.
//
// `requestSchema` / `responseSchema` are either a component name (a key of the
// generated COMPONENT_SCHEMAS, itself derived from @liveplanner/api-schema) or
// an inline JSON Schema for the small envelopes that wrap a payload. Path
// parameters are derived from the `{param}` placeholders in `path` by
// project.ts, so they aren't repeated here.

import { TAB_VIEW_NAMES, TEAM_RECENT_INCLUDE, TEAM_RECENT_LIMIT } from '@liveplanner/api-schema';
import { NAME_MAX_LENGTH } from '@liveplanner/project';
import { FIND_QUERY_MAX_LENGTH, VIEW_BUDGET_MAX } from '@liveplanner/project-views';
import type { BodySchema } from '@liveworkspace/api-kit/openapi-types';
import { TAB_DELTA_OPENAPI } from '@liveworkspace/api-kit/tab-delta-door';

/** How a caller authenticates (docs/specs/014-identity/auth-and-guest-access.md):
 *  - `public`: no identity required.
 *  - `guest-or-clerk`: the guest `X-Owner-Id` header OR a Bearer credential
 *    (an account access token or an API token).
 *  - `clerk`: a Bearer credential only (account access token or API token); guests are
 *    rejected. */
export type AuthMode = 'public' | 'guest-or-clerk' | 'clerk';

interface QueryParam {
  name: string;
  required: boolean;
  description: string;
}

const SHEET_TAB_QUERY: QueryParam = {
  name: 'tabId',
  required: false,
  description:
    "The tab a tab-scoped link reaches (required on one); a GET's tabId also narrows to that tab's sheets.",
};

const ITEM_TAB_QUERY: QueryParam = {
  name: 'tabId',
  required: false,
  description:
    'The tab a tab-scoped share link is confined to; the call then reaches only the items that tab shows.',
};

export interface RouteSpec {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** Path template under the server base, e.g. `/projects/{id}/tabs/{tabId}`. */
  path: string;
  /** Top-level resource segment, matching index.ts's dispatch switch. Used by
   *  the drift test to assert manifest/handler parity. */
  segment: string;
  tag: string;
  summary: string;
  auth: AuthMode;
  /** Whether an external API-token holder would realistically call this (vs a
   *  first-party-only / internal endpoint). Surfaced in the doc so integrators
   *  can see the supported surface at a glance. */
  tokenUsable?: boolean;
  /** An old address still served for clients that predate a rename; documented so they are not
   *  surprised, marked so nobody new calls it. */
  deprecated?: boolean;
  query?: QueryParam[];
  requestSchema?: BodySchema;
  responseSchema?: BodySchema;
  /** Media type of the success body. Defaults to `application/json`; the tab render
   *  answers `image/svg+xml`. */
  responseMediaType?: string;
  /** A plain-text form of the success body beside the JSON one (a project view). */
  textResponse?: { description: string };
  /** Meaningful status codes. The first 2xx is the success response; the rest
   *  are documented with the shared Error schema by project.ts. */
  statuses: number[];
}

// Small helpers for the response envelopes the routes wrap payloads in. These
// are the ONLY hand-written shapes; the payloads they reference come from the
// generated component schemas.
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
// With subscriptions on, what the caller's pictures use of their Image Storage, on the list of their images
// (liveworkspace/docs/specs/006-media/media.md "With Pro on"); left out with them off.
const imageStorage = {
  type: 'object',
  description:
    "Only with subscriptions on: what the caller's images use of their tier's Image Storage, in bytes, the largest one image may be, and the owner scope whose tier set them.",
  properties: {
    used: { type: 'integer' },
    limit: { type: 'integer' },
    maxImageBytes: { type: 'integer' },
    owner: { type: ['string', 'null'] },
  },
  required: ['used', 'limit', 'maxImageBytes', 'owner'],
};
const listOf = (key: string, name: string): BodySchema => ({
  type: 'object',
  properties: { [key]: { type: 'array', items: ref(name) } },
  required: [key],
});
// A project name field: the worker shortens it to the name cap rather than
// rejecting it (docs/specs/006-project/name-length.md).
const nameField = {
  type: 'string',
  description:
    `At most ${NAME_MAX_LENGTH} characters; a longer name is stored shortened at a word boundary ` +
    'with an ellipsis, and whitespace runs collapse to one space.',
};
// The project views' query (docs/specs/024-agents/project-views.md): `view` turns the plain read into a
// view, text by default.
const VIEW_COMMON_QUERY = [
  { name: 'view', required: false, description: 'A view instead of the plain read.' },
  {
    name: 'json',
    required: false,
    description: '`1` answers the view as JSON (`OutlineView`, `CommentsView`, …) instead of text.',
  },
  {
    name: 'budget',
    required: false,
    description: `Fit the view to this many tokens (characters ÷ 3), 1 to ${VIEW_BUDGET_MAX}; what it leaves out is named on its last line.`,
  },
  {
    name: 'door',
    required: false,
    description: '`cli` (default) or `mcp`: the syntax of the command the last line names.',
  },
];
const TAB_VIEW_QUERY = [
  {
    ...VIEW_COMMON_QUERY[0]!,
    description: `A view instead of the plain read: ${TAB_VIEW_NAMES.join(', ')}.`,
  },
  ...VIEW_COMMON_QUERY.slice(1),
  {
    name: 'only',
    required: false,
    description: 'outline: one element (a ref, unique prefix or id) and what nests under it.',
  },
  {
    name: 'style',
    required: false,
    description: 'outline: `1` adds the non-default style attributes.',
  },
  {
    name: 'ref',
    required: false,
    description: 'show (required): the element, by ref, unique prefix or id.',
  },
  {
    name: 'q',
    required: false,
    description: `find (required): the text to look for, 1 to ${FIND_QUERY_MAX_LENGTH} characters.`,
  },
  { name: 'all', required: false, description: 'comments: `1` adds resolved threads.' },
];
const PROJECT_VIEW_QUERY = [
  {
    ...VIEW_COMMON_QUERY[0]!,
    description:
      '`overview`: one line per tab, its counts and revision, instead of the plain read.',
  },
  ...VIEW_COMMON_QUERY.slice(1),
];

const wrap = (key: string, name: string): BodySchema => ({
  type: 'object',
  properties: { [key]: ref(name) },
  required: [key],
});

// The gallery's search parameters, shared by the public list and My Shares (docs/specs/025-community/community.md
// "The gallery"): every filter can also be a word in `q` (`#tag`, `category:`, `sort:`, `is:mine`).
const COMMUNITY_QUERY = [
  {
    name: 'q',
    required: false,
    description:
      'Search words: plain terms (title, description, tags), `#tag`, `category:<id>`, `sort:loved|copied`.',
  },
  { name: 'category', required: false, description: 'One category id.' },
  { name: 'tag', required: false, description: 'One tag.' },
  { name: 'sort', required: false, description: '`new` (default), `loved` or `copied`.' },
  { name: 'offset', required: false, description: 'From `nextOffset`.' },
] as const;

export const ROUTE_MANIFEST: RouteSpec[] = [
  // ---- Meta ----
  {
    method: 'GET',
    path: '/openapi.json',
    segment: 'openapi.json',
    tag: 'Meta',
    summary: 'This OpenAPI 3.1 description of the API. Public and unauthenticated.',
    auth: 'public',
    responseSchema: { type: 'object' },
    statuses: [200],
  },
  {
    method: 'GET',
    path: '/capabilities',
    segment: 'capabilities',
    tag: 'Meta',
    summary: 'Which optional server features are configured (e.g. email).',
    auth: 'public',
    responseSchema: 'CapabilitiesResponse',
    statuses: [200],
  },

  // ---- Catalogues (docs/specs/015-api/blueprints/cli.md "Catalogue routes") ----
  {
    method: 'GET',
    path: '/templates',
    segment: 'templates',
    tag: 'Catalogues',
    summary:
      'The template library: its categories and one entry a template, as list_templates gives them.',
    auth: 'public',
    responseSchema: 'TemplateCatalogueResponse',
    statuses: [200, 405],
  },
  {
    method: 'GET',
    path: '/templates/{kind}',
    segment: 'templates',
    tag: 'Catalogues',
    summary:
      'One template, built and read as an outline view; json=1 for the view as JSON. Unknown: 404 unknown_template with the kinds.',
    auth: 'public',
    query: [{ name: 'json', required: false, description: '1 for the outline as JSON.' }],
    responseMediaType: 'text/plain',
    responseSchema: { type: 'string' },
    statuses: [200, 404, 405],
  },
  {
    method: 'GET',
    path: '/schema',
    segment: 'schema',
    tag: 'Catalogues',
    summary: 'The element kinds edit operations make, one line each.',
    auth: 'public',
    responseMediaType: 'text/plain',
    responseSchema: { type: 'string' },
    statuses: [200, 405],
  },
  {
    method: 'GET',
    path: '/schema/{kind}',
    segment: 'schema',
    tag: 'Catalogues',
    summary:
      'One kind: its first size, the aliases set takes with their values, and its stored fields. Unknown: 404 unknown_kind with the kinds.',
    auth: 'public',
    responseMediaType: 'text/plain',
    responseSchema: { type: 'string' },
    statuses: [200, 404, 405],
  },

  // ---- Projects ----
  {
    method: 'GET',
    path: '/projects',
    segment: 'projects',
    tag: 'Plans',
    summary:
      "List the caller's plans (metadata only, no tab contents); archived=1 lists their Archived instead.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [
      {
        name: 'include',
        required: false,
        description: `${TEAM_RECENT_INCLUDE} adds \`teamRecent\`: the ${TEAM_RECENT_LIMIT} newest non-empty plans of the teams the caller has joined, newest first, each with its \`teamName\`.`,
      },
    ],
    responseSchema: {
      type: 'object',
      properties: {
        projects: { type: 'array', items: ref('ProjectSummary') },
        teamRecent: {
          type: 'array',
          items: {
            allOf: [
              ref('ProjectSummary'),
              {
                type: 'object',
                properties: { teamName: { type: 'string' } },
                required: ['teamName'],
              },
            ],
          },
        },
      },
      required: ['projects'],
    },
    statuses: [200, 401],
  },
  {
    method: 'POST',
    path: '/projects',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'Create a plan, optionally seeding it with tabs and filing it in a team and/or folder. ' +
      'An invalid placement refuses the whole create by name (placement_invalid, team_forbidden, ' +
      'folder_not_found, folder_scope_mismatch) or a malformed intent (intent_invalid); nothing is ' +
      'written.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: nameField,
        tabs: {
          type: 'array',
          description:
            'The tabs to seed. A tab may give a `template` in place of `elements`, compiled ' +
            'by the edit-operations engine; a tab it refuses refuses the create (422, with `tabId`).',
          items: {
            anyOf: [
              ref('Tab'),
              {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' },
                  theme: { type: 'string' },
                  template: { type: 'string' },
                },
                required: ['id'],
              },
            ],
          },
        },
        source: {
          anyOf: [ref('ProjectSource'), { type: 'null' }],
          description: 'The agent front door that made it; `mcp` counts as Made by AI.',
        },
        // Placement (docs/specs/013-workspace/folders.md "Placement on create").
        teamId: {
          type: ['string', 'null'],
          description:
            "The team library to file into; absent or null = the caller's My Work. " +
            'Requires a signed-in caller (or API token) who has joined the team.',
        },
        folderId: {
          type: ['string', 'null'],
          description:
            "A folder of the chosen space. null, present, is that space's root chosen on " +
            'purpose; absent with no teamId is no choice, where a default folder may answer.',
        },
        // The creation intent (docs/specs/013-workspace/default-folders.md).
        intent: {
          type: ['object', 'null'],
          description:
            'What the new plan is made as, recorded on it (opensIn, tabKind, templateFamily). tabKind is ' +
            "the first tab's kind: board, sheet, dashboard or form, or empty for a blank first tab; absent is empty. " +
            "With no choice of place, the plan lands in the caller's default folder for it: " +
            'the tab kind default, else the template family default, else the mode default, else ' +
            'the root of My Work. Malformed: intent_invalid (400).',
          properties: {
            mode: ref('EditorMode'),
            tabKind: { anyOf: [ref('CreationTabKind'), { type: 'null' }] },
            templateFamily: { anyOf: [ref('TemplateFamily'), { type: 'null' }] },
          },
          required: ['mode'],
        },
        // The project's own dates, ms since the epoch (docs/specs/015-api/api.md "Project dates").
        createdAt: { type: 'integer' },
        savedAt: { type: 'integer' },
        // Making a project is a use (docs/specs/015-api/api.md "Marking a project used").
        markUsed: {
          type: 'boolean',
          description:
            'Whether making the plan counts as a use of it for the caller, so it joins their ' +
            'Most Used and Recent at once. Default true; send false when making many plans in one go ' +
            '(the editor does for an import of more than one), so they wait until opened. Not a ' +
            'boolean: 400 invalid markUsed.',
        },
      },
      required: ['id', 'name'],
    },
    responseSchema: wrap('project', 'Project'),
    statuses: [201, 400, 401, 403, 404, 410, 413, 422],
  },
  {
    method: 'GET',
    path: '/projects/{id}',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'Get a plan (metadata + tab summaries; tab contents fetched separately), or with `view=overview` one line per tab.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: PROJECT_VIEW_QUERY,
    responseSchema: wrap('project', 'Project'),
    textResponse: { description: 'With `view=overview`: the plan and one line per tab.' },
    statuses: [200, 400, 401, 404, 410],
  },
  {
    method: 'PUT',
    path: '/projects/{id}',
    segment: 'projects',
    tag: 'Plans',
    summary: 'Update a plan name and/or tab order.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: {
        name: nameField,
        tabIds: { type: 'array', items: { type: 'string' } },
      },
    },
    responseSchema: wrap('project', 'Project'),
    statuses: [200, 400, 401, 403, 404, 410],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}',
    segment: 'projects',
    tag: 'Plans',
    summary:
      "Move a plan to the Trash, restorable for 7 days on Free or 30 on Pro (the plan of the space's owner); the 204 names the purge date in X-Trash-Purge-At (epoch ms). With permanent=true, delete it for good. 410 when it is already in the Trash (without permanent).",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [
      {
        name: 'permanent',
        required: false,
        description:
          '"true" deletes the plan for good instead of moving it to the Trash; also purges one already in the Trash.',
      },
    ],
    statuses: [204, 401, 403, 404, 410],
  },
  {
    method: 'GET',
    path: '/projects/{id}/shared-tabs',
    segment: 'projects',
    tag: 'Plans',
    summary: 'Count the tabs a delete would leave in other plans.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: wrap('sharedTabs', 'SharedTabsSummary'),
    statuses: [200, 400, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/tabs/{tabId}/link',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'Add to Plan: share a tab another of your plans holds (`from`) with this one. Both keep the tab, and an edit in either reaches the other.',
    auth: 'guest-or-clerk',
    requestSchema: {
      type: 'object',
      properties: { from: { type: 'string' } },
      required: ['from'],
    },
    responseSchema: wrap('tab', 'TabRecord'),
    statuses: [200, 400, 401, 403, 404, 409],
  },
  {
    method: 'POST',
    path: '/projects/{id}/copy',
    segment: 'projects',
    tag: 'Plans',
    summary: "Duplicate a plan into the caller's files.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: { type: 'object', properties: { name: nameField } },
    responseSchema: wrap('project', 'Project'),
    statuses: [201, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/archive',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'Move a plan the caller owns to their Archived: out of every list, its share links ended, its Recent and Inbox entries removed for everyone.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: wrap('project', 'ProjectSummary'),
    statuses: [200, 401, 403, 404, 409],
  },
  {
    method: 'POST',
    path: '/projects/{id}/unarchive',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'Move an archived plan out of Archived: to the top of My Work, or the folder (folderId) or team (teamId) named.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: { folderId: { type: ['string', 'null'] }, teamId: { type: ['string', 'null'] } },
    },
    responseSchema: wrap('project', 'ProjectSummary'),
    statuses: [200, 400, 401, 403, 404, 409],
  },
  {
    method: 'GET',
    path: '/projects/{id}/tabs/{tabId}',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'Get the full contents (elements) of one tab, with its revision (`rev`, also the weak `ETag`): what a changeset base names.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: TAB_VIEW_QUERY,
    responseSchema: wrap('tab', 'TabRecord'),
    textResponse: {
      description:
        'With `view`: the tab as text, its first line the header with `rev`. A ref that names nothing is 404 `target_not_found`, several 400 `target_ambiguous`, each with candidates (`RefErrorBody`).',
    },
    statuses: [200, 400, 401, 403, 404, 410],
  },
  {
    method: 'PUT',
    path: '/projects/{id}/tabs/{tabId}',
    segment: 'projects',
    tag: 'Plans',
    summary: `The editor's whole-tab save: create or replace one tab and its elements, merged with every changeset the editor had not seen (\`X-Changeset-Seen\`). An API token is refused with 405 \`use_changesets\`: scripts and agents write tabs with changesets. A new or changed tab name is stored shortened to ${NAME_MAX_LENGTH} characters.`,
    auth: 'guest-or-clerk',
    requestSchema: 'Tab',
    responseSchema: wrap('tab', 'TabRecord'),
    statuses: [200, 400, 401, 403, 404, 405, 409, 410, 413],
  },
  {
    method: 'POST',
    path: '/projects/{id}/tabs/{tabId}/delta',
    segment: 'projects',
    tag: 'Plans',
    auth: 'guest-or-clerk',
    ...TAB_DELTA_OPENAPI,
  },
  {
    method: 'POST',
    path: '/projects/{id}/tabs/{tabId}/changesets',
    segment: 'projects',
    tag: 'Changesets',
    summary:
      'Change one tab with a changeset: ordered edit operations, one replace, or a style (its theme, finish or font), applied atomically, shown live to everyone with the tab open, credited to you and revertable. Pass the base you read (rev and element fingerprints) to refuse a write over a change made since. A whole-tab replace on a tab id the plan lacks creates that tab.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [
      { name: 'dryRun', required: false, description: '1: answer the plan without writing.' },
    ],
    requestSchema: 'ChangesetRequest',
    responseSchema: 'ChangesetResponse',
    statuses: [200, 400, 401, 403, 404, 409, 410, 412, 413, 422],
  },
  {
    method: 'GET',
    path: '/projects/{id}/changesets',
    segment: 'projects',
    tag: 'Changesets',
    summary: "A plan's changesets, newest first.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [
      { name: 'tab', required: false, description: 'Only this tab.' },
      { name: 'limit', required: false, description: 'At most this many, 1 to 100 (default 20).' },
    ],
    responseSchema: listOf('changesets', 'ChangesetSummary'),
    statuses: [200, 400, 401, 404, 410],
  },
  {
    method: 'GET',
    path: '/projects/{id}/changesets/{changesetId}',
    segment: 'projects',
    tag: 'Changesets',
    summary: 'One changeset, with the result lines it answered.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: 'ChangesetDetail',
    statuses: [200, 401, 404, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/changesets/{changesetId}/revert',
    segment: 'projects',
    tag: 'Changesets',
    summary:
      'Revert a changeset: its inverse, applied as a new changeset by you. Elements changed since are kept as they are and listed. Possible for 30 days after it landed, by anyone with edit access to the tab.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: 'RevertResponse',
    statuses: [200, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'PUT',
    path: '/projects/{id}/tabs/{tabId}/name',
    segment: 'projects',
    tag: 'Plans',
    summary: `Rename one tab. Advances the tab's revision and reaches everyone with the plan open. Stored shortened to ${NAME_MAX_LENGTH} characters.`,
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: { type: 'object', properties: { name: nameField }, required: ['name'] },
    responseSchema: wrap('tab', 'TabSummary'),
    statuses: [200, 400, 401, 403, 404, 410],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/tabs/{tabId}',
    segment: 'projects',
    tag: 'Plans',
    summary: 'Delete one tab from a plan.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    statuses: [204, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/tabs/{tabId}/comments',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'Add a comment to a Sheet cell on a tab; canvas elements take none (400 element_comments_retired). An API token is recorded on it for the audit trail.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: {
        elementId: { type: 'string' },
        cell: { type: 'string' },
        text: { type: 'string' },
      },
      required: ['elementId', 'cell', 'text'],
    },
    statuses: [201, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/tabs/{tabId}/comments/{commentId}',
    segment: 'projects',
    tag: 'Plans',
    summary: 'Delete a comment you wrote.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    statuses: [204, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'POST',
    path: '/projects/{id}/tabs/{tabId}/comments/{commentId}/reply',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'Reply on the Sheet cell thread that holds a comment; it reopens a resolved thread. An element thread takes no reply (400 element_comments_retired).',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: { text: { type: 'string' } },
      required: ['text'],
    },
    statuses: [201, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'POST',
    path: '/projects/{id}/tabs/{tabId}/comments/{commentId}/resolve',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'Resolve the thread that holds a comment; resolving a resolved thread changes nothing.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    statuses: [204, 401, 403, 404, 405, 409, 410, 413],
  },
  {
    method: 'POST',
    path: '/projects/{id}/tabs/{tabId}/comments/{commentId}/reopen',
    segment: 'projects',
    tag: 'Plans',
    summary: 'Reopen the thread that holds a comment; reopening an open thread changes nothing.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    statuses: [204, 401, 403, 404, 405, 409, 410, 413],
  },
  {
    method: 'GET',
    path: '/projects/{id}/tabs/{tabId}/render.svg',
    segment: 'projects',
    tag: 'Plans',
    summary: 'One tab drawn by the shared renderer. Read-gated like the tab; never cached.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: { type: 'string' },
    responseMediaType: 'image/svg+xml',
    statuses: [200, 401, 403, 404, 410],
  },
  {
    method: 'PUT',
    path: '/projects/{id}/tabs/{tabId}/presence',
    segment: 'projects',
    tag: 'Plans',
    summary:
      "An agent's presence on a tab: a status line (up to 80 characters), focus (up to 20 refs) and a ttl (1 to 120 seconds; 30 by default). API tokens only; shown as the token's owner.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: {
        status: { type: 'string' },
        focus: { type: 'array', items: { type: 'string' } },
        ttl: { type: 'integer' },
      },
    },
    responseSchema: wrap('presence', 'AgentPresenceResult'),
    statuses: [200, 400, 401, 403, 404, 409, 410, 503],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/tabs/{tabId}/presence',
    segment: 'projects',
    tag: 'Plans',
    summary: "Clear an agent's presence on a tab; 204 whether or not it was there.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    statuses: [204, 401, 403, 404, 410, 503],
  },
  {
    method: 'GET',
    path: '/projects/{id}/comments',
    segment: 'projects',
    tag: 'Plans',
    summary:
      "The comment threads across the plan, in tab and outline order, with each element's ref and label. status=open (default), resolved or all.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [{ name: 'status', required: false, description: 'open (default), resolved or all.' }],
    responseSchema: listOf('threads', 'ProjectCommentThread'),
    statuses: [200, 400, 401, 403, 404, 405, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/notify-action',
    segment: 'projects',
    tag: 'Plans',
    summary:
      "Email a teammate that an action on this plan was assigned to them (docs/specs/012-collaboration/assigned-actions.md). The caller has joined the team and can open the plan; the assignee is one of the team's joined or invited people. Best-effort; the assignee may have turned these emails off.",
    auth: 'clerk',
    requestSchema: {
      type: 'object',
      properties: {
        teamId: { type: 'string' },
        assigneeUserId: { type: 'string' },
        assigneeMemberId: { type: 'string' },
        actionName: { type: 'string' },
        description: { type: 'string' },
      },
      required: ['teamId', 'actionName'],
    },
    statuses: [202, 400, 401, 403, 404],
  },
  // The project's type catalogue (docs/specs/026-plan/item-types.md).
  {
    method: 'PUT',
    path: '/projects/{id}/item-types',
    segment: 'projects',
    tag: 'Items',
    summary:
      "Store the plan's item types, whole: up to 32 types, each with its fields and custom fields. null goes back to the default types (Project, Task, Note, Idea, Action). expectedRev names the revision (itemTypesRev) the change was made to: when another change landed since, 409 item_types_stale answers with the stored types and revision to re-apply the change to. Needs edit access to the whole plan.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: 'ItemTypesRequest',
    responseSchema: 'ItemTypesResponse',
    statuses: [200, 400, 401, 403, 404, 405, 409, 410],
  },
  // A plan's Automations (docs/specs/026-plan/automations.md).
  {
    method: 'GET',
    path: '/projects/{id}/automations',
    segment: 'projects',
    tag: 'Automations',
    summary:
      "The plan's rules in their order, each with its last run, its runs this week, its failures in a row and what it names that the plan lacks; and the runs today against the plan's fixed 1,000 a day. Needs edit access to the whole plan, signed in or through that person’s API token (a read-only token only reads); never a link to one tab.",
    auth: 'clerk',
    tokenUsable: true,
    responseSchema: 'AutomationsListResponse',
    statuses: [200, 401, 403, 404, 405, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/automations',
    segment: 'projects',
    tag: 'Automations',
    summary:
      'Make a rule, last in the list: on once it has an action. Up to the plan’s rule limit (rulesMax on the list; 50 unless its owner’s tier sets another), names unique. Needs edit access to the whole plan, signed in or through that person’s API token (a read-only token only reads); never a link to one tab.',
    auth: 'clerk',
    tokenUsable: true,
    requestSchema: 'AutomationRuleBody',
    responseSchema: 'AutomationRuleResponse',
    statuses: [201, 400, 401, 403, 404, 409, 410],
  },
  {
    method: 'PUT',
    path: '/projects/{id}/automations/{ruleId}',
    segment: 'projects',
    tag: 'Automations',
    summary:
      "Save a rule's trigger, conditions, actions and details. Needs edit access to the whole plan, signed in or through that person’s API token (a read-only token only reads); never a link to one tab.",
    auth: 'clerk',
    tokenUsable: true,
    requestSchema: 'AutomationRuleBody',
    responseSchema: 'AutomationRuleResponse',
    statuses: [200, 400, 401, 403, 404, 405, 409, 410],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/automations/{ruleId}',
    segment: 'projects',
    tag: 'Automations',
    summary:
      'Delete a rule. Its runs stay in the Audit Trail until they age out. Needs edit access to the whole plan, signed in or through that person’s API token (a read-only token only reads); never a link to one tab.',
    auth: 'clerk',
    tokenUsable: true,
    statuses: [204, 401, 403, 404, 405, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/automations/{ruleId}/toggle',
    segment: 'projects',
    tag: 'Automations',
    summary:
      'Turn a rule on or off. On clears a pause and its failures. Needs edit access to the whole plan, signed in or through that person’s API token (a read-only token only reads); never a link to one tab.',
    auth: 'clerk',
    tokenUsable: true,
    requestSchema: 'AutomationToggleRequest',
    responseSchema: 'AutomationRuleResponse',
    statuses: [200, 400, 401, 403, 404, 405, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/automations/{ruleId}/secret',
    segment: 'projects',
    tag: 'Automations',
    summary:
      'Make Secret or Regenerate for an Incoming Webhook rule: a new secret, in this answer only and never again, the old one stopped at once. Needs edit access to the whole plan, signed in; never an API token or a link to one tab.',
    auth: 'clerk',
    responseSchema: 'AutomationSecretResponse',
    statuses: [201, 401, 403, 404, 405, 409, 410],
  },
  {
    method: 'POST',
    path: '/hooks/automations/{projectId}/{ruleId}',
    segment: 'hooks',
    tag: 'Automations',
    summary:
      "Another tool starts an Incoming Webhook rule. Prove the rule's secret with Authorization: Bearer lwh_… or X-Liveplanner-Signature: sha256=<hex HMAC-SHA256 of the raw body, keyed with the secret>. JSON only, at most 16 KB; `cards` names up to 10 cards by number. 60 calls a minute a rule. Every wrong secret, unknown rule or rule turned off answers the same 401.",
    auth: 'public',
    requestSchema: 'AutomationHookRequest',
    responseSchema: 'AutomationHookAccepted',
    statuses: [202, 400, 401, 404, 405, 413, 415, 429],
  },
  {
    method: 'POST',
    path: '/email-optout/{projectId}/{token}',
    segment: 'email-optout',
    tag: 'Automations',
    summary:
      "Unsubscribe a typed-in address from the plan's rule emails: the one-click POST (RFC 8058) a rule's email names in List-Unsubscribe, and the button on its unsubscribe page. The token is the whole proof; the body is never read. 404 for a token the plan never made.",
    auth: 'public',
    statuses: [200, 404, 405, 429],
  },
  {
    method: 'GET',
    path: '/calendar/{projectId}/{token}.ics',
    segment: 'calendar',
    tag: 'Calendar',
    summary:
      "A person's calendar feed of the plan's card dates, as iCalendar (RFC 5545) for Google Calendar, Outlook or Apple Calendar: each card with a Start or Due day as an all-day event linking back to it, at most 500. The feed token (lpf_…) is the whole proof; the person must still be the plan's owner or in its team, checked on every fetch. Cached five minutes, with an ETag and 304. Every unknown token, lost access or deleted plan answers the same 404; 503 when access cannot be checked.",
    auth: 'public',
    statuses: [200, 304, 404, 405, 429, 503],
  },
  {
    method: 'GET',
    path: '/calendar/my-work/{token}.ics',
    segment: 'calendar',
    tag: 'Calendar',
    summary:
      "A person's My Work calendar feed, as iCalendar (RFC 5545): the open cards assigned to them across the plans they own or share with a team, each with a Start or Due day as an all-day event linking back to it, at most 500. The feed token (lpf_…) is the whole proof; the person's access is checked with liveworkspace on every fetch, and a plan reached only through a share link is left out. Cached five minutes, with an ETag and 304. Every unknown token or lost access answers the same 404; 503 when access cannot be checked.",
    auth: 'public',
    statuses: [200, 304, 404, 405, 429, 503],
  },
  {
    method: 'GET',
    path: '/roadmaps/{projectId}/{code}',
    segment: 'roadmaps',
    tag: 'Roadmaps',
    summary:
      "A published board as a public roadmap: its chosen columns in the board's order, each card with only the allowlisted fields its owner chose (title always; description, number, card type, labels, start and due when chosen; its vote total when voting is on). Never people, comments, custom fields or other columns. ?browser=<key> marks that browser's own votes. Never cached; every unknown, unpublished, trashed or deleted roadmap answers the same 404. Limited per network.",
    auth: 'public',
    statuses: [200, 404, 405, 429],
  },
  {
    method: 'POST',
    path: '/roadmaps/{projectId}/{code}/votes',
    segment: 'roadmaps',
    tag: 'Roadmaps',
    summary:
      "Give ({ card, browser, up: true }) or take back an upvote on a card of a public roadmap: one per browser key per card, kept in the card's Votes. Answers the card's count and whether this browser votes for it. 404 for a card not on the roadmap or with voting off; 409 when the card holds the most voters; 429 past 500 votes an hour to the roadmap or the per-network limit.",
    auth: 'public',
    statuses: [200, 201, 400, 404, 405, 409, 429],
  },
  {
    method: 'GET',
    path: '/my-work/calendar-feed',
    segment: 'my-work',
    tag: 'Calendar',
    summary:
      'Your own My Work calendar feed (the open cards assigned to you across plans): when its link was made, never the link itself; null for none. Signed in in person: never an API token or a workbench session.',
    auth: 'clerk',
    responseSchema: 'MyWorkCalendarFeedResponse',
    statuses: [200, 401, 403, 405, 503],
  },
  {
    method: 'POST',
    path: '/my-work/calendar-feed',
    segment: 'my-work',
    tag: 'Calendar',
    summary:
      "Make your My Work calendar feed, or, when you have one, Reset Link: a new link, and the old one stops at once. Answers the link's path (/api/calendar/my-work/lpf_….ics) this once; liveworkspace keeps only its hash. Anyone with the link can read the feed's card titles and dates. Signed in in person.",
    auth: 'clerk',
    responseSchema: 'MyWorkCalendarFeedIssueResponse',
    statuses: [201, 401, 403, 405, 503],
  },
  {
    method: 'DELETE',
    path: '/my-work/calendar-feed',
    segment: 'my-work',
    tag: 'Calendar',
    summary:
      'Turn off your My Work calendar feed: its link stops answering. 204 whether or not there was one. Signed in in person.',
    auth: 'clerk',
    statuses: [204, 401, 403, 405, 503],
  },
  {
    method: 'GET',
    path: '/projects/{id}/github',
    segment: 'projects',
    tag: 'GitHub',
    summary:
      "The plan's GitHub connection: the installation's account, who connected it and when, and the repositories the person who connected it could reach, each saying whether it is connected. Null for none. Needs edit access to the whole plan, signed in; never an API token or a link to one tab. 404 where this deployment has no GitHub App.",
    auth: 'clerk',
    responseSchema: 'GithubConnectionResponse',
    statuses: [200, 401, 403, 404, 405],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/github',
    segment: 'projects',
    tag: 'GitHub',
    summary:
      "Disconnect the plan from GitHub: its connection, repositories and rules go; the cards' Pull Request fields stay as addresses. Needs edit access to the whole plan, signed in.",
    auth: 'clerk',
    statuses: [204, 401, 403, 404, 405],
  },
  {
    method: 'POST',
    path: '/projects/{id}/github/connect',
    segment: 'projects',
    tag: 'GitHub',
    summary:
      "Start connecting the plan to GitHub: the address of liveplanner's GitHub App install page, carrying a state that names the plan, good once for 10 minutes. GitHub sends the person back to /github/callback. Needs edit access to the whole plan, signed in.",
    auth: 'clerk',
    responseSchema: 'GithubConnectStartResponse',
    statuses: [201, 401, 403, 404, 405],
  },
  {
    method: 'PUT',
    path: '/projects/{id}/github/repositories',
    segment: 'projects',
    tag: 'GitHub',
    summary:
      'Choose the repositories the plan connects, up to 20, from the ones its connection lists; each is checked against the installation again. A repository already connected to 20 plans is refused. Needs edit access to the whole plan, signed in.',
    auth: 'clerk',
    requestSchema: 'GithubRepositoriesRequest',
    responseSchema: 'GithubConnectionResponse',
    statuses: [200, 400, 401, 403, 404, 405, 409, 502],
  },
  {
    method: 'GET',
    path: '/projects/{id}/roadmaps',
    segment: 'projects',
    tag: 'Roadmaps',
    summary:
      "The plan's published roadmaps (one per board, with its link), the boards that may be published with their columns and card types, and the forms that may take suggestions. The plan's owner or a team member only, in person: never a share link at any level, an API token or a workbench session.",
    auth: 'clerk',
    statuses: [200, 401, 403, 404, 405],
  },
  {
    method: 'PUT',
    path: '/projects/{id}/roadmaps/{boardId}',
    segment: 'projects',
    tag: 'Roadmaps',
    summary:
      "Publish a board as a public roadmap (201, a new link) or change a published one's settings, keeping its link (200): its title, columns (statuses), card types, allowlisted fields, voting and suggestion form. A suggestion form whose cards would land in a shown column is refused. The plan's owner or a team member only, in person.",
    auth: 'clerk',
    statuses: [200, 201, 400, 401, 403, 404, 405],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/roadmaps/{boardId}',
    segment: 'projects',
    tag: 'Roadmaps',
    summary:
      "Unpublish a board's roadmap: its link stops answering at once; publishing again makes a new one. 204 whether or not it was published. The plan's owner or a team member only, in person.",
    auth: 'clerk',
    statuses: [204, 400, 401, 403, 404, 405],
  },
  {
    method: 'GET',
    path: '/projects/{id}/email-intake',
    segment: 'projects',
    tag: 'Email to Board',
    summary:
      "The plan's board addresses (Email to Board): each address with Who Can Send and its counts, the boards that may have one with the column new cards land in, and whether this deployment takes mail at all. An Editor of the whole plan, in person: never a Participant, a Viewer, a link to one tab, an API token or a workbench session.",
    auth: 'clerk',
    statuses: [200, 401, 403, 404, 405],
  },
  {
    method: 'PUT',
    path: '/projects/{id}/email-intake/{boardId}',
    segment: 'projects',
    tag: 'Email to Board',
    summary:
      "Turn a board's address on (201, a new secret address) or change Who Can Send (200): { senders: 'members' | 'anyone' }. A board with no column for new cards is refused. 503 where this deployment takes no mail. An Editor of the whole plan, in person.",
    auth: 'clerk',
    statuses: [200, 201, 400, 401, 403, 404, 405, 503],
  },
  {
    method: 'POST',
    path: '/projects/{id}/email-intake/{boardId}/new-address',
    segment: 'projects',
    tag: 'Email to Board',
    summary:
      'A new address for the board: the old one refuses mail at once; Who Can Send and the counts are kept. 404 for a board with no address. An Editor of the whole plan, in person.',
    auth: 'clerk',
    statuses: [200, 400, 401, 403, 404, 405, 503],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/email-intake/{boardId}',
    segment: 'projects',
    tag: 'Email to Board',
    summary:
      "Turn off a board's address: it refuses mail at once; turning it on again makes a new one. 204 whether or not it had one. An Editor of the whole plan, in person.",
    auth: 'clerk',
    statuses: [204, 400, 401, 403, 404, 405],
  },
  {
    method: 'GET',
    path: '/projects/{id}/calendar-feed',
    segment: 'projects',
    tag: 'Calendar',
    summary:
      "Your own calendar feed of the plan: its options (which card types, only my cards, include done cards) and when its link was made, never the link itself; null for none. With the plan's card types the Card Types option may name. The plan's owner or a team member only, signed in in person: never a share link at any level, an API token or a workbench session.",
    auth: 'clerk',
    responseSchema: 'CalendarFeedResponse',
    statuses: [200, 401, 403, 404, 405],
  },
  {
    method: 'POST',
    path: '/projects/{id}/calendar-feed',
    segment: 'projects',
    tag: 'Calendar',
    summary:
      "Make your calendar feed of the plan with these options, or, when you have one, Reset Link: a new link, and the old one stops at once. Answers the link's path (/api/calendar/{projectId}/lpf_….ics) this once; the plan keeps only its hash. Anyone with the link can read the feed's card titles and dates. The plan's owner or a team member only, signed in in person.",
    auth: 'clerk',
    requestSchema: 'CalendarFeedOptions',
    responseSchema: 'CalendarFeedIssueResponse',
    statuses: [201, 400, 401, 403, 404, 405],
  },
  {
    method: 'PUT',
    path: '/projects/{id}/calendar-feed',
    segment: 'projects',
    tag: 'Calendar',
    summary:
      "Change your calendar feed's options, keeping its link: calendar apps show the new set on their next fetch. 404 when you have no feed. The plan's owner or a team member only, signed in in person.",
    auth: 'clerk',
    requestSchema: 'CalendarFeedOptions',
    responseSchema: 'CalendarFeedOptionsResponse',
    statuses: [200, 400, 401, 403, 404, 405],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/calendar-feed',
    segment: 'projects',
    tag: 'Calendar',
    summary:
      "Turn off your calendar feed of the plan: its link stops answering. 204 whether or not there was one. The plan's owner or a team member only, signed in in person.",
    auth: 'clerk',
    statuses: [204, 401, 403, 404, 405],
  },
  {
    method: 'POST',
    path: '/github/webhook',
    segment: 'github',
    tag: 'GitHub',
    summary:
      "GitHub's deliveries to liveplanner's GitHub App. Signed with X-Hub-Signature-256 (sha256=<hex HMAC-SHA256 of the raw body under the App's webhook secret>), checked before the body is read as JSON; at most 1 MB. Each X-GitHub-Delivery acts once on each plan. 404 where this deployment has no GitHub App.",
    auth: 'public',
    statuses: [202, 200, 400, 401, 404, 405, 413, 502],
  },
  {
    method: 'GET',
    path: '/github/callback',
    segment: 'github',
    tag: 'GitHub',
    summary:
      'Where GitHub sends a person back after installing the App: the state (from /projects/{id}/github/connect) names the plan, and the answer redirects to it with #github=connected, failed or requested. 404 where this deployment has no GitHub App.',
    auth: 'public',
    query: [
      { name: 'state', required: true, description: 'The state the connect answered.' },
      { name: 'code', required: false, description: "GitHub's code for the person's one check." },
      { name: 'installation_id', required: false, description: "The App's installation." },
      { name: 'setup_action', required: false, description: 'install, update or request.' },
    ],
    statuses: [302, 400, 404, 405],
  },
  {
    method: 'POST',
    path: '/projects/{id}/automations/{ruleId}/duplicate',
    segment: 'projects',
    tag: 'Automations',
    summary:
      'Copy a rule, off, as "<name> copy". Needs edit access to the whole plan, signed in or through that person’s API token (a read-only token only reads); never a link to one tab.',
    auth: 'clerk',
    tokenUsable: true,
    responseSchema: 'AutomationRuleResponse',
    statuses: [201, 401, 403, 404, 405, 409, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/automations/{ruleId}/run',
    segment: 'projects',
    tag: 'Automations',
    summary:
      'Run a Run from a Card rule that is on, on one card, now. 429 automation_budget_spent past the plan’s 1,000 runs a day, 429 automation_runs_used once the owner’s month of automation runs is used (Retry-After until the 1st, UTC). Needs edit access to the whole plan, signed in or through that person’s API token (a read-only token only reads); never a link to one tab.',
    auth: 'clerk',
    tokenUsable: true,
    requestSchema: 'AutomationRunNowRequest',
    responseSchema: 'AutomationRunResponse',
    statuses: [200, 400, 401, 403, 404, 405, 409, 410, 429],
  },
  {
    method: 'POST',
    path: '/projects/{id}/automations/order',
    segment: 'projects',
    tag: 'Automations',
    summary:
      'Put the rules in this order; ids names every rule once. Needs edit access to the whole plan, signed in or through that person’s API token (a read-only token only reads); never a link to one tab.',
    auth: 'clerk',
    tokenUsable: true,
    requestSchema: 'AutomationOrderRequest',
    statuses: [204, 400, 401, 403, 404, 405, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/automations/test',
    segment: 'projects',
    tag: 'Automations',
    summary:
      'Try a rule on a card: what each condition and action would do. Nothing changes and nothing is logged. Needs edit access to the whole plan, signed in or through that person’s API token (a read-only token only reads); never a link to one tab.',
    auth: 'clerk',
    tokenUsable: true,
    requestSchema: 'AutomationTestRequest',
    responseSchema: 'AutomationRunResponse',
    statuses: [200, 400, 401, 403, 404, 405, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/automations/draft',
    segment: 'projects',
    tag: 'Automations',
    summary:
      'Describe a Rule: draft a rule from words (up to 500 characters) with AI, answered to open in the builder, unsaved and off, with what is left to pick. Nothing is saved or run. Each ask counts toward the plan’s 100 AI steps a day, and a plan drafts up to 20 rules a day; with Pro on, where the owner’s AI credits pay, those are abuse ceilings of 5,000. Needs edit access to the whole plan, signed in or through that person’s API token (a read-only token only reads); never a link to one tab.',
    auth: 'clerk',
    tokenUsable: true,
    requestSchema: 'AutomationDraftRequest',
    responseSchema: 'AutomationDraftResponse',
    statuses: [200, 400, 401, 403, 404, 405, 410, 422, 429, 503],
  },
  {
    method: 'GET',
    path: '/projects/{id}/automations/runs',
    segment: 'projects',
    tag: 'Automations',
    summary:
      'The Audit Trail, newest first: by rule, result and since when, up to 200. Needs edit access to the whole plan, signed in or through that person’s API token (a read-only token only reads); never a link to one tab.',
    auth: 'clerk',
    tokenUsable: true,
    query: [
      { name: 'rule', required: false, description: 'A rule id.' },
      {
        name: 'result',
        required: false,
        description: 'done, no_match, skipped, failed or waiting.',
      },
      {
        name: 'since',
        required: false,
        description: 'Runs at or after this time (ms since 1970).',
      },
      { name: 'limit', required: false, description: 'Up to 200; 50 when left off.' },
    ],
    responseSchema: 'AutomationRunsResponse',
    statuses: [200, 401, 403, 404, 405, 410],
  },
  {
    method: 'GET',
    path: '/projects/{id}/automations/summary',
    segment: 'projects',
    tag: 'Automations',
    summary:
      'One rule as anyone who can read the plan sees it, read-only: its name, whether it is on, its trigger, conditions and steps in words, and who made it and when. Typed-in addresses, webhooks, senders, repositories and an AI step’s ask read as plain labels. A link to one tab passes tabId and reads only a rule that acted on a card that tab shows. 404 automation_not_found for a rule gone.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [
      { name: 'rule', required: false, description: 'A rule id (a comment’s mark).' },
      {
        name: 'name',
        required: false,
        description: 'A rule’s name, any case (a history line’s), when no id is given.',
      },
      ITEM_TAB_QUERY,
    ],
    responseSchema: 'AutomationSummaryResponse',
    statuses: [200, 401, 403, 404, 405, 410],
  },
  // The project's plan for agents (docs/specs/026-plan/plan-agents.md).
  {
    method: 'GET',
    path: '/projects/{id}/plan',
    segment: 'projects',
    tag: 'Items',
    summary:
      "The plan's boards, in tab then canvas order, with their columns; the statuses they name, each once with its column name; and the card types. A tab-scoped link passes tabId and gets that tab's boards.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    responseSchema: 'PlanResponse',
    statuses: [200, 401, 403, 404, 405, 410],
  },
  // The sheet store (docs/specs/029-sheets/sheet-store.md). A caller on a tab-scoped link adds ?tabId=.
  {
    method: 'GET',
    path: '/projects/{id}/sheets',
    segment: 'projects',
    tag: 'Sheets',
    summary:
      "The plan's sheets, cells included: a tab's (tabId), named ones (ids, comma-separated, up to 50), or all. A tab-scoped link gets its tab's only.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [
      SHEET_TAB_QUERY,
      { name: 'ids', required: false, description: 'Sheet ids, comma-separated, up to 50.' },
    ],
    responseSchema: 'SheetsResponse',
    statuses: [200, 400, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/sheets',
    segment: 'projects',
    tag: 'Sheets',
    summary:
      "Make a sheet on a tab: blank, filled (a layout and up to 5,000 cells), or a copy of another of the plan's sheets (copyOf). Titles are unique on a tab. Needs edit access.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [SHEET_TAB_QUERY],
    requestSchema: 'SheetCreateRequest',
    responseSchema: 'SheetResponse',
    statuses: [201, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/sheets/{sheetId}',
    segment: 'projects',
    tag: 'Sheets',
    summary: 'Delete a sheet and its cells.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [
      SHEET_TAB_QUERY,
      {
        name: 'whenUnreferenced',
        required: false,
        description:
          'true to delete it once no element of the plan references it (now, if none does): the editor deleting a Sheet with its element.',
      },
    ],
    statuses: [204, 400, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/sheets/{sheetId}/writes',
    segment: 'projects',
    tag: 'Sheets',
    summary:
      'Change a sheet: cells (inputs and format keys, by row and column id), its layout (insert, delete, move, order, size, hide, freeze, merge, filter) or its title. Answers the write as it landed, the new rev and the stored cells it touched.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [SHEET_TAB_QUERY],
    requestSchema: 'SheetWriteRequest',
    responseSchema: 'SheetWriteResponse',
    statuses: [200, 400, 401, 403, 404, 409, 410, 413],
  },
  // The item store (docs/specs/026-plan/items.md). A caller on a tab-scoped link adds ?tabId=.
  {
    method: 'GET',
    path: '/projects/{id}/items',
    segment: 'projects',
    tag: 'Items',
    summary:
      "The plan's items and the store's revision. A tab-scoped link passes tabId and gets the items that tab shows. include=calculated adds each card's Calculated field values, worked out from the cards linking to it.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [
      ITEM_TAB_QUERY,
      {
        name: 'include',
        required: false,
        description:
          "calculated: answer `calculated`, each card's Calculated field values (Child Count, Children Done (%), a Formula's value), read-only.",
      },
    ],
    responseSchema: 'ItemsResponse',
    statuses: [200, 400, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/items',
    segment: 'projects',
    tag: 'Items',
    summary:
      'Make an item: a type, its fields (a title at least) and an optional place (a status, and the item to sit after or before). Needs edit access.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'ItemCreate',
    responseSchema: 'ItemResponse',
    statuses: [201, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'POST',
    path: '/projects/{id}/items/bulk',
    segment: 'projects',
    tag: 'Items',
    summary: 'Make up to 200 items in one write, in order. Needs edit access to the whole plan.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: 'ItemsBulkRequest',
    responseSchema: 'ItemsResponse',
    statuses: [201, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'POST',
    path: '/projects/{id}/items/import',
    segment: 'projects',
    tag: 'Items',
    summary:
      'One part of a whole import: up to 200 items. Every part before the last is held aside (202, nothing written); the last writes every held item and its own in one transaction, so the import lands whole or not at all. Parts left waiting go after an hour. One import holds at most 26 MB of items (413 import_too_large past it). Needs edit access to the whole plan.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: 'ItemsImportRequest',
    responseSchema: 'ItemsResponse',
    statuses: [201, 202, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'POST',
    path: '/projects/{id}/items/import/people',
    segment: 'projects',
    tag: 'Items',
    summary:
      'Match up to 1,000 emails from an import’s file to the plan’s team: one entry per email, the team member it belongs to or null, never an email. Answered only when the caller is a joined member of the plan’s team; anyone else gets null for every email. Needs edit access to the whole plan.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: 'ItemsImportPeopleRequest',
    responseSchema: 'ItemsImportPeople',
    statuses: [200, 400, 401, 403, 404, 410],
  },
  {
    method: 'GET',
    path: '/projects/{id}/items/assistants',
    segment: 'projects',
    tag: 'Items',
    summary:
      'The AI assistants this plan remembers, newest first: each a token’s tool and the person it works for, as a card’s Assignee holds one ("Claude (Thomas)"), never the token. A token reaching the plan’s cards as an Editor or a Participant is remembered. None for a tab-scoped link.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: 'ItemAssistantsResponse',
    statuses: [200, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/items/patches',
    segment: 'projects',
    tag: 'Items',
    summary:
      'Change up to 200 items in one write: each an item id with fields to set, fields to clear and optionally a new type. Every item is checked first, so one refusal (naming its item) changes nothing.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'ItemsPatchRequest',
    responseSchema: 'ItemsResponse',
    statuses: [200, 400, 401, 403, 404, 409, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/items/moves',
    segment: 'projects',
    tag: 'Items',
    summary:
      'Move up to 200 items in one write, in order: each an item id with a move (a status, and `before` or `after` a card, which may be one moved earlier in the list, so a group lands together). Every item is checked first, so one refusal (naming its item) moves nothing. Needs participate access; archiving or trashing needs edit.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'ItemsMoveRequest',
    responseSchema: 'ItemsResponse',
    statuses: [200, 400, 401, 403, 404, 409, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/items/tally',
    segment: 'projects',
    tag: 'Items',
    summary:
      "Add a session vote's tally to up to 200 cards: each a card id and its voters' dots, counted in `field` (the built-in votes when absent, or a custom Votes field's id; a card whose type lacks it takes them in the built-in). A card gone meanwhile is skipped. Needs edit access.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'ItemsTallyRequest',
    responseSchema: 'ItemsResponse',
    statuses: [200, 400, 401, 403, 404, 409, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/items/{itemId}/session',
    segment: 'projects',
    tag: 'Items',
    summary:
      "Record a Session tab's outcome for a card (refined, skipped or flagged in a Refinement session) in the card's history, as an entry tagged session. Nothing on the card is written: the move or flag an outcome makes is its own write. Needs edit access.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'ItemSessionRequest',
    statuses: [204, 400, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/items/{itemId}/time',
    segment: 'projects',
    tag: 'Items',
    summary:
      "Track time on a card's Time Spent field: start the caller's timer, stop a timer (its time recorded as an entry), add a manual entry of whole minutes, remove an entry or a running timer, or put an entry back. Made to the card as stored, so concurrent timers all count. A Participant touches only their own timers and entries (403 time_not_yours); an Editor any.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'ItemTimeRequest',
    responseSchema: 'ItemResponse',
    statuses: [200, 400, 401, 403, 404, 409, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/items/{itemId}',
    segment: 'projects',
    tag: 'Items',
    summary:
      'Change an item: fields to set, fields to clear (never the title or votes) and optionally a new type. Other fields are untouched.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'ItemPatchRequest',
    responseSchema: 'ItemResponse',
    statuses: [200, 400, 401, 403, 404, 409, 410],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/items/{itemId}',
    segment: 'projects',
    tag: 'Items',
    summary: 'Delete an item. Its key is never reused.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    statuses: [204, 400, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/items/{itemId}/move',
    segment: 'projects',
    tag: 'Items',
    summary:
      "Move an item to a status and a place in that status's column (after or before another item), optionally setting or clearing a swimlane field (assignee, priority, or any lane field: Labels, Estimate, Start, Due or a custom field such as Parent) or its type.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'ItemMoveRequest',
    responseSchema: 'ItemResponse',
    statuses: [200, 400, 401, 403, 404, 409, 410],
  },
  {
    method: 'GET',
    path: '/projects/{id}/items/{itemId}/history',
    segment: 'projects',
    tag: 'Items',
    summary:
      "A card's history, newest first: who made, moved and changed it and when, quick changes by one person grouped, at most 200 entries and none over 180 days old. Authors by name and colour; `mine` marks the caller's own. Anyone who may read the card may read it.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    responseSchema: 'ItemHistoryResponse',
    statuses: [200, 401, 403, 404, 410],
  },
  {
    method: 'GET',
    path: '/projects/{id}/flow',
    segment: 'projects',
    tag: 'Items',
    summary:
      "How the plan's work flowed over a range ending today: the daily count of cards in each status (`counts`, by card type), and each card that moved in the range with its type, when it was made and its moves over the history the plan keeps (`cards`, `moves`, statuses only). Cumulative Flow, Cycle Time and Throughput are worked out from it. `days` is 1 to 180 (30 when absent); `types` names card types, comma-separated (every type when absent). Anyone who may read the plan may read it; a link scoped to a tab that shows only some cards may not.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [
      {
        name: 'days',
        required: false,
        description: 'The range in days, ending today: 1 to 180, 30 when absent.',
      },
      {
        name: 'types',
        required: false,
        description:
          'Card type ids, comma-separated: only these are counted. Every type when absent.',
      },
      ITEM_TAB_QUERY,
    ],
    responseSchema: 'FlowResponse',
    statuses: [200, 400, 401, 403, 404, 410],
  },
  {
    method: 'GET',
    path: '/projects/{id}/threads',
    segment: 'projects',
    tag: 'Items',
    summary:
      "Every comment thread on a card of this plan the caller reaches (or one card's, `item=<itemId>`), open and resolved, each whole: its title, state, cards (in any plan) and comments. A thread is stored once and shown on every card it is on. Author ids reach only their author.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    responseSchema: 'CardThreadsResponse',
    statuses: [200, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/items/{itemId}/threads',
    segment: 'projects',
    tag: 'Items',
    summary:
      "Start a comment thread on a card, with its first comment; titled from the caller's name and the comment unless `title` is given, in the Comments field `field` names (the built-in Comments when absent; 400 field_invalid when the card's type has no such Comments field). An API token's comments are marked Generated by AI (`ai: true`). Needs participate access. 413 threads_full past 50 threads on a card.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'CardThreadStartRequest',
    responseSchema: 'CardThreadWriteResponse',
    statuses: [201, 400, 401, 403, 404, 410, 413],
  },
  {
    method: 'POST',
    path: '/projects/{id}/threads/{threadId}/comments',
    segment: 'projects',
    tag: 'Items',
    summary:
      'Reply to a thread (a resolved thread reopens). The plan in the path is the one the caller reaches the thread through; their role there decides. Needs participate access. 413 comments_full.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'CardThreadCommentRequest',
    responseSchema: 'CardThreadWriteResponse',
    statuses: [200, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'PUT',
    path: '/projects/{id}/threads/{threadId}/comments/{commentId}',
    segment: 'projects',
    tag: 'Items',
    summary:
      'Edit one of your own comments in a thread (an agent: only a comment an agent wrote for its person).',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'CardThreadCommentRequest',
    responseSchema: 'CardThreadWriteResponse',
    statuses: [200, 204, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/threads/{threadId}/comments/{commentId}',
    segment: 'projects',
    tag: 'Items',
    summary:
      'Delete a comment from a thread: your own, or any with edit access (an agent: only a comment an agent wrote for its person). Deleting the last comment deletes the thread (`thread: null`).',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    responseSchema: 'CardThreadWriteResponse',
    statuses: [200, 401, 403, 404, 409, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/threads/{threadId}/comments/{commentId}/reactions',
    segment: 'projects',
    tag: 'Items',
    summary:
      'Add or take back your own reaction (one of six emoji) on a comment in a thread; no change answers 204. Needs participate access; agents read reactions but may not leave them.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'CardThreadReactionRequest',
    responseSchema: 'CardThreadWriteResponse',
    statuses: [200, 204, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'POST',
    path: '/projects/{id}/threads/{threadId}/resolve',
    segment: 'projects',
    tag: 'Items',
    summary:
      'Resolve a thread; resolving a resolved thread changes nothing (204). Needs participate access.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    responseSchema: 'CardThreadWriteResponse',
    statuses: [200, 204, 401, 403, 404, 409, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/threads/{threadId}/reopen',
    segment: 'projects',
    tag: 'Items',
    summary:
      'Reopen a resolved thread; reopening an open thread changes nothing (204). Needs participate access.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    responseSchema: 'CardThreadWriteResponse',
    statuses: [200, 204, 401, 403, 404, 409, 410],
  },
  {
    method: 'PUT',
    path: '/projects/{id}/threads/{threadId}/title',
    segment: 'projects',
    tag: 'Items',
    summary:
      "Rename a thread (up to 120 characters; an empty title goes back to the automatic one). Not an agent's.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'CardThreadRenameRequest',
    responseSchema: 'CardThreadWriteResponse',
    statuses: [200, 204, 400, 401, 403, 404, 409, 410],
  },
  {
    method: 'POST',
    path: '/projects/{id}/threads/{threadId}/cards',
    segment: 'projects',
    tag: 'Items',
    summary:
      "Add a thread to another card of this plan. The thread stays one, shown on both. A `projectId` naming another plan is refused 400 thread_other_plan. 409 thread_on_card, 413 threads_full or thread_cards_full. Not an agent's.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    requestSchema: 'CardThreadAddCardRequest',
    responseSchema: 'CardThreadWriteResponse',
    statuses: [200, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/threads/{threadId}',
    segment: 'projects',
    tag: 'Items',
    summary:
      "Delete a thread from every card it is on: only when every comment in it is the caller's own, Editors included; a thread holding anyone else's comment is refused 409 thread_has_others (resolve it instead). Not an agent's.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [ITEM_TAB_QUERY],
    statuses: [204, 401, 403, 404, 409, 410],
  },
  // ---- Form links (docs/specs/030-forms/forms.md) ----
  {
    method: 'POST',
    path: '/projects/{id}/tabs/{tabId}/form',
    segment: 'projects',
    tag: 'Plans',
    summary:
      "Replace a Form tab's form whole (an agent's form write): `{ form, rev? }`. The tab takes the form's heading as its name, and the change reaches everyone with the plan open. 409 form_changed (with `rev`) when the tab moved past the revision given, 409 form_locked while the form takes responses and the change is more than its settings, 400 not_a_form_tab. Edit access.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: { form: { type: 'object' }, rev: { type: 'integer', minimum: 0 } },
      required: ['form'],
    },
    statuses: [200, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'GET',
    path: '/projects/{id}/tabs/{tabId}/form-link',
    segment: 'projects',
    tag: 'Plans',
    summary:
      "A Form tab's link: whether it is published and open, how many responses it has, and how many the caller has not seen. Anyone who may read the tab; the code itself only to someone who may edit it.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: ref('FormLinkResponse'),
    statuses: [200, 400, 403, 404],
  },
  {
    method: 'POST',
    path: '/projects/{id}/tabs/{tabId}/form-link',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'Publish the Form tab: make its public link. 409 form_already_published, 409 form_destination_missing (its board, column or card type is gone), 409 form_not_ready with its problems (no questions, an unworded question, a choice without options, a broken mapping or section rule), 403 form_suspensions (this plan has had too many links suspended).',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: ref('FormLinkResponse'),
    statuses: [200, 400, 403, 404, 409],
  },
  {
    method: 'PUT',
    path: '/projects/{id}/tabs/{tabId}/form-link',
    segment: 'projects',
    tag: 'Plans',
    summary: 'Open or close the published form, keeping its link. Edit access.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: { open: { type: 'boolean' } },
      required: ['open'],
    },
    responseSchema: ref('FormLinkResponse'),
    statuses: [200, 400, 403, 404],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/tabs/{tabId}/form-link',
    segment: 'projects',
    tag: 'Plans',
    summary: 'Delete the form link; publishing again makes a new one. Edit access.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: ref('FormLinkResponse'),
    statuses: [200, 400, 403, 404],
  },
  {
    method: 'POST',
    path: '/projects/{id}/tabs/{tabId}/form-seen',
    segment: 'projects',
    tag: 'Plans',
    summary: "Mark the form's responses so far as seen by the caller (the Inbox and the New dots).",
    auth: 'guest-or-clerk',
    responseSchema: ref('FormLinkResponse'),
    statuses: [200, 400, 403, 404],
  },
  {
    method: 'POST',
    path: '/projects/{id}/tabs/{tabId}/form-preview',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'An Editor\'s Preview of the published form: sent as a counted response, its card titled "Preview: ...", taken while the form is closed too, with no email. 404 form_not_published when the form has no live link.',
    auth: 'guest-or-clerk',
    requestSchema: ref('FormResponseBody'),
    responseSchema: ref('FormResponseAccepted'),
    statuses: [201, 400, 403, 404, 409, 413, 429],
  },
  {
    method: 'POST',
    path: '/projects/{id}/share',
    segment: 'projects',
    tag: 'Sharing',
    summary: 'Create a share link (edit or view role, optional expiry).',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: {
        role: ref('ShareRole'),
        expiry: ref('ShareLinkExpiry'),
        tabId: { type: ['string', 'null'] },
      },
      required: ['role'],
    },
    responseSchema: wrap('link', 'ShareLink'),
    statuses: [201, 400, 401, 403, 404, 410],
  },
  {
    method: 'GET',
    path: '/projects/{id}/tabs',
    segment: 'projects',
    tag: 'Plans',
    summary:
      "The plan's tabs alone, in order: id, name and kind (board, sheet, dashboard, form, or diagram for an ordinary tab), without their content. Read-gated like GET /projects/{id}; a tab's share link sees its own tab alone. What the Share dialog's tab picker reads.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: {
      type: 'object',
      properties: {
        tabs: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              kind: { type: ['string', 'null'] },
            },
            required: ['id', 'name', 'kind'],
          },
        },
      },
      required: ['tabs'],
    },
    statuses: [200, 404],
  },
  {
    method: 'GET',
    path: '/projects/{id}/community',
    segment: 'projects',
    tag: 'Community',
    summary: "The plan's Community post, in any state, or null (owner only).",
    auth: 'guest-or-clerk',
    responseSchema: {
      type: 'object',
      properties: { post: { anyOf: [ref('CommunityOwnPost'), { type: 'null' }] } },
      required: ['post'],
    },
    statuses: [200, 400, 401, 403, 404, 410, 502],
  },
  {
    method: 'PUT',
    path: '/projects/{id}/community',
    segment: 'projects',
    tag: 'Community',
    summary:
      'Publish the plan to Community, or save its listing (signed-in owner; not a team plan, not password protected).',
    auth: 'clerk',
    requestSchema: ref('CommunityPostInput'),
    responseSchema: wrap('post', 'CommunityOwnPost'),
    statuses: [200, 201, 400, 401, 403, 404, 409, 410, 502],
  },
  {
    method: 'DELETE',
    path: '/projects/{id}/community',
    segment: 'projects',
    tag: 'Community',
    summary: 'Remove the plan from Community (owner only).',
    auth: 'guest-or-clerk',
    statuses: [204, 400, 401, 403, 404, 409, 410, 502],
  },
  {
    method: 'POST',
    path: '/projects/{id}/room-ticket',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'Mint a one-time ticket for opening the realtime room: pass it to the WebSocket upgrade as `?t=`. Same access policy as a read, share password included. Exempt from the write rate limit.',
    auth: 'guest-or-clerk',
    query: [
      {
        name: 'cap',
        required: false,
        description:
          '`view` for a view-only ticket: it admits at view whatever your level, and a read-only token may mint it.',
      },
    ],
    responseSchema: {
      type: 'object',
      properties: {
        ticket: { type: 'string' },
        expiresAt: {
          type: 'integer',
          description: 'A view-only ticket: when it lapses, epoch milliseconds.',
        },
        level: {
          type: 'string',
          enum: ['view', 'participate', 'edit'],
          description:
            'A view-only ticket: your own level on the plan (always view for a read-only token). The ticket still admits at view.',
        },
      },
      required: ['ticket'],
    },
    statuses: [200, 400, 404, 410],
  },
  {
    method: 'GET',
    path: '/projects/{id}/ws',
    segment: 'projects',
    tag: 'Plans',
    summary:
      'WebSocket upgrade to the realtime room. The op protocol is internal and not covered here.',
    auth: 'guest-or-clerk',
    query: [
      { name: 's', required: false, description: 'Share code, for non-owner collaborators.' },
      { name: 'o', required: false, description: 'Owner id (guest path).' },
      { name: 'p', required: false, description: 'Share password, when the plan is gated.' },
    ],
    statuses: [101, 403, 404],
  },
  // ---- Folders ----
  {
    method: 'GET',
    path: '/folders',
    segment: 'folders',
    tag: 'Folders',
    summary: "List the caller's personal folder tree.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: listOf('folders', 'Folder'),
    statuses: [200, 401],
  },
  {
    method: 'POST',
    path: '/folders',
    segment: 'folders',
    tag: 'Folders',
    summary:
      'Make a folder at the top of My Work, or inside another (`parentId`); inside a team’s folder it is the ' +
      'team’s (`teamId`). Made at the liveworkspace index as the caller.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Optional: a client-made UUID.' },
        name: { type: 'string' },
        parentId: { type: ['string', 'null'] },
        teamId: { type: ['string', 'null'] },
      },
      required: ['name'],
    },
    responseSchema: wrap('folder', 'Folder'),
    statuses: [201, 400, 401, 403, 404, 503],
  },

  // ---- API tokens ----
  {
    method: 'GET',
    path: '/tokens/current',
    segment: 'tokens',
    tag: 'API tokens',
    summary:
      "The token this request presented: its account, name, role and expiry (the CLI's auth status).",
    auth: 'clerk',
    tokenUsable: true,
    responseSchema: ref('CurrentTokenResponse'),
    statuses: [200, 401, 403, 404],
  },
  {
    method: 'DELETE',
    path: '/tokens/current',
    segment: 'tokens',
    tag: 'API tokens',
    summary:
      "Revoke the token this request presented; any token may revoke itself (the CLI's auth logout).",
    auth: 'clerk',
    tokenUsable: true,
    statuses: [204, 401, 403, 404],
  },

  // ---- Shared with you ----
  // ---- Forms, the public side (docs/specs/030-forms/forms.md "Filling in a form") ----
  {
    method: 'GET',
    path: '/forms/{code}',
    segment: 'forms',
    tag: 'Forms',
    summary:
      'A published form as respondents see it (never where its answers go), or that it is closed and why. 404 form_not_found for an unknown, deleted or suspended link. Limited per network.',
    auth: 'public',
    responseSchema: ref('PublicFormResponse'),
    statuses: [200, 404, 429],
  },
  {
    method: 'POST',
    path: '/forms/{code}/responses',
    segment: 'forms',
    tag: 'Forms',
    summary:
      "Send a response: it becomes one card on the form's board. 400 invalid_answers with an error per question, 409 form_closed, 413 form_full, 429 form_busy (the form's hourly cap) or rate_limited (per network).",
    auth: 'public',
    requestSchema: ref('FormResponseBody'),
    responseSchema: ref('FormResponseAccepted'),
    statuses: [201, 400, 404, 409, 413, 429],
  },
  {
    method: 'POST',
    path: '/forms/{code}/reports',
    segment: 'forms',
    tag: 'Forms',
    summary:
      'Report a form (spam, phishing, offensive, other), once per browser. Reports from three networks suspend its link for good.',
    auth: 'public',
    requestSchema: ref('FormReportBody'),
    statuses: [201, 400, 404, 429],
  },
  {
    method: 'GET',
    path: '/forms/{code}/images/{imageId}',
    segment: 'forms',
    tag: 'Forms',
    summary:
      "One of the form's pictures (its cover's or a picture block's), for anyone with the link: only a picture the form shows now and its plan holds. 404 form_not_found otherwise. Limited per network on its own key.",
    auth: 'public',
    responseSchema: { type: 'string', format: 'binary' },
    statuses: [200, 404, 429],
  },
  // Every other Community read, and likes and reports, are the liveworkspace Community service's
  // (liveworkspace/docs/specs/007-community/community.md), which the Community pages call directly.
  {
    method: 'GET',
    path: '/community/mine',
    segment: 'community',
    tag: 'Community',
    summary:
      "My Shares: the signed-in author's own posts (hidden ones included) under the same search words, with their totals.",
    auth: 'clerk',
    query: [...COMMUNITY_QUERY],
    responseSchema: ref('CommunityMineResponse'),
    statuses: [200, 400, 401, 404, 502],
  },
  {
    method: 'GET',
    path: '/share/{code}',
    segment: 'share',
    tag: 'Sharing',
    summary: 'Resolve a share code to a plan and the granted role.',
    auth: 'public',
    query: [{ name: 'password', required: false, description: 'Required when the link is gated.' }],
    responseSchema: {
      type: 'object',
      properties: {
        project: ref('Project'),
        role: ref('ShareRole'),
        tabId: { type: ['string', 'null'] },
        community: ref('CommunityShareInfo'),
      },
      required: ['project', 'role', 'tabId'],
    },
    statuses: [200, 401, 403, 404, 410],
  },

  // ---- Participants ----
  {
    method: 'GET',
    path: '/participants/{id}',
    segment: 'participants',
    tag: 'Participants',
    summary:
      "Get a participant's display name and colour. Your own id before you have saved a profile answers { participant: null }.",
    auth: 'public',
    responseSchema: {
      type: 'object',
      properties: { participant: { oneOf: [ref('ParticipantRecord'), { type: 'null' }] } },
      required: ['participant'],
    },
    statuses: [200, 404],
  },
  {
    method: 'PUT',
    path: '/participants/{id}',
    segment: 'participants',
    tag: 'Participants',
    summary: 'Update your own participant display name and colour.',
    auth: 'guest-or-clerk',
    requestSchema: {
      type: 'object',
      properties: { name: { type: 'string' }, color: { type: 'string' } },
      required: ['name', 'color'],
    },
    responseSchema: wrap('participant', 'ParticipantRecord'),
    statuses: [200, 400, 401, 403, 404, 503],
  },

  // ---- Images (docs/specs/026-plan/item-types.md "Image fields") ----
  {
    method: 'POST',
    path: '/images',
    segment: 'images',
    tag: 'Images',
    summary:
      "Upload a picture for an Image field of plan p (raw bytes, up to 10 MB; PNG, JPEG, WebP or GIF; X-Image-Width, X-Image-Height and X-Image-Original-Name headers). Into the caller's gallery at liveworkspace's media service; the plan may then serve it. An Editor or a Participant of the plan. 413 file_too_large names the cap in limitBytes; with subscriptions on the cap is a tier's (the better of the caller's and the plan owner's: 5 MB on Free, 25 MB on Pro and Pro for Teams) and the refusal also carries limit, current and owner.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [
      {
        name: 'p',
        required: false,
        description:
          "The plan the picture is for; left out (an offline plan), it only goes into the caller's gallery.",
      },
    ],
    requestSchema: { type: 'string', format: 'binary' },
    responseSchema: {
      type: 'object',
      properties: {
        image: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            contentType: { type: 'string' },
            byteSize: { type: 'integer' },
            width: { type: 'integer' },
            height: { type: 'integer' },
            originalName: { type: 'string' },
            createdAt: { type: 'integer' },
          },
          required: ['id', 'contentType', 'byteSize', 'width', 'height', 'createdAt'],
        },
        deduped: { type: 'boolean' },
      },
      required: ['image', 'deduped'],
    },
    statuses: [200, 400, 401, 403, 404, 409, 413, 415, 503],
  },
  {
    method: 'POST',
    path: '/images/grants',
    segment: 'images',
    tag: 'Images',
    summary:
      'Which of the pictures named plan p holds a grant for, with the name, size and type of each, for an agent placing them on cards (body { ids }, at most 100). An Editor or a Participant of the plan.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [{ name: 'p', required: true, description: 'The plan the pictures are for.' }],
    requestSchema: {
      type: 'object',
      properties: { ids: { type: 'array', items: { type: 'string' }, maxItems: 100 } },
      required: ['ids'],
    },
    responseSchema: {
      type: 'object',
      properties: {
        images: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { oneOf: [{ type: 'string' }, { type: 'null' }] },
              size: { type: 'integer' },
              type: { type: 'string' },
            },
            required: ['id', 'name', 'size', 'type'],
          },
        },
      },
      required: ['images'],
    },
    statuses: [200, 400, 401, 403, 404, 503],
  },
  {
    method: 'GET',
    path: '/images',
    segment: 'images',
    tag: 'Images',
    summary:
      "The caller's own gallery, every app's pictures, newest first (a form's picture picker's Your Images). Never for a token or a workbench session.",
    auth: 'guest-or-clerk',
    responseSchema: {
      type: 'object',
      properties: {
        images: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              contentType: { type: 'string' },
              byteSize: { type: 'integer' },
              width: { type: 'integer' },
              height: { type: 'integer' },
              originalName: { type: 'string' },
              createdAt: { type: 'integer' },
            },
            required: ['id', 'contentType', 'byteSize', 'width', 'height', 'createdAt'],
          },
        },
        storage: imageStorage,
      },
      required: ['images'],
    },
    statuses: [200, 400, 403, 503],
  },
  {
    method: 'POST',
    path: '/images/{id}/claim',
    segment: 'images',
    tag: 'Images',
    summary:
      "Take a picture of the caller's own gallery for plan p, as an upload of it would: the plan then serves it (a form's cover or picture block chosen from Your Images). The picture's owner, an Editor or a Participant of the plan; never a token or a workbench session.",
    auth: 'guest-or-clerk',
    query: [{ name: 'p', required: true, description: 'The plan the picture is for.' }],
    responseSchema: {
      type: 'object',
      properties: { ok: { type: 'boolean' } },
      required: ['ok'],
    },
    statuses: [200, 400, 401, 403, 404, 503],
  },
  {
    method: 'GET',
    path: '/images/{id}',
    segment: 'images',
    tag: 'Images',
    summary:
      "A picture's bytes: to its uploader, or to anyone who may read plan p when one of its cards holds the picture and it was uploaded for that plan.",
    auth: 'guest-or-clerk',
    tokenUsable: true,
    query: [{ name: 'p', required: false, description: 'The plan whose card shows the picture.' }],
    responseSchema: { type: 'string', format: 'binary' },
    statuses: [200, 404, 503],
  },

  // ---- Walkthroughs (liveworkspace/docs/specs/006-media/walkthroughs.md) ----
  {
    method: 'GET',
    path: '/walkthroughs',
    segment: 'walkthroughs',
    tag: 'Walkthroughs',
    summary: "The plan's walkthroughs, newest first, and whether the caller may record one.",
    auth: 'guest-or-clerk',
    tokenUsable: false,
    query: [{ name: 'd', required: true, description: 'The plan the walkthroughs belong to.' }],
    statuses: [200, 400, 404, 503],
  },
  {
    method: 'POST',
    path: '/walkthroughs',
    segment: 'walkthroughs',
    tag: 'Walkthroughs',
    summary:
      "Start a walkthrough: its title and events, and its media's type and size (an Editor).",
    auth: 'guest-or-clerk',
    tokenUsable: false,
    query: [{ name: 'd', required: true, description: 'The plan the walkthroughs belong to.' }],
    statuses: [201, 400, 403, 404, 413, 415, 503],
  },
  {
    method: 'GET',
    path: '/walkthroughs/{id}',
    segment: 'walkthroughs',
    tag: 'Walkthroughs',
    summary: 'One walkthrough with its events.',
    auth: 'guest-or-clerk',
    tokenUsable: false,
    query: [{ name: 'd', required: true, description: 'The plan the walkthroughs belong to.' }],
    statuses: [200, 400, 404, 503],
  },
  {
    method: 'DELETE',
    path: '/walkthroughs/{id}',
    segment: 'walkthroughs',
    tag: 'Walkthroughs',
    summary: 'Delete a walkthrough (its recorder, or an Editor of the plan).',
    auth: 'guest-or-clerk',
    tokenUsable: false,
    query: [{ name: 'd', required: true, description: 'The plan the walkthroughs belong to.' }],
    statuses: [200, 400, 403, 404, 503],
  },
  {
    method: 'GET',
    path: '/walkthroughs/{id}/media',
    segment: 'walkthroughs',
    tag: 'Walkthroughs',
    summary: "A walkthrough's recording.",
    auth: 'guest-or-clerk',
    tokenUsable: false,
    query: [{ name: 'd', required: true, description: 'The plan the walkthroughs belong to.' }],
    responseSchema: { type: 'string', format: 'binary' },
    responseMediaType: 'video/webm',
    statuses: [200, 400, 404, 503],
  },
  {
    method: 'PUT',
    path: '/walkthroughs/{id}/media',
    segment: 'walkthroughs',
    tag: 'Walkthroughs',
    summary: "A started walkthrough's recording, streamed (the Editor who started it).",
    auth: 'guest-or-clerk',
    tokenUsable: false,
    query: [{ name: 'd', required: true, description: 'The plan the walkthroughs belong to.' }],
    requestSchema: { type: 'string', format: 'binary' },
    statuses: [200, 400, 403, 404, 409, 413, 415, 503],
  },

  // ---- Preferences ----
  {
    method: 'POST',
    path: '/ask',
    segment: 'ask',
    tag: 'Plans',
    summary:
      'Ask AI: a question (up to 1,000 characters) answered from the passages of an open plan that are sent with it (up to 200, 24,000 characters), streamed as server-sent events: `delta` pieces of the answer, then `done` with the passages it cites, or `error`. Runs on the caller’s own AI key, or their team’s, when one applies, else on built-in AI. Nothing is saved. Signed in only (a guest is refused); an account asks up to 30 questions a day on built-in AI. With Pro on, each spends an AI credit and the credits are the limit: the 30 is then an abuse ceiling of 1,000.',
    auth: 'clerk',
    statuses: [200, 400, 401, 403, 405, 422, 429, 503],
  },
  {
    method: 'GET',
    path: '/preferences',
    segment: 'preferences',
    tag: 'Account',
    summary:
      "Get the caller's settings: those every app shares and liveplanner's own, as one object. null where this deployment keeps none (the editor keeps them in the browser).",
    auth: 'guest-or-clerk',
    responseSchema: {
      type: 'object',
      properties: { prefs: { oneOf: [{ type: 'object' }, { type: 'null' }] } },
    },
    statuses: [200, 401, 503],
  },
  {
    method: 'PUT',
    path: '/preferences',
    segment: 'preferences',
    tag: 'Account',
    summary:
      'Change settings: each key named takes its value whole, a key set to null is deleted, keys not named stay.',
    auth: 'guest-or-clerk',
    requestSchema: {
      type: 'object',
      properties: { prefs: { type: 'object' } },
      required: ['prefs'],
    },
    statuses: [204, 400, 401, 404, 413, 503],
  },

  // ---- Trash (docs/specs/013-workspace/trash.md) ----
  {
    method: 'GET',
    path: '/trash',
    segment: 'trash',
    tag: 'Trash',
    summary:
      'The plans the caller may restore: their personal Trash and every joined team Trash, newest first.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: listOf('trash', 'TrashedProject'),
    statuses: [200, 400, 401],
  },
  {
    method: 'POST',
    path: '/trash/{id}/restore',
    segment: 'trash',
    tag: 'Trash',
    summary:
      'Restore a plan from the Trash to its folder, or the root of its space when that folder is gone.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    responseSchema: wrap('project', 'Project'),
    statuses: [200, 400, 401, 404, 409],
  },
  {
    method: 'DELETE',
    path: '/trash/{id}',
    segment: 'trash',
    tag: 'Trash',
    summary: 'Delete a plan in the Trash for good.',
    auth: 'guest-or-clerk',
    tokenUsable: true,
    statuses: [204, 400, 401, 404, 409],
  },

  // ---- Account ----
  {
    method: 'POST',
    path: '/plan-ai',
    segment: 'plan-ai',
    tag: 'Plans',
    summary:
      'Plan AI: an instruction or question (up to 1,000 characters) about one Board, Sheet, Form or Dashboard tab, sent as the editor reads it, answered with words and the changes the caller’s role on the plan may make, for the editor to make as the person’s own edits. Runs on the caller’s own AI key, or their team’s, unless built-in AI is picked, else on built-in AI, sharing Ask’s 30 questions a day. With Pro on, each spends an AI credit and the credits are the limit: the 30 is then an abuse ceiling of 1,000. Nothing is saved. Signed in only (a guest is refused).',
    auth: 'clerk',
    statuses: [200, 400, 401, 403, 405, 422, 429, 503],
  },
  {
    method: 'POST',
    path: '/plan-drafts',
    segment: 'plan-drafts',
    tag: 'Plans',
    summary:
      'Describe a Plan: draft a board’s columns and card types with their fields from words (up to 500 characters) with AI, answered as names to check and change before anything is made. Nothing is saved. Signed in only (a guest is refused); an account drafts up to 10 plans a day, shared with Describe a Form. With Pro on, each spends an AI credit and the credits are the limit: the 10 is then an abuse ceiling of 1,000.',
    auth: 'clerk',
    requestSchema: 'PlanDraftRequest',
    responseSchema: 'PlanDraftResponse',
    statuses: [200, 400, 401, 403, 405, 422, 429, 503],
  },
  {
    method: 'POST',
    path: '/form-drafts',
    segment: 'form-drafts',
    tag: 'Plans',
    summary:
      'Describe a Form: draft a form’s heading, sections and questions, and whether its responses suit a board or a sheet, from words (up to 500 characters) with AI, answered as a form to check before anything is made. Nothing is saved. Signed in only (a guest is refused); an account drafts up to 10 plans and forms a day together. With Pro on, each spends an AI credit and the credits are the limit: the 10 is then an abuse ceiling of 1,000.',
    auth: 'clerk',
    requestSchema: 'FormDraftRequest',
    responseSchema: 'FormDraftResponse',
    statuses: [200, 400, 401, 403, 405, 422, 429, 503],
  },
  {
    method: 'POST',
    path: '/account/deletion-code',
    segment: 'account',
    tag: 'Account',
    summary:
      'Email the signed-in account the 6-digit code that deleting it needs (10 minutes, 3 tries).',
    auth: 'clerk',
    responseSchema: { type: 'object', properties: { sent: { type: 'boolean' } } },
    statuses: [200, 401, 429, 502, 503],
  },
  {
    method: 'DELETE',
    path: '/account',
    segment: 'account',
    tag: 'Account',
    summary:
      'With the code emailed to it, delete the signed-in account and all of its data (plans, tokens, ...).',
    auth: 'clerk',
    requestSchema: {
      type: 'object',
      properties: { code: { type: 'string' } },
      required: ['code'],
    },
    responseSchema: { type: 'object', properties: { deleted: { type: 'number' } } },
    statuses: [200, 400, 401, 403, 409, 429, 502, 503],
  },

  // ---- Teams ----
  {
    method: 'GET',
    path: '/teams',
    segment: 'teams',
    tag: 'Teams',
    summary: "List the caller's teams.",
    auth: 'clerk',
    tokenUsable: true,
    responseSchema: listOf('teams', 'TeamListItem'),
    statuses: [200, 401],
  },
  {
    method: 'POST',
    path: '/teams',
    segment: 'teams',
    tag: 'Teams',
    summary:
      'Make a team on liveworkspace with you as its admin: the same team in every app, managed on liveworkspace.app.',
    auth: 'clerk',
    requestSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        organisation: { type: ['string', 'null'] },
      },
      required: ['name'],
    },
    responseSchema: wrap('team', 'Team'),
    statuses: [201, 400, 401, 409, 503],
  },
  {
    method: 'GET',
    path: '/teams/{id}/library',
    segment: 'teams',
    tag: 'Teams',
    summary: "Get a team's shared folder tree and plans (joined member).",
    auth: 'clerk',
    tokenUsable: true,
    responseSchema: {
      type: 'object',
      properties: {
        folders: { type: 'array', items: ref('Folder') },
        projects: { type: 'array', items: ref('ProjectSummary') },
      },
    },
    statuses: [200, 401, 403, 404],
  },
  {
    method: 'GET',
    path: '/teams/{id}/members',
    segment: 'teams',
    tag: 'Teams',
    summary:
      "A team's joined and invited people (joined member), for the assignee picker and @-mentions. Not for API tokens.",
    auth: 'clerk',
    responseSchema: listOf('members', 'TeamMember'),
    statuses: [200, 401, 404],
  },

  // ---- Telemetry ----
  {
    method: 'POST',
    path: '/events',
    segment: 'events',
    tag: 'Telemetry',
    summary:
      'Pass a batch of anonymous first-party telemetry events on to the liveworkspace telemetry service, for clients that cannot post there themselves (the CLI).',
    auth: 'public',
    requestSchema: {
      type: 'object',
      properties: {
        events: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              category: { type: 'string' },
              action: { type: 'string' },
              type: { type: ['string', 'null'] },
            },
            required: ['category', 'action'],
          },
        },
      },
    },
    statuses: [204],
  },

  // ---- Workbench (docs/specs/013-workspace/workbench-embeds.md) ----
  {
    method: 'POST',
    path: '/workbench/tickets',
    segment: 'workbench',
    tag: 'Workbench',
    summary:
      "Mint a single-use, one-minute ticket that opens a plan, or the person's whole workspace (scope workspace, on Home or a folder), in a paired developer tool. An origin the token is not paired with for that scope answers 428 with the pairing URL.",
    auth: 'clerk',
    tokenUsable: true,
    requestSchema: 'WorkbenchTicketRequest',
    responseSchema: {
      anyOf: [ref('WorkbenchTicketResponse'), ref('WorkbenchWorkspaceTicketResponse')],
    },
    statuses: [201, 400, 401, 403, 404, 410, 428, 429],
  },
  {
    method: 'POST',
    path: '/workbench/sessions',
    segment: 'workbench',
    tag: 'Workbench',
    summary:
      "Redeem a ticket for a workbench session: the person's editor on that one plan, or in their workspace. The ticket is the credential.",
    auth: 'public',
    requestSchema: 'WorkbenchSessionRequest',
    responseSchema: 'WorkbenchSessionResponse',
    statuses: [201, 400, 401, 404, 410, 429],
  },
  {
    method: 'DELETE',
    path: '/workbench/sessions/current',
    segment: 'workbench',
    tag: 'Workbench',
    summary: 'End the workbench session this request presented.',
    auth: 'public',
    statuses: [204, 401, 403],
  },
  {
    method: 'POST',
    path: '/workbench/pairing-requests',
    segment: 'workbench',
    tag: 'Workbench',
    summary:
      "Ask to pair this token with a workbench origin; the token's owner approves it once in their browser.",
    auth: 'clerk',
    tokenUsable: true,
    requestSchema: 'WorkbenchPairingRequestCreate',
    responseSchema: 'WorkbenchPairingRequestCreated',
    statuses: [200, 400, 401, 403, 429],
  },
  {
    method: 'GET',
    path: '/workbench/pairing-requests/{code}/status',
    segment: 'workbench',
    tag: 'Workbench',
    summary: 'Poll a pairing request, by the token that asked.',
    auth: 'clerk',
    tokenUsable: true,
    responseSchema: 'WorkbenchPairingStatusResponse',
    statuses: [200, 403, 404],
  },
  {
    method: 'GET',
    path: '/workbench/pairing-requests/{code}',
    segment: 'workbench',
    tag: 'Workbench',
    summary: "The pairing page's view of a request, for the token's owner.",
    auth: 'clerk',
    responseSchema: {
      type: 'object',
      properties: { request: ref('WorkbenchPairingRequestView') },
      required: ['request'],
    },
    statuses: [200, 401, 404],
  },
  {
    method: 'POST',
    path: '/workbench/pairing-requests/{code}/approve',
    segment: 'workbench',
    tag: 'Workbench',
    summary: 'Allow the workbench: records the pairing.',
    auth: 'clerk',
    responseSchema: {
      type: 'object',
      properties: { pairing: ref('WorkbenchPairing') },
      required: ['pairing'],
    },
    statuses: [200, 401, 404, 409, 410],
  },
  {
    method: 'POST',
    path: '/workbench/pairing-requests/{code}/decline',
    segment: 'workbench',
    tag: 'Workbench',
    summary: "Don't allow the workbench: records nothing.",
    auth: 'clerk',
    statuses: [204, 401, 404, 409, 410],
  },
  {
    method: 'GET',
    path: '/workbench/pairings',
    segment: 'workbench',
    tag: 'Workbench',
    summary: "The signed-in person's paired workbenches, for Settings > API tokens.",
    auth: 'clerk',
    responseSchema: 'WorkbenchPairingsResponse',
    statuses: [200, 401],
  },
  {
    method: 'DELETE',
    path: '/workbench/pairings/{id}',
    segment: 'workbench',
    tag: 'Workbench',
    summary: 'Unpair a workbench, ending its open sessions.',
    auth: 'clerk',
    statuses: [204, 401, 404],
  },
];
