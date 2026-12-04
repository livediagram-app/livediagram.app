// A room's comment threads for the data export (liveworkspace/docs/specs/003-accounts/data-export.md "The apps'
// doors"; liveworkspace/docs/specs/002-architecture/architecture.md "One room, five products"): the export door's
// `comments` format. Every thread on every tab, in the tabs' order and each tab's element order, with its comments
// oldest first and each comment's real author id, never redacted: the data export picks out the comments a person
// wrote by it. Read inside the room, from the same tab read the Drive file makes; nothing is written.

import { ANONYMISED_PERSON } from '@liveworkspace/index-client';

/** A comment as an element's thread stores it. */
export type StoredComment = {
  id: string;
  authorId?: string | null;
  authorName?: string | null;
  text: string;
  createdAt: number;
};

/** A comment as the export door answers it (@liveworkspace/index-app ExportThread). */
export type ExportedComment = {
  id: string;
  authorId: string | null;
  authorName: string | null;
  text: string;
  createdAt: number;
};

/** A thread as the export door answers it (@liveworkspace/index-app ExportThread). */
export type ExportedThread = {
  id: string;
  tabId: string;
  tabName: string | null;
  on: string | null;
  resolved: boolean;
  comments: ExportedComment[];
};

/** A comment in the export's shape. An author id is the account or guest that wrote it, null when none was recorded
 *  or a closed account's name was taken off it (`anonymised`, ANONYMISED_PERSON by default). */
export const exportedComment = (
  c: StoredComment,
  anonymised: string = ANONYMISED_PERSON,
): ExportedComment => ({
  id: c.id,
  authorId: c.authorId && c.authorId !== anonymised ? c.authorId : null,
  authorName: c.authorName || null,
  text: c.text,
  createdAt: c.createdAt,
});

type ThreadedElement = {
  id: string;
  commentThread?: { resolved: boolean; comments: readonly StoredComment[] } | null;
};

/** One tab's threads in the export's shape. A thread lives on an element, one per element, so the element names it:
 *  the tab's id beside it keeps it unique across the item, as the same element id may sit on two tabs. A thread with
 *  no comments left is no thread. */
export function exportThreadsOfElements(
  tab: { id: string; name: string },
  elements: readonly unknown[],
  anonymised: string = ANONYMISED_PERSON,
): ExportedThread[] {
  return (elements as readonly ThreadedElement[]).flatMap((el) => {
    const thread = el.commentThread;
    if (!thread?.comments.length) return [];
    const comments = [...thread.comments]
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((c) => exportedComment(c, anonymised));
    return [
      {
        id: `${tab.id}:${el.id}`,
        tabId: tab.id,
        tabName: tab.name,
        on: el.id,
        resolved: thread.resolved,
        comments,
      },
    ];
  });
}

/** A stored tab's threads. A tab with no thread is not parsed (the text holds no `commentThread`); one whose body does
 *  not parse is left out, as the comment listing leaves it out. */
export function exportThreadsOfTabRow(
  row: { id: string; name: string; data: string },
  anonymised: string = ANONYMISED_PERSON,
): ExportedThread[] {
  if (!row.data.includes('"commentThread"')) return [];
  try {
    const body = JSON.parse(row.data) as { elements?: unknown };
    if (!Array.isArray(body.elements)) return [];
    return exportThreadsOfElements(row, body.elements, anonymised);
  } catch (err) {
    console.warn('[export] comments skipped tab', { tabId: row.id, error: String(err) });
    return [];
  }
}

/** Every thread in the item, or `not_found` for an item not started. `more` adds threads a product keeps beside its
 *  tabs (liveknowledge's page threads), after the tabs' own. */
export async function exportRoomComments<
  Row extends { id: string; name: string; data: string },
>(opts: {
  started: () => Promise<boolean>;
  rows: () => Promise<Row[]>;
  anonymised?: string;
  more?: (rows: readonly Row[]) => Promise<ExportedThread[]>;
}): Promise<{ status: 'not_found' } | { status: 'ok'; threads: ExportedThread[] }> {
  if (!(await opts.started())) return { status: 'not_found' };
  const rows = await opts.rows();
  const threads = rows.flatMap((row) => exportThreadsOfTabRow(row, opts.anonymised));
  return { status: 'ok', threads: opts.more ? [...threads, ...(await opts.more(rows))] : threads };
}
