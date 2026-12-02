// The whiteboard's marker widths (docs/specs/023-draw-mode/draw-mode.md "Pens"): the presets a pen draws with, and
// what the board scene landing snaps an imported stroke's width to (./width.ts). The editor's pen settings
// (apps/editor/lib/whiteboard-prefs.ts) re-export them.

// A marker width's preset name, stored in place of its px.
export type PenWidthId = 'fine' | 'medium' | 'bold' | 'thick' | 'heavy' | 'broad';

// Subtle at 100%: a line, not a felt tip. Tuned with the operator: Medium is
// 1.5 px, a notch either side. Thick, Heavy and Broad step up by about half
// again each, for felt-tip and poster marks. The floor is 1 px, the least
// `penWidth` validates; Broad sits far below its 100 px ceiling.
export const WHITEBOARD_PEN_WIDTHS: readonly { id: PenWidthId; label: string; px: number }[] = [
  { id: 'fine', label: 'Fine', px: 1 },
  { id: 'medium', label: 'Medium', px: 1.5 },
  { id: 'bold', label: 'Bold', px: 2.5 },
  { id: 'thick', label: 'Thick', px: 4 },
  { id: 'heavy', label: 'Heavy', px: 6 },
  { id: 'broad', label: 'Broad', px: 9 },
];
