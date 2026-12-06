# Index blueprint defaults

One row per default applied where a spec is silent. Each code is cited in its blueprint's "Defaults ledger".

| #     | Blueprint         | Default applied                                                                                                                        |
| ----- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| IDX1  | index             | the spec names no isolate memory for opens or checked passwords; the code bounds them at 5,000 and 1,000 keys, oldest out first.       |
| IDX2  | index             | the spec leaves the cron minutes open; the daily run is `23 4 * * *` and the frequent one `*/15 * * * *`.                              |
| IDX3  | index             | a cron step that throws is logged and the run goes on to the next step.                                                                |
| IDX4  | items             | a copy reached through a link lands at the root of the copier's own space, in no team.                                                 |
| IDX5  | items             | a move leaves `updated_at` alone; only a rename or a content push moves it.                                                            |
| IDX6  | sharing           | a share password is trimmed before its length is checked, and whitespace alone clears it.                                              |
| IDX7  | sharing           | a password set before the 6-character rule keeps working; only a new one is held to it.                                                |
| IDX8  | inbox             | shown text in a push past its cap is cut rather than refused; ids and times are refused when malformed.                                |
| IDX9  | events            | an event from a clock more than 5 minutes fast is dated now, so it can't pin itself to the top.                                        |
| IDX10 | events            | an empty item tidied away (`reason=empty`) records no `trashed` event.                                                                 |
| IDX11 | trash             | an app that does not answer a tombstone is retried hourly with no give-up; person notices and merges give up after 7 days.             |
| IDX12 | trash             | a person purge is kept and run again for 2 hours after the request, the life of an access token.                                       |
| IDX13 | default-folders   | with no working default an item lands at the root of the person's own space, never a team's.                                           |
| IDX14 | guest-merge       | where a guest and the account both have an open, default or form read, the account's is kept (or the later or further of the two).     |
| IDX15 | guest-merge       | a handed-off item always lands at the root of the person's own space, whatever its old document said.                                  |
| IDX15 | webhooks          | an address given as an IP literal is refused, public or not: the check is by name, resolved at add and at send.                        |
| IDX16 | webhooks          | only port 443 is taken; another port is refused as `webhook_url_invalid`.                                                              |
| IDX17 | webhooks          | a redirect (3xx) gives the delivery up without retrying; other 4xx but 408, 410 and 429 give up too.                                   |
| IDX18 | webhooks          | accounts unreachable holds a team document's webhook deliveries a minute, counting no try.                                             |
| IDX19 | webhooks          | retired with event subscriptions: a card move's push is answered 204 and dropped.                                                      |
| IDX20 | webhooks          | a webhook's deliveries list answers at most 40, newest first.                                                                          |
| IDX21 | webhooks          | retired with the Mentioned event (migration 0014).                                                                                     |
| IDX22 | connected-tabs    | a connection id is `cn_` and 24 random letters and digits.                                                                             |
| IDX23 | connected-tabs    | the open door allows 60 opens a minute per caller.                                                                                     |
| IDX24 | connected-tabs    | the reverse write waits at most 5 seconds for the target app before taking the reverse back.                                           |
| IDX25 | connected-tabs    | Connect Again on a tab that still has a connection replaces it, deleting the old pass.                                                 |
| IDX26 | connected-tabs    | a connected tab's name follows the target's title on open, unless an Editor named it (then `targetName` follows instead).              |
| IDX27 | connected-tabs    | a connection unconfirmed an hour after it was made is swept with its pass, at most 200 every 15 minutes.                               |
| IDX28 | team-audit-log    | the daily run deletes audit rows past the year, the oldest first, 500 a statement, at most 200 statements or a minute.                 |
| IDX29 | team-audit-log    | a team item deleted for good by the Trash's own 30-day purge writes no audit row; its `trashed` row says who sent it there.            |
| IDX30 | team-audit-log    | a deleted team's audit rows stay until the year takes them; nobody can read them, as the team has no admins.                           |
| IDX31 | team-audit-log    | the admins' read pages 50 rows by default, at most 100; a CSV file holds at most 10,000 rows, read 2,000 a query.                      |
| IDX32 | team-audit-log    | the read's `person` filter is who did it, not whom an event is about; `kind` takes one kind.                                           |
| IDX33 | team-audit-log    | when accounts can't name people, the read falls back to the names the events carried rather than failing.                              |
| IDX34 | team-audit-log    | Export CSV joins at most 20 files (200,000 rows), newest first, and says so when more matched.                                         |
| IDX35 | connected-tabs    | the Connect list shows the 40 most recent items across every app (`CONNECT_RECENT_LIMIT`), without paging.                             |
| IDX36 | webhooks          | retired with event subscriptions: `events` and `who` in a body are ignored, never refused.                                             |
| IDX37 | webhooks          | a test delivery's app is `liveworkspace`; Recent Deliveries names it Test.                                                             |
| IDX40 | webhooks          | an Editor link limited to one tab can't manage the item's connections: a rule's message can be about any tab.                          |
| IDX41 | webhooks          | retired with Who Did It.                                                                                                               |
| IDX42 | archive           | Shared with me rows go with the share links an archive deletes: they reach nothing once the link is gone.                              |
| IDX43 | archive           | the daily empty clean-up passes archived items by.                                                                                     |
| IDX44 | archive           | the Drive mirror leaves archived documents out; Download Your Data keeps them.                                                         |
| IDX45 | archive           | an archived item sent to the Trash is restored to Archived.                                                                            |
| IDX46 | archive           | the Archived view takes no lens; Search finds archived documents, with an Archived badge.                                              |
| IDX47 | archive           | Duplicate, Share and Hide from Recent are refused while archived; Rename and Delete are not.                                           |
| IDX48 | webhooks          | an automation send's subject link is kept only on the app's own origin, else dropped (the chat opens the item).                        |
| IDX49 | webhooks          | an automation send with a blank message refuses the push (`invalid_sends`); a blank rule name or subject title reads `Untitled`.       |
| IDX50 | webhooks          | an automation send dated ahead is dated now; one sent again after its delivery was trimmed (20 finished kept) queues again.            |
| IDX51 | approvals         | a closed account's approval rows are anonymised (`deleted`), not deleted, so a request's count of approvers stays true.                |
| IDX52 | approvals         | an approval request's email follows the approver's Actions Assigned to Me switch; approvals have no switch of their own.               |
| IDX53 | request-access    | a closed account's access requests and tries are deleted, not anonymised: a request from no one asks nothing.                          |
| IDX54 | request-access    | a grant defaults to `view` (or the app's default level where it offers no Viewer); the ask names no level.                             |
| IDX55 | request-access    | a team item's request email goes to its maker while they are in the team; the whole team sees it in the Inbox.                         |
| IDX56 | webhooks          | an automation send with neither `subject` nor `card` is about the item alone, not refused.                                             |
| IDX57 | webhooks          | a liveplanner subject is also written as `card` only when its reference ends in a number (a card's); a tab's is not.                   |
| IDX58 | sharing           | a share's email domain matches exactly; a subdomain of a listed domain is not admitted.                                                |
| IDX59 | sharing           | any change to a share's sign-in rule but turning it off sends everyone already in back through the check.                              |
| IDX60 | containing-folder | Open Containing Folder's brief ring goes six seconds after the place opens.                                                            |
| IDX61 | connected-tabs    | a target's Trash takes its tab out of every host, restore puts it back at the end; missed hosts settled every 15 minutes, 100 a state. |
