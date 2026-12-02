import { applyMergedElementOps } from '@liveworkspace/workbench/lib/merged-element-ops';
import type { RemoteOp } from '@liveworkspace/workbench/lib/remote-op-log';
import {
  carryConnection,
  fromSummary,
} from '@liveworkspace/workbench/components/connect/tab-connection';
import {
  settleTabFields,
  applyElementDelta,
  applyElementOps,
  applyRoomElementOp,
  mergeIncomingElement,
  type ElementDelta,
  type ElementOp,
  withPeerPageSteps,
  type Tab,
} from '@livedesign/design';
import { applyPhotoOps, isPhotoPageId, parsePhotoOps, type Photo } from '@livedesign/photo-engine';
import { blankPhoto, pagesOf, photosOf } from '@livedesign/design';
import {
  applyModelOps,
  emptyModel,
  modelsOf,
  parseModelOps,
  type Model,
} from '@livedesign/model-engine';
import type { RoomOp } from '@livedesign/api-schema';
import { META_SKIP, mergeRemoteTab } from './tab-broadcast-ops';

// The design-changing room ops, as a pure function over a tab list.
//
// ONE definition, applied twice (docs/specs/012-collaboration/collab-race-hardening.md): to the tabs on screen when a
// peer's op arrives, and to the autosave's baseline (`lastSavedTabsRef`), the
// record of what peers already have. The baseline used to ignore remote ops,
// so the next local save diffed against a pre-remote snapshot and re-broadcast
// every peer's element in its local, possibly older, form. Applying the same
// op the same way to both keeps them from drifting.
//
// Returns `tabs` itself when the op changes nothing (an op for a tab we don't
// have, an update for a removed element), so callers keep identity and the autosave sees no phantom change.
export function applyRoomOpToTabs(tabs: Tab[], op: RoomOp): Tab[] {
  switch (op.kind) {
    case 'tab': {
      // A peer's whole tab. A tab we don't have yet (they just added it) is
      // appended; otherwise merged, keeping our folder.
      // The op's tabId names the tab: an id inside `tab` that disagrees never turns this tab into another.
      if (!tabs.some((t) => t.id === op.tabId)) return [...tabs, { ...op.tab, id: op.tabId }];
      return updateTab(tabs, op.tabId, (tab) => ({
        ...mergeRemoteTab(tab, op.tab, op.pageSteps),
        id: tab.id,
      }));
    }
    case 'el':
      // ONE element, applied by id (docs/specs/012-collaboration/realtime-conflict-resolution.md). An op for a tab we don't have is
      // dropped: a follow-up `tab` or `design-meta` op brings it in whole.
      return updateTab(tabs, op.tabId, (tab) => {
        // An add / update is merged, not swapped in: ticks and
        // comments reached us as deltas and ours is the merged copy, where the
        // sender's is a snapshot from their last save (docs/specs/012-collaboration/collab-race-hardening.md).
        const elOp =
          op.op.kind === 'update' || op.op.kind === 'add' ? mergeOpOverLocal(tab, op.op) : op.op;
        // A patch (a Participant's change, relayed by the room) touches only the fields it names.
        const elements = applyRoomElementOp(tab.elements, elOp);
        return elements === tab.elements ? tab : { ...tab, elements };
      });
    case 'el-delta':
      return applyDeltaToTabs(tabs, op.tabId, op.elementId, op.delta);
    case 'changeset': {
      // An agent's changeset (docs/specs/024-agents/agent-changesets.md "In the editor"): a tab it
      // created is appended first, then each element op applies exactly as case `el` does. An op
      // relayed without its element ops (over the relay cap) brings only a created tab here: the
      // editor re-fetches the content.
      const ops = op.elementOps ?? [];
      const withTab =
        op.tab && !tabs.some((t) => t.id === op.tabId)
          ? [...tabs, { ...op.tab, id: op.tabId, elements: [] }]
          : tabs;
      if (ops.length === 0) return withTab;
      return applyElementRun(withTab, op.tabId, ops);
    }
    case 'tab-meta':
      // Non-element fields (docs/specs/012-collaboration/realtime-conflict-resolution.md). `folder` stays owned by design-meta
      // (docs/specs/006-design/tab-folders.md).
      return updateTab(tabs, op.tabId, (tab) => {
        // Never a field a patch can't carry (its id, elements, photos): a peer's patch naming them would
        // turn this tab into another or replace its elements wholesale.
        const patch = Object.fromEntries(
          Object.entries(op.patch).filter(([key]) => !META_SKIP.has(key)),
        ) as Partial<Tab>;
        const merged: Tab = { ...tab, ...patch, folder: tab.folder };
        // A page list is applied by its steps over our own pages (docs/specs/012-collaboration/
        // collab-race-hardening.md "Pages"), so a page added here meanwhile stays; from an older sender, it stands whole.
        const pages = 'pages' in patch ? withPeerPageSteps(tab, op.pageSteps, patch.pages) : null;
        if (pages) merged.pages = pages;
        // Fields the sender removed (docs/specs/012-collaboration/collab-race-hardening.md); never one a patch can't touch.
        for (const key of Array.isArray(op.clear) ? op.clear : []) {
          if (!META_SKIP.has(key)) delete (merged as Record<string, unknown>)[key];
        }
        // A peer's patch is untrusted like any incoming tab: its raw-read fields are settled.
        return settleTabFields(merged);
      });
    case 'photo':
      // ONE photo page's layers, applied by layer id (docs/specs/031-photo/photo-store.md "Live
      // sync"): different layers merge, the later commit wins on the same one.
      return updateTab(tabs, op.tabId, (tab) => {
        if (!isPhotoPageId(op.pageId)) return tab;
        const raw: Record<string, Photo> = tab.photos ?? {};
        if ('removed' in op) {
          if (!Object.hasOwn(raw, op.pageId)) return tab;
          const { [op.pageId]: _gone, ...rest } = raw;
          void _gone;
          if (Object.keys(rest).length > 0) return { ...tab, photos: rest };
          const { photos: _drop, ...noPhotos } = tab;
          void _drop;
          return noPhotos;
        }
        const ops = parsePhotoOps(op.ops);
        if (!ops) return tab;
        // A photo this tab has no page for (deleted while the peer painted) is dropped.
        if (!pagesOf(tab).some((p) => p.id === op.pageId && p.kind === 'photo')) return tab;
        const current = photosOf(tab)[op.pageId] ?? blankPhoto();
        const next = applyPhotoOps(current, ops);
        if (next === current) return tab;
        return { ...tab, photos: { ...raw, [op.pageId]: next } };
      });
    case 'model':
      // ONE model page's parts, applied by part id (docs/specs/032-model/model-pages.md "Collaboration"):
      // different parts merge, the later edit wins on the same one.
      return updateTab(tabs, op.tabId, (tab) => {
        const raw: Record<string, Model> = tab.models ?? {};
        if ('removed' in op) {
          if (!Object.hasOwn(raw, op.pageId)) return tab;
          const { [op.pageId]: _gone, ...rest } = raw;
          void _gone;
          if (Object.keys(rest).length > 0) return { ...tab, models: rest };
          const { models: _drop, ...noModels } = tab;
          void _drop;
          return noModels;
        }
        const ops = parseModelOps(op.ops);
        if (!ops) return tab;
        // A model this tab has no page for (deleted while the peer built) is dropped.
        if (!pagesOf(tab).some((p) => p.id === op.pageId && p.kind === 'model')) return tab;
        const had = Object.hasOwn(raw, op.pageId);
        const current = modelsOf(tab)[op.pageId] ?? emptyModel();
        const next = applyModelOps(current, ops);
        if (next === current && had) return tab;
        return { ...tab, models: { ...raw, [op.pageId]: next } };
      });
    case 'design-meta': {
      // Rename / reorder / add / delete. Reorder to match; a new id lands as a
      // placeholder a follow-up `tab` op fills. Unchanged tabs keep identity
      // (the autosave keys off it); design-meta owns folder membership.
      const localById = new Map(tabs.map((t) => [t.id, t] as const));
      // A summary's connection (a connected tab the index added, or connected again) lands on the tab; one that
      // carries none (an agent's rename relay) leaves the tab's own (carryConnection).
      return op.tabs.map((summary) => {
        const local = localById.get(summary.id);
        if (local) {
          const { folder, folderColor } = summary;
          return carryConnection(
            (local.folder ?? undefined) === (folder ?? undefined) &&
              (local.folderColor ?? undefined) === (folderColor ?? undefined)
              ? local
              : { ...local, folder, folderColor },
            summary,
          );
        }
        return fromSummary(
          {
            id: summary.id,
            name: summary.name,
            elements: [],
            folder: summary.folder,
            folderColor: summary.folderColor,
          },
          summary,
        );
      });
    }
    default:
      return tabs;
  }
}

// ONE tick / comment on one element (docs/specs/012-collaboration/collab-race-hardening.md), through the
// pure function every peer runs, so concurrent presses on the same card
// commute. Shared by the receiver above and the sender (useElementDeltas), so
// the two can't apply a delta differently.
export function applyDeltaToTabs(
  tabs: Tab[],
  tabId: string,
  elementId: string,
  delta: ElementDelta,
): Tab[] {
  return updateTab(tabs, tabId, (tab) => {
    const i = tab.elements.findIndex((el) => el.id === elementId);
    if (i === -1) return tab;
    const next = applyElementDelta(tab.elements[i]!, delta);
    if (next === tab.elements[i]) return tab;
    const elements = [...tab.elements];
    elements[i] = next;
    return { ...tab, elements };
  });
}

// A run of element ops on one tab, each merged over the element as the ops before it left it, all applied in one
// pass (applyMergedElementOps): a changeset's ops, or a run of peers' `el` ops an undo snapshot takes together
// (remoteRoomOp). It costs the tab's size plus the ops', not one walk of the tab per op.
function applyElementRun(tabs: Tab[], tabId: string, ops: readonly unknown[]): Tab[] {
  return updateTab(tabs, tabId, (tab) => {
    const elements = applyMergedElementOps(
      tab.elements,
      ops as ElementOp[],
      mergeIncomingElement,
      applyElementOps,
    );
    return elements === tab.elements ? tab : { ...tab, elements };
  });
}

// The op as the undo history logs it (historyApplyRemoteOp, docs/specs/012-collaboration/realtime-conflict-resolution.md
// "Locked decisions"): a pure function of the tabs, and for an element op (a peer's `el`, a changeset that creates
// no tab) the run it can join with the ops beside it, so a snapshot catching up on many of them walks the tab once.
export function remoteRoomOp(op: RoomOp): RemoteOp<Tab[]> {
  const apply = (tabs: Tab[]) => applyRoomOpToTabs(tabs, op);
  const run = elementRunOf(op);
  return run ? Object.assign(apply, { run: { ...run, applyAll: applyElementRun } }) : apply;
}

// The element ops an op applies to one tab whatever else the tabs hold: a non-patch `el` op, or a changeset that
// creates no tab. Anything else is applied alone.
function elementRunOf(op: RoomOp): { key: string; items: readonly ElementOp[] } | null {
  if (op.kind === 'el') return op.op.kind === 'patch' ? null : { key: op.tabId, items: [op.op] };
  if (op.kind === 'changeset' && !op.tab) return { key: op.tabId, items: op.elementOps ?? [] };
  return null;
}

// Replace one tab by id, keeping the array (and so the autosave's identity
// check) when there is no such tab or `fn` changes nothing.
function updateTab(tabs: Tab[], tabId: string, fn: (tab: Tab) => Tab): Tab[] {
  const i = tabs.findIndex((t) => t.id === tabId);
  if (i === -1) return tabs;
  const next = fn(tabs[i]!);
  if (next === tabs[i]) return tabs;
  const out = [...tabs];
  out[i] = next;
  return out;
}

// An incoming add / update, with the element merged over our copy of it when
// we have one. A racing double-add degrades to an update in applyElementOp,
// so it gets the same merge.
function mergeOpOverLocal(tab: Tab, op: Extract<ElementOp, { kind: 'add' | 'update' }>): ElementOp {
  const local = tab.elements.find((e) => e.id === op.element.id);
  if (!local) return op;
  return { ...op, element: mergeIncomingElement(local, op.element) };
}
