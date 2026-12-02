// A 3MF tag's attributes (import.ts reads 3MF files, which are XML).
const SPACE = /\s/;
const NAME_CHAR = /[\w:]/;

/** A tag's attributes, `name="value"` (a prefix before `:` dropped), read in one pass: a regex here backtracked on a
 *  long run of name characters with no `=` after it, and a 3MF file is someone's upload. */
export const attrs = (tag: string): Record<string, string> => {
  const out: Record<string, string> = {};
  let i = 0;
  for (;;) {
    const eq = tag.indexOf('=', i);
    if (eq < 0) break;
    let q = eq + 1;
    while (q < tag.length && SPACE.test(tag[q]!)) q++;
    if (tag[q] !== '"') {
      i = eq + 1;
      continue;
    }
    const end = tag.indexOf('"', q + 1);
    if (end < 0) break;
    // The name: back from the `=` over spaces, then over name characters (never past the last `=` or quote).
    let s = eq;
    while (s > i && SPACE.test(tag[s - 1]!)) s--;
    let n = s;
    while (n > i && NAME_CHAR.test(tag[n - 1]!)) n--;
    if (n < s) {
      const name = tag.slice(n, s);
      out[name.slice(name.lastIndexOf(':') + 1)] = tag.slice(q + 1, end);
    }
    i = end + 1;
  }
  return out;
};
