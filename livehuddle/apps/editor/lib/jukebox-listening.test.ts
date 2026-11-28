// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
const tunes = vi.hoisted(() => ({
  ctx: { state: 'suspended', resume: vi.fn(() => Promise.resolve()) } as {
    state: string;
    resume: () => Promise<void>;
  } | null,
  start: vi.fn((_ctx: unknown, _id: string, _volume: number) => true),
  stop: vi.fn(),
}));
vi.mock('@/lib/sounds/audio', () => ({ audio: () => tunes.ctx }));
vi.mock('./jukebox-tunes/tune-player', () => ({ startTune: tunes.start, stopTune: tunes.stop }));

import {
  JUKEBOX_VOLUME,
  loadTunePlayer,
  playJukebox,
  resetJukebox,
  setJukeboxArea,
  setJukeboxListening,
  toggleJukeboxListening,
} from './jukebox-listening';

// docs/specs/009-elements/social-pieces.md "Jukebox": off until you press Play, low volume, never before a gesture.
class FakeAudio {
  static made: FakeAudio[] = [];
  src = '';
  paused = true;
  loop = false;
  volume = 1;
  preload = '';
  onerror: (() => void) | null = null;
  play = vi.fn(() => {
    this.paused = false;
    return Promise.resolve();
  });
  pause = vi.fn(() => {
    this.paused = true;
  });
  constructor() {
    FakeAudio.made.push(this);
  }
}

beforeEach(() => {
  resetJukebox();
  tunes.ctx = { state: 'suspended', resume: vi.fn(() => Promise.resolve()) };
  tunes.start.mockClear();
  tunes.stop.mockClear();
  FakeAudio.made = [];
  localStorage.clear();
  vi.stubGlobal('Audio', FakeAudio);
});

describe('the jukebox on this device', () => {
  it('plays nothing until you press Play, even standing in its area', () => {
    setJukeboxArea('jb', 'https://example.com/a.mp3');
    expect(FakeAudio.made[0]?.play ?? vi.fn()).not.toHaveBeenCalled();
  });

  it('plays the area’s source low once you press Play, and stops when you mute or walk out', () => {
    setJukeboxArea('jb', 'https://example.com/a.mp3');
    toggleJukeboxListening();
    const audio = FakeAudio.made[0]!;
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(audio.src).toBe('https://example.com/a.mp3');
    expect(audio.volume).toBe(JUKEBOX_VOLUME);
    expect(audio.loop).toBe(true);
    expect(localStorage.getItem('livehuddle.jukebox')).toBe('on');
    toggleJukeboxListening();
    expect(audio.pause).toHaveBeenCalled();
    expect(localStorage.getItem('livehuddle.jukebox')).toBe('muted');
    setJukeboxListening('on');
    setJukeboxArea(null, null);
    expect(audio.paused).toBe(true);
  });

  it('keeps one audio element for every jukebox', () => {
    setJukeboxListening('on');
    setJukeboxArea('a', 'https://example.com/a.mp3');
    setJukeboxArea('b', 'https://example.com/b.mp3');
    expect(FakeAudio.made).toHaveLength(1);
    expect(FakeAudio.made[0]!.src).toBe('https://example.com/b.mp3');
  });

  it('stops trying a source that failed', () => {
    setJukeboxListening('on');
    setJukeboxArea('a', 'https://example.com/bad.mp3');
    const audio = FakeAudio.made[0]!;
    audio.onerror?.();
    audio.play.mockClear();
    playJukebox('a', 'https://example.com/bad.mp3');
    expect(audio.play).not.toHaveBeenCalled();
  });

  it('plays a built-in tune through the tunes player, the context woken inside the press', async () => {
    setJukeboxArea('jb', 'tune:jazz');
    toggleJukeboxListening();
    expect(tunes.ctx!.resume).toHaveBeenCalled();
    await loadTunePlayer();
    await Promise.resolve();
    expect(tunes.start).toHaveBeenCalledWith(tunes.ctx, 'jazz', JUKEBOX_VOLUME);
    // No audio element is made for a tune.
    expect(FakeAudio.made).toHaveLength(0);
  });

  it('stops the tune on mute and on walking out, and a tune swaps with a link', async () => {
    await loadTunePlayer();
    setJukeboxListening('on');
    setJukeboxArea('jb', 'tune:lofi');
    expect(tunes.start).toHaveBeenLastCalledWith(tunes.ctx, 'lofi', JUKEBOX_VOLUME);
    toggleJukeboxListening();
    expect(tunes.stop).toHaveBeenCalled();
    setJukeboxListening('on');
    tunes.stop.mockClear();
    setJukeboxArea('other', 'https://example.com/a.mp3');
    expect(tunes.stop).toHaveBeenCalled();
    expect(FakeAudio.made[0]!.play).toHaveBeenCalled();
    setJukeboxArea('jb', 'tune:lofi');
    expect(FakeAudio.made[0]!.paused).toBe(true);
    tunes.stop.mockClear();
    setJukeboxArea(null, null);
    expect(tunes.stop).toHaveBeenCalled();
  });

  it('plays nothing when a muted or walked-out tune finishes loading', async () => {
    setJukeboxListening('on');
    setJukeboxArea('jb', 'tune:chip');
    setJukeboxArea(null, null);
    await loadTunePlayer();
    await Promise.resolve();
    expect(tunes.start).not.toHaveBeenCalledWith(tunes.ctx, 'chip', JUKEBOX_VOLUME);
  });

  it("says Can't Play for a tune where there is no Web Audio", () => {
    tunes.ctx = null;
    setJukeboxListening('on');
    setJukeboxArea('jb', 'tune:bossa');
    expect(tunes.start).not.toHaveBeenCalled();
    tunes.ctx = { state: 'running', resume: vi.fn(() => Promise.resolve()) };
    // The failed tune is not retried in a loop.
    playJukebox('jb', 'tune:bossa');
    expect(tunes.start).not.toHaveBeenCalled();
  });
});
