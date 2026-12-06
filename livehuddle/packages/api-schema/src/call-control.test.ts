// The calls' control wire (docs/specs/012-collaboration/proximity-audio.md "The wire"; video-and-screen-bubbles.md
// "Share roles"): each op's parser keeps exactly its fields and refuses anything malformed.
import { describe, expect, it } from 'vitest';
import {
  CALL_CLOSED_MIDS_MAX,
  CALL_NOT_HEARD,
  parseCallClosed,
  parseCallSession,
  parseCallStopShare,
} from './call-control';
import { SYSTEM_OP_KINDS } from './room-op-kinds';

describe('parseCallSession', () => {
  const op = { kind: 'call-session', tabId: 't', sessionId: 's1', sessionToken: 'l.abc', extra: 1 };
  it('keeps the session and its proof, nothing else', () => {
    expect(parseCallSession(op)).toEqual({
      kind: 'call-session',
      tabId: 't',
      sessionId: 's1',
      sessionToken: 'l.abc',
    });
  });
  it('refuses a missing or oversized field, and anything else', () => {
    for (const bad of [
      null,
      { ...op, kind: 'call-track' },
      { ...op, tabId: '' },
      { ...op, sessionId: 'x'.repeat(129) },
      { ...op, sessionToken: 3 },
    ])
      expect(parseCallSession(bad)).toBeNull();
  });
});

describe('parseCallStopShare', () => {
  const op = { kind: 'call-stop-share', tabId: 't', targetId: 'p2' };
  it('keeps who is asked to stop', () => {
    expect(parseCallStopShare({ ...op, on: true })).toEqual(op);
    expect(CALL_NOT_HEARD).toBe('not_heard');
  });
  it('refuses a missing target, a long one, or another kind', () => {
    for (const bad of [
      null,
      { ...op, kind: 'avatar-push' },
      { ...op, tabId: 7 },
      { ...op, targetId: '' },
      { ...op, targetId: 'x'.repeat(65) },
    ])
      expect(parseCallStopShare(bad)).toBeNull();
  });
});

// meeting-rooms-and-stage.md "Trust": the room's word that it closed some of this connection's subscriptions.
describe('parseCallClosed', () => {
  it('keeps the mids alone, and is the room’s op only', () => {
    expect(parseCallClosed({ kind: 'call-closed', mids: ['1', '2'], extra: 1 })).toEqual({
      kind: 'call-closed',
      mids: ['1', '2'],
    });
    expect(SYSTEM_OP_KINDS).toContain('call-closed');
  });
  it('refuses no mids, too many, a malformed one, and anything else', () => {
    for (const bad of [
      null,
      { kind: 'call-closed' },
      { kind: 'call-closed', mids: [] },
      { kind: 'call-closed', mids: 'all' },
      { kind: 'call-closed', mids: [3] },
      { kind: 'call-closed', mids: [''] },
      { kind: 'call-closed', mids: ['x'.repeat(17)] },
      {
        kind: 'call-closed',
        mids: Array.from({ length: CALL_CLOSED_MIDS_MAX + 1 }, (_, i) => `${i}`),
      },
      { kind: 'call-minutes', mids: ['1'] },
    ]) {
      expect(parseCallClosed(bad)).toBeNull();
    }
  });
});
