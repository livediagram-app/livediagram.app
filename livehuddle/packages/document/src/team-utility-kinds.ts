// The team utility pieces' kinds (docs/specs/009-elements/team-pieces.md "Focus Light", "Plan Board"; app-boards.md):
// a desk's status light and the app boards, one wall board per app showing one of its files live. One list, read by
// every kind list that takes them (office.ts, shape-kinds.ts, the drawing and model tables), so adding a board touched
// each shared list once. A LEAF module: no imports.

/** The app boards' kinds (app-boards.md "The boards"), in the palette's order. */
export type AppBoardKind =
  'diagram-board' | 'plan-board' | 'docs-board' | 'design-board' | 'knowledge-board';

export const APP_BOARD_KINDS: readonly AppBoardKind[] = [
  'diagram-board',
  'plan-board',
  'docs-board',
  'design-board',
  'knowledge-board',
];

/** The app each board shows a file of: the kind is the app (app-boards.md "One kind per app"). */
export type AppBoardApp =
  'livediagram' | 'liveplanner' | 'livedocuments' | 'livedesign' | 'liveknowledge';

export const APP_BOARD_APP: Readonly<Record<AppBoardKind, AppBoardApp>> = {
  'diagram-board': 'livediagram',
  'plan-board': 'liveplanner',
  'docs-board': 'livedocuments',
  'design-board': 'livedesign',
  'knowledge-board': 'liveknowledge',
};

export function isAppBoardShape(kind: unknown): kind is AppBoardKind {
  return typeof kind === 'string' && Object.hasOwn(APP_BOARD_APP, kind);
}

export type TeamUtilityKind = 'focus-light' | AppBoardKind;

export const TEAM_UTILITY_KINDS: readonly TeamUtilityKind[] = ['focus-light', ...APP_BOARD_KINDS];

export function isTeamUtilityShape(kind: string): kind is TeamUtilityKind {
  return kind === 'focus-light' || isAppBoardShape(kind);
}

/** An app board's design box, the Medium (app-boards.md "Sizes"). */
export const APP_BOARD_SIZE = { width: 320, height: 200 } as const;

/** Each piece's design box, the size a new one is placed at (team-pieces.md "How each one walks"). */
export const TEAM_UTILITY_SIZE: Readonly<
  Record<TeamUtilityKind, { width: number; height: number }>
> = {
  'focus-light': { width: 28, height: 36 },
  'diagram-board': APP_BOARD_SIZE,
  'plan-board': APP_BOARD_SIZE,
  'docs-board': APP_BOARD_SIZE,
  'design-board': APP_BOARD_SIZE,
  'knowledge-board': APP_BOARD_SIZE,
};

/** An app board's sizes (app-boards.md "Sizes"), the first the one an absent `variant` draws: the Medium. */
export const APP_BOARD_VARIANTS = ['medium', 'small', 'large', 'wall'] as const;

/** Each size's box where it is not the Medium's, 16 by 10. */
export const APP_BOARD_VARIANT_SIZES: Readonly<Record<string, { width: number; height: number }>> =
  {
    small: { width: 192, height: 120 },
    large: { width: 480, height: 300 },
    wall: { width: 640, height: 400 },
  };

/** The smallest a board is resized to, and the largest (app-boards.md "Sizes"). */
export const APP_BOARD_MIN = { width: 160, height: 100 } as const;
export const APP_BOARD_MAX = { width: 1280, height: 800 } as const;
