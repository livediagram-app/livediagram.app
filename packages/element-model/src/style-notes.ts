// The shape of a product's style guide (livediagram and livedocuments docs/specs/011-theme/style-guide.md): a tone and
// a "use when" line for each theme, finish and typeface, whole looks that go together with the words that point to
// them, and the picking by words. One copy for every product; each writes its own notes, since a theme suits a deck
// and a diagram for different reasons.

/** How formal a choice reads, from a board pack (formal) to a party invite (playful). */
export type StyleTone = 'formal' | 'neutral' | 'friendly' | 'playful' | 'bold';

export type StyleNote = { tone: readonly StyleTone[]; use: string };

/** A note in one line: `styleNote('formal', 'Board packs: ...')`. */
export function styleNote(tone: StyleTone | readonly StyleTone[], use: string): StyleNote {
  return { tone: typeof tone === 'string' ? [tone] : tone, use };
}

/** One guide entry as a Markdown list item: `` - `steel` (Steel; formal): Systems ... ``. */
export function styleNoteLine(id: string, label: string, note: StyleNote): string {
  return `- \`${id}\` (${label}; ${note.tone.join(', ')}): ${note.use}`;
}

/** The lower-case words of a text, hyphens and underscores dropped ("Q3 roll-out" reads q, rollout). */
export function styleWords(text: string): ReadonlySet<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[-_]/g, '')
      .match(/[a-z]+/g) ?? [],
  );
}

/** The recipe whose keywords the words hold most of (ties to the list's order); none when nothing matches. */
export function pickByKeywords<R extends { keywords: readonly string[] }>(
  recipes: readonly R[],
  words: string | ReadonlySet<string>,
): R | undefined {
  const have = typeof words === 'string' ? styleWords(words) : words;
  let best: R | undefined;
  let most = 0;
  for (const r of recipes) {
    const hits = r.keywords.reduce((sum, k) => sum + (have.has(k) ? 1 : 0), 0);
    if (hits > most) {
      most = hits;
      best = r;
    }
  }
  return best;
}
