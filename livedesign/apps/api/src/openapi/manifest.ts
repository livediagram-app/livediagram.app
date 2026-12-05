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
// generated COMPONENT_SCHEMAS, itself derived from @livedesign/api-schema) or
// an inline JSON Schema for the small envelopes that wrap a payload. Path
// parameters are derived from the `{param}` placeholders in `path` by
// design.ts, so they aren't repeated here.

import { LINT_VIEW_NAME, TAB_VIEW_NAMES } from '@livedesign/api-schema';
import {
  COMPONENT_NAME_MAX,
  MAX_COMPONENT_BYTES,
  MAX_COMPONENT_ELEMENTS,
  MAX_COMPONENTS,
  NAME_MAX_LENGTH,
} from '@livedesign/design';
import { FIND_QUERY_MAX_LENGTH, VIEW_BUDGET_MAX } from '@livedesign/design-views';
import type { BodySchema } from '@liveworkspace/api-kit/openapi-types';
import { itemAutomationOperations } from '@liveworkspace/automations/room';
import { TAB_DELTA_OPENAPI } from '@liveworkspace/api-kit/tab-delta-door';

/** How a caller authenticates (docs/specs/014-identity/auth-and-guest-access.md):
 *  - `public`: no identity required.
 *  - `guest-or-account`: a Bearer credential: a liveworkspace guest token, an
 *    account access token or an API token.
 *  - `account`: a Bearer credential only (account access token or API token); guests are
 *    rejected. */
export type AuthMode = 'public' | 'guest-or-account' | 'account';

interface QueryParam {
  name: string;
  required: boolean;
  description: string;
}

// The platform's operations name who calls by the words the other apps use; these are this api's.
const AUTOMATION_AUTH: Readonly<Record<'public' | 'guest-or-clerk' | 'clerk', AuthMode>> = {
  public: 'public',
  'guest-or-clerk': 'guest-or-account',
  clerk: 'account',
};

export interface RouteSpec {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Path template under the server base, e.g. `/designs/{id}/tabs/{tabId}`. */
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
  /** A plain-text form of the success body beside the JSON one (a design view). */
  textResponse?: { description: string };
  /** Meaningful status codes. The first 2xx is the success response; the rest
   *  are documented with the shared Error schema by design.ts. */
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
// A design name field: the worker shortens it to the name cap rather than
// rejecting it (docs/specs/006-design/name-length.md).
const nameField = {
  type: 'string',
  description:
    `At most ${NAME_MAX_LENGTH} characters; a longer name is stored shortened at a word boundary ` +
    'with an ellipsis, and whitespace runs collapse to one space.',
};
// The design views' query (docs/specs/024-agents/design-views.md): `view` turns the plain read into a
// view, text by default.
const VIEW_COMMON_QUERY = [
  { name: 'view', required: false, description: 'A view instead of the plain read.' },
  {
    name: 'json',
    required: false,
    description: '`1` answers the view as JSON (`OutlineView`, `GraphView`, …) instead of text.',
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
    description: `A view instead of the plain read: ${[...TAB_VIEW_NAMES, LINT_VIEW_NAME].join(', ')}. \`lint\` (the page lint) takes only \`json\`.`,
  },
  ...VIEW_COMMON_QUERY.slice(1),
  {
    name: 'only',
    required: false,
    description:
      'outline, layout: one element (a ref, unique prefix or id) and what nests under it.',
  },
  {
    name: 'coarse',
    required: false,
    description: 'layout: `1` for rows per container instead of geometry.',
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
const DESIGN_VIEW_QUERY = [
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
    path: '/icons',
    segment: 'icons',
    tag: 'Catalogues',
    summary:
      'Icons from the line-art and Technology catalogues for a query, best first, as the palette ranks them.',
    auth: 'public',
    query: [
      { name: 'query', required: true, description: '1 to 60 characters.' },
      { name: 'limit', required: false, description: '1 to 50; 20 by default.' },
    ],
    responseSchema: 'IconSearchResponse',
    statuses: [200, 400, 405],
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

  // ---- Designs ----
  {
    method: 'GET',
    path: '/designs',
    segment: 'designs',
    tag: 'Designs',
    summary:
      "List the caller's designs (metadata only, no tab contents); archived=1 lists their Archived instead.",
    auth: 'guest-or-account',
    tokenUsable: true,
    responseSchema: {
      type: 'object',
      properties: { designs: { type: 'array', items: ref('DesignSummary') } },
      required: ['designs'],
    },
    statuses: [200, 401],
  },
  {
    method: 'POST',
    path: '/designs',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Create a design, optionally seeding it with tabs and filing it in a team and/or folder. ' +
      'An invalid placement refuses the whole create by name (placement_invalid, team_forbidden, ' +
      'folder_not_found, folder_scope_mismatch) or a malformed intent (intent_invalid); nothing is ' +
      'written.',
    auth: 'guest-or-account',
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
          anyOf: [ref('DesignSource'), { type: 'null' }],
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
            'What the new design is made as, recorded on it (opensIn, tabKind). ' +
            "With no choice of place, the design lands in the caller's default folder for its " +
            'mode, else the root of My Work. Malformed: intent_invalid (400).',
          properties: {
            mode: ref('EditorMode'),
            tabKind: { anyOf: [ref('CreationTabKind'), { type: 'null' }] },
          },
          required: ['mode'],
        },
        // The design's own dates, ms since the epoch (docs/specs/015-api/api.md "Design dates").
        createdAt: { type: 'integer' },
        savedAt: { type: 'integer' },
        // Making a design is a use (docs/specs/015-api/api.md "Marking a design used").
        markUsed: {
          type: 'boolean',
          description:
            'Whether making the design counts as a use of it for the caller, so it joins their ' +
            'Most Used and Recent at once. Default true; send false when making many designs in one go ' +
            '(the editor does for an import of more than one), so they wait until opened. Not a ' +
            'boolean: 400 invalid markUsed.',
        },
      },
      required: ['id', 'name'],
    },
    responseSchema: wrap('design', 'Design'),
    statuses: [201, 400, 401, 403, 404, 410, 413, 422],
  },
  {
    method: 'GET',
    path: '/designs/{id}',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Get a design (metadata + tab summaries; tab contents fetched separately), or with `view=overview` one line per tab.',
    auth: 'guest-or-account',
    tokenUsable: true,
    query: DESIGN_VIEW_QUERY,
    responseSchema: wrap('design', 'Design'),
    textResponse: { description: 'With `view=overview`: the design and one line per tab.' },
    statuses: [200, 400, 401, 404, 410],
  },
  {
    method: 'PUT',
    path: '/designs/{id}',
    segment: 'designs',
    tag: 'Designs',
    summary: 'Update a design name and/or tab order.',
    auth: 'guest-or-account',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: {
        name: nameField,
        tabIds: { type: 'array', items: { type: 'string' } },
      },
    },
    responseSchema: wrap('design', 'Design'),
    statuses: [200, 400, 401, 403, 404, 410],
  },
  {
    method: 'DELETE',
    path: '/designs/{id}',
    segment: 'designs',
    tag: 'Designs',
    summary:
      "Move a design to the Trash, restorable for 7 days on Free or 30 on Pro (the plan of the space's owner); the 204 names the purge date in X-Trash-Purge-At (epoch ms). With permanent=true, delete it for good. 410 when it is already in the Trash (without permanent).",
    auth: 'guest-or-account',
    tokenUsable: true,
    query: [
      {
        name: 'permanent',
        required: false,
        description:
          '"true" deletes the design for good instead of moving it to the Trash; also purges one already in the Trash.',
      },
    ],
    statuses: [204, 401, 403, 404, 410],
  },
  {
    method: 'GET',
    path: '/designs/{id}/shared-tabs',
    segment: 'designs',
    tag: 'Designs',
    summary: 'Count the tabs a delete would leave in other designs.',
    auth: 'guest-or-account',
    tokenUsable: true,
    responseSchema: wrap('sharedTabs', 'SharedTabsSummary'),
    statuses: [200, 400, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/designs/{id}/tabs/{tabId}/link',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Add to Design: share a tab another of your designs holds (`from`) with this one. Both keep the tab, and an edit in either reaches the other.',
    auth: 'guest-or-account',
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
    path: '/designs/{id}/copy',
    segment: 'designs',
    tag: 'Designs',
    summary: "Duplicate a design into the caller's files.",
    auth: 'guest-or-account',
    tokenUsable: true,
    requestSchema: { type: 'object', properties: { name: nameField } },
    responseSchema: wrap('design', 'Design'),
    statuses: [201, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/designs/{id}/archive',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Move a design the caller owns to their Archived: out of every list, its share links ended, its Recent and Inbox entries removed for everyone.',
    auth: 'guest-or-account',
    tokenUsable: true,
    responseSchema: wrap('design', 'DesignSummary'),
    statuses: [200, 401, 403, 404, 409],
  },
  {
    method: 'POST',
    path: '/designs/{id}/unarchive',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Move an archived design out of Archived: to the top of My Work, or the folder (folderId) or team (teamId) named.',
    auth: 'guest-or-account',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: { folderId: { type: ['string', 'null'] }, teamId: { type: ['string', 'null'] } },
    },
    responseSchema: wrap('design', 'DesignSummary'),
    statuses: [200, 400, 401, 403, 404, 409],
  },
  {
    method: 'GET',
    path: '/designs/{id}/tabs/{tabId}',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Get the full contents (elements) of one tab, with its revision (`rev`, also the weak `ETag`): what a changeset base names.',
    auth: 'guest-or-account',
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
    path: '/designs/{id}/tabs/{tabId}',
    segment: 'designs',
    tag: 'Designs',
    summary: `The editor's whole-tab save: create or replace one tab and its elements, merged with every changeset the editor had not seen (\`X-Changeset-Seen\`). An API token is refused with 405 \`use_changesets\`: scripts and agents write tabs with changesets. A new or changed tab name is stored shortened to ${NAME_MAX_LENGTH} characters.`,
    auth: 'guest-or-account',
    requestSchema: 'Tab',
    responseSchema: wrap('tab', 'TabRecord'),
    statuses: [200, 400, 401, 403, 404, 405, 409, 410, 413],
  },
  {
    method: 'POST',
    path: '/designs/{id}/tabs/{tabId}/delta',
    segment: 'designs',
    tag: 'Designs',
    auth: 'guest-or-account',
    ...TAB_DELTA_OPENAPI,
  },
  {
    method: 'POST',
    path: '/designs/{id}/tabs/{tabId}/changesets',
    segment: 'designs',
    tag: 'Changesets',
    summary:
      'Change one tab with a changeset: ordered edit operations or one replace, applied atomically, shown live to everyone with the tab open, credited to you and revertable. Pass the base you read (rev and element fingerprints) to refuse a write over a change made since. A whole-tab replace on a tab id the design lacks creates that tab.',
    auth: 'guest-or-account',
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
    path: '/designs/{id}/changesets',
    segment: 'designs',
    tag: 'Changesets',
    summary: "A design's changesets, newest first.",
    auth: 'guest-or-account',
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
    path: '/designs/{id}/changesets/{changesetId}',
    segment: 'designs',
    tag: 'Changesets',
    summary: 'One changeset, with the result lines it answered.',
    auth: 'guest-or-account',
    tokenUsable: true,
    responseSchema: 'ChangesetDetail',
    statuses: [200, 401, 404, 410],
  },
  {
    method: 'POST',
    path: '/designs/{id}/changesets/{changesetId}/revert',
    segment: 'designs',
    tag: 'Changesets',
    summary:
      'Revert a changeset: its inverse, applied as a new changeset by you. Elements changed since are kept as they are and listed. Possible for 30 days after it landed, by anyone with edit access to the tab.',
    auth: 'guest-or-account',
    tokenUsable: true,
    responseSchema: 'RevertResponse',
    statuses: [200, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'GET',
    path: '/designs/{id}/components',
    segment: 'designs',
    tag: 'Components',
    summary:
      "The design's component library: every main (a component's own elements in its frame), archived ones included, which the instances on its tabs (`shape: 'instance'`, `componentId`) draw. A link confined to one tab gets only the mains that tab uses.",
    auth: 'guest-or-account',
    tokenUsable: true,
    responseSchema: 'ComponentsResponse',
    statuses: [200, 401, 404, 410],
  },
  {
    method: 'PUT',
    path: '/designs/{id}/components/{componentId}',
    segment: 'designs',
    tag: 'Components',
    summary: `Make (or replace) one main. The body's \`id\` must be the path's; \`updatedAt\` is set by the server. At most ${MAX_COMPONENTS} mains per design (409 \`too_many_components\`), ${MAX_COMPONENT_ELEMENTS} elements and ${MAX_COMPONENT_BYTES / 1024} KB each (413). Everyone with the design open sees it at once.`,
    auth: 'guest-or-account',
    tokenUsable: true,
    requestSchema: ref('DesignComponent'),
    responseSchema: 'ComponentResponse',
    statuses: [200, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'PATCH',
    path: '/designs/{id}/components/{componentId}',
    segment: 'designs',
    tag: 'Components',
    summary:
      'Change one main element by element: elements upserted and removed by id, their order, its name, archived. Applied to the main as stored, so two changes to different elements both land; every instance redraws. 404 for a main the design does not have.',
    auth: 'guest-or-account',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', maxLength: COMPONENT_NAME_MAX },
        archived: { type: 'boolean' },
        upsert: { type: 'array', items: ref('Element') },
        remove: { type: 'array', items: { type: 'string' } },
        order: { type: 'array', items: { type: 'string' } },
      },
      additionalProperties: false,
    },
    responseSchema: 'ComponentResponse',
    statuses: [200, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'PUT',
    path: '/designs/{id}/tabs/{tabId}/name',
    segment: 'designs',
    tag: 'Designs',
    summary: `Rename one tab. Advances the tab's revision and reaches everyone with the design open. Stored shortened to ${NAME_MAX_LENGTH} characters.`,
    auth: 'guest-or-account',
    tokenUsable: true,
    requestSchema: { type: 'object', properties: { name: nameField }, required: ['name'] },
    responseSchema: wrap('tab', 'TabSummary'),
    statuses: [200, 400, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/designs/{id}/tabs/{tabId}/pages',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Change the pages of a tab (add, set, lay out, move, duplicate, delete; up to 50, as one edit). Switches the tab into Pages and reaches everyone with the design open. Answers each page with its rectangle on the canvas.',
    auth: 'guest-or-account',
    tokenUsable: true,
    requestSchema: ref('PagesRequest'),
    responseSchema: 'PagesAnswer',
    statuses: [200, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'DELETE',
    path: '/designs/{id}/tabs/{tabId}',
    segment: 'designs',
    tag: 'Designs',
    summary: 'Delete one tab from a design.',
    auth: 'guest-or-account',
    tokenUsable: true,
    statuses: [204, 401, 403, 404, 410],
  },
  {
    method: 'POST',
    path: '/designs/{id}/tabs/{tabId}/comments',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Add a comment to an element on a tab; an API token is recorded on it for the audit trail.',
    auth: 'guest-or-account',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: { elementId: { type: 'string' }, text: { type: 'string' } },
      required: ['elementId', 'text'],
    },
    statuses: [201, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'DELETE',
    path: '/designs/{id}/tabs/{tabId}/comments/{commentId}',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Delete a comment you wrote; an API token deletes only a comment marked ai (403 not_ai_comment).',
    auth: 'guest-or-account',
    tokenUsable: true,
    statuses: [204, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'PUT',
    path: '/designs/{id}/tabs/{tabId}/comments/{commentId}',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Change the text of a comment you wrote, stamping editedAt; an API token changes only a comment marked ai (403 not_ai_comment).',
    auth: 'guest-or-account',
    tokenUsable: true,
    requestSchema: {
      type: 'object',
      properties: { text: { type: 'string' } },
      required: ['text'],
    },
    statuses: [200, 400, 401, 403, 404, 409, 410, 413],
  },
  {
    method: 'POST',
    path: '/designs/{id}/tabs/{tabId}/comments/{commentId}/reply',
    segment: 'designs',
    tag: 'Designs',
    summary: 'Reply on the thread that holds a comment; it reopens a resolved thread.',
    auth: 'guest-or-account',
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
    path: '/designs/{id}/tabs/{tabId}/comments/{commentId}/resolve',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Resolve the thread that holds a comment; resolving a resolved thread changes nothing.',
    auth: 'guest-or-account',
    tokenUsable: true,
    statuses: [204, 401, 403, 404, 405, 409, 410, 413],
  },
  {
    method: 'POST',
    path: '/designs/{id}/tabs/{tabId}/comments/{commentId}/reopen',
    segment: 'designs',
    tag: 'Designs',
    summary: 'Reopen the thread that holds a comment; reopening an open thread changes nothing.',
    auth: 'guest-or-account',
    tokenUsable: true,
    statuses: [204, 401, 403, 404, 405, 409, 410, 413],
  },
  {
    method: 'GET',
    path: '/designs/{id}/tabs/{tabId}/render.svg',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'One tab drawn by the shared renderer (images inlined when the host stores them). Read-gated like the tab; never cached.',
    auth: 'guest-or-account',
    tokenUsable: true,
    responseSchema: { type: 'string' },
    responseMediaType: 'image/svg+xml',
    statuses: [200, 401, 403, 404, 410],
  },
  {
    method: 'PUT',
    path: '/designs/{id}/tabs/{tabId}/presence',
    segment: 'designs',
    tag: 'Designs',
    summary:
      "An agent's presence on a tab: a status line (up to 80 characters), focus (up to 20 refs) and a ttl (1 to 120 seconds; 30 by default). API tokens only; shown as the token's owner.",
    auth: 'guest-or-account',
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
    path: '/designs/{id}/tabs/{tabId}/presence',
    segment: 'designs',
    tag: 'Designs',
    summary: "Clear an agent's presence on a tab; 204 whether or not it was there.",
    auth: 'guest-or-account',
    tokenUsable: true,
    statuses: [204, 401, 403, 404, 410, 503],
  },
  {
    method: 'GET',
    path: '/designs/{id}/comments',
    segment: 'designs',
    tag: 'Designs',
    summary:
      "The comment threads across the design, in tab and outline order, with each element's ref and label. status=open (default), resolved or all.",
    auth: 'guest-or-account',
    tokenUsable: true,
    query: [{ name: 'status', required: false, description: 'open (default), resolved or all.' }],
    responseSchema: listOf('threads', 'DesignCommentThread'),
    statuses: [200, 400, 401, 403, 404, 405, 410],
  },
  {
    method: 'POST',
    path: '/designs/{id}/notify-action',
    segment: 'designs',
    tag: 'Designs',
    summary:
      "Email a teammate that an action on this design was assigned to them (docs/specs/012-collaboration/assigned-actions.md). The caller has joined the team and can open the design; the assignee is one of the team's joined or invited people. Best-effort; the assignee may have turned these emails off.",
    auth: 'account',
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
  // ---- Photo blobs (docs/specs/031-photo/photo-store.md "The routes") ----
  {
    method: 'POST',
    path: '/designs/{id}/tabs/{tabId}/photo-blobs-held',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Which of the given photo blob ids (`{ ids }`, at most 500) this tab already holds a ref to. Edit access; not for tokens.',
    auth: 'guest-or-account',
    requestSchema: {
      type: 'object',
      properties: { ids: { type: 'array', items: { type: 'string' }, maxItems: 500 } },
      required: ['ids'],
    },
    responseSchema: {
      type: 'object',
      properties: { has: { type: 'array', items: { type: 'string' } } },
    },
    statuses: [200, 400, 403, 404, 503],
  },
  {
    method: 'POST',
    path: '/designs/{id}/tabs/{tabId}/photo-blobs',
    segment: 'designs',
    tag: 'Designs',
    summary:
      "Store a batch of photo blobs (a photo page's tiles, sources and previews) for this tab: a 4-byte length, a JSON index `[{ id, type, size }]`, then the bytes. Each id is checked against its bytes; PNG, JPEG or WebP only. 403 photo_full past the tab's cap. Edit access; not for tokens.",
    auth: 'guest-or-account',
    requestSchema: { type: 'string', format: 'binary' },
    responseSchema: {
      type: 'object',
      properties: { stored: { type: 'array', items: { type: 'string' } } },
    },
    statuses: [200, 400, 403, 404, 413, 415, 503],
  },
  {
    method: 'POST',
    path: '/designs/{id}/tabs/{tabId}/photo-blobs-adopt',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Give this tab refs to the photo blobs another tab holds (`{ fromDesign, fromTab, ids }`), where the caller may read that tab now. For duplicated tabs and layers pasted between tabs. Edit access; not for tokens.',
    auth: 'guest-or-account',
    requestSchema: {
      type: 'object',
      properties: {
        fromDesign: { type: 'string' },
        fromTab: { type: 'string' },
        ids: { type: 'array', items: { type: 'string' }, maxItems: 2000 },
      },
      required: ['fromDesign', 'fromTab', 'ids'],
    },
    responseSchema: {
      type: 'object',
      properties: { adopted: { type: 'array', items: { type: 'string' } } },
    },
    statuses: [200, 400, 403, 404, 503],
  },
  {
    method: 'GET',
    path: '/designs/{id}/tabs/{tabId}/photo-blobs/{blobId}',
    segment: 'designs',
    tag: 'Designs',
    summary:
      "A photo blob's bytes, through a tab the caller may read that holds a ref to it. Named by content, so cached for good.",
    auth: 'guest-or-account',
    responseSchema: { type: 'string', format: 'binary' },
    statuses: [200, 404, 503],
  },
  {
    method: 'POST',
    path: '/designs/{id}/share',
    segment: 'designs',
    tag: 'Sharing',
    summary: 'Create a share link (edit or view role, optional expiry).',
    auth: 'guest-or-account',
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
    path: '/designs/{id}/tabs',
    segment: 'designs',
    tag: 'Designs',
    summary:
      "The design's tabs alone, in order: id, name and kind (the editor mode it is drawn in), without their content. Read-gated like GET /designs/{id}; a tab's share link sees its own tab alone. What the Share dialog's tab picker reads.",
    auth: 'guest-or-account',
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
    path: '/designs/{id}/community',
    segment: 'designs',
    tag: 'Community',
    summary: "The design's Community post, in any state, or null (owner only).",
    auth: 'guest-or-account',
    responseSchema: {
      type: 'object',
      properties: { post: { anyOf: [ref('CommunityOwnPost'), { type: 'null' }] } },
      required: ['post'],
    },
    statuses: [200, 400, 401, 403, 404, 410, 502],
  },
  {
    method: 'PUT',
    path: '/designs/{id}/community',
    segment: 'designs',
    tag: 'Community',
    summary:
      'Publish the design to Community, or save its listing (signed-in owner; not a team design, not password protected).',
    auth: 'account',
    requestSchema: ref('CommunityPostInput'),
    responseSchema: wrap('post', 'CommunityOwnPost'),
    statuses: [200, 201, 400, 401, 403, 404, 409, 410, 502],
  },
  {
    method: 'DELETE',
    path: '/designs/{id}/community',
    segment: 'designs',
    tag: 'Community',
    summary: 'Remove the design from Community (owner only).',
    auth: 'guest-or-account',
    statuses: [204, 400, 401, 403, 404, 409, 410, 502],
  },
  {
    method: 'POST',
    path: '/designs/{id}/room-ticket',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'Mint a one-time ticket for opening the realtime room: pass it to the WebSocket upgrade as `?t=`. Same access policy as a read, share password included. Exempt from the write rate limit.',
    auth: 'guest-or-account',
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
            'A view-only ticket: your own level on the design (always view for a read-only token). The ticket still admits at view.',
        },
      },
      required: ['ticket'],
    },
    statuses: [200, 400, 404, 410],
  },
  {
    method: 'GET',
    path: '/designs/{id}/ws',
    segment: 'designs',
    tag: 'Designs',
    summary:
      'WebSocket upgrade to the realtime room. The op protocol is documented in docs/specs/015-api/api.md, not here.',
    auth: 'guest-or-account',
    query: [
      { name: 's', required: false, description: 'Share code, for non-owner collaborators.' },
      { name: 'o', required: false, description: 'Owner id (guest path).' },
      { name: 'p', required: false, description: 'Share password, when the design is gated.' },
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
    auth: 'guest-or-account',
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
    auth: 'guest-or-account',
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

  // ---- Images ----
  {
    method: 'GET',
    path: '/images',
    segment: 'images',
    tag: 'Images',
    summary: "List the caller's uploaded images.",
    auth: 'guest-or-account',
    tokenUsable: true,
    responseSchema: {
      type: 'object',
      properties: { images: { type: 'array', items: ref('ImageSummary') }, storage: imageStorage },
      required: ['images'],
    },
    statuses: [200, 401, 503],
  },
  {
    method: 'POST',
    path: '/images',
    segment: 'images',
    tag: 'Images',
    summary:
      "Upload an image (raw bytes; SHA-256 + dimensions in X-Image-* headers). 413 file_too_large names the cap in limitBytes; with subscriptions on the cap is a tier's (the better of the caller's and the item owner's) and the refusal also carries limit, current and owner.",
    auth: 'guest-or-account',
    tokenUsable: true,
    requestSchema: { type: 'string', format: 'binary' },
    responseSchema: {
      type: 'object',
      properties: { image: ref('ImageSummary'), deduped: { type: 'boolean' } },
      required: ['image', 'deduped'],
    },
    statuses: [200, 400, 401, 403, 409, 413, 415, 503],
  },
  {
    method: 'GET',
    path: '/images/usage',
    segment: 'images',
    tag: 'Images',
    summary:
      'Map each image to the items, in every app, that reference it, and list the images that could not be checked.',
    auth: 'guest-or-account',
    tokenUsable: true,
    responseSchema: {
      type: 'object',
      properties: {
        // Image id to the items placing it; an image placed nowhere is absent.
        usage: {
          type: 'object',
          additionalProperties: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                app: { type: 'string' },
                // In the owner's Trash: still a use.
                trashed: { type: 'boolean' },
              },
              required: ['id', 'name', 'app'],
            },
          },
        },
        // Images whose items could not be checked (past 5,000, or a failed lookup): never unused.
        unchecked: { type: 'array', items: { type: 'string' } },
        // The media service or the index was unreachable: nothing was checked.
        unknown: { type: 'boolean' },
      },
      required: ['usage', 'unchecked'],
    },
    statuses: [200, 401, 503],
  },
  {
    method: 'GET',
    path: '/images/unused',
    segment: 'images',
    tag: 'Images',
    summary:
      "Which of the caller's own images nothing but one design uses, in any app: no other item, Library item or unconfirmed reference.",
    auth: 'account',
    tokenUsable: false,
    query: [
      {
        name: 'd',
        required: true,
        description: 'The design asking (its own reference is left out).',
      },
      { name: 'ids', required: true, description: 'Up to 50 image ids, comma-separated.' },
    ],
    responseSchema: {
      type: 'object',
      properties: { unused: { type: 'array', items: { type: 'string' } } },
      required: ['unused'],
    },
    statuses: [200, 400, 403, 503],
  },
  {
    method: 'POST',
    path: '/images/grants',
    segment: 'images',
    tag: 'Images',
    summary:
      "Let a design serve the caller's own images they place in it (a Participant's placement claim).",
    auth: 'guest-or-account',
    tokenUsable: true,
    query: [{ name: 'd', required: true, description: 'The design the images are placed in.' }],
    requestSchema: {
      type: 'object',
      properties: { ids: { type: 'array', items: { type: 'string' } } },
      required: ['ids'],
    },
    responseSchema: {
      type: 'object',
      properties: { granted: { type: 'integer' } },
      required: ['granted'],
    },
    statuses: [200, 400, 401, 403, 404, 503],
  },
  {
    method: 'GET',
    path: '/images/{id}',
    segment: 'images',
    tag: 'Images',
    summary: 'Download an image (owner, or a share-code reader).',
    auth: 'guest-or-account',
    tokenUsable: true,
    query: [{ name: 'd', required: false, description: 'Design id, for share-code readers.' }],
    responseSchema: { type: 'string', format: 'binary' },
    statuses: [200, 404, 503],
  },
  {
    method: 'DELETE',
    path: '/images/{id}',
    segment: 'images',
    tag: 'Images',
    summary: 'Delete an image from the gallery.',
    auth: 'guest-or-account',
    tokenUsable: true,
    statuses: [200, 401, 403, 503],
  },

  // ---- Library (liveworkspace/docs/specs/006-media/libraries.md) ----
  {
    method: 'GET',
    path: '/library',
    segment: 'library',
    tag: 'Library',
    summary: "The caller's Personal and team Library items this app can draw.",
    auth: 'guest-or-account',
    tokenUsable: false,
    statuses: [200, 400, 503],
  },
  {
    method: 'POST',
    path: '/library',
    segment: 'library',
    tag: 'Library',
    summary: "Save elements to Personal or one of the caller's teams.",
    auth: 'guest-or-account',
    tokenUsable: false,
    statuses: [201, 400, 403, 404, 409, 413, 503],
  },
  {
    method: 'PUT',
    path: '/library/folders',
    segment: 'library',
    tag: 'Library',
    summary: 'Rename a folder (its owner for Personal, a team admin for a team).',
    auth: 'guest-or-account',
    tokenUsable: false,
    statuses: [200, 400, 403, 404, 503],
  },
  {
    method: 'POST',
    path: '/library/{id}/place',
    segment: 'library',
    tag: 'Library',
    summary: "An item's elements to place, its team pictures copied to the caller's gallery.",
    auth: 'guest-or-account',
    tokenUsable: false,
    statuses: [200, 400, 403, 404, 503],
  },
  {
    method: 'PUT',
    path: '/library/{id}',
    segment: 'library',
    tag: 'Library',
    summary: 'Rename an item.',
    auth: 'guest-or-account',
    tokenUsable: false,
    statuses: [200, 400, 403, 404, 503],
  },
  {
    method: 'DELETE',
    path: '/library/{id}',
    segment: 'library',
    tag: 'Library',
    summary: 'Delete an item.',
    auth: 'guest-or-account',
    tokenUsable: false,
    statuses: [200, 400, 403, 404, 503],
  },

  // ---- API tokens ----
  {
    method: 'GET',
    path: '/tokens/current',
    segment: 'tokens',
    tag: 'API tokens',
    summary:
      "The token this request presented: its account, name, role and expiry (the CLI's auth status).",
    auth: 'account',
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
    auth: 'account',
    tokenUsable: true,
    statuses: [204, 401, 403, 404],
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
    auth: 'account',
    query: [...COMMUNITY_QUERY],
    responseSchema: ref('CommunityMineResponse'),
    statuses: [200, 400, 401, 404, 502],
  },

  // ---- Shared with you ----
  {
    method: 'GET',
    path: '/share/{code}',
    segment: 'share',
    tag: 'Sharing',
    summary: 'Resolve a share code to a design and the granted role.',
    auth: 'public',
    query: [{ name: 'password', required: false, description: 'Required when the link is gated.' }],
    responseSchema: {
      type: 'object',
      properties: {
        design: ref('Design'),
        role: ref('ShareRole'),
        tabId: { type: ['string', 'null'] },
        community: ref('CommunityShareInfo'),
      },
      required: ['design', 'role', 'tabId'],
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
      "Get a participant's display name and colour: their liveworkspace profile, the same in every app. Your own id before you have set either answers { participant: null }.",
    auth: 'public',
    responseSchema: {
      type: 'object',
      properties: { participant: { oneOf: [ref('ParticipantRecord'), { type: 'null' }] } },
      required: ['participant'],
    },
    statuses: [200, 404, 503],
  },
  {
    method: 'PUT',
    path: '/participants/{id}',
    segment: 'participants',
    tag: 'Participants',
    summary:
      'Set your own display name and colour, on your liveworkspace profile (every app shows them).',
    auth: 'guest-or-account',
    requestSchema: {
      type: 'object',
      properties: { name: { type: 'string' }, color: { type: 'string' } },
      required: ['name', 'color'],
    },
    responseSchema: wrap('participant', 'ParticipantRecord'),
    statuses: [200, 400, 401, 403, 404, 503],
  },

  // ---- Walkthroughs (liveworkspace/docs/specs/006-media/walkthroughs.md) ----
  {
    method: 'GET',
    path: '/walkthroughs',
    segment: 'walkthroughs',
    tag: 'Walkthroughs',
    summary: "The design's walkthroughs, newest first, and whether the caller may record one.",
    auth: 'guest-or-account',
    tokenUsable: false,
    query: [{ name: 'd', required: true, description: 'The design the walkthroughs belong to.' }],
    statuses: [200, 400, 404, 503],
  },
  {
    method: 'POST',
    path: '/walkthroughs',
    segment: 'walkthroughs',
    tag: 'Walkthroughs',
    summary:
      "Start a walkthrough: its title and events, and its media's type and size (an Editor).",
    auth: 'guest-or-account',
    tokenUsable: false,
    query: [{ name: 'd', required: true, description: 'The design the walkthroughs belong to.' }],
    statuses: [201, 400, 403, 404, 413, 415, 503],
  },
  {
    method: 'GET',
    path: '/walkthroughs/{id}',
    segment: 'walkthroughs',
    tag: 'Walkthroughs',
    summary: 'One walkthrough with its events.',
    auth: 'guest-or-account',
    tokenUsable: false,
    query: [{ name: 'd', required: true, description: 'The design the walkthroughs belong to.' }],
    statuses: [200, 400, 404, 503],
  },
  {
    method: 'DELETE',
    path: '/walkthroughs/{id}',
    segment: 'walkthroughs',
    tag: 'Walkthroughs',
    summary: 'Delete a walkthrough (its recorder, or an Editor of the design).',
    auth: 'guest-or-account',
    tokenUsable: false,
    query: [{ name: 'd', required: true, description: 'The design the walkthroughs belong to.' }],
    statuses: [200, 400, 403, 404, 503],
  },
  {
    method: 'GET',
    path: '/walkthroughs/{id}/media',
    segment: 'walkthroughs',
    tag: 'Walkthroughs',
    summary: "A walkthrough's recording.",
    auth: 'guest-or-account',
    tokenUsable: false,
    query: [{ name: 'd', required: true, description: 'The design the walkthroughs belong to.' }],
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
    auth: 'guest-or-account',
    tokenUsable: false,
    query: [{ name: 'd', required: true, description: 'The design the walkthroughs belong to.' }],
    requestSchema: { type: 'string', format: 'binary' },
    statuses: [200, 400, 403, 404, 409, 413, 415, 503],
  },

  // ---- Preferences ----
  {
    method: 'POST',
    path: '/ask',
    segment: 'ask',
    tag: 'Designs',
    summary:
      'Ask AI: a question (up to 1,000 characters) answered from the passages of an open design that are sent with it (up to 200, 24,000 characters), streamed as server-sent events: `delta` pieces of the answer, then `done` with the passages it cites, or `error`. Runs on the caller’s own AI key, or their team’s, when one applies, else on built-in AI. Nothing is saved. Signed in only (a guest is refused); an account asks up to 30 questions a day on built-in AI. With Pro on, each spends an AI credit and the credits are the limit: the 30 is then an abuse ceiling of 1,000.',
    auth: 'account',
    statuses: [200, 400, 401, 403, 405, 422, 429, 503],
  },
  {
    method: 'POST',
    path: '/model-ai',
    segment: 'model-ai',
    tag: 'Designs',
    summary:
      'Model AI: a question about a model page, or something to build or change on it (up to 1,000 characters), answered from the model the editor sends (its plate, surface and parts, at most 40,000 characters of JSON): words, and for an Editor of the design at most one change, the whole parts list (and plate or surface) read as `change_pages`’ `model` op reads it. Nothing is saved: the editor makes the change. Signed in only; runs on the caller’s own AI key, or their team’s, when one applies, else on built-in AI, one of the 30 questions a day Ask AI counts. With Pro on, each spends an AI credit and the credits are the limit: the 30 is then an abuse ceiling of 1,000.',
    auth: 'account',
    requestSchema: ref('ModelAiRequest'),
    responseSchema: ref('ModelAiResponse'),
    statuses: [200, 400, 401, 403, 404, 405, 413, 422, 429, 502, 503],
  },
  {
    method: 'GET',
    path: '/preferences',
    segment: 'preferences',
    tag: 'Account',
    summary:
      "Get the caller's editor preferences: those shared by every liveworkspace app and livedesign's own, as one set. 404 preferences_not_stored on a deployment without liveworkspace accounts.",
    auth: 'guest-or-account',
    responseSchema: { type: 'object', properties: { prefs: { type: 'object' } } },
    statuses: [200, 401, 404, 503],
  },
  {
    method: 'PUT',
    path: '/preferences',
    segment: 'preferences',
    tag: 'Account',
    summary:
      'Change editor preferences: each key named takes its value whole, null deletes it, keys left out stay.',
    auth: 'guest-or-account',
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
      'The designs the caller may restore: their personal Trash and every joined team Trash, newest first.',
    auth: 'guest-or-account',
    tokenUsable: true,
    responseSchema: listOf('trash', 'TrashedDesign'),
    statuses: [200, 400, 401],
  },
  {
    method: 'POST',
    path: '/trash/{id}/restore',
    segment: 'trash',
    tag: 'Trash',
    summary:
      'Restore a design from the Trash to its folder, or the root of its space when that folder is gone.',
    auth: 'guest-or-account',
    tokenUsable: true,
    responseSchema: wrap('design', 'Design'),
    statuses: [200, 400, 401, 404, 409],
  },
  {
    method: 'DELETE',
    path: '/trash/{id}',
    segment: 'trash',
    tag: 'Trash',
    summary: 'Delete a design in the Trash for good.',
    auth: 'guest-or-account',
    tokenUsable: true,
    statuses: [204, 400, 401, 404, 409],
  },

  // ---- Account ----
  {
    method: 'POST',
    path: '/account/deletion-code',
    segment: 'account',
    tag: 'Account',
    summary:
      'Email the signed-in account the 6-digit code that deleting it needs (10 minutes, 3 tries).',
    auth: 'account',
    responseSchema: { type: 'object', properties: { sent: { type: 'boolean' } } },
    statuses: [200, 401, 429, 502, 503],
  },
  {
    method: 'DELETE',
    path: '/account',
    segment: 'account',
    tag: 'Account',
    summary:
      'With the code emailed to it, delete the signed-in account and all of its data (designs, tokens, ...).',
    auth: 'account',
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
    auth: 'account',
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
    auth: 'account',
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
    path: '/teams/invites',
    segment: 'teams',
    tag: 'Teams',
    summary:
      'The team invitations waiting for you on liveworkspace.app, where they are answered. Empty when liveworkspace is out of reach.',
    auth: 'account',
    responseSchema: listOf('invites', 'TeamInvite'),
    statuses: [200, 401],
  },
  {
    method: 'GET',
    path: '/teams/{id}/members',
    segment: 'teams',
    tag: 'Teams',
    summary:
      "A team's joined and invited people (joined member), for the assignee picker and @-mentions. Not for API tokens.",
    auth: 'account',
    responseSchema: listOf('members', 'TeamMember'),
    statuses: [200, 401, 404],
  },
  {
    method: 'GET',
    path: '/teams/{id}/library',
    segment: 'teams',
    tag: 'Teams',
    summary: "Get a team's shared folder tree and designs (joined member).",
    auth: 'account',
    tokenUsable: true,
    responseSchema: {
      type: 'object',
      properties: {
        folders: { type: 'array', items: ref('Folder') },
        designs: { type: 'array', items: ref('DesignSummary') },
      },
    },
    statuses: [200, 401, 403, 404],
  },

  // ---- Link unfurl ----
  {
    method: 'GET',
    path: '/unfurl',
    segment: 'unfurl',
    tag: 'Meta',
    summary: 'Server-side link unfurl for link cards (SSRF-safe, rate-limited).',
    auth: 'public',
    query: [{ name: 'url', required: true, description: 'The URL to unfurl.' }],
    responseSchema: 'UnfurlResult',
    statuses: [200, 400, 429],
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
      "Mint a single-use, one-minute ticket that opens a design, or the person's whole workspace (scope workspace, on Home or a folder), in a paired developer tool. An origin the token is not paired with for that scope answers 428 with the pairing URL.",
    auth: 'account',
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
      "Redeem a ticket for a workbench session: the person's editor on that one design, or in their workspace. The ticket is the credential.",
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
    auth: 'account',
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
    auth: 'account',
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
    auth: 'account',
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
    auth: 'account',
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
    auth: 'account',
    statuses: [204, 401, 404, 409, 410],
  },
  {
    method: 'GET',
    path: '/workbench/pairings',
    segment: 'workbench',
    tag: 'Workbench',
    summary: "The signed-in person's paired workbenches, for Settings > API tokens.",
    auth: 'account',
    responseSchema: 'WorkbenchPairingsResponse',
    statuses: [200, 401],
  },
  {
    method: 'DELETE',
    path: '/workbench/pairings/{id}',
    segment: 'workbench',
    tag: 'Workbench',
    summary: 'Unpair a workbench, ending its open sessions.',
    auth: 'account',
    statuses: [204, 401, 404],
  },
  // A design's Automations (docs/specs/013-workspace/automations.md): the platform's operations
  // (@liveworkspace/automations/room openapi.ts) under this api's collection, in this api's names for who calls.
  ...itemAutomationOperations({ collection: 'designs', itemWord: 'design' }).map(
    (op): RouteSpec => ({ ...op, auth: AUTOMATION_AUTH[op.auth] }),
  ),
];
