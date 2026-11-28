// The Jukebox on this device (docs/specs/009-elements/social-pieces.md "Jukebox"): whether you listen ('off' until
// you press Play once, then 'on' or 'muted', remembered here), which jukebox's area you stand in, and the one audio
// element every jukebox plays through. Module stores read through useSyncExternalStore, so only the jukeboxes and the
// avatar palette's Jukebox Music switch re-render when they change. Nothing here is shared with anyone: what you hear is yours.

import { useSyncExternalStore } from 'react';
import { jukeboxTuneOf, type JukeboxTuneId } from '@livehuddle/document';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';
import { audio as soundContext } from '@/lib/sounds/audio';

type TunePlayer = typeof import('./jukebox-tunes/tune-player');

export type JukeboxListening = 'off' | 'on' | 'muted';

const STORAGE_KEY = 'livehuddle.jukebox';
/** How loud a jukebox plays: low, under any call. */
export const JUKEBOX_VOLUME = 0.2;

function readStored(): JukeboxListening {
  try {
    const v = globalThis.localStorage?.getItem(STORAGE_KEY);
    return v === 'on' || v === 'muted' ? v : 'off';
  } catch {
    return 'off';
  }
}

let listening: JukeboxListening | null = null;
let playingId: string | null = null;
let failedSource: string | null = null;
const listeners = createListeners();

function current(): JukeboxListening {
  if (listening === null) listening = readStored();
  return listening;
}

export function setJukeboxListening(next: JukeboxListening): void {
  listening = next;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, next);
  } catch {
    // A private window: the choice lasts this visit.
  }
  listeners.notify();
  // Applied at once, inside the press that changed it: the gesture a browser asks for before a page makes sound.
  applyArea();
}

/** The face's button and the avatar palette's switch: Play the first time, then Mute and Unmute. */
export function toggleJukeboxListening(): void {
  setJukeboxListening(current() === 'on' ? 'muted' : 'on');
}

export function useJukeboxListening(): JukeboxListening {
  return useSyncExternalStore(listeners.subscribe, current, () => 'off');
}

/** Which jukebox is playing for you right now, or null. */
export function useJukeboxPlaying(id: string): boolean {
  return useSyncExternalStore(
    listeners.subscribe,
    () => playingId === id,
    () => false,
  );
}

/** Whether this source failed to play for you. */
export function useJukeboxFailed(source: string | undefined): boolean {
  return useSyncExternalStore(
    listeners.subscribe,
    () => !!source && failedSource === source,
    () => false,
  );
}

let audio: HTMLAudioElement | null = null;
// The jukebox whose area your character stands in, and what it plays (useSocialPieces keeps it).
let area: { id: string; source: string } | null = null;

function applyArea(): void {
  playJukebox(area?.id ?? null, area?.source ?? null);
}

/** Where you stand: the jukebox whose area holds you and its source, or nulls. Plays or stops when it changes. */
export function setJukeboxArea(id: string | null, source: string | null): void {
  const next = id && source ? { id, source } : null;
  if (next?.id === area?.id && next?.source === area?.source) return;
  area = next;
  applyArea();
}

function audioElement(): HTMLAudioElement | null {
  if (audio) return audio;
  if (typeof Audio === 'undefined') return null;
  audio = new Audio();
  audio.loop = true;
  audio.preload = 'none';
  audio.volume = JUKEBOX_VOLUME;
  return audio;
}

function setPlaying(id: string | null): void {
  if (playingId === id) return;
  playingId = id;
  listeners.notify();
}

function fail(source: string): void {
  failedSource = source;
  setPlaying(null);
}

// The built-in tunes' player (jukebox-tunes/tune-player.ts), loaded the first time a tune plays; and the tune wanted
// now, so a load that lands after you muted or walked out plays nothing.
let player: TunePlayer | null = null;
let loadingPlayer: Promise<TunePlayer> | null = null;
let wantedTune: string | null = null;

/** Loads the tunes' player once (its own chunk). */
export function loadTunePlayer(): Promise<TunePlayer> {
  loadingPlayer ??= import('./jukebox-tunes/tune-player').then((m) => (player = m));
  return loadingPlayer;
}

function stopTune(): void {
  wantedTune = null;
  player?.stopTune();
}

// Plays a built-in tune: through the editor's one sound context, woken inside this call (the press a browser asks
// for), the player loaded if it is not yet.
function playTune(id: string, source: string, tune: JukeboxTuneId): void {
  if (audio && !audio.paused) audio.pause();
  const ctx = soundContext();
  if (!ctx) return fail(source);
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  wantedTune = source;
  setPlaying(id);
  const start = (p: TunePlayer) => {
    if (wantedTune !== source || current() !== 'on') return;
    if (!p.startTune(ctx, tune, JUKEBOX_VOLUME)) fail(source);
  };
  if (player) start(player);
  else loadTunePlayer().then(start, () => fail(source));
}

/**
 * Plays `source` for the jukebox `id`, or stops when either is null. Called with the jukebox whose area you stand in
 * and your choice folded in (useSocialPieces), and from a press of Play, which is the gesture a browser asks for
 * before it lets a page make sound. A built-in tune (`tune:<id>`) plays through the tunes' player; a link through
 * the one audio element.
 */
export function playJukebox(id: string | null, source: string | null): void {
  if (!id || !source || current() !== 'on') {
    stopTune();
    if (audio && !audio.paused) audio.pause();
    setPlaying(null);
    return;
  }
  if (failedSource === source) return;
  const tune = jukeboxTuneOf(source);
  if (tune) return playTune(id, source, tune.id as JukeboxTuneId);
  stopTune();
  const el = audioElement();
  if (!el) return;
  if (el.src !== source) el.src = source;
  el.volume = JUKEBOX_VOLUME;
  const started = el.play();
  setPlaying(id);
  // Older browsers answer play() with nothing; Promise.resolve gives every one a promise to watch.
  Promise.resolve(started).catch((err: unknown) => {
    const name = (err as { name?: string } | null)?.name;
    // A pause or a new source cut it short: nothing failed.
    if (name === 'AbortError') return;
    // The browser wants a press first: it plays on the next Play, the address is not at fault.
    if (name === 'NotAllowedError') return setPlaying(null);
    fail(source);
  });
  el.onerror = () => fail(source);
}

/** Forgets everything (tests). */
export function resetJukebox(): void {
  listening = null;
  playingId = null;
  failedSource = null;
  audio = null;
  area = null;
  wantedTune = null;
  player?.stopTune();
  player = null;
  loadingPlayer = null;
  listeners.clear();
}
