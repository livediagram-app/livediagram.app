// The app boards' words (docs/specs/009-elements/app-boards.md; team-pieces.md "Plan Board"), one set per board, in one
// place so the face, the overlay, the menu, the dialog and their tests say the same. None of them ever names the file:
// a board keeps no name, so a viewer who can't open it is told nothing of it.
import { APP_BOARD_APP, type AppBoardKind } from '@livehuddle/document';
import { screenWords } from './screen-words';

/** Each board's name, its file's word (one and Title Case) and its tabs' word (app-boards.md "The boards"). */
const BOARD: Readonly<Record<AppBoardKind, { name: string; file: string; tab: string }>> = {
  'diagram-board': { name: 'Diagram Board', file: 'canvas', tab: 'Tab' },
  'plan-board': { name: 'Plan Board', file: 'plan', tab: 'Board' },
  'docs-board': { name: 'Docs Board', file: 'document', tab: 'Tab' },
  'design-board': { name: 'Design Board', file: 'design', tab: 'Page' },
  'knowledge-board': { name: 'Knowledge Board', file: 'knowledgebase', tab: 'Page' },
};

const title = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** The words a board says, its own app's, never its file's name. */
export function appBoardWords(kind: AppBoardKind) {
  const { name, file, tab } = BOARD[kind];
  const app = APP_BOARD_APP[kind];
  const File = title(file);
  return {
    ...screenWords,
    app,
    fileWord: file,
    // Show on the <Board>.
    dialogTitle: `Show on the ${name}`,
    dialogSubtitle: `A ${file} from ${app}, live on the wall for everyone who can open it.`,
    // New <File> (app-boards.md "Choosing what it shows").
    newFile: `New ${File}`,
    newFileLine: `Opens ${app} in a new tab, in this Space's own place. Back here, choose it from Recent.`,
    // The face.
    heading: name,
    locked: `Locked ${File}`,
    lockedLine: `You don't have access to this ${file}.`,
    // The idle face's name for a screen reader: no file chosen.
    nothingYet: `No ${file} chosen`,
    // An Editor's press on the idle face, and its hover line (app-boards.md "The face").
    pressChoose: `Choose a ${File} for the ${name}`,
    pressChooseLine: `Make a new ${file} or attach one you have`,
    // The reader's line under its title, opened with no file chosen.
    readerLine: `A ${file} from ${app}, live on the wall once an Editor chooses one.`,
    gone: 'No Longer There',
    // The menu.
    firstBoard: `First ${tab}`,
    chosenBoard: `A Chosen ${tab}`,
    planChosen: `A ${file} from ${app}`,
    menuLine: `Shows live to each person with their own access to the ${file}. Anyone else sees a locked board.`,
    // The overlay (screenWords' keys, the file unnamed).
    untitled: `this ${file}`,
    showThisTab: `Show This ${tab} on the ${name}`,
    shownTab: `On the ${name}`,
    overlayTitle: (_name: string) => name,
    opening: (_name: string) => `Opening the ${file}`,
    noAccessTitle: (_name: string) => `You don't have access to this ${file}.`,
    goneTitle: `This ${file} is no longer there.`,
    failedTitle: (_name: string) => `The ${file} could not be shown just now.`,
    // Telemetry: opening it large (app-boards.md "Telemetry").
    openEvent: `${name.replace(/ /g, '')}Open`,
  };
}

export type AppBoardWords = ReturnType<typeof appBoardWords>;

/** The Plan Board's words (team-pieces.md "Plan Board"). */
export const planBoardWords = appBoardWords('plan-board');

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
