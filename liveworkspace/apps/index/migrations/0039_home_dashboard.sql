-- Home's dashboard (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Home's dashboard", one-explorer.md
-- "Home's dashboard"): the items a person pins to Home and where they put Home's movable widgets.
--
-- `pins` is one row a person a pinned item, in their order (`position`), read by `pins_person`; a pin goes with its
-- item. A person pins at most six (PINS_MAX): the routes check it in the insert itself, and `pins_max` refuses a
-- seventh row whatever writes it (`pins_full`). `home_layouts` is a person's saved layout (`{main, side}` as JSON);
-- no row is the default. Both go with the person when their account closes, and move with a guest who signs up.
-- Only adds tables. Written by hand.
CREATE TABLE pins (
  person_id TEXT    NOT NULL,
  item_id   TEXT    NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  position  INTEGER NOT NULL,
  pinned_at INTEGER NOT NULL,
  PRIMARY KEY (person_id, item_id)
);
-- A person's pins in their order: Home's read, the routes' count and the next place.
CREATE INDEX pins_person ON pins (person_id, position);
-- Never a seventh pin for one person.
CREATE TRIGGER pins_max BEFORE INSERT ON pins
WHEN (SELECT COUNT(*) FROM pins WHERE person_id = NEW.person_id) >= 6
BEGIN
  SELECT RAISE(ABORT, 'pins_full');
END;

CREATE TABLE home_layouts (
  person_id  TEXT    PRIMARY KEY,
  layout     TEXT    NOT NULL,
  updated_at INTEGER NOT NULL
);
