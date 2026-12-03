import { describe, expect, it } from 'vitest';
import { isItemCreate, roomRouteContext, roomRouteIdentity } from './route';

describe('roomRouteIdentity', () => {
  it('carries the caller as plain data, its owner resolved and every absent field null', () => {
    const ctx = {
      accountUserId: 'u1',
      verifiedUserId: null,
      accountEmail: 'a@example.com',
      resolveOwner: () => 'u1',
      token: { id: 'tok' },
      workbench: { id: 'wb' },
      bearer: 'b',
      teams: [{ id: 'team' }],
      grant: { item: 'doc' },
    };
    expect(roomRouteIdentity(ctx)).toEqual({
      accountUserId: 'u1',
      verifiedUserId: null,
      accountEmail: 'a@example.com',
      owner: 'u1',
      token: { id: 'tok' },
      workbench: { id: 'wb' },
      bearer: 'b',
      teams: [{ id: 'team' }],
      grant: { item: 'doc' },
    });
    expect(
      roomRouteIdentity({
        accountUserId: null,
        verifiedUserId: null,
        accountEmail: null,
        resolveOwner: () => null,
      }),
    ).toEqual({
      accountUserId: null,
      verifiedUserId: null,
      accountEmail: null,
      owner: null,
      token: null,
      workbench: null,
      bearer: null,
      teams: null,
      grant: null,
    });
  });
});

describe('roomRouteContext', () => {
  it('rebuilds the context from the identity, the path split and the owner answered', () => {
    const waitUntil = () => {};
    const request = new Request('https://example.com/api/documents/doc/tabs');
    const ctx = roomRouteContext(
      { DB: 1 },
      request,
      { owner: 'u1', token: null, extra: 'x' },
      waitUntil,
      null,
    );
    expect(ctx.segments).toEqual(['api', 'documents', 'doc', 'tabs']);
    expect(ctx.url.pathname).toBe('/api/documents/doc/tabs');
    expect(ctx.resolveOwner()).toBe('u1');
    expect(ctx).toMatchObject({
      env: { DB: 1 },
      request,
      token: null,
      extra: 'x',
      community: null,
      waitUntil,
    });
    expect(ctx).not.toHaveProperty('owner');
  });
});

describe('isItemCreate', () => {
  it('is a POST to the collection itself', () => {
    const at = (method: string, path: string) =>
      new Request(`https://example.com${path}`, { method });
    expect(isItemCreate(at('POST', '/api/documents'), '/api/documents')).toBe(true);
    expect(isItemCreate(at('POST', '/api/documents/doc'), '/api/documents')).toBe(false);
    expect(isItemCreate(at('GET', '/api/documents'), '/api/documents')).toBe(false);
  });
});
