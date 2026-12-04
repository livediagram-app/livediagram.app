import { describe, expect, it } from 'vitest';
import { makeTestRouteContext } from '../routes/test-route-context';
import type { DocumentGrant } from '../index-service';
import { scopeRefusalOf, tokenRoomRole, withAgentAccess } from './agent-access';

// docs/specs/024-agents/knowledgebase-for-agents.md "Share roles": a token's socket writes only when it acts for an
// Editor, with nothing granted (Work Tracker 1542).
describe('tokenRoomRole', () => {
  it("keeps a person's own role, and an Editor's token's; anyone else's token watches", () => {
    expect(tokenRoomRole('edit', null)).toBe('edit');
    expect(tokenRoomRole('participate', null)).toBe('participate');
    expect(tokenRoomRole(undefined, 'tok_1')).toBeUndefined();
    expect(tokenRoomRole('edit', 'tok_1')).toBe('edit');
    expect(tokenRoomRole('participate', 'tok_1')).toBe('view');
    expect(tokenRoomRole('view', 'tok_1')).toBe('view');
  });
});

describe('withAgentAccess', () => {
  const path = '/api/documents/kb/pages';
  it("settles a token's kind with no read, and leaves a person's request as it is", () => {
    const full = makeTestRouteContext('GET', path, { token: { id: 't' }, agent: 'stored' });
    expect(withAgentAccess(full).agent).toEqual({ readOnly: false });
    const readOnly = makeTestRouteContext('GET', path, {
      token: { id: 't', readOnly: true },
      agent: 'stored',
    });
    expect(withAgentAccess(readOnly).agent).toEqual({ readOnly: true });
    const person = makeTestRouteContext('GET', path, {});
    expect(withAgentAccess(person)).toBe(person);
    // Outside a document's own routes, nothing is settled.
    const list = makeTestRouteContext('GET', '/api/documents', {
      token: { id: 't' },
      agent: 'stored',
    });
    expect(withAgentAccess(list).agent).toBeUndefined();
  });
});

describe('scopeRefusalOf', () => {
  const path = '/api/documents/kb/pages';
  const grant = (level: DocumentGrant['level']): DocumentGrant => ({
    item: 'kb',
    level,
    tab: null,
    sub: 'user_o',
    team: null,
    exp: 0,
    shareCode: null,
    token: 'grant-token',
  });
  const readOnly = (level: DocumentGrant['level']) =>
    makeTestRouteContext('POST', path, {
      token: { id: 't', readOnly: true },
      agent: { readOnly: true },
      grant: grant(level),
    });
  const forbidden = () => Response.json({ error: 'forbidden' }, { status: 403 });

  it("says a read-only token reads alone, naming what its person's role could do, never a scope", async () => {
    for (const [level, needs] of [
      ['edit', 'write'],
      ['participate', 'suggest'],
    ] as const) {
      const res = await scopeRefusalOf(readOnly(level), forbidden());
      const body = await res.json<{ error: string; needs: string; message: string }>();
      expect(body).toMatchObject({ error: 'scope_needed', needs, scopes: ['read'] });
      expect(body.message).toContain('read-only');
      expect(body.message).not.toMatch(/scope|Allow Writing/i);
    }
  });

  it('leaves any other answer as it is', async () => {
    const ctx = readOnly('edit');
    const ok = new Response('{}', { status: 200 });
    expect(await scopeRefusalOf(ctx, ok)).toBe(ok);
    // The engine's own words, and a body that is no JSON.
    const engine = Response.json({ error: 'read_only_token' }, { status: 403 });
    expect(await scopeRefusalOf(ctx, engine)).toBe(engine);
    const text = new Response('no', { status: 403 });
    expect(await scopeRefusalOf(ctx, text)).toBe(text);
    // A full token of an Editor holds its person's role: a 403 is the route's own.
    const full = makeTestRouteContext('POST', path, {
      token: { id: 't' },
      agent: { readOnly: false },
      grant: grant('edit'),
    });
    const refused = forbidden();
    expect(await scopeRefusalOf(full, refused)).toBe(refused);
    // A person's request is never rewritten.
    const person = makeTestRouteContext('POST', path, { grant: grant('edit') });
    expect(await scopeRefusalOf(person, refused)).toBe(refused);
  });
});
