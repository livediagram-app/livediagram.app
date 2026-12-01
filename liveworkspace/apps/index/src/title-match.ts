// A search word matched in a title or a folder's name, case ignored in every script that has one
// (one-explorer-contracts.md "The lens's filters"). SQLite's `lower` folds ASCII letters alone, so "école" never met
// "École" through `instr(lower(title), lower(?))`. Without a folded column, the word is looked for in each spelling a
// title is written in: small letters, capitals, a capital first letter (and as typed), each lowered as SQLite lowers,
// so the stored title needs only SQLite's own `lower`. Accents are not folded.

// SQLite's `lower`: A to Z alone.
const sqliteLower = (s: string) => s.replace(/[A-Z]+/g, (m) => m.toLowerCase());

/** The spellings of `word` to look for in a title lowered by SQLite: one for a word whose only cased letters are
 *  ASCII, up to four otherwise. */
export function titleSpellings(word: string): string[] {
  const typed = word.normalize('NFC');
  const small = typed.toLowerCase();
  const first = [...small];
  const capital = first.length ? first[0]!.toUpperCase() + first.slice(1).join('') : small;
  return [...new Set([small, typed.toUpperCase(), capital, typed].map(sqliteLower))];
}

/**
 * The SQL that holds when `column` (lowered by SQLite here) holds any spelling of a word, and its one argument: a
 * plain `instr` for a word with one spelling (the ASCII case, as before), else one JSON list through `json_each`, so a
 * word costs one bound parameter whatever its spellings (D1 takes at most 100 a statement).
 */
export function holdsWord(column: string, word: string): { sql: string; arg: string } {
  const spellings = titleSpellings(word);
  if (spellings.length === 1) return { sql: `instr(lower(${column}), ?) > 0`, arg: spellings[0]! };
  return {
    sql: `EXISTS (SELECT 1 FROM json_each(?) WHERE instr(lower(${column}), value) > 0)`,
    arg: JSON.stringify(spellings),
  };
}
