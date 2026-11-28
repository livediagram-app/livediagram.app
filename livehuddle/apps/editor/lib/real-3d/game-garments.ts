// The garments made in code over a game character's T-shirt body (docs/specs/008-canvas/3d-engine.md "Characters",
// Clothes): what makes each Clothes option the pack has no body for read as its name. Pure data, no three.js: the
// figure paints and models it (components/canvas/real-3d/game-garment.ts).
//
// Places on the top are in the top's own measure: `u` across, -1 (the wearer's right) to 1 at the body's sides, and
// `v` up, 0 at the hem to 1 at the neckline. A skirt's `to` is how far down it reaches, 0 at the waist to 1 at the
// knee.

/** A painted panel on the top: a pocket, a placket, a bib or a strap. `side` is the front, the back or both. */
export type GarmentPanel = {
  u: [number, number];
  v: [number, number];
  colour: string;
  side: 'front' | 'back' | 'both';
};

export type Garment = {
  /** Long sleeves to the wrists, in this colour. */
  sleeves?: string;
  /** A band at each sleeve's end: at the wrist with long sleeves, else round the short sleeve's edge. */
  cuffs?: string;
  /** A band round the bottom of the top, `depth` of its height; ribbed, it has fine upright ribs. */
  hem?: { colour: string; depth: number; ribbed?: boolean };
  /** A band round the neckline, `depth` of the top's height. */
  collar?: { colour: string; depth: number };
  /** A pattern over the top and its sleeves. */
  pattern?: { kind: 'stripes' | 'check' | 'print'; colour: string; colour2?: string };
  panels?: GarmentPanel[];
  /** The neck covered up to the jaw (a turtleneck), in this colour. */
  neck?: string;
  /** A hood lying round the back of the neck, in this colour. */
  hood?: string;
  /** A skirt from the waist: all round, the front only (an apron) or open at the front (coat tails). */
  skirt?: { colour: string; to: number; arc: 'round' | 'front' | 'open' };
};

/** The options made in code over the T-shirt body. */
export type GarmentKind =
  | 'stripes'
  | 'jumper'
  | 'hoodie'
  | 'dress'
  | 'skirt'
  | 'polo'
  | 'flannel'
  | 'overalls'
  | 'labcoat'
  | 'hawaiian'
  | 'varsity'
  | 'turtleneck'
  | 'apron';

const WHITE = '#f4f4f0';
const NAVY = '#1c2847';
const DENIM = '#3b5f8f';
const DENIM_LIGHT = '#6f8fb8';
const BRASS = '#c9a640';
const COAT = '#eef2f6';
const APRON = '#f1ede4';
const LEAF = '#2f8f4e';
const BLOOM_CENTRE = '#f2c230';

function channels(hex: string): [number, number, number] {
  const v = parseInt(hex.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function hexOf([r, g, b]: [number, number, number]): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${((c(r) << 16) | (c(g) << 8) | c(b)).toString(16).padStart(6, '0')}`;
}

/** A colour darkened to `k` of itself. */
export function shade(hex: string, k: number): string {
  const [r, g, b] = channels(hex);
  return hexOf([r * k, g * k, b * k]);
}

/** A colour taken `k` of the way to white. */
export function tint(hex: string, k: number): string {
  const [r, g, b] = channels(hex);
  return hexOf([r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k]);
}

/** True for a light colour (by its luma). */
export function isLight(hex: string): boolean {
  const [r, g, b] = channels(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

/** A trim that keeps its contrast: darker on a light shirt, lighter on a dark one. */
export function contrast(hex: string): string {
  return isLight(hex) ? shade(hex, 0.55) : tint(hex, 0.6);
}

/** The garment an option makes over the T-shirt body, in its shirt colour (`cloth`). */
export function garmentOf(kind: GarmentKind, cloth: string): Garment {
  const deep = shade(cloth, 0.72);
  switch (kind) {
    case 'stripes':
      return {
        sleeves: cloth,
        pattern: { kind: 'stripes', colour: isLight(cloth) ? shade(cloth, 0.35) : WHITE },
      };
    case 'jumper':
      return {
        sleeves: cloth,
        cuffs: deep,
        hem: { colour: deep, depth: 0.2, ribbed: true },
        collar: { colour: deep, depth: 0.07 },
      };
    case 'hoodie':
      return {
        sleeves: cloth,
        cuffs: deep,
        hem: { colour: deep, depth: 0.1, ribbed: true },
        hood: deep,
        panels: [
          // The kangaroo pocket and the drawstrings.
          { u: [-0.55, 0.55], v: [0.12, 0.42], colour: deep, side: 'front' },
          { u: [-0.2, -0.14], v: [0.62, 0.94], colour: WHITE, side: 'front' },
          { u: [0.14, 0.2], v: [0.62, 0.94], colour: WHITE, side: 'front' },
        ],
      };
    case 'dress':
      return {
        hem: { colour: shade(cloth, 0.6), depth: 0.08 },
        skirt: { colour: cloth, to: 1.05, arc: 'round' },
      };
    case 'skirt':
      return { skirt: { colour: NAVY, to: 0.55, arc: 'round' } };
    case 'polo': {
      const trim = contrast(cloth);
      return {
        cuffs: trim,
        collar: { colour: trim, depth: 0.08 },
        panels: [
          // The collar's points, then the placket and its buttons.
          { u: [-0.34, -0.08], v: [0.82, 0.93], colour: trim, side: 'front' },
          { u: [0.08, 0.34], v: [0.82, 0.93], colour: trim, side: 'front' },
          { u: [-0.07, 0.07], v: [0.6, 0.93], colour: deep, side: 'front' },
          { u: [-0.03, 0.03], v: [0.7, 0.74], colour: WHITE, side: 'front' },
          { u: [-0.03, 0.03], v: [0.8, 0.84], colour: WHITE, side: 'front' },
        ],
      };
    }
    case 'flannel':
      return {
        sleeves: cloth,
        collar: { colour: deep, depth: 0.07 },
        pattern: { kind: 'check', colour: isLight(cloth) ? shade(cloth, 0.45) : shade(cloth, 0.4) },
      };
    case 'overalls':
      return {
        panels: [
          // The bib, its two straps over the shoulders (crossing to the back) and their buckles.
          { u: [-0.6, 0.6], v: [0, 0.62], colour: DENIM, side: 'front' },
          { u: [-0.55, -0.35], v: [0.6, 1.01], colour: DENIM_LIGHT, side: 'both' },
          { u: [0.35, 0.55], v: [0.6, 1.01], colour: DENIM_LIGHT, side: 'both' },
          { u: [-0.5, -0.4], v: [0.56, 0.64], colour: BRASS, side: 'front' },
          { u: [0.4, 0.5], v: [0.56, 0.64], colour: BRASS, side: 'front' },
          { u: [-0.6, 0.6], v: [0, 0.3], colour: DENIM, side: 'back' },
        ],
      };
    case 'labcoat':
      return { skirt: { colour: COAT, to: 0.6, arc: 'open' } };
    case 'hawaiian':
      return {
        collar: { colour: deep, depth: 0.06 },
        pattern: {
          kind: 'print',
          colour: isLight(cloth) ? '#e8559c' : WHITE,
          colour2: LEAF,
        },
      };
    case 'varsity':
      return {
        sleeves: WHITE,
        cuffs: deep,
        hem: { colour: deep, depth: 0.12, ribbed: true },
        collar: { colour: deep, depth: 0.08 },
        panels: [
          // A block letter on the left chest: the letter's ground, then its stroke.
          { u: [0.18, 0.6], v: [0.5, 0.8], colour: WHITE, side: 'front' },
          { u: [0.28, 0.5], v: [0.56, 0.74], colour: deep, side: 'front' },
          { u: [-0.7, 0.7], v: [0.45, 0.75], colour: WHITE, side: 'back' },
        ],
      };
    case 'turtleneck':
      return { sleeves: cloth, cuffs: deep, neck: deep, collar: { colour: deep, depth: 0.05 } };
    case 'apron':
      return {
        panels: [
          // The bib, its neck strap and the ties at the waist.
          { u: [-0.5, 0.5], v: [0, 0.72], colour: APRON, side: 'front' },
          { u: [-0.42, -0.3], v: [0.7, 1.01], colour: APRON, side: 'both' },
          { u: [0.3, 0.42], v: [0.7, 1.01], colour: APRON, side: 'both' },
          { u: [-1.1, 1.1], v: [0.02, 0.08], colour: APRON, side: 'both' },
        ],
        skirt: { colour: APRON, to: 1.0, arc: 'front' },
      };
  }
}

/** A garment's part of a look's key: every field, so two garments never share a cached figure. */
export function garmentKey(g: Garment | undefined): string {
  return g ? JSON.stringify(g) : '';
}

/** The fixed colours a garment's print uses beside its own (the bloom's centre). */
export const PRINT_CENTRE = BLOOM_CENTRE;
