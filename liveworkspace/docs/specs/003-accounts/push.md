# Phone notifications

On a phone, someone used to hear about a mention, an assignment or a reply only by email. Phone notifications bring
them back while the conversation is still happening. They are Web Push: each site can be installed to the home screen,
and once someone turns phone notifications on, every app can reach that device.

The work is split the same way as the notification emails ([accounts.md "Notification emails"](accounts.md#notification-emails)),
with one difference: **the apps decide when to notify, and the platform delivers.** An app knows its items, their
comments and who can read them, so it picks who hears of what and words the title. The accounts Worker keeps the
devices, each person's switches and the VAPID key, and sends.

## What a notification is about

| Kind          | When                                                                   | Switch (`all` scope) | Mirrors the email      |
| ------------- | ---------------------------------------------------------------------- | -------------------- | ---------------------- |
| `mention`     | a teammate @mentions you in a comment on a team item                   | `pushMentions`       | `notifyMentions`       |
| `action`      | a teammate assigns you an action on an element, or a card on a board   | `pushActionAssigned` | `notifyActionAssigned` |
| `threadReply` | someone replies in a comment thread you started or replied to          | `pushThreadReplies`  | none (new)             |
| `comment`     | someone comments on a diagram, plan, document, design or space you own | `pushComments`       | `notifyComments`       |

The kinds and their switches are plain data in `@liveworkspace/settings/push` (`PUSH_KINDS`, `PUSH_SETTING_KEYS`),
and the switches are `ALL_SETTING_KEYS`, so they hold in every app. Each is on unless turned off: registering a
device is the opt-in. Tips, milestones and invitation answers stay email only.

One event sends a person one notification, the strongest kind first: a mention, then a reply in their thread, then a
comment on what they own. Someone mentioned in a reply on their own item hears of the mention only.

## What it carries

A notification carries a short title and a link, never anything the person can't already read:

- **Title.** Who did it and the item's name: `Ada mentioned you in Roadmap`, `Ada replied in Roadmap`,
  `Ada commented on Roadmap`, `Ada assigned you an action in Roadmap` (`Someone` when there is no name, `Untitled`
  for an item without one), at most 120 characters (`PUSH_TITLE_MAX`). Never the comment's words, an action's name
  or description, or anything else in the item.
- **Body.** The app's name (`liveplanner`), so a lock screen says where it came from.
- **Link.** The exact place: the item, opened at the comment's thread, the card or the action (each app's
  phone-notifications spec gives its links). Only a link on the sending app's own addresses in this deployment is
  sent (`appOrigins`); any other is refused.
- **Tag.** Notifications about the same thread share a tag (`<item>:<thread>`), so a burst of replies is one
  notification on the device, the latest.

## Who hears of it

The app checks each of these before it asks accounts to send (`createPusher` in `@liveworkspace/index-app`,
`src/push.ts`, shared by every app):

- **Accounts only.** Never a guest, never the person who did it. Comments and assignments made with an API token
  (an AI tool, a script) send no phone notification: a scripted burst never buzzes anyone's phone.
- **Only someone who can read the item.** The owner of a personal item, the joined people of a team item's team, or
  someone the index grants it with no team in hand (a share link they opened before; a link with a password counts).
  A team item's maker is one of its team's people like anyone else: once they leave or are removed, the item's
  `ownerId` no longer reaches them (the shared "may this person read this item now" check, `createItemReaders`,
  [one-explorer-contracts.md](../004-index/one-explorer-contracts.md) "Who gets what"). An invited person who has
  not joined, someone removed from the team, or someone whose link was turned off hears nothing. This follows the
  share roles: an Editor, a Participant and a Viewer can all read, so all can be told; nobody without one is.
- **A mention only from inside the team.** As for the email: the item is a team's, the author one of its joined
  people, and each person mentioned one of its people (`teamTargets`); anyone else a comment names is skipped.
- **Not someone already looking at it.** A person with a session in the item's realtime room (it has said hello) is
  left out: the room's env carries `ROOM_PEOPLE`, the person tags of its sessions (`sha256(<item>:<person>)`, as
  each app's `personTagFor` makes them), and the check compares tags, so the room still holds no person's id.
- **At most 50 people an event** (`PUSH_RECIPIENTS_MAX`), which bounds the index asks, and at most 5 new comments a
  save or changeset (`PUSH_COMMENTS_PER_SAVE_MAX`, read by `freshCommentsInThreads`, which also finds who wrote
  earlier in each comment's thread).

Where the events come from, in every app: a tab save, a changeset, and the REST comment routes, for a comment (the
writer's own new comments, as the comment email reads them); the `notify-action` route, for an assignment. The assign
dialog asks `notify-action` for every new teammate assignee, with `email: false` when its Email box is unticked: the
email follows the box, the phone notification goes either way, as the switches decide. The route also takes the
action's `tabId` and `elementId`, for the link.

The app runs all of this after it has answered: in the item room's `waitUntil` for a comment or a save, and in the
room's RPC for an assignment. A failure is logged and never reaches the request.

**One request to accounts a save.** A save, a changeset or a comment route that adds several comments works them out
together (`pushComments`): the item's team is read once, the index is asked once a person, and every notification
the save makes goes to accounts in one `sendPush` call. A comment whose checks fail is logged and left out; the rest
still go.

## Devices

A device is one browser's push subscription, kept per account in `push_device`
(`migrations/0017_push_devices.sql`, `src/push/devices.ts`): its push service endpoint, its two keys, a label, the app it
was turned on in and when it last reached it. **One registration serves every app**: the app is only what the device
list shows, so a phone registered in livediagram also hears of liveplanner's mentions, and tapping one opens
liveplanner's address. Registering the same phone again in another installed app adds a second row (each installed
app is its own subscription), which the list shows with its own app, so either can be removed.

- **Registering** is `POST /api/account/push/devices` `{ endpoint, keys: { p256dh, auth }, label, app }`, answered
  `201 { device }`. One row per endpoint: registering again (new keys, or another account signing in on the same
  browser) updates the row in place and moves it to this account. The endpoint must be https on a known push service
  (FCM, Mozilla, Apple, Windows), with no port or credentials, so the Worker never posts to an address a page chose;
  the keys must be a P-256 point and a 16-byte secret. The label is cleaned like any typed name, at most 80
  characters (`A device` when empty). `app` is `liveworkspace` or one of the four apps; anything else reads as
  `liveworkspace`.
- **At most 10 devices an account** (`MAX_PUSH_DEVICES`): registering another drops the oldest.
- **Listing** is `GET /api/account/push/devices`, answering `{ publicKey, devices: [{ id, label, app,
createdAt, lastSentAt }] }`, newest first. `publicKey` is the deployment's VAPID public key, what the browser subscribes with;
  null when phone notifications are off here (then `POST` answers `503 push_not_configured`).
- **Removing** is `DELETE /api/account/push/devices/<id>`, the person's own devices only (`404` otherwise).
- **Removing this browser's** is `DELETE /api/account/push/devices` `{ endpoint }`, answered `200 { removed: true }`:
  the device with that push service endpoint, only when it is the caller's (`404 not_found` otherwise, so nobody
  learns or removes another account's device by its endpoint; `400 invalid_endpoint` for an address that is no push
  service's). What signing out sends ([Signing out](#signing-out)).
- **Both doors.** These answer the session on liveworkspace.app (a write from its own origin) and the app's bearer
  on an app's address and in the editors (through `/api/workspace/account/*`), like the profile.
- **Gone devices.** A push service that answers `404` or `410` has dropped the subscription, and the device is
  removed. One whose stored keys no longer encrypt is removed too.
- **Closing an account** removes its devices with it (`ON DELETE CASCADE`).

### Signing out

A push subscription belongs to the browser, not to the session, so without this a browser kept getting the last
person's notifications after they signed out, and the next person to use it saw them. Every sign-out
([accounts.md "Signing out"](accounts.md#signing-out)) first runs `forgetPushDevice`
(`@liveworkspace/auth-client/push-sign-out`), one helper for every page:

1. It reads this address's subscription (`serviceWorker.getRegistration('/')`, then `pushManager.getSubscription()`).
   None (the common case, and every browser that never turned phone notifications on): it does nothing more, with no
   request and without registering the worker.
2. It asks accounts to remove the device by its endpoint (`DELETE /push/devices` `{ endpoint }`), while the session
   still holds: through the app's bearer door (`/api/workspace/account`) with a token the app's `POST
/api/auth/token` answers, asked only now that there is a subscription (`askSignOut` does this for an editor, a
   marketing page and the Explorer on an app's address), or the session door on liveworkspace.app. It waits at most 3 seconds (`PUSH_FORGET_TIMEOUT_MS`), and a refusal or no answer
   never holds the sign-out.
3. It unsubscribes the browser, whatever accounts answered, and forgets which device was this one (the Settings
   list's This Device mark). An unsubscribed endpoint is dead at its push service, so a row accounts could not
   remove goes at the next send (the `404` or `410` above).

No server-side backstop: `push_device` does not record the session that registered a row, and tying the two would
take a migration, so the end of a session leaves rows alone and the browser's own unsubscribe is what stops delivery.

## Sending

`POST /api/account/internal/push` `{ notifications: [{ userId, kind, title, url, tag? }] }`, from an app's server by
its client credentials (`sendPush` in `@liveworkspace/auth-client`, beside `notificationRecipients`), up to 250 a
request (`MAX_PUSH_NOTIFICATIONS`: 5 comments a save, each reaching at most 50 people; `sendPush` splits more, and
throws on any refusal, so a caller logs it). The body is checked whole, one bad entry refusing it
(`400` with the reason), and a client that is no app is refused (`403`). It answers `202 { accepted }` at once and
sends after the answer (`waitUntil`, `src/push/deliver.ts`), so neither the app's write nor its call waits on a push
service:

- **The switches.** One read of everyone's `push…` switches in the `all` scope (a read that fails counts as on, as
  a missing one does), and one read of their devices.
- **Quiet hours.** Each notification passes `heldForQuietHours(userId, now)` first. It holds nothing yet; the queued
  quiet-hours card fills it in from the person's hours and zone (`user.timeZone`).
- **Each device** gets one message: the payload `{ title, body, url, tag }` encrypted for it as RFC 8291 says
  (`aes128gcm`, a fresh key pair and salt every message, one 4096-byte record), signed with VAPID (RFC 8292, an ES256
  token for the push service's origin, good for 12 hours, subject the Worker's `BASE_URL`), `TTL` 4 hours and
  `Urgency: normal`. Written on Web Crypto alone (`src/push/web-push.ts`), with no library.
- **Bounds.** At most 200 posts a request (`MAX_PUSH_SENDS_PER_CALL`, the rest dropped and logged), so a save's
  notifications together, 8 at a time,
  each given 10 seconds. One VAPID token per push service a request reaches.
- **After.** One batch removes the gone devices and stamps `last_sent_at` on the rest.

## The app side

Each site serves what it takes to install it and to receive a push (every app's
docs/specs/016-platform/installable-app.md, and [site.md](../010-site/site.md#installing)):

- **A web app manifest** at `/manifest.webmanifest`, `display: standalone`, `id` and `scope` `/`, its icons (the
  scalable mark and 256 and 512 pixel PNGs, for any purpose), and `start_url` `/explorer`, never the marketing page.
  Every page on the address links it: the marketing pages, the editor, and the Explorer (liveworkspace.app's pages,
  whose relative link resolves to the app's own manifest there). Built once in `@liveworkspace/marketing-site`
  (`lib/install.ts`).
- **A push-only service worker** at `/push-worker.js`, registered only when someone presses Turn On, never on page
  load, so no page pays for it. It has **no fetch handler**, so it never answers a request and keeps no offline copy (each app's load-recovery.md). It shows each
  push as a notification (title, the app's name, the site's icon, the tag) and, on a tap, focuses a window already
  at that link or opens the link, on whichever app's address it is.

## Settings

**Notifications** in the Settings panel's Account section ([site.md "Settings"](../010-site/site.md#settings)) has a
**Phone** section beside Email, wherever the panel opens (liveworkspace.app, the Explorer on an app's address, every
editor; `@liveworkspace/settings-ui`, `push/`):

- **Turn On Phone Notifications** asks the browser's permission, subscribes with the deployment's public key and
  registers the device, labelled with its browser and system (`Safari on iOS`), and the app it was turned on in,
  which the list shows by that app's logo (prism and wordmark), never its name as plain text. Where the browser can't, it says why instead: on an iPhone or iPad (an iPad that says it is a Mac counts, by its
  touch points) the app must first be added to the Home Screen and opened from there, and since no page can add
  itself, **Add to Home Screen** in Turn On's place opens the steps: a centred dialog (a bottom sheet on a phone) with
  the hero header and three numbered steps, each with a drawing of where to tap, worded for the device and browser
  (`push/home-screen-guide.ts`): Share at the top right in Safari on an iPad, in the bottom bar in Safari on an
  iPhone, at the right of the address bar in Chrome, behind the menu in Firefox, Edge and the rest; then Add to Home
  Screen; then open it from its new icon and turn these on there. A browser that has blocked notifications must be
  allowed in its settings; a browser with no Web Push can't; a deployment with no VAPID key has phone notifications
  off. Signed in only: like API Tokens, the section shows only where the host offers an account's tools, so a guest or
  a signed-out person sees none. No host draws a Phone section of its own: the panel adds it over its own door (an
  editor's is the app's bearer through its router), so every editor shows it where it shows API Tokens.
- **The four switches**, one per kind, worded as the email ones.
- **Devices**, newest first, each with when it last got a notification (or when it was added) and the logo of the app it was turned on in,
  this browser's marked
  This Device, and Remove (asked once). Removing this browser's device also unsubscribes it here.

## Before deploy

- **VAPID keys.** Make one pair per environment (`node scripts/generate-vapid-keys.ts` in `liveworkspace/apps/accounts`)
  and set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` as secrets on the accounts Worker, production and staging. A
  deployment keeps its pair for good: a new public key leaves every registered device unable to receive. Without
  them, phone notifications are off and say so.
- **The migration.** `0017_push_devices.sql` makes `push_device`; CI applies it before the code.
