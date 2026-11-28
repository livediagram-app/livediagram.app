'use client';

// The Balloons' message (docs/specs/009-elements/gathering-pieces.md "Balloons"), an Editor's alone, loaded with lazy()
// from the balloons' face: what they celebrate, up to sixty characters, sent as one `celebrate-message` act. Empty
// reads Celebrate!.

import { useId, useState } from 'react';
import { BALLOON_MESSAGE_MAX, piecePlayOf, type ShapeElement } from '@livehuddle/document';
import { Button } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { DialogFooter } from '@liveworkspace/workbench/components/dialogs/DialogFooter';
import { useOptionalEditorContext } from '@/app/document/[id]/EditorContext';
import { track } from '@/lib/telemetry';
import { balloonsHeroArt } from './gathering-hero-art';

export default function BalloonsMessageDialog({
  element,
  onClose,
}: {
  element: ShapeElement;
  onClose: () => void;
}) {
  const titleId = useId();
  const editor = useOptionalEditorContext();
  const play = piecePlayOf(element, 'balloons');
  const [message, setMessage] = useState(play.piece === 'balloons' ? (play.message ?? '') : '');
  const isEditor = editor?.can.level === 'edit';

  const save = () => {
    if (!editor || !isEditor) return;
    editor.applyElementDelta(element.id, {
      kind: 'piece-play',
      act: { do: 'celebrate-message', message: message.trim().slice(0, BALLOON_MESSAGE_MAX) },
    });
    track('Element', 'Changed', 'Balloons');
    onClose();
  };

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md">
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        data-balloons-dialog={element.id}
      >
        <HeroDialogHeader
          art={balloonsHeroArt}
          titleId={titleId}
          title="Balloons"
          subtitle="What they celebrate, shown over them when they burst."
          onClose={onClose}
        />
        <div className="px-6 py-5">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Message
            </span>
            <input
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus-visible:outline-2 focus-visible:outline-brand-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              value={message}
              maxLength={BALLOON_MESSAGE_MAX}
              placeholder="Celebrate!"
              onChange={(e) => setMessage(e.target.value)}
              autoFocus
            />
          </label>
        </div>
        <DialogFooter>
          <Button variant="secondary" size="sm" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" type="submit" disabled={!isEditor}>
            Save
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
