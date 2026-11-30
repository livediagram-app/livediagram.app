import { describe, expect, it } from 'vitest';
import {
  AVATAR_BUILDS,
  avatarBuildScale,
  AVATAR_CLOTHING,
  AVATAR_HAIR,
  AVATAR_HAIR_COLOURS,
  AVATAR_SKIN_TONES,
  DEFAULT_AVATAR_SKIN,
  skinToneHex,
  avatarScale,
  hairColourHex,
  BARE_LEG_CLOTHING,
  DEFAULT_AVATAR_CONFIG,
  parseAvatarConfig,
  peerAvatarConfig,
  randomAvatarConfig,
  type AvatarConfig,
} from './config';
import { AVATAR_PALETTE } from './palette';

describe('parseAvatarConfig', () => {
  const full: AvatarConfig = {
    gender: 'female',
    clothing: 'hoodie',
    hair: 'ponytail',
    size: 'tall',
    hairColour: 'auburn',
    build: 'broad',
  };

  it('round-trips a complete config, from an object or its JSON', () => {
    expect(parseAvatarConfig(full)).toEqual(full);
    expect(parseAvatarConfig(JSON.stringify(full))).toEqual(full);
  });

  it('falls back to the defaults for nothing stored / unparseable JSON', () => {
    expect(parseAvatarConfig(null)).toEqual(DEFAULT_AVATAR_CONFIG);
    expect(parseAvatarConfig('{not json')).toEqual(DEFAULT_AVATAR_CONFIG);
    expect(parseAvatarConfig(42)).toEqual(DEFAULT_AVATAR_CONFIG);
  });

  it('keeps the fields it recognises and defaults only the ones it does not', () => {
    // A stale option id (retired in a later release) must not cost the whole
    // character — only that one choice.
    const parsed = parseAvatarConfig({ ...full, clothing: 'spacesuit' });
    expect(parsed.clothing).toBe(DEFAULT_AVATAR_CONFIG.clothing);
    expect(parsed.gender).toBe('female');
    expect(parsed.hair).toBe('ponytail');
    expect(parsed.size).toBe('tall');
  });

  it('draws Brown, the hair every character had before, for a config or packet without a hair colour', () => {
    const { hairColour: _, ...older } = full;
    expect(parseAvatarConfig(older).hairColour).toBe('brown');
    expect(parseAvatarConfig({ ...full, hairColour: 'tartan' }).hairColour).toBe('brown');
    expect(hairColourHex(undefined)).toBe(AVATAR_PALETTE.hair);
    expect(hairColourHex('brown')).toBe(AVATAR_PALETTE.hair);
  });

  it('draws Regular, the build every character had before, for a config or packet without one', () => {
    expect(DEFAULT_AVATAR_CONFIG.build).toBe('regular');
    const { build: _, ...older } = full;
    expect(parseAvatarConfig(older).build).toBe('regular');
    expect(parseAvatarConfig({ ...full, build: 'huge' }).build).toBe('regular');
    expect(parseAvatarConfig({ ...full, build: 7 }).build).toBe('regular');
    for (const b of AVATAR_BUILDS)
      expect(parseAvatarConfig({ ...full, build: b.id }).build).toBe(b.id);
    expect(randomAvatarConfig().build).toBe('regular');
  });

  it('lists five builds, Skinny to Large, narrowest first, Regular at 1', () => {
    expect(AVATAR_BUILDS.map((b) => b.label)).toEqual([
      'Skinny',
      'Slim',
      'Regular',
      'Broad',
      'Large',
    ]);
    const scales = AVATAR_BUILDS.map((b) => b.scale);
    expect(scales).toEqual([...scales].sort((x, y) => x - y));
    expect(avatarBuildScale('regular')).toBe(1);
    expect(avatarBuildScale(undefined)).toBe(1);
    expect(avatarBuildScale('tartan')).toBe(1);
    expect(avatarBuildScale('large')).toBe(1.22);
    expect(avatarBuildScale('skinny')).toBe(0.82);
  });

  it('defaults missing fields, so a config written by an older build still loads', () => {
    expect(parseAvatarConfig({ gender: 'female' })).toEqual({
      ...DEFAULT_AVATAR_CONFIG,
      gender: 'female',
    });
  });
});

// docs/specs/008-canvas/canvas-performance.md "Walking renders the characters, not the canvas": a peer's costume is
// read once per costume, not on every frame of their walk.
describe('peerAvatarConfig', () => {
  it('reads a costume as parseAvatarConfig does, once per costume object', () => {
    const raw = { gender: 'female', clothing: 'hoodie', hair: 'ponytail', size: 'tall' };
    const first = peerAvatarConfig(raw);
    expect(first).toEqual(parseAvatarConfig(raw));
    expect(peerAvatarConfig(raw)).toBe(first);
  });

  it('hands an equal costume in a new object the same config, and a different one its own', () => {
    const a = peerAvatarConfig({ gender: 'male', hair: 'bun', hairColour: 'black' });
    expect(peerAvatarConfig({ gender: 'male', hair: 'bun', hairColour: 'black' })).toBe(a);
    expect(peerAvatarConfig({ gender: 'male', hair: 'bun', hairColour: 'ginger' })).not.toBe(a);
    expect(
      peerAvatarConfig({ gender: 'male', hair: 'bun', hairColour: 'black', build: 'large' }),
    ).not.toBe(a);
    // A costume sent as stored JSON parses each time, and still lands on the shared config.
    expect(
      peerAvatarConfig(JSON.stringify({ gender: 'male', hair: 'bun', hairColour: 'black' })),
    ).toBe(a);
  });

  it('gives an older peer with no costume the default, one shared object', () => {
    const none = peerAvatarConfig(undefined);
    expect(none).toEqual(DEFAULT_AVATAR_CONFIG);
    expect(peerAvatarConfig(null)).toBe(none);
  });
});

describe('avatarScale', () => {
  it('orders small < regular < tall', () => {
    expect(avatarScale('small')).toBeLessThan(avatarScale('regular'));
    expect(avatarScale('regular')).toBeLessThan(avatarScale('tall'));
  });

  it('draws every size ABOVE the base sprite, so even Small reads as a person', () => {
    // The base 40x56 sprite was too small on canvas to see an outfit at all.
    expect(avatarScale('small')).toBeGreaterThan(1);
  });
});

describe('randomAvatarConfig', () => {
  it('only ever rolls values the parser accepts', () => {
    // Guards the catalogues and the roll staying in step: a rolled value that
    // failed to parse would silently reset to the default on the next load.
    for (let i = 0; i < 50; i += 1) {
      const rolled = randomAvatarConfig();
      expect(parseAvatarConfig(rolled)).toEqual(rolled);
    }
  });

  it('rolls a natural hair colour, never a bold one', () => {
    const natural = new Set(AVATAR_HAIR_COLOURS.filter((c) => c.natural).map((c) => c.id));
    for (let i = 0; i < 40; i += 1) {
      expect(natural.has(randomAvatarConfig().hairColour!)).toBe(true);
    }
  });

  it('leaves size at Regular — it changes how much canvas the character covers', () => {
    for (let i = 0; i < 20; i += 1) {
      expect(randomAvatarConfig().size).toBe('regular');
    }
  });

  it('actually varies, so two first-time visitors are unlikely to match', () => {
    const seen = new Set(
      Array.from({ length: 60 }, () => {
        const c = randomAvatarConfig();
        return `${c.gender}/${c.clothing}/${c.hair}`;
      }),
    );
    expect(seen.size).toBeGreaterThan(5);
  });
});

describe('the option catalogues', () => {
  it('offer nine natural hair colours then four bold ones, each a distinct hex', () => {
    expect(AVATAR_HAIR_COLOURS.map((c) => c.label)).toEqual([
      'Black',
      'Dark Brown',
      'Brown',
      'Auburn',
      'Ginger',
      'Blonde',
      'Platinum',
      'Grey',
      'White',
      'Blue',
      'Pink',
      'Purple',
      'Green',
    ]);
    expect(AVATAR_HAIR_COLOURS.filter((c) => c.natural)).toHaveLength(9);
    expect(new Set(AVATAR_HAIR_COLOURS.map((c) => c.hex)).size).toBe(AVATAR_HAIR_COLOURS.length);
    for (const c of AVATAR_HAIR_COLOURS) expect(c.hex).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('offer every clothing and hair token the type allows', () => {
    // The panel renders from these arrays, so a token added to the union but
    // not the catalogue would be unreachable in the UI (and unparseable).
    expect(AVATAR_CLOTHING.map((o) => o.id)).toEqual([
      'tee',
      'stripes',
      'jumper',
      'hoodie',
      'vest',
      'suit',
      'dress',
      'skirt',
      'polo',
      'flannel',
      'overalls',
      'labcoat',
      'hawaiian',
      'varsity',
      'turtleneck',
      'apron',
    ]);
    expect(AVATAR_HAIR.map((o) => o.id)).toEqual([
      'short',
      'buzz',
      'curly',
      'long',
      'ponytail',
      'bun',
      'mohawk',
      'bald',
      'pigtails',
      'afro',
      'spiky',
      'bob',
      'braid',
      'topknot',
    ]);
  });

  it('marks the outfits that change the silhouette', () => {
    expect([...BARE_LEG_CLOTHING].sort()).toEqual(['dress', 'skirt']);
  });
});

// Skin (docs/specs/008-canvas/avatar-mode.md "Skin"): ten plain-numbered tones; a character without one (every
// character made before the choice) keeps today's skin, so nobody's look changes.
describe('skin', () => {
  const lightness = (hex: string) => {
    const n = Number.parseInt(hex.slice(1), 16);
    return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  };

  it('offers ten tones, named by number, lightest first, each a distinct hex', () => {
    expect(AVATAR_SKIN_TONES.map((t) => t.label)).toEqual(
      Array.from({ length: 10 }, (_, i) => `Tone ${i + 1}`),
    );
    expect(AVATAR_SKIN_TONES.map((t) => t.id)).toEqual(
      Array.from({ length: 10 }, (_, i) => `tone-${i + 1}`),
    );
    expect(new Set(AVATAR_SKIN_TONES.map((t) => t.hex)).size).toBe(10);
    for (let i = 1; i < AVATAR_SKIN_TONES.length; i++)
      expect(lightness(AVATAR_SKIN_TONES[i]!.hex)).toBeLessThan(
        lightness(AVATAR_SKIN_TONES[i - 1]!.hex),
      );
  });

  it("makes Tone 3 today's skin, and draws none, Tone 3 or an unknown tone exactly as before", () => {
    expect(DEFAULT_AVATAR_SKIN).toBe('tone-3');
    expect(AVATAR_SKIN_TONES.find((t) => t.id === 'tone-3')!.hex).toBe(AVATAR_PALETTE.skin);
    expect(skinToneHex(undefined)).toBeNull();
    expect(skinToneHex('tone-3')).toBeNull();
    expect(skinToneHex('beige')).toBeNull();
    expect(skinToneHex('tone-8')).toBe('#7f4e31');
  });

  it('keeps a known tone, and leaves the field out for none or an unknown one', () => {
    const base = parseAvatarConfig(DEFAULT_AVATAR_CONFIG);
    expect('skin' in base).toBe(false);
    expect(parseAvatarConfig({ ...DEFAULT_AVATAR_CONFIG, skin: 'tone-9' }).skin).toBe('tone-9');
    const unknown = parseAvatarConfig({ ...DEFAULT_AVATAR_CONFIG, skin: 'tone-11' });
    expect('skin' in unknown).toBe(false);
    expect(unknown).toEqual(base);
  });

  it("is never rolled: a first-time character wears today's skin", () => {
    for (let i = 0; i < 30; i += 1) expect(randomAvatarConfig().skin).toBeUndefined();
  });

  it('tells a peer costume apart by its skin', () => {
    const a = peerAvatarConfig({ gender: 'male', hair: 'bun', skin: 'tone-2' });
    expect(peerAvatarConfig({ gender: 'male', hair: 'bun', skin: 'tone-2' })).toBe(a);
    expect(peerAvatarConfig({ gender: 'male', hair: 'bun', skin: 'tone-6' }).skin).toBe('tone-6');
    expect(peerAvatarConfig({ gender: 'male', hair: 'bun' }).skin).toBeUndefined();
  });
});
