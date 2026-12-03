// Named versions as a room's rules hear and run them, for the apps whose tabs keep versions (livedocuments and
// liveknowledge; their docs/specs/013-workspace/automations.md "Triggers of its own" and "Steps of its own"). The
// events: Version Named and Version Restored, each through queueEvent (one Set lookup unless a rule that is on hears
// the kind), said to be a person's, an agent's or a rule's own step (its `source`, so the chain rules decide whether
// it starts another rule). The steps: Name This Version and Restore a Version, each through the app's own route
// path (handed in as hooks), and `owns`: which versions a rule names are still named. The app hands in its kinds'
// names, its name rules and its version routes; nothing here imports an app.
import { RUN_TAB, type ItemRole } from '../../item';
import type { AutomationPerson } from '../../types';
import { NAME_EMPTY, automationAuthor } from '../item/actions';
import type { ItemActionContext, ItemActionRunner, StepOutcome } from '../item/kit';
import { queueEvent, writerOf, type ItemHost } from './host';

type Host = Pick<ItemHost, 'AUTOMATIONS'>;

// The app's names for the version kinds (its model package's constants).
export interface VersionKinds {
  // Version Named and Version Restored, and the value that carries the version's name.
  named: string;
  restored: string;
  nameData: string;
  // Name This Version and Restore a Version.
  nameStep: string;
  restoreStep: string;
  // The own reference a rule names a version by (`VERSION_REF.field`).
  refField: string;
}

// Whoever a version event names.
export type VersionWho = { by: AutomationPerson; role: ItemRole; rule?: string; chain?: number };

/** A person's or an agent's write: an agent by its token's name. `token`: the API token that wrote, null for a
 *  person. */
export const personWho = (
  author: AutomationPerson,
  token: { name?: string | null } | null,
): VersionWho => writerOf(author, token);

/** A rule's own step: Automation, with the rule's name, tagged with the run's source. */
export const ruleWho = (ctx: Pick<ItemActionContext, 'rule' | 'source'>): VersionWho => ({
  by: automationAuthor(ctx),
  ...ctx.source,
});

/** A tab's version named (`named`) or the tab restored to one (`restored`). `name`: the version's name ('' for an
 *  unnamed one). */
export function queueVersionEvent(
  host: Host,
  kinds: Pick<VersionKinds, 'named' | 'restored' | 'nameData'>,
  kind: 'named' | 'restored',
  input: { tab: string; version: string; name: string | null; who: VersionWho },
): void {
  const at = Date.now();
  queueEvent(host, {
    id: `version_${kind}:${input.version}:${at}`,
    kind: kind === 'named' ? kinds.named : kinds.restored,
    at,
    tab: input.tab,
    ...input.who,
    data: { [kinds.nameData]: input.name ?? '' },
  });
}

const NO_RUN_TAB = 'This run has no tab to name';
const TAB_GONE = 'The tab is gone';
export const VERSION_GONE = 'The version is gone';
const TAB_BUSY = 'The tab kept changing';
export const namesFullWords = (max: number): string => `This tab has ${max} named versions`;

// The app's version routes, as the steps reach them.
export interface VersionStepsInput<Doc extends { tabs: readonly { id: string }[] }, Version> {
  kinds: Pick<VersionKinds, 'nameStep' | 'restoreStep' | 'refField'>;
  // The most named versions a tab keeps.
  namedMax: number;
  // A typed name as the app keeps it.
  truncateName(name: string): string;
  // The Name route's path: `not_found`, `too_many_names`, `tab_busy` or another reason when it refuses.
  nameCurrent(input: {
    tabId: string;
    name: string;
    author: () => AutomationPerson;
    who: () => VersionWho;
  }): Promise<{ ok: true } | { ok: false; reason: string }>;
  // The item with its tabs, or null.
  readDocument(): Promise<Doc | null>;
  // One version of a tab, or null; its name null while unnamed.
  readVersion(tabId: string, versionId: string): Promise<Version | null>;
  versionName(version: Version): string | null;
  // The Restore route's path.
  restore(input: {
    document: Doc;
    tabId: string;
    version: Version;
    author: AutomationPerson;
    who: VersionWho;
  }): Promise<{ status: 200; body: { restored: unknown } } | { status: number; body: unknown }>;
}

type NameStep = { tab: string; name: string };
type RestoreStep = { tab: string; version: string };

const failed = (text: string): StepOutcome => ({ ok: false, text });
const tabName = (ctx: ItemActionContext, id: string): string =>
  ctx.outline.tabs.find((t) => t.id === id)?.name ?? 'the tab';

/** Name This Version and Restore a Version, by kind. */
export function versionStepRunners<Doc extends { tabs: readonly { id: string }[] }, Version>(
  input: VersionStepsInput<Doc, Version>,
): Readonly<Record<string, ItemActionRunner>> {
  const tabGone = (id: string): StepOutcome => ({
    ok: false,
    text: TAB_GONE,
    gone: { kind: 'tab', id },
  });
  const versionGone = (id: string): StepOutcome => ({
    ok: false,
    text: VERSION_GONE,
    gone: { kind: input.kinds.refField, id },
  });

  async function nameVersion(step: NameStep, ctx: ItemActionContext): Promise<StepOutcome> {
    const tabId = step.tab === RUN_TAB ? ctx.tab?.id : step.tab;
    if (!tabId) return failed(NO_RUN_TAB);
    if (!ctx.outline.tabs.some((t) => t.id === tabId)) return tabGone(tabId);
    const name = input.truncateName(ctx.fill(step.name).trim());
    if (!name) return failed(NAME_EMPTY);
    const outcome = await input.nameCurrent({
      tabId,
      name,
      author: () => automationAuthor(ctx),
      who: () => ruleWho(ctx),
    });
    if (outcome.ok)
      return { ok: true, text: `Named the current version of ${tabName(ctx, tabId)} “${name}”` };
    if (outcome.reason === 'too_many_names') return failed(namesFullWords(input.namedMax));
    return outcome.reason === 'tab_busy' ? failed(TAB_BUSY) : tabGone(tabId);
  }

  async function restore(step: RestoreStep, ctx: ItemActionContext): Promise<StepOutcome> {
    const document = await input.readDocument();
    if (!document || !document.tabs.some((t) => t.id === step.tab)) return tabGone(step.tab);
    const version = step.version ? await input.readVersion(step.tab, step.version) : null;
    const versionName = version === null ? null : input.versionName(version);
    // Only a named version is the rule's to restore: one unnamed since is gone to it.
    if (version === null || versionName === null) return versionGone(step.version);
    const result = await input.restore({
      document,
      tabId: step.tab,
      version,
      author: automationAuthor(ctx),
      who: ruleWho(ctx),
    });
    const tab = tabName(ctx, step.tab);
    const named = `“${versionName}”`;
    if (result.status === 200)
      return (result.body as { restored: unknown }).restored
        ? { ok: true, text: `Restored ${tab} to ${named}` }
        : { ok: true, text: `${tab} already matched ${named}` };
    if (result.status === 404) return versionGone(step.version);
    if (result.status === 413) return failed('That version no longer fits a tab');
    return failed(TAB_BUSY);
  }

  return {
    [input.kinds.nameStep]: (action, ctx) => nameVersion(action as unknown as NameStep, ctx),
    [input.kinds.restoreStep]: (action, ctx) => restore(action as unknown as RestoreStep, ctx),
  };
}

// The item's D1, as the `owns` read needs it.
export interface VersionsDb {
  prepare(query: string): {
    bind(...values: unknown[]): { all<T>(): Promise<{ results?: T[] }> };
  };
}

// Ids asked a query at a time: two lists of them, well under a statement's bound parameters.
const OWNS_CHUNK = 40;

/** Which of `ids` are still named versions of the item's tabs (the kit's `owns`, for the version reference): a
 *  named snapshot or a named version row. */
export async function namedVersionsOf(
  db: VersionsDb,
  ids: readonly string[],
): Promise<ReadonlySet<string>> {
  const held = new Set<string>();
  for (let i = 0; i < ids.length; i += OWNS_CHUNK) {
    const chunk = ids.slice(i, i + OWNS_CHUNK);
    const marks = chunk.map(() => '?').join(', ');
    const rows = await db
      .prepare(
        `SELECT m.snapshot_id AS id FROM tab_named_versions m JOIN snapshots s ON s.id = m.snapshot_id
         WHERE m.snapshot_id IN (${marks}) AND s.name IS NOT NULL
       UNION ALL
       SELECT id FROM tab_versions WHERE id IN (${marks}) AND name IS NOT NULL`,
      )
      .bind(...chunk, ...chunk)
      .all<{ id: string }>();
    for (const row of rows.results ?? []) held.add(row.id);
  }
  return held;
}
