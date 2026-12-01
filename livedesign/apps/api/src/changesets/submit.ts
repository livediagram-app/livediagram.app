import { nextOrderIndex } from '@liveworkspace/api-kit/tab-order';
import type { AgentCommentStamp } from '@liveworkspace/index-app';
import { restoreHiddenPeople } from '@liveworkspace/api-kit/hidden-people';
import type {
  ChangesetResponse,
  ChangesetWritten,
  EditRejection,
  LintReport,
} from '@livedesign/api-schema';
import { lintFooterPart } from '@livedesign/page-lint';
import { migrateIncomingTab, type DesignComponent, type Tab } from '@livedesign/design';
import {
  applyEditOperations,
  applyReplace,
  formatResultFooter,
  formatResultLines,
  operationsNeedComponents,
  type ApplySuccess,
} from '@livedesign/edit-operations';
import { readComponents } from '../db/components';
import { rewriteCommentAuthors } from '../comments';
import { lastChangesetRev } from '../db';
import { capStoredName } from '../names';
import { personTagFor } from '../person-tag';
import { readRoomSelections, relayPages, type RoomSelection } from '../room-client';
import type { DesignDTO, DesignEnv } from '../types';
import { afterChangeset } from './after';
import { checkBase, type BaseOutcome } from './plans';
import type { FrontDoor } from './front-door';
import { heldTargets } from '@liveworkspace/api-kit/changeset-plans';
import { lintResult } from './lint';
import { changesetLog, engineLog } from './log';
import { engineRefusal, type ParsedChangeset } from './request';
import { readStoredTab, withRev, type StoredTab } from './stored-tab';
import { pagesRoomOps, TEMPLATE_TAB_FIELDS, writeTabAtRev } from './tab-fields';
import { writeChangeset, type Author } from './write';

// The changeset pipeline (docs/specs/024-agents/agent-changesets.md "The write path"; blueprint "The
// pipeline"): read, compile, check the base, check held, then write at the revision read. A lost
// race repeats once from the read, so the second attempt compiles against the winner's tab.

export const SUBMIT_ATTEMPTS = 2;
// Longer than any id an editor or agent mints, short enough to keep keys sane (CS31).
const TAB_ID_MAX = 128;

type SubmitArgs = {
  env: DesignEnv;
  design: DesignDTO;
  tabId: string;
  request: ParsedChangeset;
  dryRun: boolean;
  author: Author;
  tokenId: string | null;
  // What an agent's new comments are stamped with (inbox-reading.md "AI comments"); null for a person.
  agentComments?: AgentCommentStamp | null;
  tokenName?: string | null;
  frontDoor: FrontDoor;
  waitUntil?: (promise: Promise<unknown>) => void;
};

export type SubmitResult = { status: number; body: unknown };

type Where = { designId: string; tabId: string };

export async function submitChangeset(args: SubmitArgs): Promise<SubmitResult> {
  const { env, design, tabId, request } = args;
  const where: Where = { designId: design.id, tabId };
  if (tabId.length > TAB_ID_MAX) {
    return refusal(422, 'invalid_value', `a tab id holds at most ${TAB_ID_MAX} characters`);
  }
  const components = await componentsFor(env, request);
  for (let attempt = 1; attempt <= SUBMIT_ATTEMPTS; attempt += 1) {
    const [stored, prevRev, selections] = await Promise.all([
      readStoredTab(env, design.id, tabId),
      lastChangesetRev(env, tabId),
      args.tokenId ? readSelections(env, design.id, tabId, args.author.id) : null,
    ]);
    if (!stored) {
      if (request.body.kind !== 'replace') return { status: 404, body: { error: 'not_found' } };
    }
    const compiled = compile(args, stored, selections, components);
    if ('errors' in compiled) return rejected(args, stored, compiled.errors, where);
    const base = checkBase(
      request.base,
      withRev(stored),
      compiled.targets,
      compiled.createdIds,
      request.strict,
    );
    if (!base.ok) return baseRefusal(args, base, where);
    if (args.tokenId) {
      const held = heldTargets(compiled.targets, selections);
      if (held.length > 0) {
        changesetLog('info', '[changeset] held', { ...where, held: held.length });
        args.waitUntil?.(afterChangeset.telemetry(env, 'Held', args.frontDoor));
        return { status: 409, body: { error: 'elements_held', held } };
      }
    }
    const warnings = [...base.warnings, ...compiled.warnings.map((w) => w.code)];
    const lines = formatResultLines(compiled.results);
    if (args.dryRun) {
      changesetLog('info', '[changeset] dry-run', { ...where, targets: compiled.targets.length });
      const lint = lintResult(compiled.tab, where);
      const footer = formatResultFooter({
        dryRun: true,
        rev: stored?.rev ?? 0,
        lint: lintFooterPart(lint),
      });
      return answer({
        dryRun: true,
        changeset: null,
        results: compiled.results,
        text: [...lines, footer].join('\n'),
        warnings,
        lint,
      });
    }
    const next = withServerRules(compiled.tab, stored, args.author, args.agentComments);
    const lint = lintResult(next, where);
    // A template on a tab that exists brings its pages, writing and look with its elements (docs/specs/024-agents/
    // edit-operations.md "replace"): an open editor hears them as it hears an agent's page change.
    const fieldOps =
      stored && request.body.kind === 'replace' && 'template' in request.body.replace
        ? pagesRoomOps(stored.tab, next, TEMPLATE_TAB_FIELDS)
        : [];
    const outcome = await writeChangeset(env, {
      designId: design.id,
      tabId,
      stored,
      next,
      // A new tab goes one past the highest place held, not at the count (docs/specs/006-design/per-tab-storage.md
      // "New tabs and the tab order"): after a middle tab's delete the count is the last tab's own place.
      orderIndex: stored?.orderIndex ?? nextOrderIndex(design.tabs),
      author: args.author,
      tokenId: args.tokenId,
      tokenName: args.tokenName ?? null,
      summary: request.summary,
      baseRev: request.base?.rev ?? null,
      rebasedOver: base.rebasedOver,
      prevRev,
      results: compiled.results,
      textFor: (written) => [...lines, writtenFooter(written, design.id, lint)].join('\n'),
      revertOf: null,
    });
    if (outcome.kind === 'stale') {
      changesetLog('warn', '[changeset] lost-race', { ...where, attempt });
      continue;
    }
    if (outcome.kind === 'too_large')
      return refusal(413, 'too_large', 'the changeset or the tab it leaves is over the cap');
    if (outcome.kind === 'unchanged' && stored && fieldOps.length > 0) {
      // No element changed, so no changeset records the write: the tab is written as an agent's page change is.
      const w = await writeTabAtRev(env, {
        designId: design.id,
        tabId,
        stored,
        next,
        author: args.author,
        tokenId: args.tokenId,
        tokenName: args.tokenName ?? null,
      });
      if (w.kind === 'stale') {
        changesetLog('warn', '[changeset] lost-race', { ...where, attempt });
        continue;
      }
      if (w.kind === 'too_large')
        return refusal(413, 'too_large', 'the changeset or the tab it leaves is over the cap');
      await relayPages(env, design.id, fieldOps, '[changeset]');
      changesetLog('info', '[changeset] tab-fields', { ...where, rev: w.rev });
      return answer({
        dryRun: false,
        changeset: null,
        results: compiled.results,
        text: [
          ...lines,
          `the tab's pages, writing and look changed (rev ${w.rev}); no element did, so no changeset was recorded`,
        ].join('\n'),
        warnings,
        lint,
      });
    }
    if (outcome.kind === 'unchanged') {
      // Nothing to write, record or relay (CS11).
      return answer({
        dryRun: false,
        changeset: null,
        results: compiled.results,
        text: [...lines, 'nothing changed'].join('\n'),
        warnings,
        lint: null,
      });
    }
    if (fieldOps.length > 0) await relayPages(env, design.id, fieldOps, '[changeset]');
    changesetLog('info', '[changeset] applied', {
      ...where,
      changesetId: outcome.written.id,
      rev: outcome.written.rev,
      rebasedOver: outcome.written.rebasedOver,
      ...outcome.record.counts,
      agent: args.tokenId !== null,
    });
    args.waitUntil?.(
      afterChangeset.run(env, {
        design,
        author: args.author,
        next,
        stored: stored?.tab ?? null,
        agent: args.tokenId !== null,
        frontDoor: args.frontDoor,
        action: 'Applied',
      }),
    );
    return answer({
      dryRun: false,
      changeset: outcome.written,
      results: compiled.results,
      text: outcome.text,
      warnings,
      lint,
    });
  }
  return refusal(409, 'tab_busy', 'the tab kept changing; read it again and resubmit');
}

export function writtenFooter(
  written: ChangesetWritten,
  designId: string,
  lint: LintReport | null,
): string {
  return formatResultFooter({
    dryRun: false,
    previousRev: written.previousRev,
    rev: written.rev,
    rebasedOver: written.rebasedOver,
    changesetId: written.id,
    designId,
    lint: lintFooterPart(lint),
  });
}

// The selections on the tab, the agent owner's own marked by their person tag.
async function readSelections(
  env: DesignEnv,
  designId: string,
  tabId: string,
  ownerId: string,
): Promise<RoomSelection[] | null> {
  return readRoomSelections(env, designId, tabId, await personTagFor(designId, ownerId));
}

// The design's mains, read only when an operation places or detaches a component instance
// (docs/specs/024-agents/edit-operations.md "Components"); every other changeset costs no extra read.
function componentsFor(
  env: DesignEnv,
  request: ParsedChangeset,
): Promise<DesignComponent[] | null> {
  const body = request.body;
  if (body.kind === 'replace' || !operationsNeedComponents(body.operations))
    return Promise.resolve(null);
  return readComponents(env);
}

function compile(
  args: SubmitArgs,
  stored: StoredTab | null,
  selections: readonly RoomSelection[] | null,
  components: readonly DesignComponent[] | null,
): ApplySuccess | { errors: EditRejection[] } {
  const options = {
    // What the owner has selected: what `selected` reads; null when the room was not read.
    selected: selections ? selections.filter((s) => s.mine).flatMap((s) => s.elementIds) : null,
    log: engineLog({ designId: args.design.id, tabId: args.tabId }),
  };
  const body = args.request.body;
  if (body.kind === 'replace') {
    return applyReplace(stored?.tab ?? null, body.replace, {
      ...options,
      tabId: args.tabId,
      name: body.name ?? 'Tab',
      ...(body.theme ? { themeId: body.theme } : {}),
      ...(body.finish ? { finish: body.finish } : {}),
    });
  }
  if (!stored)
    return { errors: [{ code: 'target_not_found', details: ['the tab does not exist'] }] };
  return applyEditOperations(stored.tab, body.operations, {
    ...options,
    ...(components ? { components } : {}),
  });
}

// The engine refused. When the base is behind, a conflict over what the agent read wins: that is
// what the agent must re-read for (CS13).
function rejected(
  args: SubmitArgs,
  stored: StoredTab | null,
  errors: EditRejection[],
  where: Where,
): SubmitResult {
  const base = args.request.base;
  if (base && stored && base.rev < stored.rev) {
    const early = checkBase(base, withRev(stored), [], [], args.request.strict);
    if (!early.ok) return baseRefusal(args, early, where);
  }
  changesetLog('info', '[changeset] rejected', {
    ...where,
    codes: errors.map((e) => e.code).join(','),
  });
  const r = engineRefusal(errors);
  return { status: r.status, body: r.body };
}

// The rules every tab write meets (CS30): migrated elements, a created tab's name capped, new comments credited to the author whatever the body claimed.
export function withServerRules(
  tab: Tab,
  stored: StoredTab | null,
  author: Author,
  agent: AgentCommentStamp | null = null,
): Tab {
  // Every id a Viewer's copy had hidden, put back from the stored tab (share-roles.md "Ids a Viewer sees").
  const migrated = restoreHiddenPeople(migrateIncomingTab(tab) as Tab, stored?.tab ?? null);
  const previous = stored?.tab.elements ?? [];
  const elements = rewriteCommentAuthors(migrated.elements, previous, {
    id: author.id,
    name: author.name,
    color: author.color,
    agent,
    createdAt: 0,
  });
  const name = stored ? stored.tab.name : capStoredName(migrated.name, null, 'tab');
  return { ...migrated, name, elements };
}

function baseRefusal(
  args: SubmitArgs,
  outcome: Exclude<BaseOutcome, { ok: true }>,
  where: Where,
): SubmitResult {
  if (outcome.status === 409 || outcome.status === 412) {
    changesetLog('info', '[changeset] conflict', {
      ...where,
      conflicts: outcome.status === 409 ? outcome.conflicts.length : 0,
      strict: args.request.strict,
    });
    if (args.tokenId)
      args.waitUntil?.(afterChangeset.telemetry(args.env, 'Conflicted', args.frontDoor));
  }
  const { ok: _ok, status, ...body } = outcome;
  return { status, body };
}

function refusal(status: number, error: string, message: string): SubmitResult {
  return { status, body: { error, message } };
}

function answer(body: ChangesetResponse): SubmitResult {
  return { status: 200, body };
}
