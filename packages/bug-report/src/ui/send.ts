// Sending a report, and keeping it while offline (liveworkspace/docs/specs/007-community/bug-reports.md "Sending",
// "Offline"; blueprint bug-reports.md "Behaviour and state"). A report the service never heard is kept in this
// browser (localStorage, per origin, at most BUG_REPORT_QUEUE_MAX) and sent the moment the browser is back online, or
// the next time a page of the app opens. One the service refuses for good is dropped; one refused for now waits.
import {
  BUG_REPORT_PATH,
  BUG_REPORT_QUEUE_KEY,
  BUG_REPORT_QUEUE_MAX,
  type BugReportInput,
} from '../index';

/** How a send ended, as the dialog words it. */
export type SendOutcome =
  | 'sent'
  | 'queued'
  // Offline, and the browser could not keep it.
  | 'unsaved'
  | 'rate_limited'
  | 'unavailable'
  | 'not_saved'
  | 'invalid';

/** One request's answer: sent, never reached the service, or refused with a status. */
type PostAnswer = 'sent' | 'network' | { status: number };

// A refusal the same report would meet again: dropped from the queue rather than retried.
const PERMANENT = new Set([400, 403, 405, 413]);

async function post(
  base: string,
  input: BugReportInput,
  token: string | null,
): Promise<PostAnswer> {
  try {
    const res = await fetch(`${base}${BUG_REPORT_PATH}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(input),
    });
    return res.status === 201 ? 'sent' : { status: res.status };
  } catch {
    return 'network';
  }
}

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

function outcomeOf(status: number): SendOutcome {
  if (status === 429) return 'rate_limited';
  if (status === 503) return 'unavailable';
  if (PERMANENT.has(status)) return 'invalid';
  return 'not_saved';
}

/** Sends the report now, or keeps it when the browser is offline or the service can't be reached. */
export async function sendBugReport(
  base: string,
  input: BugReportInput,
  token: string | null,
): Promise<SendOutcome> {
  if (offline()) return queueReport(base, input) ? 'queued' : 'unsaved';
  const answer = await post(base, input, token);
  if (answer === 'sent') return 'sent';
  if (answer === 'network') return queueReport(base, input) ? 'queued' : 'unsaved';
  return outcomeOf(answer.status);
}

type Queued = { base: string; input: BugReportInput };

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** The reports kept in this browser, oldest first; an unreadable list reads as none. */
export function readQueue(): Queued[] {
  const raw = storage()?.getItem(BUG_REPORT_QUEUE_KEY);
  if (!raw) return [];
  try {
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list)
      ? list.filter(
          (q): q is Queued =>
            !!q && typeof q === 'object' && typeof (q as Queued).base === 'string',
        )
      : [];
  } catch {
    return [];
  }
}

function writeQueue(list: readonly Queued[]): boolean {
  const store = storage();
  if (!store) return false;
  try {
    if (list.length === 0) store.removeItem(BUG_REPORT_QUEUE_KEY);
    else store.setItem(BUG_REPORT_QUEUE_KEY, JSON.stringify(list));
    return true;
  } catch {
    // Full (a screenshot is large): the report is not kept.
    return false;
  }
}

/** Keeps a report to send later; false when the browser can't (full, or BUG_REPORT_QUEUE_MAX kept already). */
export function queueReport(base: string, input: BugReportInput): boolean {
  const list = readQueue();
  if (list.length >= BUG_REPORT_QUEUE_MAX) return false;
  return writeQueue([...list, { base, input }]);
}

let flushing: Promise<void> | null = null;

/**
 * Sends what this browser kept, oldest first, each with the person's token as it is now. Stops at the first report the
 * service can't take yet (offline, rate limited, a fault); drops one it took or refused for good. One flush at a time.
 */
export function flushQueue(getToken: () => Promise<string | null>): Promise<void> {
  if (flushing) return flushing;
  const run = (async () => {
    let list = readQueue();
    while (list.length > 0 && !offline()) {
      const [first, ...rest] = list;
      const answer = await post(first!.base, first!.input, await getToken().catch(() => null));
      if (answer === 'network') break;
      if (answer !== 'sent' && !PERMANENT.has(answer.status)) break;
      list = rest;
      writeQueue(list);
    }
  })();
  // Cleared after it is set: a flush with nothing to await ends before the assignment would otherwise land.
  flushing = run.finally(() => {
    flushing = null;
  });
  return flushing;
}
