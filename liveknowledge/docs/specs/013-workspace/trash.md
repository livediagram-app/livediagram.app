# Trash

The Trash is the index's. Deleting a document moves it to the Trash (7 days on Free, 30 on Pro), restorable to its folder, and the index's daily sweep purges it after that, telling liveknowledge to delete the document's content. A trashed item is reached only by its owner and team, so a share link to it grants nothing. The shared Explorer's Trash view offers Restore, Delete Forever and Empty Trash.

**How long (Work Tracker 1582).** The Trash keeps a deleted knowledgebase for as long as its space's owner's tier does: **7
days on Free, 30 days on Pro and Pro for Teams**, and 30 days for everyone while Pro is off
([one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "How long the Trash keeps an item"). My Work's Trash follows the account's own tier,
a team's Trash the team's, whoever deleted the knowledgebase. The purge date is set when the knowledgebase goes in and is only ever
moved later: upgrading moves what is already in the Trash out to 30 days, downgrading shortens nothing already there,
and knowledgebases that were in the Trash before this kept their 30 days. A tier that cannot be learnt counts as 30 days.
The Offline Mode Trash in this browser keeps its 30 days on every tier.

## Deleting

Deleting the document open in the editor (`trashOpenDocument`, `apps/editor/lib/document-delete-undo.ts`, binding the shared `../packages/workbench/src/lib/open-item-delete-undo.ts`) marks it deleted first (`../packages/workbench/src/lib/document-tombstones.ts`), so neither the autosave nor the unload flush writes it back, asks the index to delete it, and leaves for the Explorer at `/explorer?trashed=<id>&title=<name>`, which offers **“Name” deleted** with **Undo** on arrival and drops both from the address once read. The workbench frame's Explorer takes the same document from sessionStorage, kept for one page load. Moving the document open in the editor to Archived (from the Explorer panel's menus or Change Folder's Archived) leaves for the Explorer the same way (`?archived=<id>&title=<name>`), since an archived document is closed: it says "Moved “<name>” to Archived." once, with no Undo (`leaveArchivedItem`, [one-explorer.md "Archiving the open item"](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#archived)). Archiving any other document keeps the editor open.

An editor left open on a document that was trashed has its saves refused (410 `document_trashed`) and shows the deleted state. The same 410 answers every REST and MCP call on a trashed document, an API token's included: the room refuses a token's grant cached from before the trash on the next call ([one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "Where an item stands", Work Tracker 1323), and an archived document's with `409 archived`. Its room admits nobody: a room ticket asked for with a trashed grant is refused with the same 410, and so is a socket upgrade whose ticket says so. API clients list, restore and delete trashed documents at `/api/trash` ([API](../015-api/api.md)), which reads and writes the index.

The document is [one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md); the calls and types are in [one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "Items". The Explorer that shows it is the shared package, [`@liveworkspace/explorer`](../../../../packages/explorer/README.md).

### Open editors

A trash made anywhere (the editor, the Explorer, the REST API, MCP) is the index's: it tells the app where the item
now stands (`POST /api/internal/items/:id/standing`, one-explorer-contracts.md "Where an item stands") off the trash's
own path. On `trashed: true` the api posts `{op: {kind: 'document-trashed'}}` to the document's room (`tellTrashed`,
`@liveworkspace/api-kit/room-access-client`), which sends it from `system` to every session and closes each socket,
as for any `document-trashed` op. Open editors and MCP views show the trashed state at once. The notice is fire-and-forget (a
room that cannot be reached is logged, and its sessions end at their next grant renewal), and the room keeps nothing
of it, so a restore reopens as before.

An archive made anywhere else while the document is open (another tab, the Explorer, MCP `archive_document`, the CLI) ends its
sessions the same way (Work Tracker 1242; [one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#archived)
"Archived from elsewhere while open"). On `archived: true` (and not trashed) the api closes every socket in the room
with `4010` (`ITEM_ARCHIVED_CLOSE`, reason `item-archived`) through its `/close-sessions` door (`{match: 'archived'}`),
sending nothing first: an archived document is its owner's alone. Each editor stops without reconnecting and leaves for
the Explorer (`leaveArchivedElsewhere`): the owner's with "Moved “<name>” to Archived.", anyone else's with "That
document was archived by its owner, so it is no longer open to you." An MCP live view says "This document was archived." and the CLI's room stream ends.
A move between folders, a move out of Archived and a restore close nothing.
