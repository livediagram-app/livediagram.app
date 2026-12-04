// The design's own schema (docs/specs/015-api/api.md "Storage"), in its Durable Object's SQLite: everything the
// design holds as content, and what it knows of itself. Where the design is and who may reach it is liveworkspace's
// index (liveworkspace/docs/specs/004-index/one-explorer.md), which this design pushes its summary and its tabs' comments and
// actions to (design-outbox.ts).
//
// One database per design, so `design_id` names the same design on every row. It stays a column (and in the keys)
// because the content modules were written for a store holding many designs, and keeping their SQL keyed by design
// is what lets them run unchanged; it costs a few bytes a row.
//
// Made on first use, never on construction (design-db.ts `ensureSchema`): a Durable Object a stray id wakes
// stores nothing. Versioned by `_design_schema`; a later change adds a step to STEPS, never edits one.

import { COMMUNITY_POST_TABLE } from '@liveworkspace/community/app';
import {
  TAB_CONNECTION_SCHEMA,
  migrationSchema,
  outboxParkingStep,
  outboxRetrySchema,
  tabFolderColourStep,
  tabSharesSchema,
} from '@liveworkspace/index-app';
import {
  COLLAB_SEEN_SCHEMA_STEP,
  automationSchemaStep,
  itemAutomationSchemaSteps,
} from '@liveworkspace/automations/room';
import {
  snapshotImagesSchema,
  snapshotRecordSchema,
} from '@liveworkspace/api-kit/snapshot-image-refs';
import { SNAPSHOT_PHOTO_BLOBS_TABLE } from '../db/photo-blob-snapshots';
import { SNAPSHOT_SCHEMA } from '@liveworkspace/snapshots/server';

// Elements live in one JSON row per tab (`tabs.data`), capped at MAX_TAB_BYTES (limits.ts), under the 2 MB a
// Durable Object SQLite row or string may hold. Chunking a tab's body over rows (or a row per element) is the
// follow-up for tabs over 2 MB; until then the cap refuses them, as it did on D1.
const V1 = `
CREATE TABLE IF NOT EXISTS design (
  id                  TEXT    PRIMARY KEY,
  saved_at            INTEGER NOT NULL,
  -- 0 until the design is started: made by a create, or on its first open with a grant (design-content.ts initDesign).
  created_at          INTEGER NOT NULL,
  -- What the design knows of itself for its own reads (a design read, emails, an agent's listing). The index
  -- holds the truth for the title, owner and team (liveworkspace/docs/specs/004-index/one-explorer.md); these are kept from the
  -- grants and renames that reach the design, and the editor puts a stale name right.
  name                TEXT    NOT NULL DEFAULT '',
  owner_id            TEXT    NOT NULL DEFAULT '',
  team_id             TEXT    NULL,
  -- What made it ('mcp', 'cli', ...), and the creation intent (docs/specs/013-workspace/default-folders.md).
  source              TEXT    NULL,
  opens_in            TEXT    NULL,
  tab_kind            TEXT    NULL,
  -- The comment email's throttle (email/notifications.ts).
  comment_notified_at INTEGER NULL,
  -- The slide deck livedesign had until 25 October 2026 (docs/specs/012-collaboration/presentation-mode.md "Saved
  -- data"): kept, as the schema only ever adds, but never read or written.
  presentation        TEXT    NULL
);

CREATE TABLE IF NOT EXISTS tabs (
  id            TEXT    PRIMARY KEY,
  name          TEXT    NOT NULL,
  data          TEXT    NOT NULL,
  updated_at    INTEGER NOT NULL,
  element_count INTEGER NULL,
  rev           INTEGER NOT NULL DEFAULT 0
);
CREATE TRIGGER IF NOT EXISTS tabs_rev_advances BEFORE UPDATE OF data ON tabs
  WHEN NEW.rev IS NOT OLD.rev + 1
  BEGIN SELECT RAISE(ABORT, 'tab_rev_stale'); END;

CREATE TABLE IF NOT EXISTS design_tabs (
  design_id     TEXT    NOT NULL,
  tab_id      TEXT    NOT NULL,
  order_index INTEGER NOT NULL,
  added_at    INTEGER NOT NULL,
  folder      TEXT,
  PRIMARY KEY (design_id, tab_id),
  FOREIGN KEY (design_id) REFERENCES design (id) ON DELETE CASCADE,
  FOREIGN KEY (tab_id) REFERENCES tabs (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS design_tabs_by_design ON design_tabs (design_id, order_index);
CREATE INDEX IF NOT EXISTS design_tabs_by_tab ON design_tabs (tab_id);

CREATE TABLE IF NOT EXISTS tab_stats (
  tab_id        TEXT    PRIMARY KEY REFERENCES tabs (id) ON DELETE CASCADE,
  mode          TEXT    NOT NULL,
  element_count INTEGER NOT NULL,
  comment_count INTEGER NOT NULL,
  data_bytes    INTEGER NOT NULL,
  written_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_changesets (
  id           TEXT    PRIMARY KEY,
  design_id      TEXT    NOT NULL REFERENCES design (id) ON DELETE CASCADE,
  tab_id       TEXT    NOT NULL REFERENCES tabs (id) ON DELETE CASCADE,
  rev          INTEGER NOT NULL,
  base_rev     INTEGER,
  author_id    TEXT    NOT NULL,
  author_name  TEXT    NOT NULL,
  author_color TEXT    NOT NULL,
  token_id     TEXT,
  summary      TEXT,
  fingerprints TEXT    NOT NULL,
  added        INTEGER NOT NULL,
  changed      INTEGER NOT NULL,
  removed      INTEGER NOT NULL,
  created_tab  INTEGER NOT NULL DEFAULT 0,
  revert_of    TEXT,
  created_at   INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS agent_changesets_tab_rev ON agent_changesets (tab_id, rev);
CREATE INDEX IF NOT EXISTS agent_changesets_design_created ON agent_changesets (design_id, created_at);
CREATE INDEX IF NOT EXISTS agent_changesets_created ON agent_changesets (created_at);
CREATE INDEX IF NOT EXISTS agent_changesets_author_idx ON agent_changesets (author_id);

CREATE TABLE IF NOT EXISTS agent_changeset_parts (
  changeset_id TEXT NOT NULL REFERENCES agent_changesets (id) ON DELETE CASCADE,
  part         TEXT NOT NULL CHECK (part IN ('ops', 'inverse', 'results')),
  data         TEXT NOT NULL,
  PRIMARY KEY (changeset_id, part)
);

-- Which images each tab places (docs/specs/009-elements/images.md "Reference index"), kept from the tab bodies in
-- the same transaction as each write, so the media service's references, the usage map and share-visitor reads
-- never read a body. No foreign keys: the delete paths prune it.
CREATE TABLE IF NOT EXISTS image_refs (
  tab_id   TEXT NOT NULL,
  image_id TEXT NOT NULL,
  PRIMARY KEY (tab_id, image_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS image_refs_image ON image_refs (image_id);

-- Who owns each image the design places, as the media service names them (a guest's id is a one-way hash there),
-- or '' for an id it does not know (docs/specs/009-elements/images.md "Placement grants"): learned once per image,
-- so the share check never asks the service on an image request (@liveworkspace/index-app image-grants.ts).
CREATE TABLE IF NOT EXISTS image_owners (
  image_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL
) WITHOUT ROWID;

-- The images this design may serve beyond its owner's own ("Placement grants", db/image-grants.ts): one its
-- owner's collaborator placed while entitled to, or one a copy carried from a source that could serve it.
CREATE TABLE IF NOT EXISTS image_grants (
  image_id   TEXT    PRIMARY KEY,
  created_at INTEGER NOT NULL
) WITHOUT ROWID;

-- The photo blobs a tab may read (docs/specs/031-photo/photo-store.md): it uploaded the bytes, or a copy
-- carried them. The bytes are PHOTO_BLOBS' (db/photo-blobs.ts), shared between designs by content; what each
-- blob is (type, size) is kept on its refs, for the read and the tab's cap.
CREATE TABLE IF NOT EXISTS photo_blob_refs (
  tab_id       TEXT    NOT NULL,
  blob_id      TEXT    NOT NULL,
  created_at   INTEGER NOT NULL,
  content_type TEXT    NOT NULL,
  byte_size    INTEGER NOT NULL,
  PRIMARY KEY (tab_id, blob_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS photo_blob_refs_blob ON photo_blob_refs (blob_id);

-- What the design owes the index (design-outbox.ts): a key per thing whose derived rows changed, filled by the
-- triggers below so no write path can forget it, drained by the room's alarm.
--   tab:     a tab's comment threads and actions (the Inbox)
--   summary: the design's listing summary and its last change, for the Explorer
--   edit:    who wrote to it and when (<person>@<time>, one per person), for History and Most Used
--   media:   the images it places changed, for liveworkspace's media service (src/media.ts pushDesignMediaRefs)
-- A key written again while a flush is in flight is deleted and inserted again under a new id, so the flush's delete
-- (by the ids it read) keeps it for the next one. Not INSERT OR REPLACE: inside a trigger, the conflict policy of
-- the statement that fired it wins, and an upsert's is ABORT. A Durable Object holds one design, so design_id is always the same there; it keeps
-- the keys apart where one SQLite holds several designs (the tests).
--
-- A tab's own triggers find its design through its link and write nothing for a tab no design links: the link's
-- triggers (a create links after the insert, a delete unlinks before the delete) cover those moments.
CREATE TABLE IF NOT EXISTS outbox (
  id      INTEGER PRIMARY KEY,
  design_id TEXT    NOT NULL,
  kind    TEXT    NOT NULL,
  key     TEXT    NOT NULL,
  UNIQUE (design_id, kind, key)
);

CREATE TRIGGER IF NOT EXISTS outbox_tab_update AFTER UPDATE OF data, name, element_count ON tabs
BEGIN
  DELETE FROM outbox WHERE (design_id, kind, key) IN (SELECT design_id, 'tab', NEW.id FROM design_tabs WHERE tab_id = NEW.id UNION ALL SELECT design_id, 'summary', '' FROM design_tabs WHERE tab_id = NEW.id);
  INSERT INTO outbox (design_id, kind, key) SELECT design_id, 'tab', NEW.id FROM design_tabs WHERE tab_id = NEW.id UNION ALL SELECT design_id, 'summary', '' FROM design_tabs WHERE tab_id = NEW.id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_link_insert AFTER INSERT ON design_tabs
BEGIN
  DELETE FROM outbox WHERE (design_id, kind, key) IN (SELECT NEW.design_id, 'tab', NEW.tab_id UNION ALL SELECT NEW.design_id, 'summary', '');
  INSERT INTO outbox (design_id, kind, key) SELECT NEW.design_id, 'tab', NEW.tab_id UNION ALL SELECT NEW.design_id, 'summary', '';
END;
CREATE TRIGGER IF NOT EXISTS outbox_link_delete AFTER DELETE ON design_tabs
BEGIN
  DELETE FROM outbox WHERE (design_id, kind, key) IN (SELECT OLD.design_id, 'tab', OLD.tab_id UNION ALL SELECT OLD.design_id, 'summary', '');
  INSERT INTO outbox (design_id, kind, key) SELECT OLD.design_id, 'tab', OLD.tab_id UNION ALL SELECT OLD.design_id, 'summary', '';
END;
CREATE TRIGGER IF NOT EXISTS outbox_stats AFTER INSERT ON tab_stats
BEGIN
  DELETE FROM outbox WHERE (design_id, kind, key) IN (SELECT design_id, 'summary', '' FROM design_tabs WHERE tab_id = NEW.tab_id);
  INSERT INTO outbox (design_id, kind, key) SELECT design_id, 'summary', '' FROM design_tabs WHERE tab_id = NEW.tab_id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_stats_update AFTER UPDATE ON tab_stats
BEGIN
  DELETE FROM outbox WHERE (design_id, kind, key) IN (SELECT design_id, 'summary', '' FROM design_tabs WHERE tab_id = NEW.tab_id);
  INSERT INTO outbox (design_id, kind, key) SELECT design_id, 'summary', '' FROM design_tabs WHERE tab_id = NEW.tab_id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_design_insert AFTER INSERT ON design
BEGIN
  DELETE FROM outbox WHERE (design_id, kind, key) IN (SELECT NEW.id, 'summary', '');
  INSERT INTO outbox (design_id, kind, key) SELECT NEW.id, 'summary', '';
END;
CREATE TRIGGER IF NOT EXISTS outbox_design_saved AFTER UPDATE OF saved_at ON design
BEGIN
  DELETE FROM outbox WHERE (design_id, kind, key) IN (SELECT NEW.id, 'summary', '');
  INSERT INTO outbox (design_id, kind, key) SELECT NEW.id, 'summary', '';
END;
CREATE TRIGGER IF NOT EXISTS outbox_media_ref_insert AFTER INSERT ON image_refs
BEGIN
  DELETE FROM outbox WHERE (design_id, kind, key) IN (SELECT design_id, 'media', '' FROM design_tabs WHERE tab_id = NEW.tab_id);
  INSERT INTO outbox (design_id, kind, key) SELECT design_id, 'media', '' FROM design_tabs WHERE tab_id = NEW.tab_id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_media_ref_delete AFTER DELETE ON image_refs
BEGIN
  DELETE FROM outbox WHERE (design_id, kind, key) IN (SELECT design_id, 'media', '' FROM design_tabs WHERE tab_id = OLD.tab_id);
  INSERT INTO outbox (design_id, kind, key) SELECT design_id, 'media', '' FROM design_tabs WHERE tab_id = OLD.tab_id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_media_link_insert AFTER INSERT ON design_tabs
  WHEN EXISTS (SELECT 1 FROM image_refs WHERE tab_id = NEW.tab_id)
BEGIN
  DELETE FROM outbox WHERE (design_id, kind, key) IN (SELECT NEW.design_id, 'media', '');
  INSERT INTO outbox (design_id, kind, key) SELECT NEW.design_id, 'media', '';
END;
CREATE TRIGGER IF NOT EXISTS outbox_media_link_delete AFTER DELETE ON design_tabs
  WHEN EXISTS (SELECT 1 FROM image_refs WHERE tab_id = OLD.tab_id)
BEGIN
  DELETE FROM outbox WHERE (design_id, kind, key) IN (SELECT OLD.design_id, 'media', '');
  INSERT INTO outbox (design_id, kind, key) SELECT OLD.design_id, 'media', '';
END;

-- The once-only state of the design's notification emails (@liveworkspace/index-app notify-claims.ts): one row per
-- email claimed, keyed by what makes two the same (a hash, never text or an address), with its sender. The hourly
-- cap is the sender's own store's. Rows past the longest window are dropped as new ones are claimed.
CREATE TABLE IF NOT EXISTS notify_claims (
  key    TEXT    PRIMARY KEY,
  sender TEXT    NOT NULL,
  at     INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS notify_claims_sender ON notify_claims (sender, at);
CREATE INDEX IF NOT EXISTS notify_claims_at ON notify_claims (at);
`;

// A tab shared with other items (@liveworkspace/index-app tab-shares.ts): tab_shares lists the others holding
// each, share_outbox what this one owes them. Its own step: it was first written into V1, which rooms made before
// then had already run, so they had neither table and their writes failed ("no such table: share_outbox"). Every
// statement is IF NOT EXISTS, so a room made in between, which has them, runs it harmlessly.
const V2 = tabSharesSchema();

// What the migration door wrote (@liveworkspace/index-app migration-room.ts; docs/migration.md "The apps' migration
// door"): the revision it last wrote each tab and row at, so a re-run replaces only what nobody has saved since. Its
// own step, appended: every statement is IF NOT EXISTS.
const V3 = migrationSchema();

// The design's Community post (docs/specs/025-community/community.md), at most one: its link's share code (an
// index share link; a grant through it is a content-only pass, routes/context.ts), its post at the liveworkspace
// Community service, what the link's doors show of it, and the listing state last sent (community-post.ts; the
// table is every app's, @liveworkspace/community/app). A post listed, hidden, moved or taken down changes whether
// the design is public, which its summary says. Its own step, appended: every statement is IF NOT EXISTS.
const V4 = `
${COMMUNITY_POST_TABLE}
CREATE TRIGGER IF NOT EXISTS outbox_community_insert AFTER INSERT ON community_post
BEGIN
  INSERT OR IGNORE INTO outbox (design_id, kind, key) SELECT id, 'summary', '' FROM design;
END;
CREATE TRIGGER IF NOT EXISTS outbox_community_update AFTER UPDATE OF hidden_at, sent_state ON community_post
  WHEN NEW.hidden_at IS NOT OLD.hidden_at OR NEW.sent_state IS NOT OLD.sent_state
BEGIN
  INSERT OR IGNORE INTO outbox (design_id, kind, key) SELECT id, 'summary', '' FROM design;
END;
CREATE TRIGGER IF NOT EXISTS outbox_community_delete AFTER DELETE ON community_post
BEGIN
  INSERT OR IGNORE INTO outbox (design_id, kind, key) SELECT id, 'summary', '' FROM design;
END;
`;

// The design's component library (docs/specs/009-elements/components.md "Sharing, collaboration and storage"):
// one row per main, its JSON and when it was stored, and which mains each tab's instances use, kept from the tab
// bodies in the same transaction as each write (db/components.ts), as image_refs is. No foreign keys: the delete
// paths prune it. Its own step, appended: every statement is IF NOT EXISTS.
const V5 = `
CREATE TABLE IF NOT EXISTS components (
  id         TEXT    PRIMARY KEY,
  data       TEXT    NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS component_refs (
  tab_id       TEXT NOT NULL,
  component_id TEXT NOT NULL,
  PRIMARY KEY (tab_id, component_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS component_refs_component ON component_refs (component_id);
`;

// Each outbox key's failed pushes and next try, on `outbox` and `share_outbox` (@liveworkspace/index-app outbox.ts
// outboxRetrySchema; liveworkspace/docs/specs/004-index/one-explorer-contracts.md "When a push fails"). Plain ALTERs,
// run once by the version row; every key already there reads as never tried.
const V6 = outboxRetrySchema();

// A connected tab's connection (liveworkspace/docs/specs/004-index/connected-tabs.md), `tabs.connection`: JSON of
// `{ id, app, itemId }` beside the tab's name, never in its body. A plain ALTER, run once by the version row; every
// tab already there reads as not connected.
const V7 = TAB_CONNECTION_SCHEMA;

// The canvas_suggestions table this step made, frozen here so the migration no longer needs the retired package.
const CANVAS_SUGGESTIONS_SCHEMA = `
CREATE TABLE IF NOT EXISTS canvas_suggestions (
  id         TEXT PRIMARY KEY,
  tab_id     TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  body       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS canvas_suggestions_tab ON canvas_suggestions (tab_id, created_at);
`;

// Canvas suggestions, since retired (owner, 2026-11-17), kept as written: a migration is history. Their
// table, beside the tabs; and the design's review settings ("Suggest Only"), JSON or NULL, on its row.
const V8 = `${CANVAS_SUGGESTIONS_SCHEMA}
ALTER TABLE design ADD COLUMN review TEXT NULL;
`;

type Exec = (query: string) => { toArray(): Record<string, unknown>[] };

// A tab folder's chosen colour (docs/specs/006-design/tab-folders.md "Folder colour"), `design_tabs.folder_color`: a hue
// name beside the folder, or NULL for Automatic. It asks before the ALTER, so a rerun is safe; every row already there reads as
// Automatic.
const V9 = tabFolderColourStep('design_tabs');

// Automations (docs/specs/013-workspace/automations.md; blueprint automations.md "Schema"): the engine's own steps,
// in its order, one entry each. Steps 10 to 17 are its rules, schedule, Incoming Webhook secrets, held runs, Describe
// a Rule's count, the once-per-stretch marks, the typed-in addresses and the replay and AI counts; step 18 is the item
// engine's tables and its three SQL triggers on `tabs` and `design_tabs` (@liveworkspace/automations/room
// itemAutomationSchemaSteps). They follow the folder colour step, which shipped first.
const AUTOMATION_STEPS = itemAutomationSchemaSteps({ links: 'design_tabs' }).map((s) => s.run);

// Step 19: each tab's comment threads and actions as the comment triggers last saw them (the platform's collab
// watch), kept only while a rule that is on hears one.
const V19 = COLLAB_SEEN_SCHEMA_STEP;

// Step 20: the engine's failed wakes (@liveworkspace/automations/room automation-wake.ts), how many in a row and
// when the next may try, so a wake that keeps failing backs off and gives up, over a restart too. Appended after
// the steps before it, never among the engine's own.
const V20 = automationSchemaStep('wake');

// Step 21: the pictures each kept snapshot names, so the media service's sweep keeps them while a revert can
// bring them back (liveworkspace/docs/specs/014-snapshots/snapshots.md "Pictures a snapshot holds"; blueprint SN41).
// The snapshots' own tables first, as their store makes them; filled by the push, never on a take. A snapshot
// that goes naming a picture keys the design's `media` push.
const V21 =
  SNAPSHOT_SCHEMA +
  snapshotImagesSchema(
    { table: 'outbox', itemColumn: 'design_id', kind: 'media' },
    { table: 'design', key: 'id' },
  );

// Step 22: the photo blobs each kept snapshot names (docs/specs/031-photo/photo-store.md "Retention"), so the daily
// photo sweep keeps a blob a revert can bring back. Filled by that sweep, never on a take; a row goes with its
// snapshot.
const V22 = snapshotRecordSchema(SNAPSHOT_PHOTO_BLOBS_TABLE);

// The outbox's parked keys bounded and let back in (@liveworkspace/index-app outbox-parked.ts;
// liveworkspace/docs/specs/004-index/one-explorer-contracts.md "When a push fails"), as every other room has them:
// `parked_at` and the `(attempts, retry_at)` index. Asks before its ALTER, so it is safe on any room.
const V23 = (exec: Exec) => outboxParkingStep(exec);

const STEPS: readonly (string | ((exec: Exec) => void))[] = [
  V1,
  V2,
  V3,
  V4,
  V5,
  V6,
  V7,
  V8,
  V9,
  ...AUTOMATION_STEPS,
  V19,
  V20,
  V21,
  V22,
  V23,
];

export const DESIGN_SCHEMA_VERSION = STEPS.length;

// Bring the design's SQLite up to DESIGN_SCHEMA_VERSION. Idempotent: every statement is IF NOT EXISTS, and the
// version row skips what already ran. Runs inside the caller's transaction when it has one.
export function migrateDesignSchema(exec: Exec): void {
  exec('CREATE TABLE IF NOT EXISTS _design_schema (version INTEGER NOT NULL)');
  const row = exec('SELECT version FROM _design_schema LIMIT 1').toArray()[0];
  const at = typeof row?.version === 'number' ? row.version : 0;
  if (at >= STEPS.length) return;
  for (let step = at; step < STEPS.length; step++) {
    const run = STEPS[step]!;
    if (typeof run === 'string') exec(run);
    else run(exec);
  }
  exec('DELETE FROM _design_schema');
  exec(`INSERT INTO _design_schema (version) VALUES (${STEPS.length})`);
}

// Whether the design's SQLite holds a schema at all: a read that writes nothing, for a Durable Object woken
// by an id with no design behind it.
export function hasDesignSchema(exec: Exec): boolean {
  return (
    exec("SELECT 1 AS present FROM sqlite_master WHERE name = '_design_schema'").toArray().length >
    0
  );
}
