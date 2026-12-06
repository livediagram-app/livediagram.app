// Whose a preview is (liveworkspace/docs/specs/006-media/previews.md "Only for the reader it names"). What
// `GET /api/previews/items/:id` draws depends on who asks (the whole drawing, a public link's redacted one, or nothing),
// and a browser keeps an answer by its URL alone. So the URL names its reader, `for=<key>`, and the service keeps its
// day-long cache rule only for a URL whose key is the request's own: a copy kept for one person is never handed to
// the next one signed in on the same browser. The key is the same on both sides, worked out here from what the request
// already carries: the token's `sub` (so a renewed token keeps it), or the whole token when it has none, and the share
// code. Dependency-free and DOM-free, for the browser and the Worker alike.

/** The query parameter naming the reader. */
export const PREVIEW_READER_PARAM = 'for';

/** The headers it reads (a `Headers`, or anything with `get`). */
export type ReaderHeaders = { get(name: string): string | null };

const SHARE_CODE = 'X-Share-Code';

// The token's subject, read without checking the signature: the service compares keys only after the index has
// accepted this same token for the item, and a page lying about its own key only partitions its own cache.
function subjectOf(token: string): string | null {
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const plain = payload.replaceAll('-', '+').replaceAll('_', '/');
    const json = JSON.parse(atob(plain + '='.repeat((4 - (plain.length % 4)) % 4))) as unknown;
    const sub = json && typeof json === 'object' ? (json as { sub?: unknown }).sub : undefined;
    return typeof sub === 'string' && sub.length > 0 ? sub : null;
  } catch {
    return null;
  }
}

function readerOf(headers: ReaderHeaders): string {
  const authorization = headers.get('Authorization') ?? '';
  const token = /^Bearer\s+(.+)$/i.exec(authorization)?.[1]?.trim() ?? '';
  const who = token ? (subjectOf(token) ?? `token:${token}`) : '';
  return `${who}\n${headers.get(SHARE_CODE) ?? ''}`;
}

// The last reader worked out, so a page asking for many previews hashes once per token rather than once per preview.
let last: { reader: string; key: Promise<string> } | null = null;

/** The reader's key: 16 hex characters of the SHA-256 of who they are and the share code they read through. */
export function previewReaderKey(headers: ReaderHeaders): Promise<string> {
  const reader = readerOf(headers);
  if (last?.reader === reader) return last.key;
  const key = crypto.subtle
    .digest('SHA-256', new TextEncoder().encode(reader))
    .then((digest) =>
      Array.from(new Uint8Array(digest).subarray(0, 8), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join(''),
    );
  last = { reader, key };
  return key;
}

/** `url` (a preview's address, absolute or a path) naming the reader these headers are. */
export async function withPreviewReader(url: string, headers: ReaderHeaders): Promise<string> {
  const key = await previewReaderKey(headers);
  return `${url}${url.includes('?') ? '&' : '?'}${PREVIEW_READER_PARAM}=${key}`;
}
