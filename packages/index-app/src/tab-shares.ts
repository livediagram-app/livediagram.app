// A tab shared between items: one tab in several of a person's items at once, an edit in any reaching the others
// (each app's "Add to <Item>", its `tab-<item>-many-to-many.md` spec). Each item's content lives in its own Durable
// Object, so every item holding a shared tab keeps its own copy under the same tab id, and lists the OTHER holders in
// `tab_shares`. A write to the tab (a save, a rename, an agent's changeset, an undo) fills `share_outbox` from a
// trigger, so no write path can forget it; the room's alarm drains it, sending the tab's current name and body to
// each other holder, which keeps the later write (by its time, then by its content, so every holder settles on the
// same one). A copy taken in from another holder is sent on only to holders the sender did not list, which is how a
// holder that joined a moment ago hears of a write made by one that has not yet heard of it.
//
// Holders come and go by message too: `join` tells the others an item now holds the tab, `leave` that one no longer
// does. A holder that answers `gone` (it no longer holds the tab, or no longer exists) is dropped.
//
// The app supplies what only it knows: its link table (`document_tabs`, `plan_tabs`, ...), how it stores a tab taken
// in as a new tab, the rows it derives from a body (stats, image or sheet references, the item's saved time), and
// optionally what travels beside a body (the images the sender may serve). Everything else is here, once.
//
// Cost: a save of a shared tab adds one primary-key read (the trigger's `tab_shares` check). A drain sends at most
// DRAIN_SHARES messages, one Durable Object call each, reading each body once however many holders it goes to. A tab
// is held by at most MAX_TAB_HOLDERS items, so one write fans out to at most MAX_TAB_HOLDERS - 1 calls.
//
// A holder is only ever sent the tab while it is in this item's scope, the same team or the same person's own
// (tab-share-scopes.ts): a drain asks the index once for the scopes it has not heard in the last minute, and detaches
// a holder in another scope instead of sending to it.

import { OUTBOX_MAX_ATTEMPTS, retryDelayMs } from './outbox';
import { shareLeaveStatements } from './share-schedule';
import { createScopeCache, sameItemScope, type ItemScope } from './tab-share-scopes';
import {
  DRAIN_SHARES,
  type ShareAnswer,
  type ShareDb,
  type ShareDrain,
  type ShareMessage,
  type ShareSend,
  type SharedTabBody,
  type SharedTabCopy,
  type SharedTabsCount,
  type TabSharesConfig,
} from './tab-share-types';

// The schema and shapes (tab-share-types.ts) and the standalone parts (share-schedule.ts), from here as before.
export * from './tab-share-types';
export * from './share-schedule';
export * from './tab-share-scopes';

export type TabShares<E> = ReturnType<typeof createTabShares<E>>;

// `connection`: a connected tab's (connected-tabs.ts), which is never shared into another item.
type StoredTab = { name: string; data: string; updated_at: number; connection: string | null };
type ShareRow = {
  id: number;
  kind: 'body' | 'join' | 'leave';
  tab_id: string;
  to_item: string;
  member: string;
  attempts?: number | null;
};

export function createTabShares<E>(config: TabSharesConfig<E>) {
  const { linkTable, itemColumn } = config;
  if (!/^\w+$/.test(linkTable) || !/^\w+$/.test(itemColumn))
    throw new Error('tab-shares: bad table name');
  // The index's answers about scopes, kept a minute for every item this app instance drains (tab-share-scopes.ts).
  const scopeCache = createScopeCache();

  async function storedTab(db: ShareDb, itemId: string, tabId: string): Promise<StoredTab | null> {
    return db
      .prepare(
        `SELECT t.name, t.data, t.updated_at, t.connection FROM tabs t JOIN ${linkTable} l ON l.tab_id = t.id
          WHERE l.${itemColumn} = ? AND t.id = ?`,
      )
      .bind(itemId, tabId)
      .first<StoredTab>();
  }

  async function membersOf(db: ShareDb, tabId: string): Promise<string[]> {
    const { results } = await db
      .prepare('SELECT item_id FROM tab_shares WHERE tab_id = ? ORDER BY item_id')
      .bind(tabId)
      .all<{ item_id: string }>();
    return results.map((r) => r.item_id);
  }

  // One share_outbox key, under a new id when it was already there (a drain in flight then keeps it).
  function enqueue(
    db: ShareDb,
    kind: ShareRow['kind'],
    tabId: string,
    to: string,
    member = '',
  ): D1PreparedStatement[] {
    return [
      db
        .prepare(
          'DELETE FROM share_outbox WHERE kind = ? AND tab_id = ? AND to_item = ? AND member = ?',
        )
        .bind(kind, tabId, to, member),
      db
        .prepare('INSERT INTO share_outbox (kind, tab_id, to_item, member) VALUES (?, ?, ?, ?)')
        .bind(kind, tabId, to, member),
    ];
  }

  const learn = (db: ShareDb, tabId: string, member: string) =>
    db
      .prepare('INSERT OR IGNORE INTO tab_shares (tab_id, item_id) VALUES (?, ?)')
      .bind(tabId, member);

  async function extraOf(env: E, itemId: string, tab: SharedTabBody): Promise<unknown> {
    return config.extra ? config.extra.read(env, itemId, tab) : undefined;
  }

  async function applyExtra(
    env: E,
    itemId: string,
    tab: SharedTabBody,
    extra: unknown,
    now: number,
  ) {
    return config.extra && extra !== undefined
      ? config.extra.apply(env, itemId, tab, extra, now)
      : [];
  }

  // ---------- Joining ----------------------------------------------------------------------------------------

  // The joining item's first step, on the item it joins through: the tab as held here and its holders. Records
  // nothing, so a join that fails part way leaves no holder that holds nothing. Null: no such tab here.
  async function copyOf(env: E, itemId: string, tabId: string): Promise<SharedTabCopy | null> {
    const db = config.db(env);
    const tab = await storedTab(db, itemId, tabId);
    // A connected tab stands for another item and holds nothing of its own to share (connected-tabs.md): it is
    // refused as a tab this item does not have.
    if (!tab || tab.connection) return null;
    const body = { id: tabId, name: tab.name, data: tab.data, updatedAt: tab.updated_at };
    const extra = await extraOf(env, itemId, body);
    return {
      name: tab.name,
      data: tab.data,
      updatedAt: tab.updated_at,
      members: [itemId, ...(await membersOf(db, tabId))],
      ...(extra === undefined ? {} : { extra }),
    };
  }

  // The joining item's own step: the tab as a new tab at the end of its order, under the same id, dated as the copy
  // it took, and the holders it now shares it with. False when it already holds a tab with that id.
  async function take(
    env: E,
    itemId: string,
    tabId: string,
    copy: SharedTabCopy,
  ): Promise<boolean> {
    const db = config.db(env);
    const held = await db.prepare('SELECT 1 AS present FROM tabs WHERE id = ?').bind(tabId).first();
    if (held) return false;
    const position = await db
      .prepare(
        `SELECT COALESCE(MAX(order_index) + 1, 0) AS next FROM ${linkTable} WHERE ${itemColumn} = ?`,
      )
      .bind(itemId)
      .first<{ next: number }>();
    const body = { id: tabId, name: copy.name, data: copy.data, updatedAt: copy.updatedAt };
    const members = copy.members.filter((m) => m !== itemId);
    await db.batch([
      ...config.insertTab(env, itemId, body, position?.next ?? 0),
      // Dated as the copy, not now: a write the holder made since is then newer, and lands here when it comes.
      db.prepare('UPDATE tabs SET updated_at = ? WHERE id = ?').bind(copy.updatedAt, tabId),
      ...members.map((m) => learn(db, tabId, m)),
      ...(await applyExtra(env, itemId, body, copy.extra, Date.now())),
    ]);
    return true;
  }

  // The last step, back on the item joined through: it now shares the tab with `member`, tells the other holders so,
  // and sends `member` the tab again if it changed since `seenUpdatedAt`. False: no such tab here.
  async function recordJoin(
    env: E,
    itemId: string,
    tabId: string,
    member: string,
    seenUpdatedAt: number,
  ): Promise<boolean> {
    const db = config.db(env);
    const tab = await storedTab(db, itemId, tabId);
    if (!tab) return false;
    const others = (await membersOf(db, tabId)).filter((m) => m !== member);
    await db.batch([
      learn(db, tabId, member),
      ...others.flatMap((m) => enqueue(db, 'join', tabId, m, member)),
      ...(tab.updated_at === seenUpdatedAt ? [] : enqueue(db, 'body', tabId, member)),
    ]);
    return true;
  }

  // How many items hold the tab here, this one included (0: none). The link route refuses a join past
  // MAX_TAB_HOLDERS.
  async function holders(env: E, itemId: string, tabId: string): Promise<number> {
    const db = config.db(env);
    if (!(await storedTab(db, itemId, tabId))) return 0;
    return 1 + (await membersOf(db, tabId)).length;
  }

  // ---------- Leaving ----------------------------------------------------------------------------------------

  // Before a tab's delete from this item (shareLeaveStatements below).
  const leaveStatements = (env: E, tabId: string) => shareLeaveStatements(config.db(env), tabId);

  // Every (tab, holder) pair the item shares: an item purged for good says goodbye to each first.
  async function allShares(env: E): Promise<{ tabId: string; to: string }[]> {
    const db = config.db(env);
    const { results } = await db
      .prepare('SELECT tab_id, item_id FROM tab_shares ORDER BY tab_id, item_id')
      .all<{ tab_id: string; item_id: string }>();
    return results.map((r) => ({ tabId: r.tab_id, to: r.item_id }));
  }

  // An item going for good (a purge: the Trash's, Take Offline's, a closed account's) tells the other holders of
  // its shared tabs it left, so their copies stop counting it. Best effort, one call per holder: a holder that misses
  // this hears `gone` the next time it sends here, and drops it then.
  async function leaveAll(env: E, itemId: string, send: ShareSend): Promise<number> {
    const byHolder = new Map<string, ShareMessage[]>();
    for (const { tabId, to } of await allShares(env)) {
      const list = byHolder.get(to) ?? [];
      list.push({ kind: 'leave', tabId });
      byHolder.set(to, list);
    }
    let told = 0;
    for (const [to, messages] of byHolder) {
      try {
        await send(to, messages);
        told += 1;
      } catch (error) {
        console.warn('[tab-shares] leave failed', { itemId, to, error: String(error) });
      }
    }
    return told;
  }

  // ---------- Receiving --------------------------------------------------------------------------------------

  // Whether `incoming` is the later write: by time, then (a tie, from two holders in the same millisecond) by
  // content, so every holder keeps the same one.
  function isLater(
    incoming: { name: string; data: string; updatedAt: number },
    held: StoredTab,
  ): boolean {
    if (incoming.updatedAt !== held.updated_at) return incoming.updatedAt > held.updated_at;
    if (incoming.data !== held.data) return incoming.data > held.data;
    return incoming.name > held.name;
  }

  // What another holder (`from`) sent. One answer per message.
  async function receive(
    env: E,
    itemId: string,
    from: string,
    messages: readonly ShareMessage[],
  ): Promise<ShareAnswer[]> {
    const answers: ShareAnswer[] = [];
    for (const message of messages) answers.push(await receiveOne(env, itemId, from, message));
    return answers;
  }

  async function receiveOne(
    env: E,
    itemId: string,
    from: string,
    message: ShareMessage,
  ): Promise<ShareAnswer> {
    const db = config.db(env);
    const { tabId } = message;
    if (message.kind === 'leave') {
      await db.batch([
        db.prepare('DELETE FROM tab_shares WHERE tab_id = ? AND item_id = ?').bind(tabId, from),
        db.prepare('DELETE FROM share_outbox WHERE tab_id = ? AND to_item = ?').bind(tabId, from),
      ]);
      return 'ok';
    }
    const held = await storedTab(db, itemId, tabId);
    if (!held) return 'gone';
    if (message.kind === 'join') {
      if (message.member !== itemId) await learn(db, tabId, message.member).run();
      return 'ok';
    }
    // A body from a holder this item has not heard of yet (its join is still on its way) makes it one.
    if (!isLater(message, held)) {
      await learn(db, tabId, from).run();
      return 'ok';
    }
    const now = Date.now();
    const body = {
      id: tabId,
      name: message.name,
      data: message.data,
      updatedAt: message.updatedAt,
    };
    // The sender sends to every holder it knows, so this item sends on only to the ones it did not know.
    const informed = JSON.stringify([from, ...message.members]);
    await db.batch([
      learn(db, tabId, from),
      db
        .prepare('UPDATE tabs SET name = ?, data = ?, updated_at = ?, rev = rev + 1 WHERE id = ?')
        .bind(message.name, message.data, message.updatedAt, tabId),
      ...config.bodyTaken(env, itemId, body, now),
      ...(await applyExtra(env, itemId, body, message.extra, now)),
      db
        .prepare(
          `DELETE FROM share_outbox WHERE kind = 'body' AND tab_id = ?
             AND to_item IN (SELECT value FROM json_each(?))`,
        )
        .bind(tabId, informed),
    ]);
    return 'ok';
  }

  // ---------- Sending ----------------------------------------------------------------------------------------

  // Send what share_outbox holds, one message per call, each to the item it is for. A message sent is deleted by the
  // id read, so one written again meanwhile stays; a holder that answered `gone` is dropped, with whatever else was
  // waiting for it about that tab. One that failed stays and waits (outbox.ts retryDelayMs: a minute, doubling, at
  // most an hour), so a holder that keeps failing is not called every minute; after OUTBOX_MAX_ATTEMPTS failures it
  // is parked, kept but never sent, until a write to the tab replaces it. Only keys whose wait is over go.
  //
  // Before anything about a tab goes to a holder, the holder must be in this item's scope (tab-share-scopes.ts): one
  // that is not is detached first, and sent nothing but a `leave`. When the index cannot be asked, a key that needed
  // its answer counts as a failed send.
  async function drain(
    env: E,
    itemId: string,
    send: ShareSend,
    now: number = Date.now(),
  ): Promise<ShareDrain> {
    const db = config.db(env);
    const rows = (
      await db
        .prepare(
          `SELECT id, kind, tab_id, to_item, member, attempts FROM share_outbox
            WHERE attempts < ? AND retry_at <= ? ORDER BY id LIMIT ?`,
        )
        .bind(OUTBOX_MAX_ATTEMPTS, now, DRAIN_SHARES + 1)
        .all<ShareRow>()
    ).results;
    const more = rows.length > DRAIN_SHARES;
    const batch = rows.slice(0, DRAIN_SHARES);
    let sent = 0;
    let failed = 0;

    const scopes = await scopesFor(env, itemId, batch, now);
    const detachedKeys = new Set<string>();
    if (scopes !== 'unavailable')
      for (const row of batch) {
        const key = `${row.tab_id}\n${row.to_item}`;
        if (row.kind === 'leave' || detachedKeys.has(key)) continue;
        if (!crossesScope(scopes, itemId, row.to_item)) continue;
        detachedKeys.add(key);
        await detach(env, itemId, row.tab_id, row.to_item, send);
      }

    const fail = async (row: ShareRow, error: unknown) => {
      const attempts = (row.attempts ?? 0) + 1;
      const park = attempts >= OUTBOX_MAX_ATTEMPTS;
      const log = { itemId, to: row.to_item, kind: row.kind, attempts, error: String(error) };
      if (park) console.warn('[tab-shares] parked', log);
      else console.warn('[tab-shares] send failed', log);
      await db
        .prepare('UPDATE share_outbox SET attempts = ?, retry_at = ? WHERE id = ?')
        .bind(attempts, park ? 0 : now + retryDelayMs(attempts), row.id)
        .run();
      failed += 1;
    };

    // A tab sent to several holders is read once per drain, after any detach, so its holder list is the current one.
    const bodies = new Map<string, Promise<ShareMessage | null>>();
    for (const row of batch) {
      // Its rows went with the detach.
      if (detachedKeys.has(`${row.tab_id}\n${row.to_item}`)) continue;
      if (scopes === 'unavailable' && row.kind !== 'leave') {
        await fail(row, 'scopes unavailable');
        continue;
      }
      let message: ShareMessage | null;
      if (row.kind === 'body') {
        if (!bodies.has(row.tab_id)) bodies.set(row.tab_id, messageOf(env, itemId, row));
        message = await bodies.get(row.tab_id)!;
      } else {
        message = await messageOf(env, itemId, row);
      }
      if (message) {
        let answer: ShareAnswer;
        try {
          [answer = 'ok'] = await send(row.to_item, [message]);
        } catch (error) {
          await fail(row, error);
          continue;
        }
        sent += 1;
        if (answer === 'gone') {
          await db.batch(dropHolderStatements(db, row.tab_id, row.to_item));
          continue;
        }
      }
      await db.prepare('DELETE FROM share_outbox WHERE id = ?').bind(row.id).run();
    }
    return { sent, failed, more, detached: detachedKeys.size };
  }

  // A holder of the tab no longer, with whatever was waiting for it about the tab.
  function dropHolderStatements(db: ShareDb, tabId: string, to: string): D1PreparedStatement[] {
    return [
      db.prepare('DELETE FROM tab_shares WHERE tab_id = ? AND item_id = ?').bind(tabId, to),
      db.prepare('DELETE FROM share_outbox WHERE tab_id = ? AND to_item = ?').bind(tabId, to),
    ];
  }

  // The scopes of this item and of every holder the batch would send a body or a join to: null when there is no index
  // to ask (nothing is checked), 'unavailable' when it could not be asked.
  async function scopesFor(
    env: E,
    itemId: string,
    batch: readonly ShareRow[],
    now: number,
  ): Promise<Map<string, ItemScope | null> | null | 'unavailable'> {
    const lookup = config.scopes?.(env) ?? null;
    const holders = batch.filter((r) => r.kind !== 'leave').map((r) => r.to_item);
    if (!lookup || holders.length === 0) return null;
    try {
      return await scopeCache.scopesOf([itemId, ...holders], lookup, now);
    } catch (error) {
      console.warn('[tab-shares] scopes unavailable', { itemId, error: String(error) });
      return 'unavailable';
    }
  }

  // Whether `to` is known to be in another scope than this item. One the index does not know is not judged: the
  // holder's own `gone` drops it.
  function crossesScope(
    scopes: Map<string, ItemScope | null> | null,
    itemId: string,
    to: string,
  ): boolean {
    if (!scopes) return false;
    const mine = scopes.get(itemId) ?? null;
    const theirs = scopes.get(to) ?? null;
    return mine !== null && theirs !== null && !sameItemScope(mine, theirs);
  }

  // Stop sharing the tab with `to`, a holder in another scope: drop it here, and tell it this item left (best effort;
  // its own drain detaches this item anyway the next time it writes the tab). Each keeps its copy as it is.
  async function detach(env: E, itemId: string, tabId: string, to: string, send: ShareSend) {
    const db = config.db(env);
    await db.batch(dropHolderStatements(db, tabId, to));
    console.warn('[tab-shares] detached', { itemId, to, tabId, reason: 'scope' });
    try {
      await send(to, [{ kind: 'leave', tabId }]);
    } catch (error) {
      console.warn('[tab-shares] leave failed', { itemId, to, error: String(error) });
    }
  }

  // The message a row stands for, read now; null when there is nothing left to say (the tab went since).
  async function messageOf(env: E, itemId: string, row: ShareRow): Promise<ShareMessage | null> {
    if (row.kind === 'leave') return { kind: 'leave', tabId: row.tab_id };
    if (row.kind === 'join') return { kind: 'join', tabId: row.tab_id, member: row.member };
    const db = config.db(env);
    const tab = await storedTab(db, itemId, row.tab_id);
    if (!tab) return null;
    const body = { id: row.tab_id, name: tab.name, data: tab.data, updatedAt: tab.updated_at };
    const extra = await extraOf(env, itemId, body);
    return {
      kind: 'body',
      tabId: row.tab_id,
      name: tab.name,
      data: tab.data,
      updatedAt: tab.updated_at,
      members: [itemId, ...(await membersOf(db, row.tab_id))],
      ...(extra === undefined ? {} : { extra }),
    };
  }

  // ---------- The notice -------------------------------------------------------------------------------------

  // How many of the item's tabs are shared with other items, and with how many items: what deleting it or taking it
  // offline leaves in those (each app's "Shared-tab notice").
  async function count(env: E, itemId: string): Promise<SharedTabsCount> {
    const db = config.db(env);
    const row = await db
      .prepare(
        `SELECT COUNT(DISTINCT s.tab_id) AS tabs, COUNT(DISTINCT s.item_id) AS items
           FROM tab_shares s JOIN ${linkTable} l ON l.tab_id = s.tab_id
          WHERE l.${itemColumn} = ? AND s.item_id <> l.${itemColumn}`,
      )
      .bind(itemId)
      .first<SharedTabsCount>();
    return { tabs: row?.tabs ?? 0, items: row?.items ?? 0 };
  }

  return {
    copyOf,
    take,
    recordJoin,
    holders,
    leaveStatements,
    allShares,
    leaveAll,
    receive,
    drain,
    count,
  };
}
