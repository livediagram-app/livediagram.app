'use client';

// One comment in a thread (comment-thread-parts.tsx): its author, body and time on the rail, with Edit and
// Delete for your own, and the field that edits it in place.

import { isComposingKey } from '@liveworkspace/ui';
import { AutomationDisc } from '@/components/automations/automation-glyphs';
import {
  AUTOMATION_SURFACE,
  AutomationAuthorName,
  isAutomationAuthor,
} from '@/components/automations/AutomationAuthor';
import { useEffect, useRef, useState } from 'react';
import { useAutoHeight } from '@liveworkspace/workbench/hooks/ui/useAutoHeight';
import {
  AiCommentMark,
  EditedCommentMark,
} from '@liveworkspace/workbench/components/comments/CommentMarks';
import { AiCommentMarks } from '@liveworkspace/ui/ai-comment-marks';
import { ReviewFeedbackMark } from '@/components/session/review/ReviewFeedbackMark';
import { useReactionTray } from '@liveworkspace/workbench/components/comments/CommentReactions';
import {
  ScopedAddReactionButton,
  ScopedCommentReactions,
} from '@liveworkspace/workbench/components/comments/CommentReactionsContext';
import {
  Button,
  GlyphDisc,
  IDENTITY_FILL,
  TrashIcon,
  Tooltip,
  identityVars,
  lucideGlyph,
} from '@liveplanner/ui';
import { lucidePencil } from '@liveworkspace/icons/lucide';
import type { Comment, CommentMention } from '@liveplanner/project';
import { MentionText } from '@liveworkspace/workbench/components/primitives/MentionText';
import { initialsOf } from '@/lib/identity';
import { formatRelativeTimeCompact, useRelativeNow } from '@/lib/relative-time';
import { conversationRailClass } from '@/components/plan/threads/timeline-parts';
import type { CommentDensity } from './comment-thread-parts';

// The tallest the composer grows before it scrolls, in px (about eight lines).
export const COMPOSER_MAX_PX = 160;
export const COMPOSER_MAX = { px: COMPOSER_MAX_PX };

const EditIcon = lucideGlyph(lucidePencil, 12);

export function CommentRow({
  comment,
  resolved,
  density,
  onDelete,
  onEdit,
  rail,
}: {
  comment: Comment;
  resolved: boolean;
  density: CommentDensity;
  rail?: 'through' | 'end' | undefined;
  // Undefined when this session may not delete it, so the row never renders a delete affordance.
  onDelete?: () => void;
  // The same for an edit: only on this person's own comment, where its host offers editing.
  onEdit?: (text: string, mentions: CommentMention[]) => void;
}) {
  const now = useRelativeNow();
  const comfortable = density === 'comfortable';
  // A comment a rule added (docs/specs/026-plan/automations.md "On cards"): the bolt, Automation and the rule.
  const automation = isAutomationAuthor(comment);
  const [editing, setEditing] = useState(false);
  // Its reactions (docs/specs/012-collaboration/comment-reactions.md): the trigger beside Edit and Delete opens the
  // tray under the text, where the chips are. The scope (the canvas's, or a card thread's) says how one is sent.
  const tray = useReactionTray();
  const when = new Date(comment.createdAt).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return (
    <li
      data-comment-automation={automation ? '' : undefined}
      className={`group flex ${rail ? 'relative' : ''} ${comfortable ? 'gap-2.5 py-2.5' : 'gap-2 py-2'} ${resolved ? 'opacity-70' : ''} ${automation ? AUTOMATION_SURFACE : ''}`}
    >
      {rail ? <span aria-hidden className={conversationRailClass(rail)} /> : null}
      <span className="relative mt-0.5 inline-flex">
        {automation ? (
          <AutomationDisc size={comfortable ? 28 : 24} />
        ) : (
          <GlyphDisc
            size={comfortable ? 28 : 24}
            as="div"
            aria-hidden
            style={identityVars(comment.authorColor)}
            className={`text-[10px] font-semibold text-white ${IDENTITY_FILL} ${rail ? (resolved ? RAIL_RING_RESOLVED : RAIL_RING) : ''}`}
          >
            {initialsOf(comment.agent ?? comment.authorName)}
          </GlyphDisc>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div
          className={`flex items-baseline gap-1.5 ${comment.agent ? 'flex-wrap gap-y-0.5' : ''} ${comfortable ? 'text-[13px]' : 'text-[11px]'}`}
        >
          {automation ? (
            <AutomationAuthorName
              rule={comment.automation?.rule ?? comment.authorName}
              ruleId={comment.automation?.ruleId}
            />
          ) : (
            <span className="truncate font-medium text-slate-900 dark:text-slate-50">
              {comment.agent ?? comment.authorName}
            </span>
          )}
          {comment.agent ? (
            <AiCommentMarks forName={comment.authorName} needsResponse={comment.needsResponse} />
          ) : null}
          <Tooltip label={when}>
            <time
              dateTime={new Date(comment.createdAt).toISOString()}
              aria-label={when}
              tabIndex={0}
              className="shrink-0 text-[11px] text-slate-500 outline-none focus-visible:underline dark:text-slate-400"
            >
              {formatRelativeTimeCompact(now - comment.createdAt)}
            </time>
          </Tooltip>
          {comment.editedAt ? <EditedCommentMark /> : null}
        </div>
        {comment.ai && !comment.agent ? <AiCommentMark /> : null}
        {comment.label === 'review' ? <ReviewFeedbackMark /> : null}
        {editing && onEdit ? (
          <CommentEditField
            initial={comment.text}
            mentions={comment.mentions ?? []}
            comfortable={comfortable}
            onCancel={() => setEditing(false)}
            onSave={(text, mentions) => {
              setEditing(false);
              if (text !== comment.text) onEdit(text, mentions);
            }}
          />
        ) : (
          <p
            className={`mt-0.5 whitespace-pre-wrap break-words text-slate-700 dark:text-slate-200 ${
              comfortable ? 'text-[13px] leading-relaxed' : 'text-xs'
            }`}
          >
            <MentionText
              text={comment.text}
              mentions={comment.mentions}
              chipClassName="bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
            />
          </p>
        )}
        <ScopedCommentReactions
          commentId={comment.id}
          reactions={comment.reactions}
          tray={tray}
          density={density}
          closed={resolved}
        />
      </div>
      <ScopedAddReactionButton tray={tray} density={density} closed={resolved || editing} />
      {!resolved && !editing && (onEdit || onDelete) ? (
        <div className="flex shrink-0 gap-0.5 self-start opacity-0 transition focus-within:opacity-100 group-hover:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100">
          {onEdit ? (
            <button
              type="button"
              aria-label="Edit comment"
              onClick={() => setEditing(true)}
              className={ROW_ACTION}
            >
              <EditIcon aria-hidden />
            </button>
          ) : null}
          {onDelete ? (
            <button
              type="button"
              aria-label="Delete comment"
              onClick={onDelete}
              className={ROW_ACTION}
            >
              <TrashIcon size={12} />
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

// A railed disc's ring, the colour of the thread card behind it, so the rail stops at the disc's edge.
export const RAIL_RING = 'ring-[3px] ring-white dark:ring-slate-900';
const RAIL_RING_RESOLVED = 'ring-[3px] ring-slate-50 dark:ring-slate-900';

// A row's Edit and Delete: at least 32 px on a touch screen (docs/specs/026-plan/items.md "Keyboard and screen
// readers"), quiet until hovered or focused with a mouse.
const ROW_ACTION =
  'flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-900 motion-reduce:transition-none pointer-coarse:h-8 pointer-coarse:w-8 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white';

// A comment's text, edited in place: Save (or Cmd/Ctrl+Enter) keeps it, Cancel (or Escape) leaves it as it was. The
// comment's mentions stay while their handles are still in the text.
function CommentEditField({
  initial,
  mentions,
  comfortable,
  onSave,
  onCancel,
}: {
  initial: string;
  mentions: readonly CommentMention[];
  comfortable: boolean;
  onSave: (text: string, mentions: CommentMention[]) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const ref = useRef<HTMLTextAreaElement>(null);
  useAutoHeight(ref, draft, COMPOSER_MAX);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  const save = () => {
    const text = draft.trim();
    if (!text) return;
    onSave(
      text,
      mentions.filter((m) => text.includes(`@${m.handle}`)),
    );
  };
  return (
    <div className="mt-1">
      <textarea
        ref={ref}
        value={draft}
        aria-label="Edit comment"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (isComposingKey(e)) return;
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
          } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            save();
          }
        }}
        style={{ maxHeight: COMPOSER_MAX_PX }}
        className={`block w-full resize-none rounded-lg border border-slate-200 bg-white text-slate-800 outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-400/30 motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 ${
          comfortable ? 'px-3 py-2 text-[13px] leading-relaxed' : 'px-2 py-1.5 text-xs'
        }`}
      />
      <div className="mt-1.5 flex justify-end gap-1.5">
        <Button size="xs" variant="ghost" onClick={onCancel} className="px-3 py-1 text-[11px]">
          Cancel
        </Button>
        <Button size="xs" onClick={save} disabled={!draft.trim()} className="px-3 py-1 text-[11px]">
          Save
        </Button>
      </div>
    </div>
  );
}
