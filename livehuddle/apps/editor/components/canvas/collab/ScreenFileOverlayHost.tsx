'use client';

// The file overlay as the Screen opens it (docs/specs/009-elements/screen-and-room-sign.md "Opened large"): the
// editor's role and its patch read here, only while it is open, so a Screen on the wall never re-renders with the
// editor. Show This Tab on the Screen is an Editor's, through the same patch as Show on the Screen (setScreenSourceOf).
import { isAppBoardShape, type ScreenFile } from '@livehuddle/document';
import { useOptionalEditorContext } from '@/app/document/[id]/EditorContext';
import { ScreenFileOverlay } from './ScreenFileOverlay';
import { appBoardWords } from './app-board-words';

export function ScreenFileOverlayHost({
  elementId,
  file,
  onClose,
}: {
  elementId: string;
  file: ScreenFile;
  onClose: () => void;
}) {
  const editor = useOptionalEditorContext();
  // An app board's overlay (app-boards.md, team-pieces.md "Plan Board"): its own words and its own patch, which keeps
  // no names.
  const target = editor?.activeTab?.elements.find((el) => el.id === elementId);
  const board = target?.type === 'shape' && isAppBoardShape(target.shape) ? target.shape : null;
  const setSource =
    editor?.can.level === 'edit'
      ? board
        ? (id: string, source: Parameters<typeof editor.setScreenSourceOf>[1]) =>
            editor.setAppBoardSourceOf(id, source, board)
        : editor.setScreenSourceOf
      : undefined;
  return (
    <ScreenFileOverlay
      file={file}
      copy={board ? appBoardWords(board) : undefined}
      canShowTab={!!setSource}
      onShowTab={(liveTab) =>
        setSource?.(elementId, {
          kind: 'file',
          liveItem: file.liveItem,
          liveName: file.liveName,
          liveTab,
        })
      }
      onClose={onClose}
    />
  );
}
