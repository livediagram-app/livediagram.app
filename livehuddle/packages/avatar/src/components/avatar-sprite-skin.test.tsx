// The sprite's skin (docs/specs/008-canvas/avatar-mode.md "Skin"): a character without a tone is drawn exactly as it
// was before the choice existed, and a tone paints every bare part, front, back and profile.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AVATAR_SKIN_TONES, DEFAULT_AVATAR_CONFIG, type AvatarConfig } from '../config';
import { AVATAR_PALETTE } from '../palette';
import { AvatarSprite } from './avatar-sprite';
import { DEFAULT_SKIN_TONES, skinTones } from './avatar-sprite-palette';

const fills = (config: AvatarConfig, facing: 'down' | 'up' | 'left' = 'down') =>
  [
    ...renderToStaticMarkup(
      <AvatarSprite
        facing={facing}
        config={config}
        walking={false}
        stepFrame={0}
        lift={0}
        wave={null}
        shirt="#22c55e"
      />,
    ).matchAll(/fill="([^"]+)"/g),
  ].map((m) => m[1]);

describe('the sprite skin', () => {
  it("keeps the palette's own pair for no tone, Tone 3 or an unknown one", () => {
    expect(DEFAULT_SKIN_TONES).toEqual({
      base: AVATAR_PALETTE.skin,
      dark: AVATAR_PALETTE.skinDark,
    });
    expect(skinTones(undefined)).toBe(DEFAULT_SKIN_TONES);
    expect(skinTones('tone-3')).toBe(DEFAULT_SKIN_TONES);
    expect(skinTones('tone-42' as AvatarConfig['skin'])).toBe(DEFAULT_SKIN_TONES);
  });

  it('hands back one object per tone, so the context value is stable', () => {
    expect(skinTones('tone-6')).toBe(skinTones('tone-6'));
    expect(skinTones('tone-6').base).toBe(AVATAR_SKIN_TONES[5]!.hex);
  });

  it("draws an unset character exactly as Tone 3, in today's skin, in every view and outfit", () => {
    for (const clothing of ['tee', 'dress', 'vest'] as const)
      for (const facing of ['down', 'up', 'left'] as const) {
        const unset = fills({ ...DEFAULT_AVATAR_CONFIG, clothing }, facing);
        expect(unset).toEqual(
          fills({ ...DEFAULT_AVATAR_CONFIG, clothing, skin: 'tone-3' }, facing),
        );
        if (facing !== 'up') expect(unset).toContain(AVATAR_PALETTE.skin);
      }
  });

  it('paints every bare part in a tone, leaving none of the old skin', () => {
    const tone = skinTones('tone-9');
    for (const clothing of ['tee', 'dress'] as const)
      for (const facing of ['down', 'up', 'left'] as const) {
        const toned = fills({ ...DEFAULT_AVATAR_CONFIG, clothing, skin: 'tone-9' }, facing);
        expect(toned).not.toContain(AVATAR_PALETTE.skin);
        expect(toned).not.toContain(AVATAR_PALETTE.skinDark);
        expect(toned.some((f) => f === tone.base || f === tone.dark)).toBe(true);
      }
  });
});
