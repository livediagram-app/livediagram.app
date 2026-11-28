// The team utility pieces' kinds (docs/specs/009-elements/team-pieces.md "Focus Light", "Plan Board"): a desk's status
// light and a wall board showing a liveplanner board. One list, read by every kind list that takes them (office.ts,
// shape-kinds.ts, the drawing and model tables), so adding the two touched each shared list once. A LEAF module: no
// imports.

export type TeamUtilityKind = 'focus-light' | 'plan-board';

export const TEAM_UTILITY_KINDS: readonly TeamUtilityKind[] = ['focus-light', 'plan-board'];

export function isTeamUtilityShape(kind: string): kind is TeamUtilityKind {
  return kind === 'focus-light' || kind === 'plan-board';
}

/** Each piece's design box, the size a new one is placed at (team-pieces.md "How each one walks"). */
export const TEAM_UTILITY_SIZE: Readonly<
  Record<TeamUtilityKind, { width: number; height: number }>
> = {
  'focus-light': { width: 28, height: 36 },
  'plan-board': { width: 320, height: 200 },
};
