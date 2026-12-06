// The articles on the active tab's pages (docs/specs/007-editor/article-pages.md): their writing
// for the editors that draw it, and what those editors report back. A commit of the writing is one
// tab edit (one undo step, synced block by block); the layout's consequences (pages added or
// removed as the writing grows or shrinks, zones' elements moved with their zones) are settled by
// whoever made the change, folded into the step that caused them (tick), so the change and its
// consequences undo as one.
import { isPageViewLens, narrowLayoutOf } from '@/lib/page-surface/page-view-lens';
import { notePageViewLayout } from '@/lib/page-surface/page-view-store';
import {
  noteMeasuredPageHeight,
  useMeasuredPageHeights,
  type MeasuredHeights,
} from '@/lib/page-surface/page-measured-height-store';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  articleMarginPx,
  articlesOf,
  pagesOf,
  layOutPages,
  withArticleFlow,
  withZoneLanded,
  withZoneSize,
  withNotesSettled,
  articleNoteCorner,
  newArticleNote,
  type ArticleNoteKind,
  withZoneMoved,
  withZoneRemoved,
  withZoneReleased,
  withElementsIntoZone,
  zonePlanFor,
  withZoneWrap,
  type ArticleZoneAlign,
  type ArticleZoneWrap,
  type ArticleLookId,
  type ArticleStyle,
  withArticleStyleChanged,
  withArticlePageCount,
  withArticlePageHeight,
  absentWriterPageCount,
  continuousPageHeight,
  isContinuousPage,
  withZonesSettled,
  type ArticleBlock,
  type ArticleFlow,
  type LaidOutPage,
  type Tab,
  noteHoldsConversation,
  withAbandonedNoteDropped,
} from '@liveknowledge/document';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { useArticleIntake } from './useArticleIntake';
import { useNarrowHeightEstimate } from './useNarrowHeightEstimate';
import {
  articleHandleOf,
  markZoneReleased,
  type ZoneMoveTo,
} from '@/lib/article/article-editor-store';
import { articleTextBox, articleTextOrigin } from '@/lib/article/article-flow-geometry';
import { liveEmbedPageSize } from '@/lib/article/article-embed-size';
import { articleLocked } from '@/lib/article/article-lock';
import {
  articleGrowFloor,
  clearArticleGrow,
  isArticleGrowPending,
  isArticleSettleClaimed,
  markArticleGrow,
  noteArticleGrown,
} from '@/lib/article/article-grow-store';
import { track } from '@/lib/telemetry';
import type { FlowLayout, FocusRequest } from '@/components/canvas/article/ArticleEditor';
import type { FocusAt } from '@/lib/article/article-focus-selection';

export type ArticlesView = {
  // Each article's writing, by its id.
  flows: Readonly<Record<string, ArticleFlow>>;
  // Whether this person may write (an Editor or a Participant, the tab not locked).
  editable: boolean;
  // Whether this person may reshape the article too: insert, move zones, restyle, add margin notes (an Editor).
  // A Participant writes and does nothing else (docs/specs/013-workspace/share-roles.md).
  reshape: boolean;
  // False when the writing is refused (no rights, the tab locked): the editor keeps it local.
  onCommit: (flow: string, blocks: ArticleBlock[]) => boolean;
  onLayout: (layout: FlowLayout) => void;
  undo: () => void;
  redo: () => void;
  focusRequest: FocusRequest;
  // `from`: what had focus when the caret was asked for, so focus the person moved since is left alone.
  requestFocus: (flow: string, at: FocusAt, from?: Element | null) => void;
  // The editor took the request: it is spent, so a remounted editor never takes it again.
  focusTaken: (seq: number) => void;
  // The caret, as a canvas rect, brought into sight as it is written on (the editor's onRevealCaret).
  revealCaret: (rect: { x: number; y: number; w: number; h: number }) => void;
  // A press on the writing: the canvas's selection goes.
  onWritingPress: () => void;
  // Insert at the caret (the page toolbar): an empty drawing, or an object the writing takes in.
  insertObject: (flow: string, what: ArticleInsert) => void;
  // A zone's wrap, place across the text, size, or removal (the zone bar, its grips).
  zoneAction: (flow: string, zoneId: string, action: ZoneAction) => void;
  // Floating elements on an article page (none in a zone) put into the writing, in line or wrapped,
  // at the block boundary nearest them.
  embed: (flow: string, ids: readonly string[], wrap: ArticleZoneWrap) => void;
  // A comment or an action put on the selected text: a marker in the margin beside it, opened.
  addNote: (flow: string, kind: ArticleNoteKind) => void;
  // The same on words picked while the page is read (page-comments.md "Comments on the writing"): written straight
  // into the page as saved, for whoever may write it, though the read lens is locked. False when nothing was put on.
  addReadingNote: (flow: string, kind: ArticleNoteKind) => boolean;
  // A margin note's thread, or its action, opened (a click on its text).
  openNote: (id: string, kind: ArticleNoteKind) => void;
  // A zone dragged to the block boundary nearest a canvas point, or stepped a block up or down
  // (the grip's arrow keys), its elements with it.
  moveZone: (flow: string, zoneId: string, near: ZoneMoveTo) => void;
  // An article's style changed (the Style tab): a look, or one field.
  setStyle: (flow: string, change: ArticleStyleChange) => void;
  // A style shown on an article while a Style tab choice is hovered.
  stylePreview: { flow: string; style: ArticleStyle } | null;
  setStylePreview: (preview: { flow: string; style: ArticleStyle } | null) => void;
  // What this browser measured each continuous page's writing to need at full width, by flow: the page's box is drawn
  // at the taller of it and the stored height (page-measured-height-store.ts), never stored.
  measured: MeasuredHeights;
};

// What each insert places at the caret (the writing then takes it into a zone).
const PLACE_INTENT = {
  image: { type: 'image' },
  table: { type: 'table' },
  chart: { type: 'shape', kind: 'bar-chart' },
  pie: { type: 'shape', kind: 'pie-chart' },
  line: { type: 'shape', kind: 'line-chart' },
  // The Callout is a Card preset (docs/specs/009-elements/card.md).
  callout: { type: 'shape', kind: 'card', variant: 'callout' },
  sticky: { type: 'sticky' },
  // Another app's item, live (docs/specs/030-knowledgebase/links-and-embeds.md "Embeds from other apps"): the
  // platform's own live embed (liveworkspace/docs/specs/004-index/live-embeds.md), whose picker opens as it lands.
  embed: { type: 'video', provider: 'live' },
} as const;

// Telemetry (docs/specs/007-editor/article-pages.md "Telemetry"): what was inserted, which look.
const INSERT_EVENT = {
  image: 'ArticleImage',
  table: 'ArticleTable',
  chart: 'ArticleChart',
  pie: 'ArticleChart',
  line: 'ArticleChart',
  callout: 'ArticleCallout',
  sticky: 'ArticleSticky',
  embed: 'ArticleEmbed',
  drawing: 'ArticleDrawing',
} as const;
const LOOK_EVENT = {
  clean: 'ArticleLookClean',
  classic: 'ArticleLookClassic',
  report: 'ArticleLookReport',
  notebook: 'ArticleLookNotebook',
  bold: 'ArticleLookBold',
} as const;

export type ArticleStyleChange = { look: ArticleLookId } | { patch: Partial<ArticleStyle> };

export type ArticleInsert =
  'image' | 'table' | 'chart' | 'pie' | 'line' | 'callout' | 'sticky' | 'embed' | 'drawing';
export type ZoneAction =
  | { wrap: ArticleZoneWrap }
  | { align: ArticleZoneAlign }
  | { size: { width?: number; height?: number } }
  | { float: true }
  | { remove: true };

// A new drawing's height before anything is drawn in it.
const NEW_DRAWING_HEIGHT = 240;

// Whether an edit of an article is refused: no rights, the tab locked, or any page of the article
// locked (docs/specs/007-editor/pages-mode.md "Locking a page": the lock holds the writing,
// its page count and its zones as they are). Every entry point into an article's writing asks this,
// so a toolbar hovered over a locked page, or a drop beside it, changes nothing.
export function articleEditRefused(canEdit: boolean, tab: Tab, flow: string): boolean {
  return !canEdit || tab.locked === true || articleLocked(tab, flow);
}

// The room a layout's writing needs, written by its writer (docs/specs/030-knowledgebase/knowledgebases-and-pages.md
// "The continuous page"): a continuous page as tall as the writing, where paper pages would be added or removed.
// The same tab back when the room is already right, so a layout that moves no line writes nothing.
function withWritingRoom(tab: Tab, layout: FlowLayout): Tab {
  return layout.heightNeeded !== undefined
    ? withArticlePageHeight(tab, layout.flow, layout.heightNeeded)
    : withArticlePageCount(tab, layout.flow, layout.pagesNeeded);
}

export function useArticles(deps: {
  activeTab: Tab;
  on: boolean;
  // The pages laid out (null outside Pages mode).
  pages: readonly LaidOutPage[] | null;
  // This person's own edits, counted (useArticleIntake settles after each).
  localEditSeq: RefObject<number>;
  // An element of its default size (or `size`) centred on a canvas point (useElementCreation placeIntentAt).
  placeAt: (
    intent: (typeof PLACE_INTENT)[Exclude<ArticleInsert, 'drawing'>],
    x: number,
    y: number,
    size?: { width: number; height: number },
  ) => void;
  // An Editor: everything on the article. A Participant has `canWrite` alone: its writing.
  canEdit: boolean;
  canWrite: boolean;
  // The writing of an article was accepted (its Title may name the document).
  onWritten?: (flow: string, blocks: ArticleBlock[]) => void;
  commitTabs: (map: (ts: Tab[]) => Tab[]) => void;
  tickTabs: (map: (ts: Tab[]) => Tab[]) => void;
  undo: () => void;
  redo: () => void;
  clearSelection: () => void;
  // A margin note's marker opened as made: its comment thread, or the Assign Action dialog.
  openNote: (id: string, kind: ArticleNoteKind) => void;
  // The note whose comment thread or Assign Action dialog is open, if any: a note put while reading that closes holding
  // nothing goes (withAbandonedNoteDropped).
  openNoteId?: string | null;
  // A canvas rect panned into sight, the least move that shows it (useEditorViewport scrollIntoView).
  reveal: (x: number, y: number, w: number, h: number) => void;
}): ArticlesView | null {
  const { activeTab, on, canEdit } = deps;
  const tabId = activeTab.id;
  const editable = (canEdit || deps.canWrite) && activeTab.locked !== true;
  const reshape = canEdit && activeTab.locked !== true;
  const latest = useRef(deps);
  useEffect(() => {
    latest.current = deps;
  });
  // A note put on words while reading (putNote), until its thread or Assign dialog has opened and closed again. Left
  // holding nothing, it goes, mark and marker in one commit (docs/specs/030-knowledgebase/page-comments.md "Comments on
  // the writing"), so an abandoned press never leaves a tint on the saved page. Every such note is watched, not only the
  // newest: a second note put while the first's thread is still open (a key, a menu docked again on a phone) moves the
  // open thread on, and the first, left holding nothing, goes too. Each is dropped from its own tab, the page it was
  // put on, even when another page is open by then.
  const freshNotes = useRef(new Map<string, { tabId: string; seen: boolean }>());
  const openNoteId = deps.openNoteId ?? null;
  useEffect(() => {
    for (const [id, fresh] of freshNotes.current) {
      if (openNoteId === id) {
        fresh.seen = true;
        continue;
      }
      if (!fresh.seen) continue;
      freshNotes.current.delete(id);
      const d = latest.current;
      // On the open page, nothing to do when it holds a conversation now (or is gone): no commit at all.
      if (fresh.tabId === d.activeTab.id) {
        const el = d.activeTab.elements.find((e) => e.id === id);
        if (!el || noteHoldsConversation(el)) continue;
      }
      d.commitTabs((ts) => {
        const next = ts.map((t) => (t.id === fresh.tabId ? withAbandonedNoteDropped(t, id) : t));
        return next.every((t, i) => t === ts[i]) ? ts : next;
      });
      debugLog('[article] abandoned note dropped', { id });
    }
  }, [openNoteId]);
  const [focusRequest, setFocusRequest] = useState<FocusRequest>(null);
  const seq = useRef(0);
  const focusTaken = useCallback(
    (taken: number) => setFocusRequest((r) => (r && r.seq === taken ? null : r)),
    [],
  );
  const requestFocus = useCallback((flow: string, at: FocusAt, from?: Element | null) => {
    seq.current += 1;
    setFocusRequest(
      from === undefined ? { flow, at, seq: seq.current } : { flow, at, seq: seq.current, from },
    );
  }, []);

  const onCommit = useCallback(
    (flow: string, blocks: ArticleBlock[]) => {
      const d = latest.current;
      if (articleEditRefused(d.canEdit || d.canWrite, d.activeTab, flow)) {
        debugLog('[article] writing refused (locked)', { tabId, flow });
        return false;
      }
      d.commitTabs((ts) =>
        ts.map((t) => {
          if (t.id !== tabId || articleEditRefused(true, t, flow)) return t;
          const doc = articlesOf(t)[flow];
          // An article deleted meanwhile takes no writing.
          if (!doc) return t;
          return withArticleFlow(t, flow, doc.style ? { blocks, style: doc.style } : { blocks });
        }),
      );
      d.onWritten?.(flow, blocks);
      debugLog('[article] writing committed', { tabId, flow, blocks: blocks.length });
      return true;
    },
    [tabId],
  );

  // An article no writer here is settling: grown after an agent's write or as the tab loads, then the pages that grow
  // added settled on the next few lay-outs, measured on the real pages (docs/specs/024-agents/pages-for-agents.md
  // "Pages for the writing"). Measured only once the web fonts are in, so a fallback font's longer lines never add a
  // page.
  const growForAbsentWriter = useCallback(
    (layout: FlowLayout) => {
      const d = latest.current;
      const { flow } = layout;
      if (!isArticleGrowPending(tabId, flow)) return;
      if (typeof document !== 'undefined' && document.fonts?.status === 'loading') return;
      const t = d.activeTab;
      if (!d.canEdit || t.id !== tabId || !articlesOf(t)[flow])
        return clearArticleGrow(tabId, flow);
      const own = pagesOf(t).filter((p) => p.flow === flow);
      const locked = t.locked === true || own.some((p) => p.locked === true);
      // A continuous page is one page: an absent writer's article takes the height its writing needs here, once the
      // fonts are in, and the mark goes when the page is already that tall (a write only when the height changes).
      if (layout.heightNeeded !== undefined) {
        // Locked (read mode, a locked page): nothing is written, and the mark waits for the lock to lift, so the
        // Editor's Edit settles a page opened in read mode (continuous-page.md "Who settles it, and when").
        if (locked) return;
        const grown = withArticlePageHeight(t, flow, layout.heightNeeded);
        if (grown === t) {
          // The zones, and the margin notes beside their text: a page read at a wider width than it was written at
          // (continuous-page-width.ts) has both only estimated until this settle.
          if (layout.zones.length > 0 || layout.notes.length > 0) {
            d.tickTabs((ts) => {
              const out = ts.map((x) =>
                x.id === tabId && x.locked !== true
                  ? withNotesSettled(withZonesSettled(x, flow, layout.zones), flow, layout.notes)
                  : x,
              );
              return out.every((x, i) => x === ts[i]) ? ts : out;
            });
          }
          return clearArticleGrow(tabId, flow);
        }
        noteArticleGrown(tabId, flow, own.length);
        debugLog('[article] continuous page grown for an absent writer', {
          tabId,
          flow,
          height: layout.heightNeeded,
        });
        d.tickTabs((ts) => {
          const out = ts.map((x) =>
            x.id === tabId && x.locked !== true && articlesOf(x)[flow]
              ? withArticlePageHeight(x, flow, layout.heightNeeded!)
              : x,
          );
          return out.every((x, i) => x === ts[i]) ? ts : out;
        });
        return;
      }
      const count = absentWriterPageCount({
        local: false,
        pending: true,
        needed: layout.pagesNeeded,
        have: own.length,
        locked,
        floor: articleGrowFloor(tabId, flow),
      });
      if (count === null) {
        // The pages are right: the zones settled where the writing lays them out, so a template's charts (written
        // with a zone and its chart where the writing will put them roughly) stand in their zones from the first
        // open by an Editor (Work Tracker 1177). Only zones that moved change; a locked page holds them as they are.
        if (!locked && layout.zones.length > 0) {
          d.tickTabs((ts) => {
            const out = ts.map((x) =>
              x.id === tabId && x.locked !== true ? withZonesSettled(x, flow, layout.zones) : x,
            );
            if (out.every((x, i) => x === ts[i])) return ts;
            debugLog('[article] zones settled for an absent writer', { tabId, flow });
            return out;
          });
        }
        return clearArticleGrow(tabId, flow);
      }
      noteArticleGrown(tabId, flow, own.length);
      debugLog('[article] grown for an absent writer', {
        tabId,
        flow,
        from: own.length,
        to: count,
      });
      d.tickTabs((ts) => {
        const out = ts.map((x) =>
          x.id === tabId && x.locked !== true && articlesOf(x)[flow]
            ? withArticlePageCount(x, flow, count)
            : x,
        );
        return out.every((x, i) => x === ts[i]) ? ts : out;
      });
    },
    [tabId],
  );
  const estimateNarrowHeight = useNarrowHeightEstimate(tabId, deps.tickTabs);
  const onLayout = useCallback(
    (layout: FlowLayout) => {
      const d = latest.current;
      // A page drawn narrower than it is stored (docs/specs/030-knowledgebase/blueprints/page-surface.md "The narrow
      // view"): what this layout measured is this window's own. It goes to the narrow view's store, which redraws the
      // page at it, and nothing is written to the tabs: no height, no zone or note settled, no absent writer's growth.
      if (isPageViewLens(d.activeTab)) {
        const narrow = narrowLayoutOf(d.activeTab, layout);
        if (narrow) notePageViewLayout(tabId, narrow);
        // This person's own writing here: once it rests, the stored height takes the full-width estimate.
        if (layout.local && !articleEditRefused(d.canEdit, d.activeTab, layout.flow))
          estimateNarrowHeight(layout.flow);
        return;
      }
      // What the writing needs here, at full width, for every role: the page's box is drawn at least that tall
      // (continuous-page.md "The drawn height"), whoever may write the stored height.
      if (layout.heightNeeded !== undefined) {
        const page = pagesOf(d.activeTab).find((p) => p.flow === layout.flow);
        if (page?.fit)
          noteMeasuredPageHeight(
            tabId,
            layout.flow,
            page.fit.width,
            continuousPageHeight(layout.heightNeeded),
          );
      }
      // An article an import here just wrote is this editor's to settle, as its writer.
      if (!layout.local && !isArticleSettleClaimed(tabId, layout.flow)) {
        growForAbsentWriter(layout);
        return;
      }
      if (articleEditRefused(d.canEdit, d.activeTab, layout.flow)) return;
      d.tickTabs((ts) => {
        const out = ts.map((t) => {
          if (t.id !== tabId || !articlesOf(t)[layout.flow]) return t;
          // A locked page holds the article as it is: no page added or dropped, no zone moved.
          if (articleEditRefused(true, t, layout.flow)) return t;
          const paged = withWritingRoom(t, layout);
          const settled = withNotesSettled(
            withZonesSettled(paged, layout.flow, layout.zones),
            layout.flow,
            layout.notes,
          );
          if (settled !== t)
            debugLog('[article] layout settled', {
              tabId,
              flow: layout.flow,
              pages: layout.pagesNeeded,
            });
          return settled;
        });
        return out.every((t, i) => t === ts[i]) ? ts : out;
      });
    },
    [tabId, growForAbsentWriter, estimateNarrowHeight],
  );

  // Every article of the tab as it loads may be grown once (a writer who left before settling).
  // So may an article that arrives after the tab did (a template applied to the open tab, Work Tracker 1177): each
  // article is marked once, the first time this tab shows it.
  const loadMarked = useRef(new Set<string>());
  useEffect(() => {
    for (const flow of Object.keys(articlesOf(activeTab))) {
      const key = `${tabId}|${flow}`;
      if (loadMarked.current.has(key)) continue;
      loadMarked.current.add(key);
      markArticleGrow(tabId, flow);
    }
  }, [activeTab, tabId]);
  // An Editor's page coming unlocked (Edit lifting the read lens's lock, or the session's role arriving as an Editor's
  // after the page opened): each continuous page is marked again, so its next layout settles a stale height
  // (docs/specs/030-knowledgebase/blueprints/continuous-page.md "Who settles it, and when"). A mark spent earlier (a
  // layout before the role was known clears it) would otherwise leave the height as it was.
  const couldReshape = useRef(reshape);
  useEffect(() => {
    const was = couldReshape.current;
    couldReshape.current = reshape;
    if (!reshape || was) return;
    for (const p of pagesOf(activeTab))
      if (p.flow && isContinuousPage(p) && articlesOf(activeTab)[p.flow])
        markArticleGrow(tabId, p.flow);
  }, [reshape, activeTab, tabId]);

  useArticleIntake({
    activeTab,
    on,
    // The intake takes elements into the writing: reshaping, an Editor's.
    editable: reshape,
    pages: deps.pages,
    localEditSeq: deps.localEditSeq,
    tickTabs: deps.tickTabs,
  });

  const textBox = (t: Tab, flow: string) =>
    articleTextBox(layOutPages(pagesOf(t)), flow, articlesOf(t)[flow]?.style);
  const textWidth = (t: Tab, flow: string) => textBox(t, flow).width;

  const insertObject = useCallback(
    (flow: string, what: ArticleInsert) => {
      const d = latest.current;
      const handle = articleHandleOf(flow);
      if (!handle || articleEditRefused(d.canEdit, d.activeTab, flow)) return;
      if (what === 'drawing') {
        const res = handle.insertZone(
          {
            zone: 'drawing',
            width: Math.round(textWidth(d.activeTab, flow)),
            height: NEW_DRAWING_HEIGHT,
          },
          null,
        );
        if (!res) return;
        d.commitTabs((ts) =>
          ts.map((t) => (t.id === tabId ? withZoneLanded(t, flow, res).tab : t)),
        );
        // Counted once it went in, never for an insert that found no caret.
        track('Element', 'Added', INSERT_EVENT[what]);
        return;
      }
      // The caret's place, else (the writing never had a caret, or it cannot be measured) the start of the writing:
      // an insert from the menu always lands (Work Tracker 1090).
      const at =
        handle.caretCanvasPoint() ??
        articleTextOrigin(
          layOutPages(pagesOf(d.activeTab)),
          flow,
          articlesOf(d.activeTab)[flow]?.style,
        );
      if (!at) return;
      // Just under the caret's line, so the object lands after the block being written in.
      handle.flush();
      if (what === 'embed') {
        // A live embed spans the text column (links-and-embeds.md "Embeds from other apps", Work Tracker 1386): its
        // left edge at the text's. Its centre stays just under the caret's line, as every insert's does: the writing
        // takes in only an object whose centre is on the page, and a short page ends above a centre pushed half the
        // embed's height down, which left the embed loose (no zone, never shrunk to a phone's column).
        const size = liveEmbedPageSize(textWidth(d.activeTab, flow));
        const left =
          articleTextOrigin(
            layOutPages(pagesOf(d.activeTab)),
            flow,
            articlesOf(d.activeTab)[flow]?.style,
          )?.x ?? at.x;
        d.placeAt(PLACE_INTENT.embed, left + size.width / 2, at.y + 30, size);
      } else d.placeAt(PLACE_INTENT[what], at.x, at.y + 30);
      track('Element', 'Added', INSERT_EVENT[what]);
    },
    [tabId],
  );

  const zoneAction = useCallback(
    (flow: string, zoneId: string, action: ZoneAction) => {
      const d = latest.current;
      if (articleEditRefused(d.canEdit, d.activeTab, flow)) return;
      const apply = (t: Tab): Tab => {
        if ('remove' in action) return withZoneRemoved(t, flow, zoneId);
        if ('float' in action) return withZoneReleased(t, flow, zoneId);
        if ('size' in action) {
          const box = textBox(t, flow);
          return withZoneSize(t, flow, zoneId, action.size, box.width, box.height);
        }
        return withZoneWrap(t, flow, zoneId, action, textWidth(t, flow));
      };
      // A choice already in force (the pressed fit, the same size) is no edit: no undo step.
      if (apply(d.activeTab) === d.activeTab) return;
      articleHandleOf(flow)?.claimLayout();
      if ('remove' in action) track('Element', 'Changed', 'ArticleZoneRemoved');
      else if ('float' in action) {
        track('Element', 'Changed', 'ArticleZoneFloat');
        markZoneReleased(zoneId);
      } else if ('size' in action) track('Element', 'Changed', 'ArticleZoneResized');
      else track('Element', 'Changed', 'ArticleZoneWrap');
      d.commitTabs((ts) => ts.map((t) => (t.id === tabId ? apply(t) : t)));
      debugLog('[article] zone changed', { tabId, flow, zoneId, action });
    },
    [tabId],
  );

  const embed = useCallback(
    (flow: string, ids: readonly string[], wrap: ArticleZoneWrap) => {
      const d = latest.current;
      const handle = articleHandleOf(flow);
      if (!handle || articleEditRefused(d.canEdit, d.activeTab, flow) || ids.length === 0) return;
      const all = d.activeTab.elements;
      const els = all.filter((e) => ids.includes(e.id));
      const { width, height } = textBox(d.activeTab, flow);
      const plan = zonePlanFor(els, all, width, height);
      const res = handle.insertZone(
        {
          zone: plan.zone,
          width: plan.width,
          height: plan.height,
          ...(plan.align ? { align: plan.align } : {}),
        },
        { x: plan.bounds.x + plan.bounds.width / 2, y: plan.bounds.y + plan.bounds.height / 2 },
      );
      if (!res) return;
      track('Element', 'Changed', 'ArticleZoneWrap');
      d.commitTabs((ts) =>
        ts.map((t) => {
          if (t.id !== tabId) return t;
          const landed = withZoneLanded(t, flow, res);
          if (!landed.rect) return landed.tab;
          let next = {
            ...landed.tab,
            elements: withElementsIntoZone(landed.tab.elements, new Set(ids), plan, landed.rect),
          };
          if (wrap !== 'inline') next = withZoneWrap(next, flow, res.id, { wrap }, width);
          return next;
        }),
      );
      debugLog('[article] floating elements put in the writing', { tabId, flow, wrap });
    },
    [tabId],
  );

  // A note on the words picked: while editing, refused as any edit of a locked page is; while reading, the lens's own
  // lock (read mode) is no refusal, a locked page still is.
  const putNote = useCallback(
    (flow: string, kind: ArticleNoteKind, reading: boolean): boolean => {
      const d = latest.current;
      const handle = articleHandleOf(flow);
      const refused = reading
        ? !d.canEdit || articleLocked(d.activeTab, flow)
        : articleEditRefused(d.canEdit, d.activeTab, flow);
      if (!handle || refused) return false;
      const id = crypto.randomUUID();
      const res = handle.markNote(id, kind);
      if (!res) return false;
      track('Element', 'Added', kind === 'action' ? 'ArticleAction' : 'ArticleComment');
      d.commitTabs((ts) =>
        ts.map((t) => {
          if (t.id !== tabId) return t;
          const doc = articlesOf(t)[flow];
          const page = layOutPages(pagesOf(t)).filter((p) => p.flow === flow)[res.place.index];
          if (!doc || !page) return t;
          const corner = articleNoteCorner(page, articleMarginPx(doc.style), res.place);
          const written = withArticleFlow(
            t,
            flow,
            doc.style ? { blocks: res.blocks, style: doc.style } : { blocks: res.blocks },
          );
          return { ...written, elements: [...written.elements, newArticleNote(id, kind, corner)] };
        }),
      );
      if (reading) freshNotes.current.set(id, { tabId, seen: false });
      d.openNote(id, kind);
      debugLog('[article] margin note added', { tabId, flow, kind, reading });
      return true;
    },
    [tabId],
  );
  const addNote = useCallback(
    (flow: string, kind: ArticleNoteKind) => void putNote(flow, kind, false),
    [putNote],
  );
  const addReadingNote = useCallback(
    (flow: string, kind: ArticleNoteKind) => putNote(flow, kind, true),
    [putNote],
  );

  const openNote = useCallback(
    (id: string, kind: ArticleNoteKind) => latest.current.openNote(id, kind),
    [],
  );

  const moveZone = useCallback(
    (flow: string, zoneId: string, near: ZoneMoveTo) => {
      const d = latest.current;
      const handle = articleHandleOf(flow);
      if (!handle || articleEditRefused(d.canEdit, d.activeTab, flow)) return;
      const res = handle.moveZone(zoneId, near);
      if (!res) return;
      track('Element', 'Changed', 'ArticleZoneMoved');
      d.commitTabs((ts) =>
        ts.map((t) => (t.id === tabId ? withZoneMoved(t, flow, zoneId, res) : t)),
      );
      debugLog('[article] zone moved', { tabId, flow, zoneId, index: res.index });
    },
    [tabId],
  );

  const [stylePreview, setStylePreview] = useState<ArticlesView['stylePreview']>(null);
  const setStyle = useCallback(
    (flow: string, change: ArticleStyleChange) => {
      const d = latest.current;
      if (articleEditRefused(d.canEdit, d.activeTab, flow)) return;
      setStylePreview(null);
      // The look or value already chosen is no edit: no undo step.
      if (withArticleStyleChanged(d.activeTab, flow, change) === d.activeTab) return;
      articleHandleOf(flow)?.claimLayout();
      track('Tab', 'Changed', 'look' in change ? LOOK_EVENT[change.look] : 'ArticleStyle');
      d.commitTabs((ts) =>
        ts.map((t) => (t.id === tabId ? withArticleStyleChanged(t, flow, change) : t)),
      );
      debugLog('[article] style changed', { tabId, flow, change });
    },
    [tabId],
  );

  const measured = useMeasuredPageHeights(tabId);

  const undo = useCallback(() => latest.current.undo(), []);
  const redo = useCallback(() => latest.current.redo(), []);
  const onWritingPress = useCallback(() => latest.current.clearSelection(), []);
  const revealCaret = useCallback(
    (r: { x: number; y: number; w: number; h: number }) =>
      latest.current.reveal(r.x, r.y, r.w, r.h),
    [],
  );

  if (!on) return null;
  return {
    flows: articlesOf(activeTab),
    editable,
    reshape,
    onCommit,
    onLayout,
    undo,
    redo,
    focusRequest,
    requestFocus,
    focusTaken,
    revealCaret,
    onWritingPress,
    insertObject,
    zoneAction,
    embed,
    addNote,
    addReadingNote,
    openNote,
    moveZone,
    setStyle,
    stylePreview,
    setStylePreview,
    measured,
  };
}
