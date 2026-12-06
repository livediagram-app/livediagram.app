'use client';

// What a knowledgebase page shows in its writing beside its words: its icon over the title (page-surface.md "The page
// icon"), the meta row under it, and at its foot an empty page's drawing (EmptyPage), Linked From and the page's comment threads (page-comments.md). Drawn through portals into the hosts the writing keeps for them
// (lib/knowledge/page-slots-plugin.ts). A page drawn outside the editor (a test, a preview) has no store, and so
// shows neither.
import { useContext } from 'react';
import { createPortal } from 'react-dom';
import { EditorChromeContext, useEditorChrome } from '@/app/document/[id]/EditorContext';
import type { PageSlots } from '@/lib/knowledge/page-slots-plugin';
import { EmptyPage, isEmptyPage } from './EmptyPage';
import { LinkedFrom } from './LinkedFrom';
import { PageMetaRow } from './PageMetaRow';
import { PageComments } from '@/components/page-comments/PageComments';
import { PageNotesLook } from '@/components/page-notes/PageNotesLook';
import { PageIconHead } from '@/components/page-icon/PageIconHead';
import { RequiredReadingAsk } from '@/components/required-reading/RequiredReadingAsk';
import { RequiredReadingBanner } from '@/components/required-reading/RequiredReadingBanner';

export function PageKnowledgeSlots({ slots }: { slots: PageSlots }) {
  const store = useContext(EditorChromeContext);
  if (!store) return null;
  return (
    <>
      {/* Comments on the writing: closed notes' words plain, detached markers out, the note rows of the selection menu. */}
      <PageNotesLook />
      {createPortal(<PageIconHead />, slots.head)}
      {createPortal(
        <>
          {/* Required Reading's ask, above the meta row (required-reading.md "Where it shows"). */}
          <RequiredReadingBanner />
          {/* The page menu's Require Reading opens its setup here, in a modal. */}
          <RequiredReadingAsk />
          <PageMetaRow />
        </>,
        slots.meta,
      )}
      {createPortal(
        <>
          <EmptyPage />
          <LinkedFrom />
          <CommentsOnceWritten />
        </>,
        slots.foot,
      )}
    </>
  );
}

// An empty page has no Comments, threads or not (page-comments.md "An empty page has no Comments"): they appear once
// the page has some writing, live as it is typed.
function CommentsOnceWritten() {
  const empty = useEditorChrome((s) => isEmptyPage(s.pageTab.articles));
  return empty ? null : <PageComments />;
}
