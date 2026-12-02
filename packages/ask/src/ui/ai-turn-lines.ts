// What an AI turn's changes did, a line each (liveplanner's Plan AI, livedesign's Model AI): what was made, or, last,
// why a change could not be made; and the words a turn shows, which never claim a change that was not made.

export type AiChangeLine = { text: string; ok: boolean };

export const AI_NONE_MADE = 'Nothing was changed.';
export const AI_SOME_MADE = 'Only part of that was made: the changes below are what was.';

/** The words a turn shows: the AI's own, unless a change it asked for wasn't made, when they would claim it was. */
export function replyShown(reply: string, lines: readonly AiChangeLine[]): string {
  if (!lines.some((l) => !l.ok)) return reply;
  return lines.some((l) => l.ok) ? AI_SOME_MADE : AI_NONE_MADE;
}
