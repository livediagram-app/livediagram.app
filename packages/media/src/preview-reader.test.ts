// Whose a preview is (previews.md "Only for the reader it names").
import { describe, expect, it, vi } from 'vitest';
import { PREVIEW_READER_PARAM, previewReaderKey, withPreviewReader } from './preview-reader';

const jwt = (payload: unknown) =>
  ['eyJhbGciOiJFUzI1NiJ9', btoa(JSON.stringify(payload)).replace(/=+$/, ''), 'sig'].join('.');
const key = (headers: Record<string, string>) => previewReaderKey(new Headers(headers));

describe('previewReaderKey', () => {
  it('is the token’s subject, so a renewed token keeps it, and another person’s differs', async () => {
    const ada = await key({ Authorization: `Bearer ${jwt({ sub: 'user_ada', iat: 1 })}` });
    expect(ada).toMatch(/^[0-9a-f]{16}$/);
    expect(await key({ authorization: `bearer ${jwt({ sub: 'user_ada', iat: 2 })}` })).toBe(ada);
    expect(await key({ Authorization: `Bearer ${jwt({ sub: 'user_bea' })}` })).not.toBe(ada);
    // The share code read through is part of it.
    expect(
      await key({ Authorization: `Bearer ${jwt({ sub: 'user_ada' })}`, 'X-Share-Code': 'C1' }),
    ).not.toBe(ada);
  });

  it('falls back to the whole token when it names no subject, and to nobody without one', async () => {
    const opaque = await key({ Authorization: 'Bearer lwt_abc' });
    expect(await key({ Authorization: 'Bearer lwt_abd' })).not.toBe(opaque);
    expect(await key({ Authorization: `Bearer ${jwt({ iat: 1 })}` })).not.toBe(opaque);
    expect(await key({ Authorization: 'Bearer a.%%%.c' })).toMatch(/^[0-9a-f]{16}$/);
    const nobody = await key({});
    expect(await key({ Authorization: 'Basic x' })).toBe(nobody);
    expect(nobody).not.toBe(opaque);
  });

  it('hashes once for a run of previews asked with the same headers', async () => {
    const digest = vi.spyOn(crypto.subtle, 'digest');
    const headers = new Headers({ Authorization: 'Bearer once' });
    await Promise.all([previewReaderKey(headers), previewReaderKey(headers)]);
    await previewReaderKey(headers);
    expect(digest).toHaveBeenCalledOnce();
    digest.mockRestore();
  });
});

describe('withPreviewReader', () => {
  it('adds the key to a path with or without a query', async () => {
    const headers = new Headers({ Authorization: 'Bearer t' });
    const k = await previewReaderKey(headers);
    expect(await withPreviewReader('/api/previews/items/a?v=1', headers)).toBe(
      `/api/previews/items/a?v=1&${PREVIEW_READER_PARAM}=${k}`,
    );
    expect(await withPreviewReader('/api/previews/items/a', headers)).toBe(
      `/api/previews/items/a?for=${k}`,
    );
  });
});
