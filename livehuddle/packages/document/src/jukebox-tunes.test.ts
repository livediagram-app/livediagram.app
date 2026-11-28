// docs/specs/009-elements/social-pieces.md "Jukebox": six built-in tunes, the first playing when none is set.
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_JUKEBOX_SOURCE,
  JUKEBOX_TUNES,
  jukeboxPlays,
  jukeboxTuneOf,
  jukeboxTuneSource,
} from './jukebox-tunes';
import { isJukeboxSource } from './office-social';

describe('the built-in tunes', () => {
  it('lists six, each with its own id and name', () => {
    expect(JUKEBOX_TUNES).toHaveLength(6);
    expect(new Set(JUKEBOX_TUNES.map((t) => t.id)).size).toBe(6);
    expect(new Set(JUKEBOX_TUNES.map((t) => t.name)).size).toBe(6);
  });

  it('names a tune by its source, and nothing else', () => {
    expect(jukeboxTuneOf('tune:chip')?.name).toBe('Pixel Quest');
    expect(jukeboxTuneOf('tune:')).toBeNull();
    expect(jukeboxTuneOf('tune:constructor')).toBeNull();
    expect(jukeboxTuneOf('https://example.com/a.mp3')).toBeNull();
    expect(jukeboxTuneOf(undefined)).toBeNull();
  });

  it('plays the first tune when a jukebox has no source, and its own source otherwise', () => {
    expect(DEFAULT_JUKEBOX_SOURCE).toBe(jukeboxTuneSource('lofi'));
    expect(jukeboxPlays(undefined)).toBe(DEFAULT_JUKEBOX_SOURCE);
    expect(jukeboxPlays('')).toBe(DEFAULT_JUKEBOX_SOURCE);
    expect(jukeboxPlays('tune:bossa')).toBe('tune:bossa');
    expect(jukeboxPlays('https://example.com/a.mp3')).toBe('https://example.com/a.mp3');
  });

  it('accepts every tune as a source, and a link as before', () => {
    for (const t of JUKEBOX_TUNES) expect(isJukeboxSource(jukeboxTuneSource(t.id))).toBe(true);
    expect(isJukeboxSource('https://example.com/a.mp3')).toBe(true);
    expect(isJukeboxSource('tune:nope')).toBe(false);
  });
});
