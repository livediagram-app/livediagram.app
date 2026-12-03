import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACCESS_CHANGED_CLOSE,
  GRANT_LAPSED_CLOSE,
  ROOM_GRANT_ASK_BEFORE_MS,
} from '@liveworkspace/api-schema/room-wire';
import {
  checkGrants,
  nextGrantDue,
  renewGrant,
  type GrantRenewalRules,
  type GrantSession,
} from './grants';
import { fake, fakeRoom, framesOf } from './testing';

const T0 = 1_800_000_000_000;
type Session = GrantSession & { itemId?: string };

// A stand-in for the index's signature: `G.<claims>`.
const grant = (claims: object) =>
  `G.${btoa(JSON.stringify({ item: 'P', sub: 'user_a', level: 'edit', tab: null, team: null, exp: 0, ...claims }))}`;

function rules(over: Partial<GrantRenewalRules<Session>> = {}): GrantRenewalRules<Session> {
  return {
    service: {
      verifyGrant: async (_env, token, item) => {
        if (!token?.startsWith('G.')) return null;
        const claims = JSON.parse(atob(token.slice(2))) as { item: string };
        return claims.item === item ? (claims as never) : null;
      },
    },
    env: { INDEX_KEY: 'k' },
    itemOf: (s) => s.itemId,
    takeHead: vi.fn(async () => {}),
    armAlarm: vi.fn(),
    ...over,
  };
}

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('the grant clock', () => {
  it('is due at the earliest open session ask, then its lapse once asked', () => {
    const room = fakeRoom<Session>();
    expect(nextGrantDue(room)).toBeNull();
    room.join({ grantExp: T0 + 600_000 });
    const b = room.join({ grantExp: T0 + 300_000, renewAsked: true });
    expect(nextGrantDue(room)).toBe(T0 + 300_000);
    // A socket the room closed is not watched.
    fake(b).readyState = 2;
    expect(nextGrantDue(room)).toBe(T0 + 600_000 - ROOM_GRANT_ASK_BEFORE_MS);
  });

  it('asks once inside the window, closes a lapsed grant, and leaves a session with none', () => {
    const room = fakeRoom<Session>();
    const asking = room.join({ grantExp: T0 + ROOM_GRANT_ASK_BEFORE_MS - 1 });
    const lapsed = room.join({ grantExp: T0 });
    const none = room.join({});
    expect(checkGrants(room, T0)).toBe(1);
    expect(framesOf(asking)).toEqual([
      { kind: 'grant-renew', expiresAt: T0 + ROOM_GRANT_ASK_BEFORE_MS - 1 },
    ]);
    expect(fake(asking).attachment).toMatchObject({ renewAsked: true });
    expect(fake(lapsed).closed).toEqual([GRANT_LAPSED_CLOSE, 'grant-lapsed']);
    expect(room.opRates.has(lapsed)).toBe(false);
    expect(fake(none).sent).toEqual([]);
    expect(checkGrants(room, T0)).toBe(0);
    expect(framesOf(asking)).toHaveLength(1);
  });

  it('keeps going when an asked socket cannot take the mark', () => {
    const room = fakeRoom<Session>();
    const ws = room.join({ grantExp: T0 + 1 });
    fake(ws).serializeAttachment = () => {
      throw new Error('gone');
    };
    expect(checkGrants(room, T0)).toBe(0);
    expect(framesOf(ws)).toHaveLength(1);
  });
});

describe('a renewal', () => {
  const held = {
    itemId: 'P',
    verifiedRole: 'edit' as const,
    tabScope: null,
    grantExp: T0,
    renewAsked: true,
  };

  it('moves the lapse on and takes the head with one saying the same', async () => {
    const room = fakeRoom<Session>();
    const ws = room.join(held);
    const r = rules({ trashed: { kind: 'document-trashed', code: 4004 } });
    await renewGrant(room, ws, grant({ exp: (T0 + 600_000) / 1000, owner: 'user_o' }), r);
    expect(fake(ws).attachment).toMatchObject({ grantExp: T0 + 600_000, renewAsked: false });
    expect(r.takeHead).toHaveBeenCalledWith(expect.objectContaining({ owner: 'user_o' }));
    expect(r.armAlarm).toHaveBeenCalledOnce();
  });

  it('ends the session when the grant says another level', async () => {
    const room = fakeRoom<Session>();
    const ws = room.join(held);
    const other = room.join(held);
    await renewGrant(room, ws, grant({ level: 'view' }), rules());
    expect(fake(ws).closed).toEqual([ACCESS_CHANGED_CLOSE, 'access-changed']);
    expect(fake(other).closed).toBeNull();
  });

  it('ignores a grant that does not check, and does nothing without an env, a session or an item', async () => {
    const room = fakeRoom<Session>();
    const ws = room.join(held);
    await renewGrant(room, ws, 'forged', rules());
    await renewGrant(room, ws, grant({ item: 'Q' }), rules());
    await renewGrant(room, ws, grant({}), rules({ env: null }));
    await renewGrant(room, room.join(null), grant({}), rules());
    await renewGrant(room, room.join({ ...held, itemId: undefined }), grant({}), rules());
    expect(fake(ws).attachment).toEqual(held);
  });

  it("ends the session on a trashed item's grant with the room's trashed close, a document's by default", async () => {
    const room = fakeRoom<Session>();
    const ws = room.join(held);
    const other = room.join(held);
    const trashed = grant({ exp: (T0 + 600_000) / 1000, trashed: true });
    await renewGrant(room, ws, trashed, rules());
    expect(fake(ws).closed).toEqual([4004, 'document-trashed']);
    expect(fake(other).closed).toBeNull();
    await renewGrant(
      room,
      other,
      trashed,
      rules({ trashed: { kind: 'design-trashed', code: 4004 } }),
    );
    expect(fake(other).closed).toEqual([4004, 'design-trashed']);
  });

  it('stops quietly when the socket went while the head was taken', async () => {
    const room = fakeRoom<Session>();
    const ws = room.join(held);
    const r = rules({
      takeHead: async () => {
        fake(ws).attachment = null;
      },
    });
    await renewGrant(room, ws, grant({ exp: (T0 + 600_000) / 1000 }), r);
    expect(r.armAlarm).not.toHaveBeenCalled();
    fake(ws).attachment = held;
    const dying = rules({
      takeHead: async () => {
        fake(ws).dead = true;
      },
    });
    await renewGrant(room, ws, grant({ exp: (T0 + 600_000) / 1000 }), dying);
    expect(dying.armAlarm).not.toHaveBeenCalled();
  });
});
