// The Plan Board's words (docs/specs/009-elements/team-pieces.md "Plan Board"), in one place so the face, the
// overlay, the menu, the dialog and their tests say the same. None of them ever names the plan: the board keeps no
// name, so a viewer who can't open it is told nothing of it.
import { screenWords } from './screen-words';

export const planBoardWords = {
  ...screenWords,
  // Show on the Plan Board.
  dialogTitle: 'Show on the Plan Board',
  dialogSubtitle: 'A plan from liveplanner, live on the wall for everyone who can open it.',
  // The face.
  heading: 'Plan Board',
  locked: 'Locked Plan',
  lockedLine: "You don't have access to this plan.",
  noPlanYet: 'No Plan Yet',
  // The reader's line under its title, opened with no plan chosen.
  readerLine: 'A plan from liveplanner, live on the wall once an Editor chooses one.',
  gone: 'No Longer There',
  // The menu.
  firstBoard: 'First Board',
  chosenBoard: 'A Chosen Board',
  planChosen: 'A plan from liveplanner',
  menuLine:
    'Shows live to each person with their own access to the plan. Anyone else sees a locked board.',
  // The overlay (screenWords' keys, the plan unnamed).
  untitled: 'this plan',
  showThisTab: 'Show This Board on the Plan Board',
  shownTab: 'On the Plan Board',
  overlayTitle: (_name: string) => 'Plan Board',
  opening: (_name: string) => 'Opening the plan',
  noAccessTitle: (_name: string) => "You don't have access to this plan.",
  goneTitle: 'This plan is no longer there.',
  failedTitle: (_name: string) => 'The plan could not be shown just now.',
};

type Words<T> = { [K in keyof T]: T[K] extends string ? string : T[K] };

export type OverlayWords = Pick<
  Words<typeof screenWords>,
  | 'untitled'
  | 'showThisTab'
  | 'shownTab'
  | 'open'
  | 'overlayTitle'
  | 'opening'
  | 'noAccessTitle'
  | 'noAccessLine'
  | 'goneTitle'
  | 'goneLine'
  | 'failedTitle'
  | 'tryAgain'
>;
