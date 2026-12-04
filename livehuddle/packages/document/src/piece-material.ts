// What an office piece is made of when it has no fill of its own (docs/specs/009-elements/furniture-art-style.md
// "Materials"): the colour its unpainted parts take, solid so a piece never shows the floor through it. Shelves
// and cabinets are wood, columns stone, planters concrete, and machines a soft appliance white. Seating has its own
// fabric (seatFabric); a rug its own fill. Pure.

const MATERIAL: Readonly<Record<string, string>> = {
  bookshelf: '#b98352',
  'drinks-cabinet': '#b98352',
  'world-clock': '#b98352',
  'notice-board': '#b98352',
  whiteboard: '#cbd5e1',
  'whiteboard-easel': '#a1703f',
  lockers: '#9aa3ad',
  pillar: '#e4ded3',
  column: '#e4ded3',
  'outdoor-plant': '#c9c4bb',
  'garden-path': '#cfc9bf',
  'umbrella-stand': '#59616d',
  // The Fish Tank's stand (fish-tank.md): walnut.
  'fish-tank': '#7a5236',
  'coat-rack': '#7c4f2c',
  // The Bed's frame and headboard (bed.md, D312): an oak.
  bed: '#b98352',
  // The Hospital Bed's boards (care-pieces.md "The pieces"): a clinical blue-grey laminate, not the home Bed's oak.
  'bed:hospital': '#9fb2c6',
  // The Cubicle Divider's felt (cubicle-divider.md, CUBICLE_TONES.fabric): a soft blue-grey.
  'cubicle-divider': '#7b8aa3',
  // The Lounge Sofa's fabric (chair.md "Lounge Sofa"): a warm terracotta.
  'lounge-sofa': '#c0714f',
  // The care pieces (care-pieces.md): a pale laminate cabinet, a soft sage curtain, a charcoal wheelchair's fabric.
  'bedside-cabinet': '#e8e1d4',
  'privacy-curtain': '#9cc4b8',
  wheelchair: '#3b4250',
};

/** The appliance white a machine is made of: a printer, a fridge, a water cooler. */
export const APPLIANCE_WHITE = '#e6e9ee';

/**
 * A piece's own fill, or its kind's material when it has none (or `transparent`): its type's own (`bed:hospital`)
 * before its kind's.
 */
export function pieceMaterial(
  kind: string,
  fillColor: string | undefined,
  variant?: string,
): string {
  if (fillColor && fillColor !== 'transparent') return fillColor;
  return (
    (variant ? MATERIAL[`${kind}:${variant}`] : undefined) ?? MATERIAL[kind] ?? APPLIANCE_WHITE
  );
}
