'use client';

// The Karaoke Mic's Sing modal (docs/specs/009-elements/gathering-pieces.md "Karaoke Mic"), loaded with lazy() from the
// mic's face: pick one of the public domain songs or paste your own lyrics, then Start. The song goes as one
// `karaoke-sing` act signed with your key (the room checks it for a Participant); the lyrics then show on the nearest
// Screen for everyone while you hold the mic.

import { useId, useState } from 'react';
import {
  KARAOKE_LINE_MAX,
  KARAOKE_LINES_MAX,
  KARAOKE_SONGS,
  KARAOKE_TITLE_MAX,
  karaokeLines,
  type ShapeElement,
} from '@livehuddle/document';
import { Button } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { DialogFooter } from '@liveworkspace/workbench/components/dialogs/DialogFooter';
import { useOptionalEditorContext } from '@/app/document/[id]/EditorContext';
import { track } from '@/lib/telemetry';
import { signingKeyOf } from '../collab/useNoteSigner';
import { karaokeHeroArt } from './gathering-hero-art';

const OWN = 'own';
const FIELD =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus-visible:outline-2 focus-visible:outline-brand-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100';

export default function KaraokeDialog({
  element,
  onClose,
}: {
  element: ShapeElement;
  onClose: () => void;
}) {
  const titleId = useId();
  const editor = useOptionalEditorContext();
  const level = editor?.can.level ?? 'view';
  const key = level === 'edit' || level === 'participate' ? signingKeyOf(editor) : null;
  const [choice, setChoice] = useState<string>(KARAOKE_SONGS[0]!.title);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const own = choice === OWN;
  const ownLines = karaokeLines(text);
  const ready = !!key && (!own || ownLines.length > 0);

  const start = () => {
    if (!editor || !key || !ready) return;
    const song = own
      ? { title: title.trim().slice(0, KARAOKE_TITLE_MAX) || 'My Song', lines: ownLines }
      : KARAOKE_SONGS.find((s) => s.title === choice)!;
    editor.applyElementDelta(element.id, {
      kind: 'piece-play',
      act: { do: 'karaoke-sing', song, startedAt: Date.now(), by: key },
    });
    track('Canvas', 'Used', 'Karaoke');
    onClose();
  };

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md">
      <div onClick={(e) => e.stopPropagation()} data-karaoke-dialog={element.id}>
        <HeroDialogHeader
          art={karaokeHeroArt}
          titleId={titleId}
          title="Sing"
          subtitle="The lyrics show on the nearest Screen while you hold the mic."
          onClose={onClose}
        />
        <div className="flex flex-col gap-3 px-6 py-5">
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              Song
            </legend>
            {[...KARAOKE_SONGS.map((s) => s.title), OWN].map((t) => (
              <label
                key={t}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <input
                  type="radio"
                  name={`${titleId}-song`}
                  value={t}
                  checked={choice === t}
                  onChange={() => setChoice(t)}
                  className="cursor-pointer accent-brand-600"
                />
                {t === OWN ? 'Your own lyrics' : t}
              </label>
            ))}
          </fieldset>
          {own ? (
            <>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Title
                </span>
                <input
                  className={FIELD}
                  value={title}
                  maxLength={KARAOKE_TITLE_MAX}
                  placeholder="My Song"
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Lyrics, a line each (up to {KARAOKE_LINES_MAX} lines of {KARAOKE_LINE_MAX}{' '}
                  characters)
                </span>
                <textarea
                  className={`${FIELD} h-40 resize-y`}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
            </>
          ) : null}
          {!key ? (
            <p className="text-xs text-slate-500 dark:text-slate-400" role="status">
              Viewers hear the singer but set no lyrics.
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={start} disabled={!ready}>
            Start
          </Button>
        </DialogFooter>
      </div>
    </Dialog>
  );
}
