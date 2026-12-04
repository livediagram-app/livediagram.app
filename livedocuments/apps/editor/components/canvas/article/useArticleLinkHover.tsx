'use client';

// A link in the writing (docs/specs/007-editor/article-pages.md "Writing", Links): hovering it with a mouse or pen
// shows its address with Open, Edit and Remove under it; ⌘-press (Ctrl on Windows and Linux) opens it in a new tab.
// A finger never hovers: a tap follows the link in a reader's view, and while writing it opens the card to stay.
// However it opened, the card closes on a press outside it, a scroll or Escape. Listens on the writing's own element,
// so the editor's keyboard handling is untouched.
import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  OVERLAY_MAX_WIDTH,
  Portal,
  isHoverPointer,
  isTouchTap,
  onScreenTranslate,
  useKeepOnScreen,
} from '@livedocuments/ui';
import type { EditorView } from 'prosemirror-view';
import { TextSelection } from 'prosemirror-state';
import { markRange } from '@/lib/article/article-commands';
import { articleSchema } from '@/lib/article/article-schema';
import { requestArticleLink } from '@/lib/article/article-editor-store';
import { isSafeArticleHref } from '@livedocuments/document';

// How long the card stays once the pointer leaves the link, so it can cross to the card (ms).
const LINK_CARD_GRACE_MS = 250;
// A scroll this soon after a tap opened the card is the tap's own (a phone bringing the caret into view as its
// keyboard rises), not the reader moving on, so it leaves the card (ms).
const LINK_CARD_TAP_SETTLE_MS = 500;

type Hover = {
  href: string;
  from: number;
  to: number;
  left: number;
  top: number;
  link: HTMLAnchorElement;
  // When a tap opened it (Date.now()), for the settle after it; absent for a hover.
  tappedAt?: number;
};

const openLink = (href: string) => {
  if (isSafeArticleHref(href)) window.open(href, '_blank', 'noopener,noreferrer');
};

export function useArticleLinkHover(
  viewRef: RefObject<EditorView | null>,
  editable: boolean,
): React.ReactNode {
  const [hover, setHover] = useState<Hover | null>(null);
  const leave = useRef<number | null>(null);
  // Read by the listeners, which are bound once.
  const writing = useRef(editable);
  useEffect(() => {
    writing.current = editable;
  }, [editable]);
  // Hung from the link's left edge, so a link near the right of a phone slides the card left, and one near the foot
  // of the screen flips it above the link: measured once per hover, never per pointer move.
  const card = useRef<HTMLDivElement>(null);
  const slide = onScreenTranslate(
    useKeepOnScreen(card, hover && `${hover.from}:${hover.left}:${hover.top}`, {
      anchor: () => hover?.link,
    }),
  );
  const stay = () => {
    if (leave.current !== null) window.clearTimeout(leave.current);
    leave.current = null;
  };
  const go = () => {
    stay();
    leave.current = window.setTimeout(() => setHover(null), LINK_CARD_GRACE_MS);
  };

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const dom = view.dom;
    const linkAt = (target: EventTarget | null) =>
      (target as Element | null)?.closest?.('a.article-link') as HTMLAnchorElement | null;
    const show = (a: HTMLAnchorElement, tappedAt?: number) => {
      stay();
      const pos = view.posAtDOM(a, 0);
      const range = markRange(view.state.doc.resolve(pos), articleSchema.marks.link);
      if (!range) return;
      const r = a.getBoundingClientRect();
      setHover({
        href: range.mark.attrs.href as string,
        from: range.from,
        to: range.to,
        left: r.left,
        top: r.bottom + 6,
        link: a,
        ...(tappedAt === undefined ? {} : { tappedAt }),
      });
    };
    // A tap's own pointerover and its echoes are no hover: only a mouse or pen opens the card this way.
    const over = (e: PointerEvent) => {
      const a = linkAt(e.target);
      if (a && isHoverPointer(e)) show(a);
    };
    const out = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' && linkAt(e.target)) go();
    };
    // What the press that ends in a click was made with (iPad Safari can call a finger's click a mouse one).
    let pressedWith: string | null = null;
    const down = (e: PointerEvent) => {
      pressedWith = e.pointerType;
    };
    const press = (e: MouseEvent) => {
      const by = pressedWith;
      pressedWith = null;
      const a = linkAt(e.target);
      if (!a) return;
      if (e.metaKey || e.ctrlKey) {
        e.preventDefault();
        openLink(a.getAttribute('href') ?? '');
        return;
      }
      // A writer's tap puts the caret in the link and opens its card, the touch screen's way to Open, Edit or Remove
      // it. A reader's tap is left to follow the link.
      if (writing.current && isTouchTap(e, by)) show(a, Date.now());
    };
    dom.addEventListener('pointerover', over);
    dom.addEventListener('pointerout', out);
    dom.addEventListener('pointerdown', down);
    dom.addEventListener('click', press);
    return () => {
      dom.removeEventListener('pointerover', over);
      dom.removeEventListener('pointerout', out);
      dom.removeEventListener('pointerdown', down);
      dom.removeEventListener('click', press);
      stay();
    };
    // oxlint-disable-next-line react/exhaustive-deps -- the view is made once, before this runs
  }, []);

  // While the card shows: a press outside it and its link, a scroll anywhere, or Escape closes it. A press on another
  // page's row in the tree is one such press, so the card never outlives the page it was opened on.
  useEffect(() => {
    if (!hover) return;
    const close = () => {
      stay();
      setHover(null);
    };
    const down = (e: PointerEvent) => {
      const target = e.target instanceof Node ? e.target : null;
      if (target && (card.current?.contains(target) || hover.link.contains(target))) return;
      close();
    };
    const scroll = () => {
      if (hover.tappedAt === undefined || Date.now() - hover.tappedAt >= LINK_CARD_TAP_SETTLE_MS)
        close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('scroll', scroll, { capture: true, passive: true });
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('scroll', scroll, { capture: true });
      window.removeEventListener('keydown', key, true);
    };
  }, [hover]);

  if (!hover) return null;
  const view = viewRef.current;
  const edit = () => {
    if (!view) return;
    view.dispatch(
      view.state.tr.setSelection(TextSelection.create(view.state.doc, hover.from, hover.to)),
    );
    view.focus();
    setHover(null);
    requestArticleLink();
  };
  const remove = () => {
    if (!view) return;
    view.dispatch(view.state.tr.removeMark(hover.from, hover.to, articleSchema.marks.link));
    setHover(null);
  };
  const button =
    'rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white';
  return (
    <Portal>
      <div
        role="dialog"
        aria-label="Link"
        data-article-keep-active=""
        ref={card}
        className="fixed z-[var(--z-overlay)] flex animate-fade-in items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900"
        style={{
          left: hover.left,
          top: hover.top,
          maxWidth: `min(22rem, ${OVERLAY_MAX_WIDTH})`,
          transform: slide,
        }}
        onPointerEnter={stay}
        onPointerLeave={(e) => {
          // A finger leaves whatever it lifts from: only a mouse or pen leaving starts the grace.
          if (e.pointerType !== 'touch') go();
        }}
        onMouseDown={(e) => e.preventDefault()}
      >
        <span className="min-w-0 truncate px-1.5 text-xs text-slate-500 dark:text-slate-400">
          {hover.href}
        </span>
        <button
          type="button"
          className={button}
          onClick={() => {
            openLink(hover.href);
            setHover(null);
          }}
        >
          Open
        </button>
        {editable ? (
          <>
            <button type="button" className={button} onClick={edit}>
              Edit
            </button>
            <button type="button" className={button} onClick={remove}>
              Remove
            </button>
          </>
        ) : null}
      </div>
    </Portal>
  );
}
