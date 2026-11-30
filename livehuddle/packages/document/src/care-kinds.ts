// The care pieces' kinds (docs/specs/009-elements/care-pieces.md): a ward's Bedside Cabinet, Privacy Curtain, Drip
// Stand and Wheelchair. The Hospital Bed is a Bed type (bed.md), not a kind. One list, read by every kind list that
// takes them (office.ts, the drawing and model tables), so adding the four touched each shared list once. A LEAF
// module: no imports.

export type CareKind = 'bedside-cabinet' | 'privacy-curtain' | 'drip-stand' | 'wheelchair';

export const CARE_KINDS: readonly CareKind[] = [
  'bedside-cabinet',
  'privacy-curtain',
  'drip-stand',
  'wheelchair',
];

export function isCareShape(kind: string): kind is CareKind {
  return (CARE_KINDS as readonly string[]).includes(kind);
}

/** The care pieces that turn a quarter at a time (care-pieces.md "Turning"); the round Drip Stand does not. */
export const TURNING_CARE_KINDS: readonly CareKind[] = [
  'bedside-cabinet',
  'privacy-curtain',
  'wheelchair',
];

/** Each piece's design box, the size a new one is placed at (care-pieces.md "Where they live"). */
export const CARE_SIZE: Readonly<Record<CareKind, { width: number; height: number }>> = {
  'bedside-cabinet': { width: 48, height: 64 },
  'privacy-curtain': { width: 176, height: 128 },
  'drip-stand': { width: 40, height: 136 },
  wheelchair: { width: 64, height: 72 },
};
