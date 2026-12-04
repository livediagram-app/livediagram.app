// The Avatar-mode character's customisation state (docs/specs/008-canvas/avatar-mode.md): gender,
// clothing, hair, hair colour, build, skin and size, loaded from and written back to per-browser
// storage so the character you built is the one waiting next time you enter
// the mode.
//
// Separate from useAvatarWalk (which owns position / animation) because this is
// the slice the Avatar Panel edits and the sprite reads — it outlives any one
// walk, and it is the only avatar state that persists at all.

import { useEffect, useEffectEvent, useState } from 'react';
import {
  hasStoredAvatarConfig,
  loadAvatarConfig,
  randomAvatarConfig,
  saveAvatarConfig,
  type AvatarConfig,
} from '../config';
import { avatarBindings } from '../bindings';

export function useAvatarConfig({ active }: { active: boolean }) {
  // Lazy initial read: localStorage is unavailable during the static-export
  // render, and loadAvatarConfig's safe wrapper falls back there, so the first
  // client paint matches the server's. On a browser that has never used the
  // mode this rolls a RANDOM character rather than handing everyone the same
  // default one.
  const [config, setConfigState] = useState<AvatarConfig>(() => loadAvatarConfig());

  // Pin that first roll, the first time the mode is actually ENTERED. Without
  // pinning, "random on first use" would be random on every use — the character
  // is meant to become yours. Gated on `active` so a user who never opens Avatar
  // mode never has a character written for them, and done in an effect (not the
  // state initialiser) so the write happens once, after commit, rather than
  // during a render React may discard.
  // Only the entry edge matters (later changes persist through setConfig), so
  // the pin reads the config as an effect event.
  const pinFirstRoll = useEffectEvent(() => {
    if (!hasStoredAvatarConfig()) saveAvatarConfig(config);
  });
  useEffect(() => {
    if (active) pinFirstRoll();
  }, [active]);

  // Persist on every change (the panel edits one field at a time), and tell
  // telemetry WHICH kind of choice was made — never the value's meaning beyond
  // the preset token, per docs/specs/017-telemetry/telemetry.md.
  const setConfig = (next: AvatarConfig, changed?: keyof AvatarConfig) => {
    setConfigState(next);
    saveAvatarConfig(next);
    if (changed) {
      avatarBindings.track(
        'UI',
        'Changed',
        changed === 'gender'
          ? 'AvatarGender'
          : changed === 'clothing'
            ? 'AvatarClothing'
            : changed === 'hair'
              ? 'AvatarHair'
              : changed === 'hairColour'
                ? 'AvatarHairColour'
                : changed === 'build'
                  ? 'AvatarBuild'
                  : changed === 'skin'
                    ? 'AvatarSkin'
                    : 'AvatarSize',
      );
    }
  };

  // Field-level setter the panel's option rows call.
  const setField = <K extends keyof AvatarConfig>(field: K, value: AvatarConfig[K]) => {
    if (config[field] === value) return;
    setConfig({ ...config, [field]: value }, field);
  };

  // Right-clicking the character on the canvas flips the gender (docs/specs/008-canvas/avatar-mode.md) —
  // the one customisation reachable without opening the panel.
  const toggleGender = () => {
    setField('gender', config.gender === 'male' ? 'female' : 'male');
  };

  // The panel's dice button: roll a new character, but KEEP the chosen size (and build):
  // size decides how much canvas the character covers, so re-rolling it would
  // resize someone's presentation out from under them. Same reasoning as the
  // first-use roll leaving size alone.
  const randomise = () => {
    const rolled = randomAvatarConfig();
    // The skin is kept too (avatar-mode.md "Skin"): a choice about yourself, never rolled.
    setConfig({
      ...rolled,
      size: config.size,
      build: config.build ?? 'regular',
      ...(config.skin ? { skin: config.skin } : {}),
    });
    avatarBindings.track('UI', 'Changed', 'AvatarRandomised');
  };

  return { config, setField, toggleGender, randomise };
}
