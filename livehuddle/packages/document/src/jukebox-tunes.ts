// The Jukebox's built-in tunes (docs/specs/009-elements/social-pieces.md "Jukebox"): six original loops made in code,
// named here so the document can check a `tune:<id>` source and the menu can list them. Their notes and the
// synthesiser that plays them live in the editor (apps/editor/lib/jukebox-tunes), loaded only when one plays.

export type JukeboxTune = { id: string; name: string };

/** The tunes, in the menu's order; the first plays when a jukebox has no source. */
export const JUKEBOX_TUNES = [
  { id: 'lofi', name: 'Lo-fi Lounge' },
  { id: 'jazz', name: 'Blue Room' },
  { id: 'chip', name: 'Pixel Quest' },
  { id: 'ambient', name: 'Drift' },
  { id: 'bossa', name: 'Copacabana Coffee' },
  { id: 'synthpop', name: 'Neon Drive' },
] as const satisfies readonly JukeboxTune[];

export type JukeboxTuneId = (typeof JUKEBOX_TUNES)[number]['id'];

export const JUKEBOX_TUNE_PREFIX = 'tune:';

/** The source that plays tune `id`. */
export const jukeboxTuneSource = (id: JukeboxTuneId): string => `${JUKEBOX_TUNE_PREFIX}${id}`;

/** The source a jukebox with none set plays: the first tune. */
export const DEFAULT_JUKEBOX_SOURCE = jukeboxTuneSource(JUKEBOX_TUNES[0].id);

/** The built-in tune a source names, or null for a link or anything else. */
export function jukeboxTuneOf(source: unknown): JukeboxTune | null {
  if (typeof source !== 'string' || !source.startsWith(JUKEBOX_TUNE_PREFIX)) return null;
  const id = source.slice(JUKEBOX_TUNE_PREFIX.length);
  return JUKEBOX_TUNES.find((t) => t.id === id) ?? null;
}

/** What a jukebox plays: its source, or the first tune when it has none. */
export function jukeboxPlays(source: string | undefined): string {
  return source || DEFAULT_JUKEBOX_SOURCE;
}
