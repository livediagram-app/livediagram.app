// The Karaoke Mic's songs (docs/specs/009-elements/gathering-pieces.md "Karaoke Mic" "The songs"): every one in the
// public domain (traditional, or published before 1929 with its writers long dead), so no copyrighted lyrics are kept
// in the product. A singer may paste their own words instead; those are theirs, in their Space. Pure data.

export type KaraokeSong = { readonly title: string; readonly lines: readonly string[] };

export const KARAOKE_SONGS: readonly KaraokeSong[] = [
  {
    // Mildred and Patty Hill's tune; the words' copyright claim was found invalid (US, 2015) and lapsed (EU, 2016).
    title: 'Happy Birthday to You',
    lines: [
      'Happy birthday to you',
      'Happy birthday to you',
      'Happy birthday, dear friend',
      'Happy birthday to you',
    ],
  },
  {
    // Jane Taylor, 1806.
    title: 'Twinkle Twinkle Little Star',
    lines: [
      'Twinkle, twinkle, little star',
      'How I wonder what you are',
      'Up above the world so high',
      'Like a diamond in the sky',
      'Twinkle, twinkle, little star',
      'How I wonder what you are',
    ],
  },
  {
    // Traditional, first printed 1852.
    title: 'Row Row Row Your Boat',
    lines: [
      'Row, row, row your boat',
      'Gently down the stream',
      'Merrily, merrily, merrily, merrily',
      'Life is but a dream',
    ],
  },
  {
    // Robert Burns, 1788: the first verse and the chorus.
    title: 'Auld Lang Syne',
    lines: [
      'Should auld acquaintance be forgot',
      'And never brought to mind?',
      'Should auld acquaintance be forgot',
      'And auld lang syne?',
      'For auld lang syne, my dear',
      'For auld lang syne',
      "We'll take a cup o' kindness yet",
      'For auld lang syne',
    ],
  },
  {
    // Harry Dacre, 1892: the chorus.
    title: 'Daisy Bell',
    lines: [
      'Daisy, Daisy, give me your answer, do',
      "I'm half crazy all for the love of you",
      "It won't be a stylish marriage",
      "I can't afford a carriage",
      "But you'll look sweet upon the seat",
      'Of a bicycle built for two',
    ],
  },
  {
    // Jack Norworth and Albert Von Tilzer, 1908: the chorus.
    title: 'Take Me Out to the Ball Game',
    lines: [
      'Take me out to the ball game',
      'Take me out with the crowd',
      'Buy me some peanuts and Cracker Jack',
      "I don't care if I never get back",
      'Let me root, root, root for the home team',
      "If they don't win, it's a shame",
      "For it's one, two, three strikes, you're out",
      'At the old ball game',
    ],
  },
];

/** The most lines a song holds, and the longest line (pasted lyrics are cut to them). */
export const KARAOKE_LINES_MAX = 60;
export const KARAOKE_LINE_MAX = 80;
export const KARAOKE_TITLE_MAX = 60;
/** How long each line shows, and the thanks after the last. */
export const KARAOKE_LINE_MS = 3500;
export const KARAOKE_THANKS_MS = 4000;

/** Pasted text as a song's lines: trimmed, blank lines dropped, each cut, at most KARAOKE_LINES_MAX. */
export function karaokeLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim().slice(0, KARAOKE_LINE_MAX))
    .filter((l) => l.length > 0)
    .slice(0, KARAOKE_LINES_MAX);
}

/** Where a song is `ms` after it started: the line shown, the next, or the thanks, or nothing once over. */
export function karaokeAt(
  lines: readonly string[],
  ms: number,
): { index: number; line: string; next: string | null } | 'thanks' | null {
  if (lines.length === 0) return null;
  const index = Math.floor(Math.max(0, ms) / KARAOKE_LINE_MS);
  if (index < lines.length) return { index, line: lines[index]!, next: lines[index + 1] ?? null };
  return ms < lines.length * KARAOKE_LINE_MS + KARAOKE_THANKS_MS ? 'thanks' : null;
}
