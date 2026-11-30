import { describe, expect, it } from 'vitest';
import { AVATAR_CLOTHING, AVATAR_HAIR, hairColourHex } from '@livehuddle/avatar/config';
import { gameHairStyles, gameLook, gameLookKey, skinFactor } from './game-look';

/** The parts each pack's model file holds (scripts/build-characters.mjs PACKS). */
const PACK_PARTS = {
  men: new Set([
    'head:casual',
    'head:neat',
    'head:curly',
    'head:spiky',
    'head:mohawk',
    'body:tee',
    'body:suit',
    'body:hoodie',
    'body:vest',
    'body:jacket',
    'body:overalls',
    'body:hivis',
    'legs:jeans',
    'legs:suit',
    'legs:shorts',
    'legs:board',
    'legs:ripped',
    'legs:overalls',
    'legs:cargo',
    'feet:trainers',
    'feet:shoes',
    'feet:sneakers',
    'feet:flipflops',
    'feet:boots',
    'feet:workboots',
    'feet:safety',
  ]),
  women: new Set([
    'head:long',
    'head:bun',
    'head:neat',
    'head:mohawk',
    'head:short',
    'body:tee',
    'body:dress',
    'body:suit',
    'body:crop',
    'body:hivis',
    'body:adventurer',
    'legs:jeans',
    'legs:dress',
    'legs:shorts',
    'legs:suit',
    'legs:ripped',
    'legs:cargo',
    'feet:shoes',
    'feet:flats',
    'feet:heels',
    'feet:boots',
    'feet:boots2',
    'feet:safety',
  ]),
};

describe('gameLook', () => {
  it('dresses every gender, outfit and hairstyle in parts its pack holds', () => {
    for (const gender of ['male', 'female'])
      for (const { id: clothing } of AVATAR_CLOTHING)
        for (const { id: hair } of AVATAR_HAIR) {
          const g = gameLook({ gender, clothing, hair, shirt: '#22c55e' });
          expect(g.pack).toBe(gender === 'female' ? 'women' : 'men');
          for (const part of g.parts)
            expect(PACK_PARTS[g.pack].has(part), `${gender} ${clothing} ${hair} ${part}`).toBe(
              true,
            );
          for (const t of g.tints) expect(g.parts).toContain(t.part);
        }
  });

  it('paints the shirt colour on the body and the hair colour on the hair', () => {
    const g = gameLook({
      gender: 'male',
      clothing: 'tee',
      hair: 'short',
      hairColour: 'black',
      shirt: '#22c55e',
    });
    expect(g.tints).toContainEqual({ part: 'body:tee', material: 'LightBrown', colour: '#22c55e' });
    expect(g.tints).toContainEqual({
      part: 'head:neat',
      material: 'Hair',
      colour: hairColourHex('black'),
    });
    // Hair made in code takes the colour too.
    const curly = gameLook({ gender: 'male', hair: 'curly', hairColour: 'black' });
    expect(curly.hairdo).toEqual({
      bare: ['Hair'],
      shape: 'curly',
      colour: hairColourHex('black'),
    });
  });

  it('gives brows a deeper shade of the hair and eyes that go with it', () => {
    const g = gameLook({ gender: 'female', hair: 'long', hairColour: 'blonde', shirt: '#22c55e' });
    const brow = g.tints.find((t) => t.material === 'Eyebrows');
    expect(brow?.part).toBe('head:long');
    expect(brow?.colour).not.toBe(hairColourHex('blonde'));
    expect(g.face.iris).not.toBe(gameLook({ hairColour: 'black', shirt: '#22c55e' }).face.iris);
  });

  it('darkens a suit, whitens a lab coat and colours a dress to its hem', () => {
    expect(gameLook({ clothing: 'suit', shirt: '#ffffff' }).tints[0]!.colour).not.toBe('#ffffff');
    expect(gameLook({ clothing: 'labcoat', shirt: '#22c55e' }).tints[0]!.colour).toBe('#eef2f6');
    const dress = gameLook({ gender: 'female', clothing: 'dress', shirt: '#db2777' });
    expect(dress.tints).toContainEqual({
      part: 'legs:dress',
      material: 'LimeGreen',
      colour: '#db2777',
    });
  });

  it('falls back to Short and a default shirt for anything it does not know', () => {
    const g = gameLook({
      gender: 'female',
      clothing: 'unknown',
      hair: 'unknown',
      shirt: 'not-a-colour',
    });
    expect(PACK_PARTS.women.has(g.parts[0])).toBe(true);
    expect(g.parts[1]).toBe('body:tee');
    expect(g.tints[0]!.colour).toBe('#0ea5e9');
  });

  it('offers every hairstyle for both packs, each its own (no two styles wear the same hair)', () => {
    for (const gender of ['male', 'female']) {
      const pack = gender === 'female' ? 'women' : 'men';
      expect(new Set(gameHairStyles(pack))).toEqual(new Set(AVATAR_HAIR.map((h) => h.id)));
      const worn = AVATAR_HAIR.map(({ id }) => {
        const g = gameLook({ gender, hair: id, shirt: '#22c55e' });
        return `${g.parts[0]}/${g.hairdo ? (g.hairdo.shape ?? 'bald') : 'own'}`;
      });
      expect(new Set(worn).size, gender).toBe(AVATAR_HAIR.length);
    }
  });

  it('takes the hair off for Bald, and leaves every other part and colour of the look as it was', () => {
    for (const gender of ['male', 'female']) {
      const bald = gameLook({ gender, hair: 'bald', hairColour: 'white', shirt: '#22c55e' });
      expect(bald.hairdo?.shape).toBeNull();
      expect(bald.hairdo?.bare.length).toBeGreaterThan(0);
      // No hair material painted, but the brows keep the hair's colour.
      expect(bald.tints.some((t) => bald.hairdo!.bare.includes(t.material))).toBe(false);
      expect(bald.tints.some((t) => t.material === 'Eyebrows')).toBe(true);
      const short = gameLook({ gender, hair: 'short', hairColour: 'white', shirt: '#22c55e' });
      expect(bald.parts.slice(1)).toEqual(short.parts.slice(1));
      expect(bald.tints.filter((t) => !t.part.startsWith('head:'))).toEqual(
        short.tints.filter((t) => !t.part.startsWith('head:')),
      );
    }
  });

  it('keeps a pack head worn as it ships exactly as before, with no hairdo in its key', () => {
    const g = gameLook({ gender: 'male', hair: 'short', shirt: '#22c55e' });
    expect(g.hairdo).toBeUndefined();
    expect(gameLookKey(g)).not.toContain('hairdo');
    // The owner's own look (2026-11-28): only the hair changes, the head and everything below it stay.
    const own = gameLook({ gender: 'male', hair: 'buzz', hairColour: 'white', clothing: 'vest' });
    expect(own.parts).toEqual(['head:casual', 'body:vest', 'legs:board', 'feet:flipflops']);
    expect(own.hairdo).toEqual({ bare: ['Hair'], shape: 'buzz', colour: hairColourHex('white') });
    const bald = gameLook({ gender: 'male', hair: 'bald', hairColour: 'white', clothing: 'vest' });
    expect(bald.parts).toEqual(own.parts);
    expect(gameLookKey(own)).not.toBe(gameLookKey(bald));
  });

  it('keys a look by what changes its build', () => {
    const a = gameLookKey(gameLook({ clothing: 'tee', shirt: '#111111' }));
    expect(gameLookKey(gameLook({ clothing: 'tee', shirt: '#111111' }))).toBe(a);
    expect(gameLookKey(gameLook({ clothing: 'tee', shirt: '#222222' }))).not.toBe(a);
    expect(gameLookKey(gameLook({ clothing: 'suit', shirt: '#111111' }))).not.toBe(a);
  });
});

// Skin (docs/specs/008-canvas/avatar-mode.md "Skin"): no tone (or Tone 3) leaves the game look, and its key, as it was.
describe('skin', () => {
  it('adds nothing for none, Tone 3 or an unknown tone', () => {
    const look = { gender: 'male', clothing: 'tee', hair: 'short', shirt: '#22c55e' };
    for (const skin of [undefined, 'tone-3', 'umber']) {
      expect(skinFactor(skin)).toBeNull();
      const g = gameLook({ ...look, skin });
      expect(g).toEqual(gameLook(look));
      expect(gameLookKey(g)).toBe(gameLookKey(gameLook(look)));
    }
  });

  it('carries a tone as a factor on the pack skin, and keys by it', () => {
    const look = { gender: 'female', clothing: 'dress', hair: 'long', shirt: '#22c55e' };
    const g = gameLook({ ...look, skin: 'tone-10' });
    expect(g.skin).toEqual(skinFactor('tone-10'));
    for (const c of g.skin!) expect(c).toBeLessThan(1);
    expect(gameLookKey(g)).not.toBe(gameLookKey(gameLook(look)));
    // The lightest tone lifts it.
    expect(skinFactor('tone-1')!.every((c) => c > 1)).toBe(true);
    // Only the skin: the tints are as they were.
    expect(g.tints).toEqual(gameLook(look).tints);
  });
});
