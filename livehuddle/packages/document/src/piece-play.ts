// The gathering pieces' shared state and the acts that change it (docs/specs/009-elements/gathering-pieces.md "The
// wire"; blueprint "Stored state", "Acts"): what a Chess Table, Balloons, a Karaoke Mic and a Team Garden store
// (`ShapeElement.piecePlay`), the `piece-play` delta's one act, and the pure function every screen and the room's
// ledger apply it with. An act that does not apply returns the same state, so concurrent acts settle in the room's
// order and every screen lands on the same element. A LEAF module: imports only other leaves.

import type { GatheringKind } from './gathering-kinds';
import {
  BOARD_NAME_MAX,
  IDLE_BOARD_GAME,
  isBoardGame,
  withBoardMove,
  withBoardResign,
  withNewBoard,
  type BoardGame,
  type BoardRules,
  type BoardSide,
} from './board-game';
import {
  KARAOKE_LINE_MAX,
  KARAOKE_LINES_MAX,
  KARAOKE_SONGS,
  KARAOKE_TITLE_MAX,
  type KaraokeSong,
} from './karaoke-songs';
import {
  GARDEN_MINUTES_MAX,
  GARDEN_VISIT_MINUTES,
  WATER_BONUS_MINUTES,
  wateredRecently,
} from './team-garden';

export type BoardPlay = { piece: 'board'; game: BoardGame };
export type BalloonsPlay = {
  piece: 'balloons';
  /** How many bursts there have been: a screen plays one when it rises. */
  seq: number;
  /** The last burst's time, on its sender's clock. */
  at: number;
  message?: string;
  /** The last few bursts' ids, so a replayed burst lands once. */
  ids: string[];
};
export type KaraokePlay = {
  piece: 'karaoke';
  song: KaraokeSong | null;
  startedAt: number;
  /** The singer's signing key. */
  by: string;
};
export type GardenPlay = {
  piece: 'garden';
  minutes: number;
  lastVisit: number;
  lastWater: number;
  /** The last few visits' and waterings' ids, so a replayed one lands once. */
  ids: string[];
};
export type PiecePlay = BoardPlay | BalloonsPlay | KaraokePlay | GardenPlay;

export type PlayAct =
  | {
      do: 'board-move';
      game: string;
      ply: number;
      move: string;
      by: string;
      name: string;
      at: number;
    }
  | { do: 'board-resign'; game: string; side: BoardSide; by: string; at: number }
  | { do: 'board-new'; game: string; rules: BoardRules; by: string; at: number }
  | { do: 'celebrate'; id: string; at: number }
  | { do: 'celebrate-message'; message: string }
  | { do: 'karaoke-sing'; song: KaraokeSong; startedAt: number; by: string }
  | { do: 'karaoke-stop' }
  | { do: 'garden-visit'; id: string; minutes: number; at: number }
  | { do: 'garden-water'; id: string; at: number };

export const BALLOON_MESSAGE_MAX = 60;
/** The least time between two bursts. */
export const BURST_GAP_MS = 10_000;
const BURST_IDS = 8;
const GARDEN_IDS = 16;
const ID_MAX = 64;
const KEY_MAX = 200;

/** The piece each kind's state is for. */
const PIECE_OF: Record<GatheringKind, PiecePlay['piece']> = {
  'chess-table': 'board',
  balloons: 'balloons',
  'karaoke-mic': 'karaoke',
  'garden-bed': 'garden',
};

/** A kind's state before anything has happened to it. */
export function idlePlay(kind: GatheringKind): PiecePlay {
  switch (PIECE_OF[kind]) {
    case 'board':
      return { piece: 'board', game: IDLE_BOARD_GAME };
    case 'balloons':
      return { piece: 'balloons', seq: 0, at: 0, ids: [] };
    case 'karaoke':
      return { piece: 'karaoke', song: null, startedAt: 0, by: '' };
    case 'garden':
      return { piece: 'garden', minutes: 0, lastVisit: 0, lastWater: 0, ids: [] };
  }
}

const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isIds = (v: unknown, max: number) =>
  Array.isArray(v) && v.length <= max && v.every((x) => isStr(x, ID_MAX));

export function isKaraokeSong(v: unknown): v is KaraokeSong {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  return (
    isStr(s.title, KARAOKE_TITLE_MAX) &&
    Array.isArray(s.lines) &&
    s.lines.length > 0 &&
    s.lines.length <= KARAOKE_LINES_MAX &&
    s.lines.every((l) => isStr(l, KARAOKE_LINE_MAX) && l.trim() !== '')
  );
}

/** A stored state, checked against the kind it sits on. */
export function isPiecePlay(v: unknown, kind: string): v is PiecePlay {
  if (!v || typeof v !== 'object') return false;
  const p = v as Record<string, unknown>;
  if (PIECE_OF[kind as GatheringKind] !== p.piece) return false;
  switch (p.piece) {
    case 'board':
      return isBoardGame(p.game);
    case 'balloons':
      return (
        Number.isInteger(p.seq) &&
        (p.seq as number) >= 0 &&
        isTime(p.at) &&
        (p.message === undefined || isStr(p.message, BALLOON_MESSAGE_MAX)) &&
        isIds(p.ids, BURST_IDS)
      );
    case 'karaoke':
      return (
        (p.song === null || isKaraokeSong(p.song)) && isTime(p.startedAt) && isStr(p.by, KEY_MAX)
      );
    case 'garden':
      return (
        isTime(p.minutes) &&
        p.minutes <= GARDEN_MINUTES_MAX &&
        isTime(p.lastVisit) &&
        isTime(p.lastWater) &&
        isIds(p.ids, GARDEN_IDS)
      );
    default:
      return false;
  }
}

/** A piece's state as stored, or its idle state. */
export function piecePlayOf(
  el: { shape?: string; piecePlay?: unknown },
  kind: GatheringKind,
): PiecePlay {
  return isPiecePlay(el.piecePlay, kind) ? el.piecePlay : idlePlay(kind);
}

/** An act as it arrives, checked field by field (a delta skips the element validator). */
export function isPlayAct(v: unknown): v is PlayAct {
  if (!v || typeof v !== 'object') return false;
  const a = v as Record<string, unknown>;
  const id = isStr(a.id, ID_MAX) && a.id !== '';
  const by = isStr(a.by, KEY_MAX) && a.by !== '';
  switch (a.do) {
    case 'board-move':
      return (
        isStr(a.game, ID_MAX) &&
        Number.isInteger(a.ply) &&
        isStr(a.move, 26) &&
        by &&
        isStr(a.name, BOARD_NAME_MAX * 4) &&
        isTime(a.at)
      );
    case 'board-resign':
      return (
        isStr(a.game, ID_MAX) && (a.side === 'white' || a.side === 'black') && by && isTime(a.at)
      );
    case 'board-new':
      return (
        isStr(a.game, ID_MAX) &&
        a.game !== '' &&
        (a.rules === 'chess' || a.rules === 'draughts') &&
        by &&
        isTime(a.at)
      );
    case 'celebrate':
      return id && isTime(a.at);
    case 'celebrate-message':
      return isStr(a.message, BALLOON_MESSAGE_MAX * 4);
    case 'karaoke-sing':
      return isKaraokeSong(a.song) && isTime(a.startedAt) && by;
    case 'karaoke-stop':
      return true;
    case 'garden-visit':
      return id && typeof a.minutes === 'number' && Number.isFinite(a.minutes) && isTime(a.at);
    case 'garden-water':
      return id && isTime(a.at);
    default:
      return false;
  }
}

/** The signing key an act names, which the room checks against a Participant's own (null: it names nobody). */
export function playActSigner(act: PlayAct): string | null {
  return act.do === 'board-move' ||
    act.do === 'board-resign' ||
    act.do === 'board-new' ||
    act.do === 'karaoke-sing'
    ? act.by
    : null;
}

/** Whether only an Editor may send an act (the balloons' message). */
export const playActIsEditors = (act: PlayAct): boolean => act.do === 'celebrate-message';

/** A key naming what an act sets, so the ledger keeps the latest of each (blueprint "The room and the ledger"). */
export function playActKey(act: PlayAct): string {
  switch (act.do) {
    case 'board-move':
      // Two moves racing for one ply both stay, so a replay in the room's order lands the one that won.
      return `move:${act.game}:${act.ply}:${act.move}:${act.by}`;
    case 'board-resign':
      return `resign:${act.game}:${act.side}`;
    case 'board-new':
      return `new:${act.game}`;
    case 'celebrate':
    case 'garden-visit':
    case 'garden-water':
      return `${act.do}:${act.id}`;
    case 'celebrate-message':
      return 'message';
    case 'karaoke-sing':
    case 'karaoke-stop':
      return 'karaoke';
  }
}

const pushId = (ids: readonly string[], id: string, max: number): string[] =>
  [...ids, id].slice(-max);

/** A picked song is the catalogue's own words; a pasted one is cut to the bounds. */
function cleanSong(song: KaraokeSong): KaraokeSong {
  const known = KARAOKE_SONGS.find((s) => s.title === song.title);
  if (
    known &&
    known.lines.length === song.lines.length &&
    known.lines.every((l, i) => l === song.lines[i])
  )
    return known;
  return {
    title: song.title.trim().slice(0, KARAOKE_TITLE_MAX) || 'My Song',
    lines: song.lines
      .map((l) => l.trim().slice(0, KARAOKE_LINE_MAX))
      .filter((l) => l !== '')
      .slice(0, KARAOKE_LINES_MAX),
  };
}

/** The state after `act`, or `play` itself when it does not apply. */
export function applyPlayAct(play: PiecePlay, act: PlayAct): PiecePlay {
  switch (play.piece) {
    case 'board': {
      const game =
        act.do === 'board-move'
          ? withBoardMove(play.game, act)
          : act.do === 'board-resign'
            ? withBoardResign(play.game, act)
            : act.do === 'board-new'
              ? withNewBoard(play.game, act)
              : null;
      return game ? { piece: 'board', game } : play;
    }
    case 'balloons': {
      if (act.do === 'celebrate') {
        if (play.ids.includes(act.id)) return play;
        if (play.seq > 0 && act.at - play.at < BURST_GAP_MS) return play;
        return { ...play, seq: play.seq + 1, at: act.at, ids: pushId(play.ids, act.id, BURST_IDS) };
      }
      if (act.do === 'celebrate-message') {
        const message = act.message.trim().slice(0, BALLOON_MESSAGE_MAX);
        if ((play.message ?? '') === message) return play;
        const { message: _drop, ...rest } = play;
        return message ? { ...rest, message } : rest;
      }
      return play;
    }
    case 'karaoke': {
      if (act.do === 'karaoke-sing') {
        const song = cleanSong(act.song);
        if (song.lines.length === 0) return play;
        return { piece: 'karaoke', song, startedAt: act.startedAt, by: act.by };
      }
      if (act.do === 'karaoke-stop') return play.song ? { ...play, song: null } : play;
      return play;
    }
    case 'garden': {
      if (act.do !== 'garden-visit' && act.do !== 'garden-water') return play;
      if (play.ids.includes(act.id)) return play;
      if (act.do === 'garden-water' && wateredRecently(play.lastWater, act.at)) return play;
      const add =
        act.do === 'garden-water'
          ? WATER_BONUS_MINUTES
          : Math.max(1, Math.min(GARDEN_VISIT_MINUTES, Math.round(act.minutes)));
      return {
        piece: 'garden',
        minutes: Math.min(GARDEN_MINUTES_MAX, play.minutes + add),
        lastVisit: Math.max(play.lastVisit, act.at),
        lastWater: act.do === 'garden-water' ? act.at : play.lastWater,
        ids: pushId(play.ids, act.id, GARDEN_IDS),
      };
    }
  }
}
