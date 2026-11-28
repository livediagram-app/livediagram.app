// The weather (docs/specs/008-canvas/sky-and-weather.md "Weather"): shared and occasional. Time is cut into three hour
// spells of the world's clock (UTC); each Space's weather for a spell comes from its id and the spell alone, so
// everyone in it sees the same sky with nothing sent, as the road's cars (road-traffic.ts). Pure: no three.js, no DOM.

export type WeatherKind = 'clear' | 'clouds' | 'rain' | 'snow';
export type Weather = { kind: WeatherKind; amount: number };

/** How long a spell of weather lasts (D155). */
export const SPELL_MS = 3 * 60 * 60 * 1000;
/** How long weather takes to come and go at a spell's edge. */
export const FADE_MS = 10 * 60 * 1000;
/** The share of spells that rain (or snow in December), and that bring cloud shadows (D155). */
export const RAIN_SHARE = 0.1;
export const CLOUD_SHARE = 0.18;

const CLEAR: Weather = { kind: 'clear', amount: 0 };

/** FNV-1a over a string: 32 bits, the same on every device. */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  // A final mix, so neighbouring spells' numbers differ in their top bits too.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}

/** A spell's weather, at full strength. */
export function spellKind(spaceId: string, spell: number): WeatherKind {
  const u = fnv1a(`${spaceId}:${spell}`) / 2 ** 32;
  if (u < RAIN_SHARE) return new Date(spell * SPELL_MS).getUTCMonth() === 11 ? 'snow' : 'rain';
  if (u < RAIN_SHARE + CLOUD_SHARE) return 'clouds';
  return 'clear';
}

/** The weather in a Space at a moment of the world's clock: nothing at all under reduced motion. */
export function weatherAt(spaceId: string, utcMs: number, reduced: boolean): Weather {
  if (reduced || !spaceId || !Number.isFinite(utcMs)) return CLEAR;
  const spell = Math.floor(utcMs / SPELL_MS);
  const kind = spellKind(spaceId, spell);
  if (kind === 'clear') return CLEAR;
  const into = utcMs - spell * SPELL_MS;
  const left = SPELL_MS - into;
  // Fades only at an edge where the weather changes.
  const inFade = spellKind(spaceId, spell - 1) === kind ? 1 : Math.min(1, into / FADE_MS);
  const outFade = spellKind(spaceId, spell + 1) === kind ? 1 : Math.min(1, left / FADE_MS);
  return { kind, amount: Math.max(0, Math.min(inFade, outFade)) };
}
