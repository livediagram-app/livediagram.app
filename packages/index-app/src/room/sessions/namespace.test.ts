import { describe, expect, it } from 'vitest';
import { localNamespace } from './namespace';

const id = (name: string) =>
  ({
    name,
    equals: (other: { name: string }) => other.name === name,
  }) as unknown as DurableObjectId;

describe('the local namespace', () => {
  it("answers the room's own id with the room, any other through the real binding, and binds its methods", () => {
    const room = { state: { id: id('me') } };
    const real = {
      get: (i: DurableObjectId) => ({ stub: (i as unknown as { name: string }).name }),
      idFromName(this: { tag: string }, name: string) {
        return `${this.tag}:${name}`;
      },
      tag: 'real',
    };
    const ns = localNamespace(room, real as never);
    expect(ns.get(id('me'))).toBe(room);
    expect(ns.get(id('other'))).toEqual({ stub: 'other' });
    const idFromName = ns.idFromName;
    expect(idFromName('x')).toBe('real:x');
    expect((ns as unknown as { tag: string }).tag).toBe('real');
  });

  it('still answers its own id with no binding', () => {
    const room = { state: { id: id('me') } };
    expect(localNamespace(room, undefined).get(id('me'))).toBe(room);
  });
});
