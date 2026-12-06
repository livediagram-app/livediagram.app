# Community

Every liveworkspace product has a Community: **livediagram**, **liveplanner**, **livedocuments**,
**livedesign**, **livehuddle** (owner, 2026-11-02; launched with Work Tracker #189) and **liveknowledge** (since its
registration, [liveknowledge's platform registration](../../../../liveknowledge/docs/specs/016-platform/platform-registration.md)). Each keeps its listings in one service, whose API is **liveworkspace.app/api/community**. The
service stores them in its own D1 database. The pages are liveworkspace.app's too: one Community page, built once in
the site and served under every app's address by that app's router, the way the Explorer is (owner, 2026-11-06; "One
page for every app" below). On an app's address it shows that app's posts first, with All Apps a click away; on
liveworkspace.app it shows every app's.

```
packages/community               @liveworkspace/community: apps, vocabulary, limits, search grammar, wire shapes
packages/community-site          @liveworkspace/community-site: the routers' Community step (head, sitemap)
liveworkspace/apps/community     the API Worker (@liveworkspace/community-service) and its D1 migrations
liveworkspace/apps/site          the Community page (/community, /community/post), with the rest of liveworkspace.app
```

Before October 2026, livediagram, livedocuments and livedesign each kept their posts, likes, copies and reports in
their own database and answered `/api/community/*` themselves. Those tables are gone (each app's migration 0100), and
livedocuments and livedesign lost their Community with them while the products split into their own sites. Nothing
was carried over: the service started empty, and every app's Community now stands on it.

## Every app's Community

Each app offers the same Community, in its own words and look, built from the same shared pieces (below,
"Shared pieces"). The product specs say what differs: livediagram's
[025-community](../../../../livediagram/docs/specs/025-community/community.md), liveplanner's
[025-community](../../../../liveplanner/docs/specs/025-community/community.md), livedocuments'
[025-community](../../../../livedocuments/docs/specs/025-community/community.md), livedesign's
[025-community](../../../../livedesign/docs/specs/025-community/community.md) and livehuddle's
[025-community](../../../../livehuddle/docs/specs/025-community/community.md).

- **Publishing**: a signed-in owner shares a document of theirs to the Community from the **Community** tab of
  the Share dialog, beside Passes. The tab is the same wherever the Share dialog opens: in the app's editor, in the
  app's Explorer, and in the Explorer on liveworkspace.app, for every app's documents. It is offered for the owner's
  personal documents; a team library's document says it can't be shared to the Community. The publish dialog it
  opens (`CommunityPublishDialog`, **Share to Community** or **Edit Listing**) wears the [dialog hero
  header](../004-index/dialog-hero-header.md), its one line "Show what you made for others to find and copy.", then
  the app's Help and the close. Its art is the work going up on the gallery's shelf: rings from the top right, a
  spotlight; a shelf along the foot in the bottom right, the owner's card (an accent sparkle on its corner) rising onto
  it between two others; a heart in the bottom left with two sparkles, the likes it will gather; a sparkle is its
  mark. On a phone, where the dialog is a sheet, the band runs up under the grab handle.
- **The gallery**: the Community page at `/community` on the app's site (liveworkspace.app's page, served there by
  the app's router): search, categories, tags, sorts and My Shares; a post page with a read-only preview, Make a
  Copy, likes and reports.
- **The landing page**: the app's home page carries a **From the Community** section, its six featured posts (the
  most liked over three months, topped up) leading to the gallery. Until an app's Community has six to feature, or
  while its service cannot be reached, the section is not shown at all: a half-empty showcase sells it short.
- **Tags**: one rule for every app, run by the publish dialog as you type and by the service (authoritative):
  letters and digits of any script are kept (`café`, `日本語`, `हिन्दी`), lowercased the same way in every browser and
  NFC-normalised, so a tag publishes, searches and links the same however it was typed; livediagram's
  [025-community](../../../../livediagram/docs/specs/025-community/community.md#tags) "Tags" has the detail.
- **The link's doors**: the read-only view, the card image and copying, through a community link the post owns.
- **Moderation**: reports alone, as below, the same for every app. The Forum adds a check on the server of every post
  and edit before anyone else sees it ("The Forum" below).
- **The Forum**: a **Forum** tab beside the gallery, where people share tips, show what they've made,
  suggest ideas, report bugs, ask questions and talk about the apps: one forum for every app, each post with a
  category and the app it is about ("The Forum" below).
- **Categories**: each app's are its Start With template categories (below), so a gallery's filters speak its
  product's language and the publish dialog offers only that app's.
- **Start With**: the app's new-document template picker shows each category's most liked Community posts of the
  month after its templates, marked **Community** (below, "Start With").

## One page for every app

The Community page lives in liveworkspace.app's site (`liveworkspace/apps/site`, [010-site](../010-site/site.md)
"The Community") and is served two ways, like the Explorer
([004-index/one-explorer.md](../004-index/one-explorer.md)):

- **On an app's address** (`livediagram.app/community`), its router hands `/community` and everything under it to
  liveworkspace.app with the address bar unchanged (`@liveworkspace/sites/workspace-proxy`, `COMMUNITY_ROUTE`, no
  cookies forwarded). The page is that app's: its posts by default, its words, its colours, its session for My
  Shares, its telemetry and its help centre.
- **On liveworkspace.app** (`liveworkspace.app/community`, linked from the site's footer), it shows every app's
  posts together, in the platform's words ("creations") and slate, with no switch.

**Which posts.** On an app's address a switch beside the search reads **<app>** and **All Apps**, the same switch
the Explorer's header draws (`@liveworkspace/ui` `AppScopeToggle`), each side with its logo and a hover card.
It starts on the app every time the page opens, and lives in the page, not the address: a
shared gallery link opens on the app's own posts. All Apps lists every app's posts, and My Shares is not offered
there (it is one app's, on its own address); switching to All Apps takes `is:mine` out of the search.

**The category menu on All Apps.** Ids repeat across apps with different meanings (`meetings` is livediagram's
Meetings and liveplanner's Meetings; `planning` is livediagram's Planning and liveplanner's Projects and
Teams), so All Apps never offers a bare id. Its Category menu lists each app's categories under the app's name (a
heading per app, in `COMMUNITY_APPS` order), each with that app's count (the facets' `apps`), and a screen reader
hears the app with each row ("Meetings, liveplanner"). Choosing one writes the category with its app,
`category:liveplanner/meetings`, and the list keeps to that app's posts in that category; the trigger reads the
category's label. On one app's gallery the menu is that app's categories alone, written bare (`category:meetings`).
A bare `category:` word or `?category=` on All Apps reads as no category; on an app's gallery another app's category
reads as none, and the app's own written with its app reads bare. The switch carries a chosen category across: to
All Apps it gains the app's name, and back on the app its own reads bare again while another app's is left out.

**A post opens on its own app's address**, where its viewer, embed, copy and session live. Its viewer and the
embed its page frames are view-only for everyone, its author and their team included: the index opens the post's
community link at its own level whoever sends it ([one-explorer-contracts.md](../004-index/one-explorer-contracts.md#sharing-and-access)),
and the author edits from their own document (Edit Your Document). The embed opens for a signed-out visitor too: a
frame never leaves for a guest token ([Guests](../004-index/one-explorer-contracts.md#guests)), so it reads the post as
a link visitor (owner, 2026-11-10: in a private window every post's preview read "refused to connect"). A card for the page's own
app opens in place; a card for another app's post (All Apps, or anything on liveworkspace.app) is a full link to
`<that app>/community/post?id=`. liveworkspace.app has no post pages of its own: `/community/post?id=…&app=<app>`
there moves to that app's address, and without `app` shows not-found.

**The header** reads `liveworkspace | app`, the Explorer's header (the liveworkspace logo with the site switcher,
a slanted hairline and the app's logo, which leads back to the app; the account control on the right). On
liveworkspace.app the app's half is left out. The site switcher leads each site to its own Community, and an app
whose router serves no Community page yet (liveplanner) to its home.

**Until the page knows where it is.** The page is one static export, so which address it is on is read in the
browser. While it is prerendered and hydrating nothing loads, and the words that depend on it (the hero's "Made
With …" and its line) hold their space unseen, so an app's visitor never sees liveworkspace's words first.

**Search engines.** The gallery's static head is liveworkspace.app's All Apps (`Community · liveworkspace`,
canonical `https://www.liveworkspace.app/community`). On an app's address the router's Community step
(`@liveworkspace/community-site/router`) rewrites it to the app's own before it leaves: `Community | <product>`, the
app's description, and the canonical, `og:url` and `og:site_name` on the app's origin, so each app's gallery is its
own page. A post's shell names no canonical; the step fills its head from the service (title, description,
canonical `https://www.<app>/community/post?id=`, JSON-LD) and answers 404 for a post that is gone. Each app's
`/community/sitemap.xml` is answered by the same step, and liveworkspace.app's sitemap lists `/community`. Pages have
no trailing slash, as the rest of the site: `/community/` and `/community/post/?id=` answer one redirect that stays
on the app.

**A Forum topic's head.** The topic's page (`/community/forum/topic?id=`) is one static shell that names no topic and
is `noindex`. On an app's address the same step asks the service for the topic, without any account, and fills the head
from a **listed** topic only: its title (`<title> | <product> Community Forum`) and the first 160 characters of its
words as the description (also `og:` and `twitter:`), so a shared link has a preview. A topic with a marked, listed
answer is also let into search: its `robots` becomes `index, follow` and it gets a canonical
(`https://www.<app>/community/forum/topic?id=`) and `QAPage` structured data holding the question and its answer; a
listed topic with no answer is named for the preview alone and stays `noindex`. A **Pending**, **refused** or **hidden**
topic (which the service never answers to a reader with no account), one that is gone, and a service that is slow or
failing all leave the shell exactly as built: the generic title, `noindex`, and none of the topic's words. The router
also refuses to name any topic whose `state` is not `listed`, whatever the service sent. Every app's router does this
through the one step (`@liveworkspace/community-site/router`).

**Likes** keep each app's per-browser key on the app's origin (`<product>:v2:community-key`), the key its own
Community app used, so a visitor's hearts carry over. On liveworkspace.app the key is `liveworkspace:v2:community-key`.

**Telemetry.** On an app's address the page sends the Community's events in that app's name, as its own Community
app did: `Community·Opened·Post`, `·Liked·Post`, `·Unliked·Post`, `·Copied·Post`, `·Reported·<Reason>`,
`·Searched·Query`, `·Selected·<Category|Tag|Sort|Mine>`, and `UI·Opened·<article>` for a help link
(`apps/site/lib/community/telemetry.ts`, every type literal; the dashboards' scan reads it as platform code). On
liveworkspace.app, where no app is the sender, it sends nothing.

## Categories

Each app's categories are exactly its **Start With template categories** (`TEMPLATE_CATEGORIES` in
`<product>/packages/templates/src/template-categories.ts`): the same ids, labels and order (by label, as its pickers
list them), each category's one-line description its template category's description, and then **Something Else**
(`other`) last (owner, 2026-11-07). So a post is filed where the app's own picker files its templates, Start With can
show it beside them, and the publish dialog offers only the categories that app's picker has. The id is stored; the
label is shown; the type (the id in PascalCase) is the telemetry value. Ids repeat across apps with different
meanings and labels, so a label, a description and a type are always looked up by app and id
(`communityCategoryOf(app, id)`, `communityCategoryLabel(app, id)`, `communityCategoryType(app, id)`). A post's
category must be one of its own app's (`invalid_category` otherwise). A gallery link naming another app's category
(`?category=software` or `category:software` on livedesign's) reads as no category, keeping the rest of the search.

The two lists live apart (`@liveworkspace/community` cannot import a product), so each product's templates package
pins its Community categories, less Something Else, to its `TEMPLATE_CATEGORIES` in a test
(`packages/templates/src/community-categories.test.ts`; liveplanner's is still to add). A new template category is a
new Community category in the same change, and a retired one a migration of the service.

**A retired category.** A stored post one of its app's categories no longer covers reads as `other` (Something
Else) wherever it is shown, even when another app still has that id, counts towards the gallery's total, and a link
naming the id reads as no category. When an app's categories change, a migration of the service moves its stored
posts to the closest new id (below), so a retired id is only a row the migration has not reached yet.

| App                 | Categories (id: label), then `other`: Something Else                                                                                                                                                                                                                                |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `livediagram.app`   | `ideas`: Brainstorming, `decisions`: Decisions, `goals`: Goals, `meetings`: Meetings, `people`: Teams, `planning`: Planning, `processes`: Processes, `product`: Product, `games`: Games, `retros`: Retrospectives, `software`: Software, `strategy`: Strategy, `learning`: Learning |
| `liveplanner.app`   | `support`: Customer Support, `education`: Education, `events`: Events, `finance`: Finance, `hiring`: Hiring, `marketing`: Marketing, `meetings`: Meetings, `personal`: Personal, `product`: Product, `planning`: Projects, `sales`: Sales                                           |
| `livedocuments.app` | `careers`: Careers, `events`: Events, `home`: Home, `learning`: Learning, `marketing`: Marketing, `pitches`: Pitches, `plans`: Plans, `reports`: Reports, `speeches`: Talks, `team`: Teams                                                                                          |
| `livedesign.app`    | `branding`: Branding, `media`: Entertainment, `health`: Health, `onboarding`: Onboarding, `photos`: Photos, `shopping`: Shopping, `social`: Social, `travel`: Travel, `websites`: Websites, `work`: Work                                                                            |
| `livehuddle.app`    | `campus`: Campus, `events`: Events, `games`: Games Rooms, `homes`: Homes, `office`: Office, `outdoor`: Outdoor, `recreation`: Recreation, `venues`: Venues                                                                                                                          |
| `liveknowledge.app` | `engineering`: Engineering, `handbooks`: Handbooks, `onboarding`: Onboarding, `product`: Product, `support`: Support                                                                                                                                                                |

### Moving to the template categories

Before 2026-11-07 each app had a set of its own. Migration `0003_template_categories.sql` moves every stored post to
its own app's closest new category, or to Something Else where none is close: one `UPDATE` per app, safe to run
twice. It is applied locally only; the deploy applies it to staging and production.

| App           | Old id to new id                                                                                                                                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| livediagram   | `architecture`, `data` to `software`; `flows` to `processes`; `planning` to `planning`; `workshops` to `meetings`; `mindmaps` to `ideas`; `design` to `product`; `learning` to `learning`; `infographics`, `art` to `other` |
| liveplanner   | `projects`, `roadmaps`, `workflows`, `trackers`, `dashboards` to `planning`; `budgets` to `finance`; `events` to `events`; `personal` to `personal`; `forms` to `other`                                                     |
| livedocuments | `articles` to `reports`; `decks` to `pitches`; `infographics` to `marketing`; `guides`, `newsletters` to `team`; `proposals` to `plans`; `learning` to `learning`                                                           |
| livedesign    | `logos`, `illustrations` to `branding`; `wireframes` to `websites`; `photos` to `photos`; `social` to `social`; `posters` to `other`                                                                                        |
| livehuddle    | `offices`, `meetings` to `office`; `socials`, `communities` to `recreation`; `learning` to `events`; anything else (the retired `workshops`) to `other`                                                                     |

livediagram's Virtual Spaces category went with its Spaces templates to livehuddle on 2026-11-09
([livediagram's Not in livediagram](../../../../livediagram/docs/specs/002-project-scope/not-in-livediagram.md)).
Migration `0005_livediagram_spaces_retired.sql` moves livediagram's stored `spaces` posts to `other` (Something Else),
safe to run twice; until it runs they read as `other` anyway.

In every app `other` stays `other`, and any id not in the table becomes `other`.

## Start With

Each app's new-document template picker (its **Start With** screen: Start Diagramming and its sister starts in
livediagram, each product's template start) shows the Community's best beside its templates (owner, 2026-11-07):

- **Which posts.** In each category, up to **3** of the app's public posts (listed, not hidden after reports, their
  document public; `COMMUNITY_START_PER_CATEGORY`), ranked by the likes they received in the last **30 days**
  (`COMMUNITY_START_WINDOW_MS`), then by copies, then newest. A post needs at least **5** likes in that window
  (`COMMUNITY_START_MIN_LIKES`, the one place the number lives) to appear at all, so a tile there is something
  people have really taken to. With fewer than 3 that qualify a category shows fewer, and with none it shows no
  Community tiles. Likes count as the like count does: at most 5 from one network (`COMMUNITY_COUNTED_PER_NETWORK`).
- **Where.** After the category's own templates, in the same grid, each tile the post's live card image, its title, a
  line from its description (`communityStartLine`, at most 120 characters) and who made it ("By Ada", or "Shared
  anonymously"), badged **Community** where a template has none. Popular (or Recommended) stays templates only, and
  the rail's counts are the templates'. The picker's search matches a tile by every word of its title, after its
  category's matching templates; a category the picker does not show in that mode has no Community tiles there.
- **Choosing one** makes the person's own copy of the post's document and opens it, through the post's community
  link, the same path as the gallery's Make a Copy (`/<document|design|project>/shared?s=<code>&copy=1` on the post's app,
  `communityViewerPath`), so it counts as a copy.
- **When it loads.** One read per app (`GET /start`) the first time a Start With screen opens in the session, never
  on the app's page load or while the screen is closed, then kept in memory for the session. Until it answers, and
  whenever it cannot, the picker is its templates alone: the tiles reserve nothing and join after the templates when
  they arrive, so nothing already drawn moves. Switched off (the app's `COMMUNITY_ENABLED`, or the service's
  capabilities), refused or unreachable, there are no Community tiles and nothing is said; a failure other than
  switched off is asked again the next time a screen opens.
- **Telemetry.** Choosing a tile sends `Community·Copied·StartWith` in the app's name.

**Placing it in a product.** The read, the tiles, their placing in the picker's groups and search, and the badge's
colours are shared (`@liveworkspace/community-ui/start`); a product only hands them its own api and colours, with no
glue file of its own (liveplanner keeps a thin one, since its rail is not the categories):

1. Call `useCommunityStart({ app, communityApi: process.env.NEXT_PUBLIC_COMMUNITY_API, apiBase }, open)` in the
   picker, which answers the posts per category (`CommunityStartPosts`, empty until they arrive).
2. Build the tiles' options (`CommunityStartTileOptions`): `imageUrl`, its api's `communityImagePath(shareCode)`
   under its api base; `note: communityStartCreditNote(palette.muted)`, the credit in the panel's muted ink; and,
   where the rail is not the Community's categories, `postsFor` (`communityStartPostsInto(group, categories)` folds
   every category into one group, as liveplanner's Inspiration). The tiles (`CommunityStartTile`) fit any card type
   with an id, name, line, picture, badge, aria kind and note, so they join the product's own cards as they are.
3. Append `communityStartCardsIn(posts, group, options)` to each rail group's cards. Leave Popular and the rail's
   counts as they are.
4. In the picker's search, pass its results through `withCommunityStartMatches(results, posts, query, rail,
options)`: each group's matching tiles after its matching templates, a group only the Community matched in its
   place in the rail's order, a group keeping its other fields (its `name`).
5. Draw the card's badge with `communityStartBadgeStyle(palette.focus, palette.surface)`: the accent's 14% tint
   (`COMMUNITY_START_BADGE_TINT`) over the card, its ink the accent deepened (or lifted) until it reads at WCAG AA
   (4.5:1) on that tint. The accent alone read 3.3:1 (livediagram's sky), 4.3:1 (livehuddle's emerald) and 4.4:1
   (liveplanner's violet) in light; a tab's own theme can lower it further.
6. On choose, `findCommunityStartPost(posts, cardId)` tells a tile from a template: send `Community·Copied·StartWith`
   and go to `communityStartHref(post)` (`communityViewerPath`, so liveplanner's goes to `/project/shared`).
7. Add the type to the app's telemetry explanations, and its categories' drift test (above).

## The Forum

People share tips and work, suggest ideas, report bugs, ask questions and talk about the apps in the **Forum** (Work Tracker 942): one forum for every app, on the
Community page beside the gallery, served at each app's `/community/forum` and on liveworkspace.app's, the same posts
wherever it is read.

**Its pages.** The Community page has two tabs under its hero, **Gallery** (`/community`) and **Forum**
(`/community/forum`), links that keep the page's address (the app's, or liveworkspace.app's). The hero's heading names
the tab: **Community Gallery** on the gallery, **Community Forum** on the Forum. The Forum lists its
topics; a topic opens at `/community/forum/topic?id=`, its opening post and its replies. A topic's page has the same hero
(Community Forum, with New Post) and tabs as the list, the topic under them; its title is the page's heading (owner,
2026-11-16). The Forum is a community forum, not a support desk: its words speak of posts and conversations, and
only the Question category speaks of questions and answers (owner, 2026-11-16).

**Categories and apps.** A topic has two separate fields (owner, 2026-11-16: apps are not categories):

- **Category**, what kind of post it is (`FORUM_CATEGORIES`): **Question**, **Tips & Tricks**, **Feature Request**,
  **Bug Report**, **Show & Tell** and **General**. A new post starts as a Question.
- **App**, which app it is about: one of `COMMUNITY_APPS` (`livediagram.app` … `liveknowledge.app`), or none (**Any
  App**, a post about liveworkspace or every app). On an app's address a new post starts on that app; on
  liveworkspace.app, on Any App. Wherever an app is shown (the list's rows, the topic, the composer's picker, the
  list's App filter) it is shown by its logo and wordmark, as the site's header draws it; Any App by the words alone.

The list starts on every category and every app; chips narrow the category and an **App** menu (with the logos)
narrows the app, both kept in the address (`?category=`, `?app=`) so a filtered list can be shared. On an app's
address the list still starts on every app. Migration `0008_forum_app.sql` moves posts made before the split: a
post in an app's category becomes a Question about that app, and General stays General about Any App.

**Topics and replies.** A topic is a post: a title (5 to 120 characters) and a body (10 to 5,000), in one
category and about one app or none. Replies are one level deep: each answers the topic, never another reply (2 to 5,000 characters each, at most
200 a topic). Text is plain: paragraphs and line breaks are kept, nothing else is formatted, and links are not made
clickable. The list sorts by **Latest Activity** (a topic moves up when a reply is listed), **Newest** or
**Popular** (replies and reactions, among the topics active in the last 30 days, `FORUM_POPULAR_WINDOW_MS`), **Unanswered** (Questions with no marked answer, newest first), 20 a page with Load More.

**Reactions.** Three, on a topic or a reply: **Helpful**, **Thanks** and **Celebrate**, each one per person, pressed
again to take it back. Each shows its count; the ones the reader gave are marked.

**The answer.** Only a Question has one. Its author marks one listed reply **Answer** (and can unmark it, or mark another). The answer
shows first among the replies, marked, and the topic shows **Answered** in the list. When the answer is deleted, the
topic is unanswered again.

**Who can do what.** Anyone reads, signed in or not. Posting a topic, replying, reacting and marking the answer need a
signed-in account, checked by the service on every write (an account access token, "The API" below); a guest or a
signed-out visitor sees **Sign In to Post** and **Sign In to Reply** in their place, which come back to the same page.
Authors edit and delete their own topics and replies; nobody else can. Deleting a topic deletes its replies. Anyone
reports a topic or a reply, as they report a gallery post.

**Authors are shown publicly** by the name and colour their account shows (its given name, as the page's header has
it), never an id or an address.

**The check.** Every topic, reply and edit is checked on the server before anyone else sees it, by a content safety
model on Workers AI (the service's optional `AI` binding: no key, no secret, Workers AI's free daily allowance; the
same way liveplanner's Automations ask it). The check reads the title, the body and the author's name together:

- **Passes**: the post is **listed**, and everyone sees it.
- **Fails**: the post is **refused**. Only its author sees it, marked "Didn't pass the community check", and they can
  edit it (which checks it again) or delete it.
- **Can't answer** (no binding, an error, more than 10 seconds, an answer it can't read, or the day's checks used):
  the post waits as **Pending**, shown to its author only, marked "Pending: being checked". The service's cron asks
  again every five minutes, oldest first, and lists or refuses it then. Nothing is ever listed unchecked.

An edit of a listed post is checked the same way: until it passes, the post shows to its author alone again
(**Pending** or **refused**), with the new words. The checks a day are capped twice, so the
allowance can't be run past: by number (`FORUM_CHECKS_PER_DAY`, 500) and by Neurons (`FORUM_NEURONS_PER_DAY`, 8,000, 80%
of the free 10,000 a day, so the account's other Workers AI keeps the rest). Past either, new posts wait as Pending for
the next day's.

**What a check costs.** The `AI` binding reports tokens, never Neurons, so each check's Neurons are worked out from the
tokens it reports at the model's list price (`@cf/meta/llama-guard-3-8b`: 44,003 Neurons per million input tokens and
2,730 per million output; about four characters a token when none are reported). The service tallies, for each UTC day,
how many checks listed, refused or could not answer (waiting) and the Neurons used, in `forum_counters` (subjects
`chk:listed`, `chk:refused`, `chk:waiting`, `chk:neurons`, kept 90 days; every other counter goes after two), and
answers the last 30 days from `GET /forum/checks`, counts only, for the telemetry dashboard's **Forum Checks**
([008-telemetry](../008-telemetry/telemetry.md) "The dashboard"). The service sends no telemetry events: it holds no
telemetry key, and a new secret or binding is not needed for this.

**Why these caps.** A post is at most 5,000 characters of body, 120 of title and 60 of name, about 1,300 tokens, and
the model's own wrapper adds a few hundred: a check of the longest post costs about 70 Neurons, a short one about 10.
500 checks of the longest posts would pass 10,000, which a count alone doesn't guard against, so the Neuron budget
holds the allowance and the count holds the cap on volume. The numbers are the list price applied to reported tokens,
not billed Neurons: the dashboard's Neurons per Check shows what the checks really use, and `FORUM_CHECKS_PER_DAY` and
`FORUM_NEURONS_PER_DAY` are raised or lowered from it.

**Reports** hide a forum post exactly as they hide a gallery post: three reports from three browsers on three networks
hide it for good (**hidden**), with the same reasons and the same optional note, keyed by the same per-browser
community key, and limited per network the same way. A hidden post shows to its author alone, marked Hidden, and can't
be edited; its author can still delete it. A hidden topic hides its replies with it. Nobody removes or bans by hand
(owner, 2026-11-15: reports plus the server check only). A report is kept 90 days (`FORUM_REPORTS_KEEP_MS`): the cron
prunes, once an hour, the forum reports older than that and those whose post is gone. Hiding doesn't depend on them
afterwards: the **hidden** state is on the post, set when the third report arrived, and stays. A post three reports
haven't yet hidden counts only the reports of the last 90 days.

**Limits per account**, counted in the service's database by the hour: 20 writes (a topic, a reply or an edit) and
200 reactions. Past either, the write is refused `429 rate_limited` and the page says to wait a little.

**Closing an account** removes everything its author wrote in the Forum, their topics (with every reply under them),
their replies and their reactions, the moment the app the account closed in tells the service
(`POST /app/copiers/forget` with the `owner`, the call that already removes their gallery posts).

**On the page.**

- The list: a row per topic, its title, the category, the app's logo, who posted it and when, how many replies, and **Answered** when it
  has one. The author's own Pending, refused and Hidden topics show in the list for them alone, marked.
- The filters: from `sm` up, the category chips, the **App** menu and **Sort** in one row. On a phone the three are
  one **Filters** control saying what the list shows (the category and app, or All Posts, and the sort), which opens a
  drawer with each as a set of chips, **Clear Filters** and **Show Posts**; a choice applies at once (owner,
  2026-11-16).
- **New Post** opens the composer in a popover under the button from `sm` up, and in a drawer rising from the bottom
  on a phone (the shared `ResponsivePopover`); never in place in the page, which stays where it was (owner,
  2026-11-16). It holds the title, the category, the app (a picker showing each app's logo) and the post, then
  **Post** and **Cancel**; posted, the page opens the new topic. Escape, a press outside, or a phone drawer's swipe
  closes it, keeping what was typed until the page is left. Signed out it reads **Sign In to Post**.
- **Post is never disabled without a reason.** It is always pressable (except while posting); a press with a field
  too short marks that field and says what it needs under it ("Add a title of at least 5 characters", "Write at least
  10 characters"), and moves focus to the first one. Each field's hint shows its minimum before anything is typed.
- The way back from a topic, and from a gallery post, is the shared back bar (`BackBar`, the Import and Export
  screens' shape): **All Posts** with the topic's category as its chip, and **Community Gallery** with the post's
  kind (owner, 2026-11-16). Neither hand-rolls a back link.
- **Reply** is never disabled for a reason it doesn't say either: pressed too short, it says "Write at least 2
  characters."
- Beside a topic, from `lg` up a sticky sidebar (under it on narrower screens; owner, 2026-11-16): **Popular Posts**
  (the Popular sort's first five, this topic left out, ranked, each with its category, app and replies, and **See
  All**) and **Browse Categories** (each category with its glyph, tone and a line on what belongs in it, the topic's
  own marked). A sidebar that can't load leaves itself out.
- The topic: the opening post, its reactions, Edit, Delete (each its author's) and Report (everyone else's); then the
  replies, the answer first, each with its reactions, **Mark as Answer** for the author of a Question, Edit, Delete and
  Report; then **Reply** in place at the foot. Edit turns the post's words into a field in place, **Save** and
  **Cancel**; Delete asks in place, **Delete** and **Keep**.
- Empty, loading and failed: "No posts yet. Be the first to post." (with New Post), placeholder rows, and
  "We couldn't load the Forum." with Try Again. A topic that is gone or hidden says "This topic isn't here.", with a
  way back to the Forum.

The Forum's telemetry follows the gallery's: on an app's address, in that app's name (`Community·Opened·Forum`,
`·Opened·Topic`, `·Posted·Topic`, `·Posted·Reply`, `·Reacted·<Reaction>`, `·Marked·Answer`, `·Reported·<Reason>`); on
liveworkspace.app, nothing.

## The Team mark

People who build the apps post in the Community under their own names, like anyone else, and their posts say so
(owner, 2026-12-06): a small violet **Team** chip after the name, whose tooltip reads "Team: builds the apps". It shows
on Forum topics and replies, and on gallery cards and post pages, so a reader always knows a post came from the people
who make the apps and never mistakes it for a stranger's. The Community is never seeded with made-up people or posts:
early content is the team's own, marked.

- **Who.** The service's `COMMUNITY_TEAM_ACCOUNTS` secret, a comma-separated list of account ids. Unset or empty, no
  post is marked. The list is a secret so the repo names no one.
- **When.** Worked out on every read from the post's author (`author_id` for the Forum, `owner` for the gallery), never
  stored, so adding or removing someone marks or unmarks every post they wrote at once, and nothing migrates.
- **Anonymous gallery posts** are never marked: the mark would say who wrote them.
- **Wire shape.** `ForumAuthor` and `CommunityAuthor` carry `team: true` on a marked post; every other post leaves it
  out. No id is ever answered.

## What lives where

The service holds the **listing**; the app holds the **document**.

| The service (liveworkspace)                                                  | The app (livediagram)                                                                      |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| The post: title, description, category, tags, anonymous                      | The document, its tabs and its snapshots                                                   |
| How the author is shown (name, colour, picture), as of publish and each edit | Who owns the document, and whether it may be published                                     |
| Likes, copies and reports, each counted at most 5 per network                | The post's community link (an index share link, view, never expiring)                      |
| Hidden after reports (final)                                                 | The link's doors: the share resolve, the card image, view, copy                            |
| Where each post's document stands (`document_state`)                         | The document room's `community_post` row: the link, its post id and title, last state sent |

A post is listed only while its document is public in its app. The app tells the service where each
document stands, one of three states:

- **public**: it passes the app's public rule (not trashed, not in a team library, still the author's,
  no share password). Listed, unless hidden after reports.
- **closed**: in a team library or behind a share password. Not listed, but still the author's, so
  still in their My Shares.
- **away**: in the Trash, or now someone else's. The post is **removed**, with its likes, copies and reports, the
  moment the service hears it (owner, 2026-11-10: the Community never shows what its author put away). A post hidden
  after reports is the one exception: it stays, not listed and not in My Shares, so hiding stays final for whoever
  owns the document next.

A document deleted for good (one item, an emptied Trash, the Trash's 30 days), archived (Archived drops every link
the document had, the community link with them), or whose link went with its author's account, is **gone**: its post
is deleted with everything on it. So is a document whose owner's account closed and that a team keeps (the index
names its owner `deleted`, [one-explorer-contracts.md](../004-index/one-explorer-contracts.md#closing-an-account)):
no one could list that post again, and it would keep the closed account's id. Closing an account also removes every
post its author made in the app at once (`POST /app/copiers/forget` with the `owner`).

**Restoring never republishes.** A document restored from the Trash, moved out of Archived, or handed back to its
author comes back without a post: its author shares it to the Community again from the Share dialog, as a new post.
Only **closed** is undone by itself (leaving the team library or clearing the share password lists the post again),
since the document stayed its author's own and nothing was put away.

While a post is gone, nothing it showed is reachable: the card image, the read-only viewer and Make a Copy all open
through the community link, which the index refuses for a document in the Trash, archived or deleted
([previews.md](../006-media/previews.md#the-addresses): a public link's image is cached 30
seconds at most, with no stale window), and the document's room closes it for a post the service no longer holds
("Keeping in step"). A purged document's stored previews go with it.

The service never sees a document, and never shows an owner id or an app document id to the public.

## The API

Every route is under `/api/community`. Answers are JSON; errors are `{ "error": "<code>" }`.

### Public routes

Each one names its app with `?app=livediagram.app` (or `liveplanner.app`, `livedocuments.app`, `livedesign.app`,
`livehuddle.app`, `liveknowledge.app`); without one the answer is
`400 invalid_app`, and another app's post answers `404`. The gallery's two reads also take `?app=all`, the Community
page's All Apps: `GET /posts` lists every app's public posts (each naming its `app`) and `GET /facets` counts them;
any other route with `app=all` answers `400 invalid_app`. Likes and reports carry the browser's
community key as `X-Community-Key`, never an owner id.

| Route                           | What it answers                                                       | Cache                           |
| ------------------------------- | --------------------------------------------------------------------- | ------------------------------- |
| `GET /posts`                    | A page of 24 (`q`, `category`, `tag`, `sort`, `offset`), `nextOffset` | 30 s public; private with a key |
| `GET /posts/<id>`               | One post and up to 6 related posts                                    | as `/posts`                     |
| `GET /featured`                 | The home page's six: most liked in 3 months, topped up                | 60 s at the edge                |
| `GET /start`                    | Start With's tiles: each category's top 3 by likes in 30 days         | 60 s at the edge                |
| `GET /facets`                   | Counts per category and the popular tags                              | 30 s at the edge                |
| `GET /sitemap`                  | Every public post's id and `updatedAt`, newest first                  | 1 hour at the edge              |
| `PUT`/`DELETE /posts/<id>/like` | Like or unlike, idempotent per key; `{ likeCount, liked }`            | none                            |
| `POST /posts/<id>/report`       | `{ reason, note? }`; `204` always. 3 browsers on 3 networks hide it   | none                            |

Reads are open to any page (`Access-Control-Allow-Origin: *`). Writes from a browser are answered
with CORS only for an app's own origins (its site in `@liveworkspace/sites`, with and without `www.`,
and its staging; and localhost in development), so another site's page can't like or report through a
visitor's browser. Likes and reports are rate-limited per network (30 a minute; IPv4 /24, IPv6 /56, an
IPv4-mapped IPv6 address as its IPv4 /24).

### Forum routes

`/api/community/forum/*` is the Forum ("The Forum" above), one for every app, so it names no `?app=`. Reads are
public and need no identity; a read that carries an account token also answers that person's own Pending, refused
and Hidden posts, marks which posts are theirs (`own`) and which reactions they gave, and is never cached. Every
write but a report needs a signed-in account: `Authorization: Bearer <access token>`, checked offline against the
accounts Worker's published keys as the index and the Drive service check it (issuer `${ACCOUNTS_URL}/api/auth`, any
app API's audience, `INDEX_AUDIENCES`). A guest token, an API token, an expired or forged one answers
`401 sign_in_required`. A report carries the browser's community key, as a gallery report does.

| Route                                          | What it does                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------- |
| `GET /forum/topics`                            | 20 topics (`category`, `app`, `sort` `active`/`new`/`unanswered`, `offset`)     |
| `POST /forum/topics`                           | `{ category, app, title, body, author }` (`app` null: Any App); `201 { topic }` |
| `GET /forum/topics/<id>`                       | The topic and its replies (the answer first); `404` when not to be seen         |
| `POST /forum/topics/<id>/replies`              | `{ body, author }`: a reply, checked; `201 { reply }`                           |
| `PUT`/`DELETE /forum/topics/<id>/answer`       | `{ reply }`: mark or unmark the answer, a Question's author only                |
| `PATCH /forum/posts/<id>`                      | `{ title?, body }`: an edit by its author, checked again                        |
| `DELETE /forum/posts/<id>`                     | Delete by its author (a topic takes its replies)                                |
| `PUT`/`DELETE /forum/posts/<id>/reactions/<r>` | React or take it back (`helpful`, `thanks`, `celebrate`); `{ reactions }`       |
| `POST /forum/posts/<id>/report`                | `{ reason, note? }`, with `X-Community-Key`; `204` always, as a gallery post    |
| `GET /forum/checks`                            | The check's last 30 days and its caps: counts only, cached five minutes         |

`author` is how the page shows the person, `{ name, color }` (the name 1 to 60 characters, checked with the post;
a colour that isn't `#rrggbb` is replaced by one picked from the account id). A write answers its post's `state`
(`listed`, `pending` or `refused`), so the page can say at once whether it is waiting.

### App routes

`/api/community/app/*` is for an app's own Workers, never a browser. Each request names the app in
`X-Community-App` and carries that app's key as `Authorization: Bearer <key>`, checked in constant
time; a key only speaks for its own app. These routes send no CORS headers.

| Route                                | What it does                                                             |
| ------------------------------------ | ------------------------------------------------------------------------ |
| `GET /app/documents/<doc>?owner=`    | The document's post as its owner sees it (state, `own`), or `null`       |
| `PUT /app/documents/<doc>`           | Publish (`create: true`), or save an Edit Listing                        |
| `DELETE /app/documents/<doc>?owner=` | Remove From Community (its author only; never a hidden post)             |
| `POST /app/sync`                     | `{ documents: [{ document, state }], gone: [...] }`, at most 500         |
| `GET /app/hidden?since=<ms>`         | The posts hidden after reports since then, for the app to close links    |
| `GET /app/mine?owner=&…`             | My Shares: the owner's posts and totals; passes on `X-Community-Key`     |
| `POST /app/copies`                   | `{ document, copier, ip }`: someone copied the document through its link |
| `POST /app/copiers/forget`           | An account deleted: `{ copier, owner? }`, its copies, posts, Forum go    |
| `POST /app/copiers/merge`            | A guest's copies moving to their account                                 |

A publish carries the owner, the community link's code, the document's state, how the author is
shown, and the post itself. The app has already checked what only it can: the caller owns the
document, signed in, and the document may be published (not empty, not a team library's, no share
password). The service checks the rest: the input, at most 50 posts per owner per app
(`post_limit`, held inside the insert so publishes at once can't pass it together), one post per document (`already_published`), a hidden post is final (`post_hidden`).
A post made by a document's previous owner is not the new owner's, and publishing replaces it, unless it was hidden
after reports: that stays final for whoever owns the document (`post_hidden`). The old post goes in the new one's
own write, so a publish that fails or is refused leaves it as it was.

`copier` is a one-way hash the app makes of the person (a guest's owner id is its credential, so it
never leaves the app). `ip` is only ever stored as a hash of its network salted with the post id.

### The shared contract

`@liveworkspace/community` holds what the service, the apps' Workers and the apps' pages agree on:
`COMMUNITY_APPS` and their origins, the categories, limits and search grammar, the wire shapes,
`communityServiceUrl(app, path)` for a public route, and `communityNetwork` (which the apps also key
their own per-network rate limits on). livediagram's `@livediagram/api-schema` re-exports it.

## Keeping in step

Each published document keeps its post in its own room (the Durable Object that holds the document), as one
`community_post` row with the state it last sent. Where the document stands is the index's (its Trash, its team,
its share password, its owner), so the room asks it as the post's author, and sends the service whatever differs:

- **Right after a change** the room hears of (a share password set through the app, its links revoked), off the
  response path.
- **Every ten minutes** while it has a post, from the room's own alarm, which also reads the post back and hears
  whether the service hid it after reports, closing its link if so.

When the read back finds the service no longer holds the post (the document went away, or the sweep below removed
it), the room **withdraws** it: its row's `sent_state` becomes `withdrawn`, which opens nothing (the link's doors
answer 404, and the document's summary no longer counts it listed), and it removes the community link at the index.
Once the index has let the link go (or says it is already gone) the row goes too; until then each check tries again.
So a document restored from the Trash never reopens through its old community link.

A post whose document is purged takes it with it (the room sends `gone` before its storage is dropped). That send
does not hold the purge up: a failed one is caught by the sweep.

### The sweep

The rooms only know the posts they made. A post can outlive its room's knowledge of it: one carried over by the
migration (docs/migration.md step 5, which wrote the service's rows but no room row), one whose room's `gone` was
lost in a purge, or one whose document was trashed or archived from the Explorer, which talks to the index alone.
So the service checks every post against the index itself, from its own cron, **every five minutes**:

1. For each app with a key and an origin, it takes the app's `COMMUNITY_SWEEP_BATCH` (100) posts checked longest ago
   (`checked_at` older than `COMMUNITY_SWEEP_EVERY_MS`, 10 minutes), oldest first.
2. It asks the app's door, `POST <app origin>/api/internal/items/community-states` with the app's own community key
   as the bearer (the key both already hold, so nothing new is shared), `{ posts: [{ id, code, owner }] }`.
3. The app's door asks the index's `POST /app/community/states` (the app's index key) and answers
   `{ states: [{ id, state }] }`: `gone` for an item that is missing, another app's, archived, owned by a closed
   account (`deleted`), or no longer holding the post's link; `away` in the Trash, or now someone other than the
   post's owner's (a guest's post, which only the migration made, follows its guest into the account it became);
   `closed` in a team or behind a share password; else `public`. Two indexed reads whatever the batch.
4. The service applies the answers as one sync (the rules above: `gone` removes the post, `away` removes it unless
   hidden after reports, `closed` and `public` set its state) and stamps the batch `checked_at`. An app that does not
   answer is asked again on the next run, and nothing is changed for it.

So the Community catches up with any document within about fifteen minutes while an app has at most 200 posts (each
re-checked every 10 minutes, 100 per run, two runs in 10 minutes); past that, a full pass takes `posts / 100 x 5`
minutes (an hour for 1,200 posts). A post whose room has a row is also checked by that room every ten minutes. Every
post starts with `checked_at` 0, so every existing orphan in production is checked on the first runs after the
deploy (100 per app per five minutes) and removed with no manual write.

The link's own doors never wait for the service: whether a community link opens is decided in the app, from its
document and its `community_post` row, and the index refuses the link of a document in the Trash, archived or
deleted, so those links close at once. Only the gallery's card lags, by up to one sweep (or one room check).

## Configuring an app

| Where          | Setting                                                                                             |
| -------------- | --------------------------------------------------------------------------------------------------- |
| api Worker     | `COMMUNITY_URL` var (default `https://www.liveworkspace.app/api/community`), `COMMUNITY_KEY` secret |
| Browser builds | `NEXT_PUBLIC_COMMUNITY_API` (same default)                                                          |
| App router     | `COMMUNITY_URL` var, for the Community page's head and the sitemap                                  |
| Both           | The app's own `COMMUNITY_ENABLED` still switches its Community off                                  |
| api Worker     | The sweep's door (`/api/internal/items/community-states`) takes the same `COMMUNITY_KEY` as bearer  |
| The service    | `APP_ORIGIN_<APP>` vars: where each app answers the sweep's door. Unset, that app is not swept      |
| The service    | `ACCOUNTS_URL`, `INDEX_AUDIENCES` vars and the `ACCOUNTS` binding: the Forum's account check        |
| The service    | The optional `[ai]` binding `AI`: the Forum's check. Without it every new Forum post waits Pending  |
| The service    | `COMMUNITY_TEAM_ACCOUNTS` secret: the account ids whose posts wear the Team mark ("The Team mark")  |

Without `COMMUNITY_KEY`, an app has no Community: it reports `communityEnabled: false`, and publishing
answers 404. The service's own `COMMUNITY_ENABLED` (`false`, `0` or `off`) answers every route 404.

## Running it locally

```sh
cd liveworkspace/apps/community
corepack pnpm dev                     # the API, http://localhost:8791/api/community
```

Its `dev` script makes `.dev.vars` from `.dev.vars.example` when there is none (never over one) and applies the
local migrations before it starts ([sign-in.md](../003-accounts/sign-in.md#local-clients)).

`corepack pnpm dev:workspace` from the repo root runs it behind the site at
http://localhost:3000/api/community, and `corepack pnpm dev:community` runs it alone. Point livediagram's
api at it with `COMMUNITY_URL=http://localhost:8791/api/community` and
`COMMUNITY_KEY=dev-livediagram-community-key` in `apps/api/.dev.vars` (livedocuments', livedesign's, livehuddle's and liveknowledge's apis
the same, with `dev-livedocuments-community-key`, `dev-livedesign-community-key`, `dev-livehuddle-community-key` and
`dev-liveknowledge-community-key`). The
Community page is the site's (http://localhost:3000/community, and each app's router's `/community`), which reads the
service through the site's own `/api/community`. Development accepts writes from any
`localhost` page and skips the edge cache.

A local run never spends real Workers AI checks: with `ENVIRONMENT` `development` the Forum lists posts as if the
check passed, whether or not `wrangler dev` is logged in. `FORUM_CHECK_LOCAL=ai` in `.dev.vars` asks the real check
instead. Neither is read outside development: a deployed service never skips the check. The Forum's account check reads the local site's keys
(`ACCOUNTS_URL=http://localhost:3000`, `INDEX_AUDIENCES=http://localhost/api`, as the Drive service's `.dev.vars`).

## Deploys

CI's deploy ships it ([docs/ci.md](../../../../docs/ci.md#deploys) at the repository root): staging on every push to `main`, production through the manual gate, both on the liveworkspace Cloudflare account. The Worker is in the first tier, so its D1 migrations (`apps/community/migrations`) apply before its code,
and it takes the route `liveworkspace.app/api/community*` only (`staging.liveworkspace.app` for staging). The
databases are `liveworkspace-community` and `liveworkspace-community-staging`, with their ids in
`apps/community/wrangler.toml`.

Secrets are set once per environment by `corepack pnpm keys install` or a deploy's top-up (liveworkspace/docs/specs/001-platform-scope/service-keys.md) and survive every deploy: one key per app,
`COMMUNITY_KEY_LIVEDIAGRAM`, `COMMUNITY_KEY_LIVEPLANNER`, `COMMUNITY_KEY_LIVEDOCUMENTS`,
`COMMUNITY_KEY_LIVEDESIGN` and `COMMUNITY_KEY_LIVEHUDDLE` (each generated), with the same value as that app's api Worker's
`COMMUNITY_KEY`. An app whose key is not set yet answers its app routes 401 and has no Community, the others are
unaffected.

Its cron (`*/5 * * * *`, staging too) runs the sweep, and asks the Forum's check again for posts waiting as Pending.
The `[ai]` binding is in both environments, as liveplanner's api has it. The apps' origins it calls are plain vars in
`apps/community/wrangler.toml` (`APP_ORIGIN_LIVEDIAGRAM` and the rest, each app's `www.` origin, staging's
`staging.` ones), as the index's and the media service's are.

## Shared pieces

Every app's Community is built from the same pieces, so the four look and behave alike and a fix lands in all of
them. An app keeps only thin doors: its routes, its storage and its words.

| Piece                           | What it holds                                                                                                                                                                                                                                                                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@liveworkspace/community`      | The contract: apps, categories, limits, search grammar, wire shapes; the paths every app's site shares (`/paths`); and the app Worker's side (`/app`): the service's app routes and the copier hash, the room's `community_post` row and its check, the owner and My Shares routes, and what a community link's reads leave out |
| `@liveworkspace/community-ui`   | The Share dialog's **Community** tab (the section, Share to Community, Edit Listing, Remove), the post tile, the landing page's **From the Community** section, Start With's Community tiles (`/start`), the help deep link, the Community bar                                                                                  |
| `@liveworkspace/community-site` | The routers' Community step (`/router`): the gallery's head made the app's, a post's head, and the app's sitemap, in front of liveworkspace.app's page                                                                                                                                                                          |
| `liveworkspace/apps/site`       | The Community page itself (`app/community`, `components/community`): the gallery and post pages, their binding to where the page is, their header and their telemetry                                                                                                                                                           |

### An app's Community pages

An app keeps no Community pages of its own. Its router runs the Community step first
(`routeCommunity` from `@liveworkspace/community-site/router`), bound to the app (`livedocuments.app`), its canonical
origin, its product name and its nouns, and forwards the rest through `routeToWorkspace`. The page works out the rest
from its address (`components/community/CommunityBinding.tsx`):

- **Which posts**: the app's, or every app's, and their words from `COMMUNITY_APP_WORDS` ("creations" for All Apps).
- **Its api**: the app's own `/api` on its address, for My Shares and the capabilities; the Community service as
  seen from the page (`NEXT_PUBLIC_COMMUNITY_API` names another).
- **Who is signed in**: the app's session, the one the header and the Explorer read
  (`lib/explorer/app-session.ts` `appAccount`), asked only when the app's signed-in hint is set.
- **Its routes**: the read-only viewer, Make a Copy, the embed, a post's card image and the author's own document,
  each on the post's own app's address (`/design/…` for livedesign, `/document/…` for the rest); the app's sign-in;
  Share Your Own leads to Explorer Home.
- **Its telemetry** and **its help links**, as "One page for every app" says.

The landing section takes the app, its words, its card images and its help link.

### The Share dialog's Community tab

The shared Share dialog (`@liveworkspace/explorer` `ShareDialog`) takes the Community as its `appTab`, beside
Passes. The tab talks to the document's own app: it reads, publishes, edits and removes the post through that app's
owner route, `/api/documents/<id>/community`, with the person's token, never through the service directly (only the
app knows who owns the document and whether it may be published).

- **In an app's editor**, the tab is the app's own, for the open document.
- **In an Explorer** (each app's, and liveworkspace.app's), the host gives the tab per item through its
  `ShareHost`, for every app whose Community is on. liveworkspace.app reaches each app's owner route at the
  address its sites registry entry names (`APP_ITEMS[app].share.communityPath`), with the person's workspace token,
  as it reads an item's tabs. An app without a Community, or switched off, gives no tab. On liveworkspace.app,
  whether an app's Community is on is asked of that app's `GET /api/capabilities` the first time one of its items is
  shared there, never on page load, and once per app. An app's own Explorer reads its own capabilities once per page,
  the same cached answer the rest of the page uses, for guests and accounts alike. Until it answers, the tab is
  offered.
- The tab is offered for an owner's personal documents. A guest sees it too, with a one-line note that sharing to
  the Community needs an account and **Sign In to Share**, coming back to the document; nothing is read for a guest.
  Someone else's document and a team library's document get the Share dialog without it.
- The tab's pieces are the same everywhere (`@liveworkspace/community-ui/share`); a host binds them once with a
  `CommunityShareHost`: the app, its words ("canvas", "plan"), the owner client, where a post's page is, and
  optionally its toasts, telemetry, help link and the card preview's picture. The Explorer's Share dialog with the
  tab is `@liveworkspace/explorer` `ShareDialogWithCommunity`. liveworkspace.app's Explorer has no picture for the
  card preview (the snapshot is the app's) and sends no Community telemetry (its Explorer events are a closed set).
- On an app's own address the Explorer's token is that app's alone, so it offers the tab for that app's documents
  only.

## Adding an app

1. Add its site to `COMMUNITY_APPS` and its categories to `COMMUNITY_APP_CATEGORIES` in
   `packages/community/src` (its Start With template categories, then Something Else, with the drift test in its
   templates package; its origins come from `@liveworkspace/sites`), and a `COMMUNITY_KEY_<APP>` secret to
   the service's `src/env.ts` and `appKey`.
2. In the app's api: the document room's `community_post` row, the owner routes, the link doors and the check,
   on the shared server side of `@liveworkspace/community`.
3. Its pages: the router's Community step (`routeCommunity`, bound as "An app's Community pages" says) with its
   `COMMUNITY_URL`, its brand ramp in `apps/site/app/app-colours.css` and its routes in the page's links
   (`components/community/lib/links.ts`), the landing section and the Share dialog's tab from
   `@liveworkspace/community-ui`, Start With's tiles in its template picker ("Start With" above), and
   `APP_ITEMS[app].share.communityPath` so liveworkspace.app's Explorer offers the tab. Every app's router serves the
   page at its `/community` (`@liveworkspace/sites/workspace-proxy` `COMMUNITY_ROUTE`).

## Performance

Measured against the real schema in SQLite, with 1,000 posts by 40 owners:

| Request                    | D1 statements                    | Body    |
| -------------------------- | -------------------------------- | ------- |
| Gallery page (24)          | 1 (2 with a key, for its hearts) | 10.9 KB |
| One post with related      | 2                                | 3.1 KB  |
| Featured                   | 2                                | 2.6 KB  |
| Start With                 | 1                                | 4.6 KB  |
| Facets                     | 2                                | 153 B   |
| Sitemap                    | 1                                | 46 KB   |
| Like                       | 4 (one batch)                    | 28 B    |
| Report                     | 3                                | 0       |
| Publish                    | 6                                | 370 B   |
| Sync of 500 documents      | 1 batch of at most 5             | 0       |
| Sweep, per app             | 1 read, 1 batch of at most 6     | 0       |
| Hidden since               | 1                                | 13 B    |
| Forum page (20), signed in | 2                                | 7.8 KB  |
| Forum topic, 200 replies   | 3                                | 84 KB   |

- The Forum's two reads are measured with 2,000 topics by 40 authors and 50 topics at the 200-reply cap
  (`apps/community/src/forum/forum.test.ts` "at scale", which keeps both statement counts and a CPU budget): a page
  is the reader's own waiting topics, then the page with each topic's reply count on `forum_posts (topic_id, state,
created_at)`; a topic is the question, its replies, then every post's reactions in one query. Under 20 ms of CPU
  each, the token check included. A write adds one counter upsert and, while the check answers, one Workers AI call
  bounded by `FORUM_CHECK_TIMEOUT_MS` and capped at `FORUM_CHECKS_PER_DAY` and `FORUM_NEURONS_PER_DAY`, with one batch
  of two upserts to tally it and one read of the day's Neurons. The hourly report prune is one `DELETE` on a table the
  90-day window keeps small.
- Every list and count is one indexed query per app (`posts (app, …, state, document_state, …)`). All Apps' list
  and count lead with the state instead (`posts (state, document_state, …)`, migration 0002), so they stay one
  indexed query across every app.
- The Community page is liveworkspace.app's static export, cached at the edge like the rest of the site; an app's
  router adds one rewrite of the head (and, for a post, one service read, bounded by `API_TIMEOUT_MS`).
- **Start With** is one statement for every category (`ROW_NUMBER() OVER (PARTITION BY category)`, never a UNION per
  category: production D1 refuses a compound of more than five terms). It walks the app's public posts on their
  `(app, state, document_state)` index and each one's likes in the window on the covering
  `likes (post_id, created_at, network_hash)` (migration 0004), so it grows with the app's own month of likes, not
  every app's; the plan is pinned by a test. Measured in SQLite: 9 ms with 2,000 posts and 20,000 likes, 19 ms with
  200,000 likes, 81 ms with a million (reading every app's month on `idx_likes_created` took 167 ms and 1,174 ms).
  The answer is edge-cached for a minute and slimmed to what a tile shows (title, a 120-character line, the author's
  name, the counts, the link's code): 4.6 KB typical, about 18 KB at most. The new index costs each like one more
  index write.
- The sync writes one statement per state, not per document, so a batch of 500 stays far inside D1's
  per-invocation query limit.
- The app's minute cron is one indexed D1 read and one request when nothing changed.
- **The sweep** (every five minutes) is, per app, one read of at most 100 posts on `idx_posts_checked (app,
checked_at)` (migration 0006), one request to the app's door, whose index read is two statements of one bound
  parameter each (`items` and `share_links` by primary key through `json_each`), and one batch: at most five sync
  statements and one stamp, whatever the batch. Five apps make five subrequests a run, far inside a cron's budget.
- **Cross-site**: the pages now read another origin. A read with a community key sends a custom
  header, so the browser preflights it once per URL (cached for a day by `Access-Control-Max-Age`);
  anonymous reads need none. Featured and facets are the same for everyone and served from the edge.
