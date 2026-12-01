'use client';

// The parts of a comment thread every surface draws the same way (docs/specs/008-canvas/canvas-and-palette.md
// "Comments", "On Plan cards"): the list of comments, the composer with @-mentions, and the Resolve / Reopen
// control. The canvas's comment popover and a Plan card's item panel both compose them; the panel draws them
// `comfortable` (a feed: larger text, the composer beside your own avatar), the popover `compact`.
import { isComposingKey } from '@liveworkspace/ui';
import { useRef, useState, type RefObject } from 'react';
import { useAutoHeight } from '@liveworkspace/workbench/hooks/ui/useAutoHeight';
import {
  AiCommentMark,
  EditedCommentMark,
} from '@liveworkspace/workbench/components/comments/CommentMarks';
import { AiCommentMarks } from '@liveworkspace/ui/ai-comment-marks';
import { useReactionTray } from '@liveworkspace/workbench/components/comments/CommentReactions';
import {
  ScopedAddReactionButton,
  ScopedCommentReactions,
} from '@liveworkspace/workbench/components/comments/CommentReactionsContext';
import {
  Button,
  CheckIcon,
  GlyphDisc,
  IDENTITY_FILL,
  PictureDisc,
  TrashIcon,
  Tooltip,
  identityVars,
  Chip,
} from '@livedesign/ui';
import type { Comment, CommentMention, CommentThread } from '@livedesign/design';
import { MentionMenu } from '@liveworkspace/workbench/components/primitives/MentionMenu';
import { MentionText } from '@liveworkspace/workbench/components/primitives/MentionText';
import { useMentionAutocomplete } from '@/hooks/ui/useMentionAutocomplete';
import { useMentionScope } from '@/components/canvas/collab/comment/MentionContext';
import { initialsOf } from '@/lib/identity';
import { useOwnPicture } from '@/lib/own-picture';
import { formatRelativeTimeCompact, useRelativeNow } from '@/lib/relative-time';

type CommentDensity = 'compact' | 'comfortable';

// The tallest the composer grows before it scrolls, in px (about eight lines).
const COMPOSER_MAX_PX = 160;
const COMPOSER_MAX = { px: COMPOSER_MAX_PX };

// The send shortcut as this platform names it: ⌘ on Apple devices, Ctrl elsewhere.
function sendShortcutLabel(): string {
  const platform =
    typeof navigator === 'undefined'
      ? ''
      : ((navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
          ?.platform ?? navigator.platform);
  return /mac|iphone|ipad|ipod/i.test(platform) ? '⌘ Enter to send' : 'Ctrl Enter to send';
}

// Anyone who may comment may resolve and reopen (docs/specs/024-agents/agent-presence.md "Comments"). Open: a quiet
// **Resolve** button. Resolved: a green **Resolved** badge with a **Reopen** button beside it.
export function CommentResolveToggle({
  resolved,
  onResolve,
  onUnresolve,
}: {
  resolved: boolean;
  onResolve: () => void;
  onUnresolve: () => void;
}) {
  if (!resolved)
    return (
      <button
        type="button"
        onClick={onResolve}
        className="relative touch-target-y inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        <CheckIcon size={12} />
        Resolve
      </button>
    );
  return (
    <span className="inline-flex items-center gap-1.5">
      <Chip
        icon={<CheckIcon size={11} />}
        className="bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
      >
        Resolved
      </Chip>
      <button
        type="button"
        onClick={onUnresolve}
        className="relative touch-target-y cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        Reopen
      </button>
    </span>
  );
}

// The comments, oldest first. Editors delete any comment; a read-only session only its own (server-enforced too:
// other comments' author ids are redacted to undefined for it, so the match naturally fails).
export function CommentThreadList({
  thread,
  readOnly,
  selfId,
  onDeleteComment,
  density = 'compact',
  className = 'max-h-72 overflow-y-auto px-3 py-1',
  canComment = true,
}: {
  thread: CommentThread | undefined;
  readOnly: boolean;
  // Whether this session may write a comment: only then is it invited to start the conversation (a Viewer only
  // looks, docs/specs/013-workspace/share-roles.md).
  canComment?: boolean;
  selfId: string;
  onDeleteComment: (commentId: string) => void;
  density?: CommentDensity;
  className?: string;
}) {
  const resolved = thread?.resolved ?? false;
  const comments = thread?.comments ?? [];
  if (comments.length === 0)
    return (
      <p
        className={`${density === 'comfortable' ? 'py-1 text-[13px]' : 'px-3 py-3 text-xs'} text-slate-500 dark:text-slate-400`}
      >
        {canComment ? 'No comments yet. Start the conversation.' : 'No comments yet.'}
      </p>
    );
  return (
    <ul className={className}>
      {comments.map((c) => (
        <CommentRow
          key={c.id}
          comment={c}
          resolved={resolved}
          density={density}
          onDelete={
            !readOnly || (c.authorId !== undefined && c.authorId === selfId)
              ? () => onDeleteComment(c.id)
              : undefined
          }
        />
      ))}
    </ul>
  );
}

// The composer: a textarea with @-mentions (docs/specs/012-collaboration/comment-mentions.md) that grows with its
// text, and a Comment button that waits for some; Cmd/Ctrl+Enter sends (the hint shows while it has focus), Enter
// alone keeps newline support. `self` draws your own avatar beside it (the item panel's feed).
export function CommentComposer({
  onAddComment,
  fieldRef,
  density = 'compact',
  self,
  className,
}: {
  onAddComment: (text: string, mentions: CommentMention[]) => void;
  // Lets the host focus the field (the popover does, once placed, on desktop).
  fieldRef?: RefObject<HTMLTextAreaElement | null>;
  density?: CommentDensity;
  self?: { name: string; color: string } | null;
  className?: string;
}) {
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const ownPicture = useOwnPicture().picture;
  const ownRef = useRef<HTMLTextAreaElement>(null);
  const ref = fieldRef ?? ownRef;
  const mentionScope = useMentionScope();
  const mention = useMentionAutocomplete({
    value: draft,
    setValue: setDraft,
    scope: mentionScope,
    fieldRef: ref,
  });
  const comfortable = density === 'comfortable';
  // Grows with its text up to COMPOSER_MAX_PX, then scrolls (useAutoHeight).
  useAutoHeight(ref, draft, COMPOSER_MAX);
  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    onAddComment(text, mention.take(text));
    setDraft('');
  };
  return (
    <footer
      className={
        className ??
        (comfortable
          ? 'relative flex gap-2.5 pt-1'
          : 'relative border-t border-slate-100 p-2 dark:border-slate-800')
      }
    >
      {mention.open ? (
        <MentionMenu
          items={mention.items}
          highlight={mention.highlight}
          hint={mention.hint}
          onPick={mention.pick}
        />
      ) : null}
      {self ? (
        // Your own avatar: your Google picture where you have one, whatever the switch says.
        <PictureDisc
          aria-hidden
          size={28}
          pictureUrl={ownPicture}
          name=""
          style={identityVars(self.color)}
          className={`mt-1 text-[10px] font-semibold text-white ${IDENTITY_FILL}`}
        >
          {initialsOf(self.name)}
        </PictureDisc>
      ) : null}
      <div className="min-w-0 flex-1">
        <textarea
          ref={ref}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            mention.onType(e);
          }}
          {...mention.bind}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            // The @-mention list, while open, owns Enter / Tab / arrows / Esc.
            if (isComposingKey(e)) return;
            if (mention.onKeyDown(e)) return;
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Add a comment…"
          aria-label="Add a comment"
          rows={comfortable ? 1 : 2}
          style={{ maxHeight: COMPOSER_MAX_PX }}
          className={`block w-full resize-none rounded-lg border border-slate-200 bg-white text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-400/30 motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 ${
            comfortable ? 'px-3 py-2 text-[13px] leading-relaxed' : 'px-2 py-1.5 text-xs'
          }`}
        />
        <div className="mt-1.5 flex min-h-6 items-center justify-between gap-2">
          {/* A key combination, so only where there is a keyboard to press it: a touch screen sends with Comment. */}
          <p
            className="text-[11px] text-slate-500 pointer-coarse:invisible dark:text-slate-400"
            aria-live="polite"
          >
            {focused ? sendShortcutLabel() : ''}
          </p>
          <Button
            size="xs"
            onClick={submit}
            disabled={!draft.trim()}
            // Keeps the compact density: overrides append after the size scale, so they win.
            className="px-3 py-1 text-[11px]"
          >
            Comment
          </Button>
        </div>
      </div>
    </footer>
  );
}

function CommentRow({
  comment,
  resolved,
  density,
  onDelete,
}: {
  comment: Comment;
  resolved: boolean;
  density: CommentDensity;
  // Undefined when this session may not delete it, so the row never renders a delete affordance.
  onDelete?: () => void;
}) {
  const now = useRelativeNow();
  const comfortable = density === 'comfortable';
  // Its reactions (docs/specs/012-collaboration/comment-reactions.md): the trigger beside Delete opens the tray
  // under the text, where the chips are.
  const tray = useReactionTray();
  const when = new Date(comment.createdAt).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return (
    <li
      className={`group flex ${comfortable ? 'gap-2.5 py-2.5' : 'gap-2 py-2'} ${resolved ? 'opacity-60' : ''}`}
    >
      <span className="mt-0.5 inline-flex">
        <GlyphDisc
          size={comfortable ? 28 : 24}
          as="div"
          aria-hidden
          style={identityVars(comment.authorColor)}
          className={`text-[10px] font-semibold text-white ${IDENTITY_FILL}`}
        >
          {initialsOf(comment.agent ?? comment.authorName)}
        </GlyphDisc>
      </span>
      <div className="min-w-0 flex-1">
        <div
          className={`flex items-baseline gap-1.5 ${comment.agent ? 'flex-wrap gap-y-0.5' : ''} ${comfortable ? 'text-[13px]' : 'text-[11px]'}`}
        >
          <span className="truncate font-medium text-slate-900 dark:text-slate-50">
            {comment.agent ?? comment.authorName}
          </span>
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
        {/* An agent's comment says so (docs/specs/024-agents/agent-presence.md "Comments"). */}
        {comment.ai && !comment.agent ? <AiCommentMark /> : null}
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
        <ScopedCommentReactions
          commentId={comment.id}
          reactions={comment.reactions}
          tray={tray}
          density={density}
          closed={resolved}
        />
      </div>
      <ScopedAddReactionButton tray={tray} density={density} closed={resolved} />
      {!resolved && onDelete ? (
        <Tooltip label="Delete comment">
          <button
            type="button"
            aria-label="Delete comment"
            onClick={onDelete}
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center self-start rounded-md text-slate-400 opacity-0 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:opacity-100 group-hover:opacity-100 motion-reduce:transition-none dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white [@media(hover:none)]:opacity-100"
          >
            <TrashIcon size={12} />
          </button>
        </Tooltip>
      ) : null}
    </li>
  );
}
