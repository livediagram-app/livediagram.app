'use client';

// One question in the builder (docs/specs/030-forms/forms.md "The form card, top to bottom"). Unselected, it is
// exactly what respondents see (drawn disabled). Selected (a click, or Enter on it), it shows its editing chrome: an
// accent bar at its left, the prompt and help as editable text, its type, the options of a choice question, the
// answer control as respondents see it, its own settings, and a footer: where its answer goes (a badge opening Answer
// Goes To), Move, Duplicate, Delete and Required. Everything about a question is edited in its card.
import { isComposingKey } from '@liveworkspace/ui';
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import {
  CONTENT_BLOCK_NAMES,
  HELP_MAX,
  PROMPT_MAX,
  effectiveTarget,
  promptOf,
  type FormQuestion,
} from '@liveplanner/forms';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  DuplicateIcon,
  TrashIcon,
  lucideGlyph,
  SwitchRow,
} from '@liveplanner/ui';
import { lucideGripVertical } from '@liveworkspace/icons/lucide';
import { Tooltip } from '@liveplanner/ui';
import { keyLabel } from '@liveworkspace/workbench/lib/key-label';
import {
  deleteQuestion,
  duplicateQuestion,
  moveQuestion,
  neighbourOf,
  pastedQuestions,
  setOptions,
  setQuestionType,
  updateQuestion,
} from '@liveplanner/forms';
import { newFormPartId } from '@liveplanner/forms';
import { QuestionControl } from '../QuestionControl';
import { QuestionView } from '../QuestionView';
import { DraftText, type DraftTextHandle } from './DraftText';
import { OptionsEditor } from './OptionsEditor';
import { QuestionTypeMenu, TypeButtonFace } from './QuestionTypeMenu';
import { AnswerGoesTo } from './AnswerGoesTo';
import { ContentBlockEditor } from './ContentBlockEditor';
import { FormSheet } from './FormSheet';
import { QuestionSettings, hasQuestionSettings } from './QuestionSettings';
import { useFormBuilder } from './form-builder-context';
import { growBetween, leaveThen } from './question-motion';
import { PlaceholderField, takesPlaceholder } from './PlaceholderField';
import { AnswerArea } from './DefaultAnswer';
import { targetLabel } from './target-label';

const GripIcon = lucideGlyph(lucideGripVertical, 16);

// The edit button's name: a question by its prompt, a content block by its heading or its kind.
const blockName = (q: FormQuestion) =>
  `${CONTENT_BLOCK_NAMES[q.block ?? 'text']} block${q.prompt.trim() ? `: ${q.prompt.trim()}` : ''}`;
const partName = (q: FormQuestion) =>
  q.type === 'content' ? `Edit ${blockName(q)}` : `Edit question: ${promptOf(q)}`;
// The drag handle's name: a question by its prompt, a content block as the edit button names it.
const moveName = (q: FormQuestion) => `Move ${q.type === 'content' ? blockName(q) : promptOf(q)}`;
const newId = (prefix: 'q' | 's') => newFormPartId(prefix);

const ICON_BUTTON =
  'flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100';

export function FormQuestionCard({
  question: q,
  first,
  last,
  onGrab,
  dragging,
}: {
  question: FormQuestion;
  first: boolean;
  last: boolean;
  // A press on the drag handle (useQuestionDrag).
  onGrab: (e: PointerEvent, id: string) => void;
  dragging: boolean;
}) {
  const b = useFormBuilder();
  const selected = b.canEdit && b.selectedId === q.id;
  const promptRef = useRef<DraftTextHandle>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  // Opening for editing, and closing again, grows the card between its two heights (question-motion growBetween). The
  // card is one element either way, so its last settled height is the one to grow from.
  const lastHeight = useRef<number | null>(null);
  const wasSelected = useRef(selected);
  useLayoutEffect(() => {
    const node = cardRef.current;
    if (!node) return;
    const settle = () => {
      lastHeight.current = node.offsetHeight;
    };
    if (wasSelected.current !== selected && lastHeight.current !== null) {
      wasSelected.current = selected;
      const grow = growBetween(node, lastHeight.current);
      if (grow) {
        grow.onfinish = settle;
        return;
      }
    }
    wasSelected.current = selected;
    if (!node.getAnimations?.().length) settle();
  });
  // Answer Goes To, open under its badge.
  const [goesTo, setGoesTo] = useState<HTMLButtonElement | null>(null);
  // A question just added takes focus on its prompt.
  useEffect(() => {
    if (b.focusId !== q.id || !selected) return;
    promptRef.current?.focus();
    cardRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    b.clearFocus();
  }, [b, q.id, selected]);

  const change = (fn: Parameters<typeof b.actions.changeForm>[0]) => b.actions.changeForm(fn);
  const target = effectiveTarget(q, b.type);
  const mapped = target.to === 'field' ? target.field : undefined;

  const problems = b.canEdit ? (b.questionProblems?.get(q.id) ?? []) : [];
  const problemMark = problems.length ? (
    <QuestionProblemMark problems={problems} onPick={() => b.select(q.id, true)} />
  ) : null;

  if (!selected) {
    return (
      <div
        ref={cardRef}
        data-form-question={q.id}
        onClick={b.canEdit ? () => b.select(q.id) : undefined}
        // The card wears its edit button's keyboard focus: that button lies under the question's picture.
        className={`group/q relative rounded-xl outline-none transition ${b.canEdit ? 'cursor-pointer has-[>button:focus-visible]:ring-2 has-[>button:focus-visible]:ring-[var(--form-accent)]' : ''} ${dragging ? 'opacity-40' : ''}`}
      >
        {b.canEdit ? (
          // The card opens for editing through one button stretched across it, with the grip above it as a control of
          // its own: a card that was itself a button held the grip, a control nested in a control.
          <button
            type="button"
            aria-label={partName(q)}
            onClick={(e) => {
              e.stopPropagation();
              b.select(q.id);
            }}
            className="absolute inset-0 z-0 cursor-pointer rounded-[inherit] outline-none"
          />
        ) : null}
        {b.canEdit ? (
          <button
            type="button"
            aria-label={moveName(q)}
            onPointerDown={(e) => onGrab(e, q.id)}
            onClick={(e) => e.stopPropagation()}
            className="absolute left-1/2 top-0 z-[1] flex h-6 w-10 -translate-x-1/2 cursor-grab touch-none items-center justify-center rounded text-slate-300 opacity-0 transition hover:text-slate-500 group-hover/q:opacity-100 [@media(hover:none)]:opacity-100 dark:text-slate-600 dark:hover:text-slate-400"
          >
            <GripIcon className="rotate-90" />
          </button>
        ) : null}
        {/* What respondents see, drawn disabled: a picture of the question for an Editor, whose edit button names it. */}
        <div aria-hidden={b.canEdit || undefined}>
          <QuestionView
            question={q}
            value={undefined}
            other=""
            onChange={() => {}}
            onOther={() => {}}
            disabled
            aside={problemMark}
          />
        </div>
        {/* A sheet takes every answer in a column of its own: nothing maps, so nothing breaks. */}
        {b.canEdit && target.broken && !b.form.sheet ? (
          <p className="pointer-events-none absolute bottom-2 right-3 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
            Goes to Description
          </p>
        ) : null}
      </div>
    );
  }

  const duplicate = () => {
    // The copy's id is made here, so it can be selected once the change lands.
    const id = newId('q');
    change((f) => duplicateQuestion(f, q.id, () => id).form);
    b.select(id);
  };
  const remove = () => {
    const next = neighbourOf(b.form, q.id);
    // It fades away first; the questions under it then slide up (question-motion.ts).
    leaveThen(cardRef.current, () => {
      change((f) => deleteQuestion(f, q.id));
      b.select(next);
    });
  };
  return (
    <div
      ref={cardRef}
      data-form-question={q.id}
      onKeyDown={(e) => {
        if (isComposingKey(e)) return;
        if (e.key === 'Escape') {
          e.stopPropagation();
          b.select(null);
        } else if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'd') {
          // Mod+D duplicates the question (and never bookmarks the page).
          e.preventDefault();
          duplicate();
        } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === 'Backspace') {
          e.preventDefault();
          remove();
        } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
          // Options handle their own Alt+arrows.
          if ((e.target as HTMLElement).closest('[role="list"]')) return;
          e.preventDefault();
          change((f) => moveQuestion(f, q.id, e.key === 'ArrowUp' ? -1 : 1));
        }
      }}
      className={`form-box form-ink relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md ring-1 ring-black/[0.02] dark:border-slate-700 dark:bg-slate-900 ${dragging ? 'opacity-40' : ''}`}
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-[var(--form-accent)]" />
      <button
        type="button"
        aria-label={moveName(q)}
        onPointerDown={(e) => onGrab(e, q.id)}
        className="absolute left-1/2 top-0.5 flex h-5 w-10 -translate-x-1/2 cursor-grab touch-none items-center justify-center rounded text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-400"
      >
        <GripIcon className="rotate-90" />
      </button>
      {q.type === 'content' ? (
        <div className="px-6 pb-4 pt-6 max-sm:px-4">
          <ContentBlockEditor block={q} headingRef={promptRef} />
        </div>
      ) : (
        <div className="flex flex-col gap-3 px-6 pb-3 pt-6 max-sm:px-4">
          <div className="flex items-start gap-3 max-sm:flex-col">
            <div className="min-w-0 flex-1 rounded-md bg-slate-50 px-3 py-2 ring-[var(--form-accent)] focus-within:ring-2 dark:bg-slate-800/60">
              <DraftText
                ref={promptRef}
                value={q.prompt}
                placeholder="Question"
                maxLength={PROMPT_MAX}
                multiline
                label="Question"
                className="text-[16px] font-medium text-slate-900 dark:text-slate-50"
                onSave={(text) => change((f) => updateQuestion(f, q.id, { prompt: text.trim() }))}
                // A list pasted into an empty wording is a question a line (forms.md, pasting a list).
                onPaste={(text, draft) => {
                  if (draft.trim()) return false;
                  const pasted = pastedQuestions(b.form, q.id, text, newId);
                  if (!pasted) return false;
                  // Planned on the form as drawn; made on the form as it stands, with the same ids each time the
                  // change is run (it may be run more than once), so the question selected below is one it made.
                  const ids = pasted.ids;
                  change((f) => {
                    let next = 0;
                    return (
                      pastedQuestions(f, q.id, text, (p) => ids[next++] ?? newId(p))?.form ?? f
                    );
                  });
                  b.select(pasted.ids[pasted.ids.length - 1] ?? q.id, true);
                  return true;
                }}
              />
            </div>
            <QuestionTypeMenu
              value={q.type}
              label="Question type"
              onPick={(t) => change((f) => setQuestionType(f, q.id, t))}
              className="flex h-10 w-48 shrink-0 cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 hover:border-slate-300 max-sm:w-full dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-500"
            >
              <TypeButtonFace type={q.type} />
            </QuestionTypeMenu>
            {problemMark ? (
              <span className="flex h-10 shrink-0 items-center max-sm:hidden">{problemMark}</span>
            ) : null}
          </div>
          <DraftText
            value={q.help ?? ''}
            placeholder="Description (optional)"
            maxLength={HELP_MAX}
            multiline
            label="Description"
            className="px-3 text-[14px] text-slate-600 dark:text-slate-300"
            onSave={(text) =>
              change((f) => updateQuestion(f, q.id, { help: text.trim() || undefined }))
            }
          />
          <div className="px-3">
            <AnswerArea question={q}>
              {q.type === 'single' || q.type === 'multi' ? (
                <OptionsEditor
                  question={q}
                  onOptions={(options) => {
                    change((f) => setOptions(f, q.id, options));
                    if (mapped) b.actions.syncFieldOptions(b.type!, mapped.id, options);
                  }}
                  onOther={(other) =>
                    change((f) => updateQuestion(f, q.id, { other: other || undefined }))
                  }
                />
              ) : takesPlaceholder(q) ? (
                // The answer box as respondents see it, its placeholder typed straight into it.
                <PlaceholderField question={q} />
              ) : (
                // The control alone, as respondents will see it: the prompt and help are edited just above.
                <div
                  className="cursor-not-allowed opacity-80 [&>*]:pointer-events-none"
                  aria-hidden
                >
                  <QuestionControl
                    question={q}
                    value={undefined}
                    other=""
                    onChange={() => {}}
                    onOther={() => {}}
                    disabled
                    labelledBy=""
                    controlId={`preview-${q.id}`}
                  />
                </div>
              )}
            </AnswerArea>
          </div>
          {hasQuestionSettings(q) ? (
            <div className="mx-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
              <QuestionSettings question={q} />
            </div>
          ) : null}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1 border-t border-slate-100 px-4 py-2 dark:border-slate-800">
        {/* A content block asks nothing; a Sheet takes every answer in its own column: nothing to map. */}
        {q.type === 'content' ? (
          <span className="mr-auto text-[12px] text-slate-500 dark:text-slate-400">
            Asks nothing: shown as it is
          </span>
        ) : b.form.sheet ? (
          <span className="mr-auto text-[12px] text-slate-500 dark:text-slate-400">
            Its own column in the sheet
          </span>
        ) : (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={!!goesTo}
            onClick={(e) => {
              const button = e.currentTarget;
              setGoesTo((open) => (open ? null : button));
            }}
            className={`mr-auto flex min-h-8 min-w-0 max-w-[60%] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium leading-5 transition max-sm:max-w-full ${
              target.broken
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200'
                : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-800 dark:border-slate-700 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:border-slate-500'
            }`}
          >
            <span className="text-optical-line shrink-0 text-slate-500 dark:text-slate-400">
              Answer goes to
            </span>
            <span className="text-optical-line min-w-0 truncate">{targetLabel(target)}</span>
          </button>
        )}
        {goesTo ? (
          <FormSheet
            anchor={goesTo}
            name="Answer Goes To"
            width={460}
            titled
            onClose={() => setGoesTo(null)}
          >
            <AnswerGoesTo question={q} onChosen={() => setGoesTo(null)} />
          </FormSheet>
        ) : null}
        <Tooltip label={`Move Up (${keyLabel('Alt-')}↑)`}>
          <button
            type="button"
            aria-label={`Move Up (${keyLabel('Alt-')}↑)`}
            aria-keyshortcuts="Alt+ArrowUp"
            disabled={first}
            onClick={() => change((f) => moveQuestion(f, q.id, -1))}
            className={ICON_BUTTON}
          >
            <ArrowUpIcon size={16} />
          </button>
        </Tooltip>
        <Tooltip label={`Move Down (${keyLabel('Alt-')}↓)`}>
          <button
            type="button"
            aria-label={`Move Down (${keyLabel('Alt-')}↓)`}
            aria-keyshortcuts="Alt+ArrowDown"
            disabled={last}
            onClick={() => change((f) => moveQuestion(f, q.id, 1))}
            className={ICON_BUTTON}
          >
            <ArrowDownIcon size={16} />
          </button>
        </Tooltip>
        <Tooltip label={`Duplicate (${keyLabel('Mod-D')})`}>
          <button
            type="button"
            aria-label={`Duplicate (${keyLabel('Mod-D')})`}
            aria-keyshortcuts="Control+D Meta+D"
            onClick={duplicate}
            className={ICON_BUTTON}
          >
            <DuplicateIcon size={16} />
          </button>
        </Tooltip>
        <Tooltip label={`Delete question (${keyLabel('Mod-Shift-')}⌫)`}>
          <button
            type="button"
            aria-label={`Delete question (${keyLabel('Mod-Shift-')}⌫)`}
            aria-keyshortcuts="Control+Shift+Backspace Meta+Shift+Backspace"
            onClick={remove}
            className={ICON_BUTTON}
          >
            <TrashIcon size={16} />
          </button>
        </Tooltip>
        {q.type === 'content' ? null : (
          <>
            <span aria-hidden className="mx-1 h-6 w-px bg-slate-200 dark:bg-slate-700" />
            <SwitchRow
              checked={!!q.required}
              onChange={() =>
                change((f) => updateQuestion(f, q.id, { required: q.required ? undefined : true }))
              }
              layout="flex h-8 items-center gap-2 rounded-md"
              className="px-2 text-[13px] font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Required
            </SwitchRow>
          </>
        )}
      </div>
    </div>
  );
}

// A question with a problem (an empty prompt, a choice with no options, an answer whose field is gone) wears an amber
// exclamation mark at its card's top right (docs/specs/030-forms/forms.md "Publishing and the form link"): its tooltip
// says what is wrong, and a press opens the question to fix it.
function QuestionProblemMark({
  problems,
  onPick,
}: {
  problems: readonly string[];
  onPick: () => void;
}) {
  const label = problems.join(' ');
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={`Problem: ${label}`}
        onClick={(e) => {
          e.stopPropagation();
          onPick();
        }}
        className="relative z-[2] flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full bg-amber-500 text-[12px] font-bold leading-none text-white shadow-sm ring-2 ring-white transition hover:bg-amber-600 focus-visible:outline-none focus-visible:ring-amber-300 dark:ring-slate-900"
      >
        <span aria-hidden className="text-optical-centre">
          !
        </span>
      </button>
    </Tooltip>
  );
}
