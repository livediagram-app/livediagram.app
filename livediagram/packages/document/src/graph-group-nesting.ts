// Which nested groups graph input refuses (docs/specs/015-api/mcp-server.md §4.7 `groups`): a group inside itself, a
// group in two groups, nesting deeper than GROUP_NEST_MAX, nesting on a lanes graph (a lane is a row, not a box), and
// a node in two groups neither of which holds the other. Each is named, so the caller can mend that one line.

import { GROUP_NEST_MAX, type GraphCluster } from './graph-authoring';

/** The first nesting the graph cannot be drawn as, in words; undefined when its groups nest well. `groups` are the
 *  graph's groups with every `group` field folded into members (graph-input.ts withNodeGroups). */
export function groupNestingError(
  groups: readonly GraphCluster[],
  options: { lanes: boolean },
): string | undefined {
  const ids = new Set(groups.map((g) => g.id));
  const parent = new Map<string, string>();
  for (const g of groups)
    for (const m of g.members) {
      if (!ids.has(m)) continue;
      if (m === g.id) return `group "${g.id}" lists itself as a member: a group cannot hold itself`;
      if (options.lanes)
        return `group "${g.id}" lists group "${m}": a lanes graph's groups are its lanes, which do not nest`;
      const other = parent.get(m);
      if (other !== undefined && other !== g.id)
        return `group "${m}" is in two groups, "${other}" and "${g.id}": a group sits in one group`;
      parent.set(m, g.id);
    }
  // Up each chain: a loop comes back to where it started; a chain longer than the cap is too deep.
  for (const id of parent.keys()) {
    const chain = [id];
    for (let at = parent.get(id); at !== undefined; at = parent.get(at)) {
      if (chain.includes(at))
        return `groups ${chain.map((c) => `"${c}"`).join(' in ')} in "${at}" hold each other: groups nest without loops`;
      chain.push(at);
    }
    if (chain.length > GROUP_NEST_MAX)
      return `group "${id}" is nested ${chain.length} deep (${chain.map((c) => `"${c}"`).join(' in ')}): groups nest at most ${GROUP_NEST_MAX} deep`;
  }
  // A lanes graph says a node in two lanes in its own words (graph-input.ts graphShapeError).
  if (options.lanes) return undefined;
  const holds = (outer: string, inner: string) => {
    for (let at: string | undefined = inner; at !== undefined; at = parent.get(at))
      if (at === outer) return true;
    return false;
  };
  const groupOf = new Map<string, string>();
  for (const g of groups)
    for (const m of g.members) {
      if (ids.has(m)) continue;
      const other = groupOf.get(m);
      if (other === undefined || other === g.id) {
        groupOf.set(m, g.id);
        continue;
      }
      // Listed in a group and in one that holds it: it sits in the inner one.
      if (holds(other, g.id)) groupOf.set(m, g.id);
      else if (!holds(g.id, other))
        return `node "${m}" is in two groups, "${other}" and "${g.id}": a node sits in one group; list it in the innermost`;
    }
  return undefined;
}
