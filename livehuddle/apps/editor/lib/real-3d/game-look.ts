// Real 3D's game characters (docs/specs/008-canvas/3d-engine.md "Characters"): which of the artist-made parts
// (components/canvas/real-3d/characters/*.glb, Quaternius' Ultimate Modular Men and Women, CC0) a look wears, and
// which of their materials take its shirt and hair colours. Each pack is one rig with swappable heads, bodies, legs
// and feet; an outfit picks the nearest body and tints it, a hairstyle the nearest head. Pure: no three.js.

import { avatarBuildScale, hairColourHex, type AvatarHairColour } from '@livehuddle/avatar/config';
import type { CharacterLook } from './character';

export type GamePack = 'men' | 'women';

export type GameLook = {
  pack: GamePack;
  /** The part nodes' names in the pack (head:…, body:…, legs:…, feet:…). */
  parts: [head: string, body: string, legs: string, feet: string];
  /** Material colours by part and material name: what the shirt and hair colours paint. */
  tints: { part: string; material: string; colour: string }[];
  /** The face laid over the head: its iris and lip colours. */
  face: { iris: string; lips: string };
  /** The build's width-and-depth scale (avatar-mode.md "Build"): 1 at Regular, the character as it always was. */
  build: number;
  /**
   * A hairstyle the pack's heads have no hair for: the head's own hair taken off (`bare`, its materials) and, unless
   * the style is Bald, hair made to its name over the scalp (`shape`, in `colour`). Absent for a head worn as shipped.
   */
  hairdo?: { bare: string[]; shape: HairShape | null; colour: string };
};

/** The hairstyles made in code, fitted to the head (components/canvas/real-3d/game-hair.ts). */
export type HairShape =
  'buzz' | 'curly' | 'afro' | 'long' | 'bob' | 'bun' | 'topknot' | 'pigtails' | 'braid' | 'spiky';

type Outfit = { body: string; legs: string; feet: string; shirt: string[]; legsTint?: string };

const MEN: Record<string, Outfit> = {
  tee: { body: 'body:tee', legs: 'legs:jeans', feet: 'feet:trainers', shirt: ['LightBrown'] },
  hoodie: { body: 'body:hoodie', legs: 'legs:jeans', feet: 'feet:sneakers', shirt: ['Purple'] },
  suit: { body: 'body:suit', legs: 'legs:suit', feet: 'feet:shoes', shirt: ['Suit'] },
  vest: { body: 'body:vest', legs: 'legs:board', feet: 'feet:flipflops', shirt: ['LightBrown'] },
  jacket: { body: 'body:jacket', legs: 'legs:ripped', feet: 'feet:boots', shirt: ['Black'] },
  overalls: {
    body: 'body:overalls',
    legs: 'legs:overalls',
    feet: 'feet:workboots',
    shirt: ['Brown'],
  },
  hivis: { body: 'body:hivis', legs: 'legs:cargo', feet: 'feet:safety', shirt: ['Worker_Vest'] },
};
const WOMEN: Record<string, Outfit> = {
  tee: { body: 'body:tee', legs: 'legs:jeans', feet: 'feet:shoes', shirt: ['White'] },
  dress: { body: 'body:dress', legs: 'legs:dress', feet: 'feet:flats', shirt: ['LimeGreen'] },
  suit: { body: 'body:suit', legs: 'legs:suit', feet: 'feet:heels', shirt: ['Black'] },
  crop: { body: 'body:crop', legs: 'legs:ripped', feet: 'feet:boots', shirt: ['Pink'] },
  hivis: { body: 'body:hivis', legs: 'legs:cargo', feet: 'feet:safety', shirt: ['Worker_Vest'] },
};

/** Each clothing option's nearest outfit, per pack. */
const CLOTHES: Record<string, [men: string, women: string]> = {
  tee: ['tee', 'tee'],
  stripes: ['tee', 'tee'],
  jumper: ['hoodie', 'tee'],
  hoodie: ['hoodie', 'tee'],
  vest: ['vest', 'crop'],
  suit: ['suit', 'suit'],
  dress: ['tee', 'dress'],
  skirt: ['tee', 'dress'],
  polo: ['tee', 'tee'],
  flannel: ['overalls', 'tee'],
  overalls: ['overalls', 'tee'],
  labcoat: ['suit', 'suit'],
  hawaiian: ['vest', 'tee'],
  varsity: ['jacket', 'crop'],
  turtleneck: ['tee', 'tee'],
  apron: ['hivis', 'hivis'],
};

/** A head: its part, the materials that are its hair and, for a style made in code, that style (null: Bald). */
type Head = { head: string; hair: string[]; shape?: HairShape | null };

/**
 * Each hairstyle's head, and the materials that are its hair: the pack's own where it has hair of that name, else a
 * bare head and hair made to the name in code (game-hair.ts). Every style is its own, so no two Hair tiles repeat.
 */
const HEADS: Record<GamePack, Record<string, Head>> = {
  men: {
    short: { head: 'head:neat', hair: ['Hair'] },
    buzz: { head: 'head:casual', hair: ['Hair'], shape: 'buzz' },
    curly: { head: 'head:casual', hair: ['Hair'], shape: 'curly' },
    long: { head: 'head:casual', hair: ['Hair'], shape: 'long' },
    // The casual head's own hair is swept back into a short tail.
    ponytail: { head: 'head:casual', hair: ['Hair'] },
    bun: { head: 'head:casual', hair: ['Hair'], shape: 'bun' },
    mohawk: { head: 'head:mohawk', hair: ['Red'] },
    bald: { head: 'head:casual', hair: ['Hair'], shape: null },
    pigtails: { head: 'head:casual', hair: ['Hair'], shape: 'pigtails' },
    afro: { head: 'head:casual', hair: ['Hair'], shape: 'afro' },
    spiky: { head: 'head:casual', hair: ['Hair'], shape: 'spiky' },
    bob: { head: 'head:casual', hair: ['Hair'], shape: 'bob' },
    braid: { head: 'head:casual', hair: ['Hair'], shape: 'braid' },
    topknot: { head: 'head:casual', hair: ['Hair'], shape: 'topknot' },
  },
  women: {
    short: { head: 'head:short', hair: ['Hair_Brown'] },
    buzz: { head: 'head:long', hair: ['Hair_Blond'], shape: 'buzz' },
    curly: { head: 'head:long', hair: ['Hair_Blond'], shape: 'curly' },
    long: { head: 'head:long', hair: ['Hair_Blond'], shape: 'long' },
    // The bun head's own hair is drawn back into a tail.
    ponytail: { head: 'head:bun', hair: ['Red'] },
    bun: { head: 'head:long', hair: ['Hair_Blond'], shape: 'bun' },
    mohawk: { head: 'head:mohawk', hair: ['Pink'] },
    bald: { head: 'head:long', hair: ['Hair_Blond'], shape: null },
    pigtails: { head: 'head:long', hair: ['Hair_Blond'], shape: 'pigtails' },
    afro: { head: 'head:long', hair: ['Hair_Blond'], shape: 'afro' },
    spiky: { head: 'head:long', hair: ['Hair_Blond'], shape: 'spiky' },
    // The long head's own hair is cut to the jaw.
    bob: { head: 'head:long', hair: ['Hair_Blond'] },
    braid: { head: 'head:long', hair: ['Hair_Blond'], shape: 'braid' },
    topknot: { head: 'head:long', hair: ['Hair_Blond'], shape: 'topknot' },
  },
};

/** A colour darkened to `k` of itself. */
function shade(hex: string, k: number): string {
  const v = parseInt(hex.replace('#', ''), 16);
  const ch = (s: number) => Math.round(((v >> s) & 255) * k);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** The darker shade a suit takes of its shirt colour (as the sprite's outfitTones' deep). */
const deep = (hex: string) => shade(hex, 0.45);

/** Eye colours that go with a hair colour; brown for the rest. */
const IRIS: Record<string, string> = {
  blonde: '#3d6fb0',
  platinum: '#4f86c6',
  ginger: '#4c7a3c',
  auburn: '#4c7a3c',
  grey: '#5a7488',
  white: '#5a7488',
};

/** The game parts and colours a look wears. */
export function gameLook(look: CharacterLook): GameLook {
  const pack: GamePack = look.gender === 'female' ? 'women' : 'men';
  const clothing = look.clothing ?? 'tee';
  const outfits = pack === 'men' ? MEN : WOMEN;
  const outfit = outfits[CLOTHES[clothing]?.[pack === 'men' ? 0 : 1] ?? 'tee'] ?? outfits.tee!;
  const style = look.hair ?? 'short';
  const heads = HEADS[pack];
  const head = heads[style] ?? heads.short!;
  const shirt = /^#[0-9a-f]{6}$/i.test(look.shirt ?? '') ? look.shirt! : '#0ea5e9';
  const cloth = clothing === 'labcoat' ? '#eef2f6' : clothing === 'suit' ? deep(shirt) : shirt;
  const tints: GameLook['tints'] = [
    ...outfit.shirt.map((material) => ({ part: outfit.body, material, colour: cloth })),
    // A head whose own hair comes off paints none.
    ...(head.shape !== undefined ? [] : head.hair).map((material) => ({
      part: head.head,
      material,
      colour: hairColourHex(look.hairColour as AvatarHairColour | undefined),
    })),
  ];
  // Brows in the hair's colour, a shade deeper.
  const hair = hairColourHex(look.hairColour as AvatarHairColour | undefined);
  tints.push({ part: head.head, material: 'Eyebrows', colour: shade(hair, 0.72) });
  // A dress is one colour from the shoulders to the hem.
  if (outfit.body === 'body:dress')
    tints.push({ part: 'legs:dress', material: 'LimeGreen', colour: cloth });
  const iris = IRIS[look.hairColour ?? ''] ?? '#5b3a24';
  return {
    pack,
    parts: [head.head, outfit.body, outfit.legs, outfit.feet],
    tints,
    face: { iris, lips: pack === 'women' ? '#c45a63' : '#b5675f' },
    build: avatarBuildScale(look.build),
    ...(head.shape !== undefined
      ? { hairdo: { bare: head.hair, shape: head.shape, colour: hair } }
      : {}),
  };
}

/** What changes a game character's build (never its pose). */
export function gameLookKey(g: GameLook): string {
  const key = [g.pack, ...g.parts, ...g.tints.map((t) => `${t.part}/${t.material}=${t.colour}`)];
  // Only off Regular, so a Regular look's key (and every image cached under it) is as it was.
  if (g.build !== 1) key.push(`build=${g.build}`);
  if (g.hairdo) key.push(`hairdo=${g.hairdo.shape ?? 'bald'}/${g.hairdo.colour}`);
  return key.join('|');
}

/** The hairstyles the Hair flyout offers for a pack: every one, each drawn as its name says. */
export function gameHairStyles(pack: GamePack): string[] {
  return Object.keys(HEADS[pack]);
}

/** The style a tile stands for: the stored one itself. */
export function gameHairStyle(_pack: GamePack, style: string | undefined): string {
  return style ?? 'short';
}

/** The pack a look's gender wears. */
export function gamePackOf(gender: string | undefined): GamePack {
  return gender === 'female' ? 'women' : 'men';
}
