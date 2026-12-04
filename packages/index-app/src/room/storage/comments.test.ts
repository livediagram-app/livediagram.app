import { ANONYMISED_PERSON } from '@liveworkspace/index-client';
import { describe, expect, it, vi } from 'vitest';
import {
  exportRoomComments,
  exportThreadsOfElements,
  exportThreadsOfTabRow,
  exportedComment,
} from './comments';

const GONE = 'anonymised';
const comment = (id: string, createdAt: number, authorId: string | null = 'u1') => ({
  id,
  authorId,
  authorName: authorId ? 'Ada' : '',
  text: id,
  createdAt,
});

describe('exportedComment', () => {
  it('keeps a real author id, and drops an anonymised one, an absent one and an empty name', () => {
    expect(exportedComment(comment('c', 1), GONE)).toEqual({
      id: 'c',
      authorId: 'u1',
      authorName: 'Ada',
      text: 'c',
      createdAt: 1,
    });
    expect(exportedComment(comment('c', 1, GONE), GONE).authorId).toBeNull();
    // The anonymised person is the index's own by default.
    expect(exportedComment(comment('c', 1, ANONYMISED_PERSON)).authorId).toBeNull();
    expect(exportedComment(comment('c', 1, null), GONE)).toMatchObject({
      authorId: null,
      authorName: null,
    });
  });
});

describe('exportThreadsOfElements', () => {
  it('answers each thread with comments, oldest first, named by its tab and element', () => {
    const elements = [
      { id: 'e1', commentThread: { resolved: true, comments: [comment('b', 2), comment('a', 1)] } },
      { id: 'e2', commentThread: { resolved: false, comments: [] } },
      { id: 'e3' },
    ];
    expect(exportThreadsOfElements({ id: 't1', name: 'One' }, elements, GONE)).toEqual([
      {
        id: 't1:e1',
        tabId: 't1',
        tabName: 'One',
        on: 'e1',
        resolved: true,
        comments: [exportedComment(comment('a', 1), GONE), exportedComment(comment('b', 2), GONE)],
      },
    ]);
  });
});

describe('exportThreadsOfTabRow', () => {
  it('parses only a body with a thread, and leaves out one that does not parse or has no elements', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const row = (data: string) => ({ id: 't1', name: 'One', data });
    expect(exportThreadsOfTabRow(row('{"elements":[]}'), GONE)).toEqual([]);
    expect(exportThreadsOfTabRow(row('{"commentThread" broken'), GONE)).toEqual([]);
    expect(warn).toHaveBeenCalledOnce();
    expect(exportThreadsOfTabRow(row('{"commentThread":1}'), GONE)).toEqual([]);
    const thread = { resolved: false, comments: [comment('a', 1)] };
    expect(
      exportThreadsOfTabRow(
        row(JSON.stringify({ elements: [{ id: 'e', commentThread: thread }] })),
        GONE,
      ),
    ).toHaveLength(1);
    warn.mockRestore();
  });
});

describe('exportRoomComments', () => {
  const rows = [
    {
      id: 't1',
      name: 'One',
      data: JSON.stringify({
        elements: [{ id: 'e', commentThread: { resolved: false, comments: [comment('a', 1)] } }],
      }),
    },
  ];

  it('answers not_found for an item not started', async () => {
    const read = vi.fn(async () => rows);
    expect(
      await exportRoomComments({ started: async () => false, rows: read, anonymised: GONE }),
    ).toEqual({
      status: 'not_found',
    });
    expect(read).not.toHaveBeenCalled();
  });

  it("answers every tab's threads, then the product's own after them", async () => {
    const plain = await exportRoomComments({
      started: async () => true,
      rows: async () => rows,
      anonymised: GONE,
    });
    expect(plain).toMatchObject({ status: 'ok', threads: [{ id: 't1:e' }] });
    const more = await exportRoomComments({
      started: async () => true,
      rows: async () => rows,
      anonymised: GONE,
      more: async (read) => [
        {
          id: `${read[0]!.id}:page:p`,
          tabId: 't1',
          tabName: 'One',
          on: null,
          resolved: false,
          comments: [],
        },
      ],
    });
    expect(more).toMatchObject({ status: 'ok', threads: [{ id: 't1:e' }, { id: 't1:page:p' }] });
  });
});
