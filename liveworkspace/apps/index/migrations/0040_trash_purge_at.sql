-- How long the Trash keeps an item (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "How long the Trash
-- keeps an item", Work Tracker 1582): its purge date, set from its space's owner's tier as it goes in (7 days on
-- Free, 30 on Pro) and only ever moved later. NULL for an item that is not in the Trash, and for one trashed before
-- this column existed, which keeps trashed_at + 30 days: nothing already in the Trash goes sooner.
ALTER TABLE items ADD COLUMN purge_at INTEGER NULL;

-- The daily sweep's due items, earliest date first. The expression is the one purge.ts queries with (PURGE_DUE_SQL),
-- 30 days in ms written out: an index on an expression is used only for that same expression.
CREATE INDEX items_purge_due ON items (COALESCE(purge_at, trashed_at + 2592000000))
  WHERE trashed_at IS NOT NULL;
