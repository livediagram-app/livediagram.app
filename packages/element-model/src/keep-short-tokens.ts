// A short hyphenated token kept on one line (docs/specs/008-canvas/canvas-and-palette.md "Labels wrap at spaces"): a
// browser may break a line after any hyphen, so "Assign severity (SEV1-4)" wrapped as "(SEV1-" / "4)" (run b10). A
// word joiner after each hyphen of a token no longer than SHORT_TOKEN characters holds it together, so the line breaks
// at the space before it instead; a long compound may still break at its hyphens. The joiner is zero-width and
// display-only: the stored label is unchanged.

const SHORT_TOKEN = 12;
// Past this length a label is a paragraph, not a short-token wrap problem: returned as it is, so a huge label costs nothing.
const MAX_TEXT = 2_000;
const WORD_JOINER = '⁠';
const HYPHENS = /[-‐–]/g;

/** The text with each short hyphenated token held on one line. Linear in the text, at most MAX_TEXT long. */
export function keepShortTokens(text: string): string {
  if (text.length > MAX_TEXT || !/[-‐–]/.test(text)) return text;
  return text.replace(/\S+/g, (token) =>
    token.length <= SHORT_TOKEN ? token.replace(HYPHENS, (h) => h + WORD_JOINER) : token,
  );
}
