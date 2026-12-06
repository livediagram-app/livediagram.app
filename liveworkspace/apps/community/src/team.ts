import type { Env } from './env';

// The Team mark (liveworkspace/docs/specs/007-community/community.md "The Team mark"): the account ids in the
// COMMUNITY_TEAM_ACCOUNTS secret, whose posts say they come from the people who build the apps. Read per request from
// the post's author, never stored, so a change to the list marks or unmarks every post at once.

export type TeamAccounts = ReadonlySet<string>;

export const NO_TEAM: TeamAccounts = new Set();

// One parse per secret value for the life of the isolate.
let parsed: { raw: string; set: TeamAccounts } | null = null;

export function teamAccounts(env: Pick<Env, 'COMMUNITY_TEAM_ACCOUNTS'>): TeamAccounts {
  const raw = env.COMMUNITY_TEAM_ACCOUNTS ?? '';
  if (!raw.trim()) return NO_TEAM;
  if (parsed?.raw !== raw) {
    const ids = raw
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
    parsed = { raw, set: new Set(ids) };
  }
  return parsed.set;
}

/** `{ team: true }` for a team account's post, else nothing, so the wire shape leaves it out. */
export function teamMark(team: TeamAccounts, accountId: string): { team?: true } {
  return team.has(accountId) ? { team: true } : {};
}
