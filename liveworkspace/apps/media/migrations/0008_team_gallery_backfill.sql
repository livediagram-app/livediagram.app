-- The one-off move of pictures from before team galleries (liveworkspace/docs/specs/006-media/media.md "Team galleries"):
-- its one row keeps when it first ran (only pictures older than that are looked at), the last picture id it looked at,
-- and when it finished. No row yet: it has not run.
CREATE TABLE IF NOT EXISTS team_gallery_backfill (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
  started_at  INTEGER NOT NULL,
  cursor      TEXT    NOT NULL DEFAULT '',
  finished_at INTEGER
);
