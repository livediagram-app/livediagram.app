import { describe, expect, it } from 'vitest';
import { IN_EVERY_APP_SECTION } from '@liveworkspace/workbench/lib/shortcut-sections';
import { EDIT_KEYS, SELECTION_KEYS, VIEW_TOOL_KEYS } from '@/hooks/canvas/editor-shortcut-keys';
import { SHORTCUT_SECTIONS } from './shortcut-sections';
import { avatarActionForKey } from '@livehuddle/avatar/action-keys';

// The Keyboard settings list and the key maps are two hand-kept lists of one thing.
// The list calls itself "a reference card of every binding the editor knows"
// and the help centre tells users to trust it, so a row for a key nothing
// handles is a documented lie, and a handled key with no row is a feature
// nobody can find. Neither shows up in a render, a typecheck, or a lint.
//
// Both hold today. This is here so they keep holding: renaming a handler is a
// one-line edit in a file that has no reason to mention the dialog.

// No key is handled outside the maps: `9` (the image picker) was the one, and it left with livehuddle's Image
// (docs/specs/002-project-scope/not-in-livehuddle.md "Media: Image and Link card").
const handledKeys = new Set([
  ...Object.keys(VIEW_TOOL_KEYS),
  ...Object.keys(EDIT_KEYS),
  ...SELECTION_KEYS,
]);

// Avatar mode's keys are bound by the walk's own listeners (useAvatarKeys, useAvatarActionKeys), deliberately outside
// the editor's maps, so its rows describe real bindings that `handledKeys` will never contain.
const EDITOR_SECTIONS = SHORTCUT_SECTIONS.filter(
  (section) => !section.heading.startsWith('While walking'),
);

// Rows whose `keys` are a single printable character: the ones that name one
// binding. Chords (⌘ Z) and the "1 – 0" number-row summary are not claims
// about a single key, so they are not checked here.
const singleKeyRows = EDITOR_SECTIONS.flatMap((section) =>
  section.rows
    .filter((row) => row.keys.length === 1 && /^[A-Za-z0-9]$/.test(row.keys[0]!))
    .map((row) => ({
      key: row.keys[0]!.toLowerCase(),
      label: row.label,
      section: section.heading,
    })),
);

describe('the Keyboard settings list matches the keys the editor binds', () => {
  it('reads real rows (guard against this test going blind)', () => {
    expect(SHORTCUT_SECTIONS.length).toBeGreaterThan(3);
    expect(singleKeyRows.length).toBeGreaterThanOrEqual(3);
    expect(handledKeys.size).toBeGreaterThanOrEqual(4);
  });

  it('lists no key the editor does not bind', () => {
    const phantom = singleKeyRows
      .filter((row) => !handledKeys.has(row.key))
      .map((row) => `${row.key.toUpperCase()} (${row.section}: ${row.label})`);
    expect(phantom).toEqual([]);
  });

  it('leaves no bound key undocumented', () => {
    // The number row is documented as a range ("1 – 0") rather than ten rows,
    // so a digit counts as covered when that summary row is present.
    const numberRowSummarised = EDITOR_SECTIONS.some((section) =>
      section.rows.some((row) => row.keys.includes('–') && row.keys.includes('0')),
    );
    const documented = new Set(singleKeyRows.map((row) => row.key));
    // Some keys are documented only inside a label, e.g. "Select tool (or S)".
    for (const section of EDITOR_SECTIONS) {
      for (const row of section.rows) {
        for (const m of row.label.matchAll(/\bor\s+(?:Ctrl\s+)?([A-Za-z0-9])\b/g)) {
          documented.add(m[1]!.toLowerCase());
        }
      }
    }
    const undocumented = [...handledKeys].filter(
      (key) => !documented.has(key) && !(numberRowSummarised && /^[0-9]$/.test(key)),
    );
    expect(undocumented.sort()).toEqual([]);
  });
});

describe('the While walking rows match the Avatar action keys', () => {
  it('lists each action key once, on a key that plays it', () => {
    const walking = SHORTCUT_SECTIONS.find((s) => s.heading.startsWith('While walking'))!;
    const actionRows = walking.rows.filter((row) => /^[A-Z0-9]$/.test(row.keys[0]!));
    // Nine Behaviours (five for fun, four for meetings) and five Reaction bursts.
    expect(actionRows).toHaveLength(14);
    for (const row of actionRows) {
      const key = row.keys[0]!.toLowerCase();
      const plain = { key, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false };
      expect(avatarActionForKey(plain), row.label).not.toBeNull();
    }
  });
});

// liveworkspace/docs/specs/022-interface-design/action-parity.md "Shortcuts": the list opens with the section every
// editor shares, as itself rather than a copy, and says none of it again. The workbench's own test reads every
// editor's list to hold the same across apps.
describe('In Every App', () => {
  it('opens the list as the shared section itself', () => {
    expect(SHORTCUT_SECTIONS[0]).toBe(IN_EVERY_APP_SECTION);
  });

  it('is not restated in this editor’s own sections', () => {
    const shared = new Set(IN_EVERY_APP_SECTION.rows.map((row) => row.label));
    const again = SHORTCUT_SECTIONS.slice(1).flatMap((section) =>
      section.rows.filter((row) => shared.has(row.label)).map((row) => row.label),
    );
    expect(again).toEqual([]);
  });
});
