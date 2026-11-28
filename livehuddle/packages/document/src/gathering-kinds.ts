// The gathering pieces' kinds (docs/specs/009-elements/gathering-pieces.md): the Chess Table, the Balloons, the
// Karaoke Mic and the Team Garden. One list, read by every kind list that takes them (office.ts, shape-kinds.ts, the
// drawing and model tables), so adding the four touched each shared list once. A LEAF module: no imports.

export type GatheringKind = 'chess-table' | 'balloons' | 'karaoke-mic' | 'garden-bed';

export const GATHERING_KINDS: readonly GatheringKind[] = [
  'chess-table',
  'balloons',
  'karaoke-mic',
  'garden-bed',
];

export function isGatheringShape(kind: string): kind is GatheringKind {
  return (GATHERING_KINDS as readonly string[]).includes(kind);
}

/** Each piece's design box, the size a new one is placed at (gathering-pieces.md "How each one walks"). */
export const GATHERING_SIZE: Readonly<Record<GatheringKind, { width: number; height: number }>> = {
  'chess-table': { width: 152, height: 104 },
  balloons: { width: 56, height: 104 },
  'karaoke-mic': { width: 40, height: 88 },
  'garden-bed': { width: 176, height: 80 },
};
