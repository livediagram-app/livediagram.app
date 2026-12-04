// A call's proof as the room tests wait for it (docs/specs/012-collaboration/proximity-audio.md "The wire"). The room
// checks a `call-session` op off its message handler, its token through the platform's crypto, and the handler
// returns before that lands, so a test cannot await it through the socket. A test file mocks room-call-sessions with
// `withTrackedProofs`, which keeps each proof's promise, and `callProofsSettled` waits for every one: a sleep in its
// place only guessed how long the crypto takes, and a busy runner took longer.
type CallSessions = typeof import('./document-room/room-call-sessions');

const pending: Promise<unknown>[] = [];

export function withTrackedProofs(real: CallSessions): CallSessions {
  return {
    ...real,
    noteCallSession: (...args) => {
      const proof = real.noteCallSession(...args);
      pending.push(proof);
      return proof;
    },
  };
}

/** Every proof sent so far has been checked and kept (or refused). */
export async function callProofsSettled(): Promise<void> {
  while (pending.length > 0) await pending.shift();
}
