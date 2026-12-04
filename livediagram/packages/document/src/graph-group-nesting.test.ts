import { describe, expect, it } from 'vitest';
import { resolveGraphInput, type GraphInput } from './graph-input';

// docs/specs/015-api/mcp-server.md §4.7 `groups`: what nesting graph input refuses, each naming the ids.

const nodes = [
  { id: 'a', label: 'A' },
  { id: 'b', label: 'B' },
];
const error = (groups: GraphInput['groups'], extra: Partial<GraphInput> = {}) =>
  resolveGraphInput({ graph: { nodes, edges: [], groups, ...extra } }).error;

describe('nested group refusals', () => {
  it('takes a group listed in another, or naming its parent, three deep', () => {
    expect(
      error([
        { id: 'vpc', members: ['az'] },
        { id: 'az', members: ['subnet'] },
        { id: 'subnet', members: ['a'] },
      ]),
    ).toBeUndefined();
    expect(
      error([
        { id: 'vpc', members: ['b'] },
        { id: 'az', group: 'vpc' },
        { id: 'subnet', group: 'az', members: ['a'] },
      ]),
    ).toBeUndefined();
  });

  it('refuses a loop, naming its groups', () => {
    expect(
      error([
        { id: 'x', members: ['y', 'a'] },
        { id: 'y', members: ['x'] },
      ]),
    ).toBe('groups "y" in "x" in "y" hold each other: groups nest without loops');
    expect(error([{ id: 'x', members: ['x', 'a'] }])).toBe(
      'group "x" lists itself as a member: a group cannot hold itself',
    );
  });

  it('refuses a group in two groups', () => {
    expect(
      error([
        { id: 'p', members: ['c'] },
        { id: 'q', members: ['c'] },
        { id: 'c', members: ['a'] },
      ]),
    ).toBe('group "c" is in two groups, "p" and "q": a group sits in one group');
  });

  it('refuses nesting deeper than three', () => {
    expect(
      error([
        { id: 'g1', members: ['g2'] },
        { id: 'g2', members: ['g3'] },
        { id: 'g3', members: ['g4'] },
        { id: 'g4', members: ['a'] },
      ]),
    ).toBe(
      'group "g4" is nested 4 deep ("g4" in "g3" in "g2" in "g1"): groups nest at most 3 deep',
    );
  });

  it('refuses a node in two groups neither holds the other, and takes one listed in a group and its parent', () => {
    expect(
      error([
        { id: 'p', members: ['a'] },
        { id: 'q', members: ['a'] },
      ]),
    ).toBe(
      'node "a" is in two groups, "p" and "q": a node sits in one group; list it in the innermost',
    );
    expect(
      error([
        { id: 'outer', members: ['a', 'inner'] },
        { id: 'inner', members: ['a'] },
      ]),
    ).toBeUndefined();
    expect(
      error([
        { id: 'inner', members: ['a'] },
        { id: 'outer', members: ['inner', 'a'] },
      ]),
    ).toBeUndefined();
  });

  it('refuses nesting on a lanes graph', () => {
    expect(
      error(
        [
          { id: 'l1', members: ['l2', 'a'] },
          { id: 'l2', members: ['b'] },
        ],
        { style: 'lanes' },
      ),
    ).toBe('group "l1" lists group "l2": a lanes graph\'s groups are its lanes, which do not nest');
  });

  it('refuses a group naming a node as its parent, as the shared ids do', () => {
    expect(error([{ id: 'g', group: 'a', members: ['b'] }])).toBe(
      'id "a" names both a node and a group: nodes and groups share one set of ids; give each its own',
    );
  });
});
