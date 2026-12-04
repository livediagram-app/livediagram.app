# Community

**Community** is the public gallery of Spaces people are proud of: offices, meeting rooms, event halls and
community hangouts other people can start from. A signed-in owner **publishes** a document to
Community with a title, a description, a category and a few tags; anyone can browse the gallery, filter it, open a
post's document read-only, like it, and make their own copy of it. Its pages are liveworkspace.app's one Community
page, served at livehuddle's `/community` by livehuddle's router.

## Where it lives

The **listings** (posts, tags, likes, copies, reports, hidden) are kept by liveworkspace, in its Community service at
`liveworkspace.app/api/community` with its own database, shared by every liveworkspace app with a Community and
described in [liveworkspace's Community](../../../../liveworkspace/docs/specs/007-community/community.md). livehuddle keeps the
**documents**: who owns one, whether it may be published, its community link, and the link's doors (the read-only
view, the card image and copying). The Community pages are liveworkspace.app's, built once in its site
(`liveworkspace/apps/site`) and served under livehuddle's address (see "The Community page" below); they read the
gallery, posts, likes and reports straight from the service, `livehuddle.app` posts by default; livehuddle's api publishes, edits and removes a post on the owner's behalf, answers My
Shares, and tells the service where each published document stands (public, closed, away or gone) right after a
change and from each published document's own alarm every ten minutes. A post hidden after reports closes its
link here within those ten minutes.

## Why

[Purpose](../001-project-vision/purpose.md) makes the growth model distribution: every shared document is a way in. Two
things are missing today. A visitor who has never used livehuddle has no way to see what people actually make with it
beyond our own templates, and a person who has made something good has nowhere to show it beyond sending a link. Community
is both: inspiration for the first, recognition for the second, and a starting point for anyone (copying a post is a
better start than a blank Space).

## Terms

- **Community**: the feature as a whole; the app at `/community`. Its name in copy is always Community. Words that
  describe it stay plain descriptions, not second names: the **gallery** is its browsing page (`GalleryView`), the
  landing page **showcases** it (`CommunityShowcase`) and invites people to **Explore the Community**.
- **Post** (`CommunityPost`): one document published to Community. A document has at most one post.
- **Author**: the signed-in owner who published the post. Shown by their participant name and colour; their owner id is never
  exposed.
  An author may share anonymously, and is then shown as "Anonymous".
- **Category**: exactly one per post, from a closed set (below). The coarse filter.
- **Tag**: zero to five per post, free-form but normalised (below). The fine filter.
- **Like**: one per browser per post. **Copy count**: distinct people who copied the post's document.
- **Report**: a visitor flags a post. **Hidden**: a post taken out of Community by reports, for good.

## What a post shows

A post is **live**: it always shows the document's latest saved state, never a snapshot taken at publish time. Editing the
document after publishing changes what Community shows, on the next load (cards refresh with the
[document snapshot](../006-document/document-snapshots.md) cache; an open viewer does not stream changes). The publish
dialog says so plainly.

A post shows every tab of the document. A document that is empty (its first tab has no elements, counted rather than rendered) cannot be published.

## Publishing

- **Who**: the document's owner, signed in. A guest sees the Community option with a one-line explanation and a
  **Sign In to Share** button ([Auth + guest access](../014-identity/auth-and-guest-access.md): the editor itself never
  asks anyone to sign in; only publishing does). Team-library documents
  ([Team shared documents](../013-workspace/team-shared-documents.md)) cannot be published: they are not one person's to
  give away. A post its document's current owner did not make (it came with the document from a team library) is not
  theirs: their Share dialog shows none, and publishing replaces it with their own. Two first publishes of one
  document at once give the second **This space is already in the Community.**
- **In the editor**: while the post is public, the visibility badge in the editor header reads **Public** (it wins over
  Private, Shared and Team; only Offline beats it), and the Share dialog's Community tab shows the listed post.
  A visitor who opens the document through the post's link sees **Public** too: that link only resolves while the post
  is public.
- **In the Explorer**: while the post is public, the document's visibility badge on every list row and card (Recent,
  Home, folders) reads **Public** with the same precedence and the same hover card as the editor's. A post that is not
  public (its document in a team library, owned by someone else, or behind a share password) gives no badge: a
  team-library document reads **Team**, or **Shared** with share links. The
  document lists carry only whether the post is listed, never a hidden post's state, so a team member learns nothing
  the public gallery does not already say: the canvas's index summary says `public: true` while its post is listed
  and not hidden (pushed again whenever the post is made, hidden, moved or taken down, `document-outbox.ts`), and the
  shared Explorer's `VisibilityBadge` reads it.
- **Something to show**: the document's first tab must have at least one element (counted, so a deploy without image
  storage can still publish). It is the first tab because that tab is the post's card picture; a document with content
  only on later tabs is refused too, and the refusal names the first tab so the owner knows where to add something.
  **The owner learns it before the form**: when the first tab is the open one (the editor holds its elements) and has
  nothing on it, the Community section holds **Share to Community** and says why beside it, in the refusal's own words
  ("Add something to your first tab before sharing: it is the picture on your Community card."), as it does for a
  share password. Another first tab is not loaded, so for it the server's refusal stays the only word.
- **Where**: the editor's Share is the shared Share dialog ([`@liveworkspace/explorer`](../../../../packages/explorer/README.md)) with livehuddle's **Community** tab beside Passes (its `appTab`; `apps/editor/components/dialogs/community/ShareDialogWithCommunity.tsx` over `@liveworkspace/community-ui/share`). It is offered for the owner's personal canvas while the Community is on, a guest's included (with the note and **Sign In to Share** above, nothing read for them); a team library's canvas gets the Share dialog without it. The same tab, a guest's too, opens from the Explorer's Share, in livehuddle's Explorer and in the Explorer on
  liveworkspace.app ([liveworkspace's Community](../../../../liveworkspace/docs/specs/007-community/community.md#the-share-dialogs-community-tab)). Unpublished, it invites the owner
  to share the document with the Community; published, it shows the post (title, category, likes, copies), a link to it,
  **Edit Listing** and **Remove From Community**.
- **The Publish dialog** asks for:
  - **Title**: 3 to 80 characters, prefilled with the document name.
  - **Description**: 20 to 500 characters, with a live counter. A prompt suggests what makes a description useful
    ("what it shows, how you made it, how someone could reuse it").
  - **Category**: one, chosen from compact chips that wrap; the chosen category's description shows once beneath them.
  - **Tags**: up to five, typed as chips, with suggestions from the most used tags.
  - **Share Anonymously**: on by default. The post then shows "Anonymous" (no name, no picture) wherever its
    author would appear: cards, the post page, the Community bar. The author still owns and manages it. Edit Listing
    can switch it either way. Posts published before this option existed stay named.
  - A preview of the card as it will appear, and the consequences in plain words: anyone can view and copy it, it
    stays in step with your edits, comments are not shown, you can remove it at any time.
- **Focus follows the controls that leave.** Remove From Community asks in place (**Keep It** and **Remove**), focus
  moving into the question, back to Remove From Community, or to Share to Community once the post is gone; after a
  first publish the confirmation is announced as it appears, with focus on **Done**.
- Publishing again on a published document (**Edit Listing**) updates the title, description, category and tags; the
  likes, copies and publish date stay.
- The publish dialog takes the Share dialog's place while it is open; closing it (Done after publishing, Cancel, or
  Escape) brings the Share dialog back, so two modals never stack.
- **Remove From Community** deletes the post, its likes, copies and reports. Copies people already made are theirs and
  are untouched.
- An owner can have at most 50 posts.

## Categories

livehuddle's Community categories are its template categories ([Canvas and
palette](../008-canvas/canvas-and-palette.md#template-categories), `TEMPLATE_CATEGORIES`): the same ids, labels,
order and one-line descriptions, then Something Else (owner, 2026-11-07). The id is stored; the label is shown. The
publish dialog offers these alone, and `packages/templates/src/community-categories.test.ts` keeps the two lists equal.

| id           | Label          | For                                               |
| ------------ | -------------- | ------------------------------------------------- |
| `campus`     | Campus         | Whole sites: offices, halls and bars in a garden  |
| `events`     | Events         | Halls and rooms for talks, demos and training     |
| `games`      | Games Rooms    | Arcades, dens and bars for playing games together |
| `homes`      | Homes          | Houses to meet in, with Stairs between the floors |
| `office`     | Office         | Desks, pods and meeting rooms for the workday     |
| `outdoor`    | Outdoor        | Gardens and parks to meet in under an open sky    |
| `recreation` | Recreation     | Bars and cafes to unwind in together after work   |
| `venues`     | Venues         | Halls, hotels and stages to host a big day at     |
| `other`      | Something Else | Anything that fits nowhere above                  |

They are livehuddle's own set on the shared service
([liveworkspace's Community](../../../../liveworkspace/docs/specs/007-community/community.md#categories)), for
meeting in Spaces; livediagram's categories are not offered.

Posts filed under the old set were moved by the service's migration (the platform spec's [Moving to the template
categories](../../../../liveworkspace/docs/specs/007-community/community.md#moving-to-the-template-categories)):
`offices` and `meetings` to Office, `socials` and `communities` to Recreation, `learning` to Events, and anything else
(the retired `workshops`, `retrospectives`, `decisions`, `games`) to Something Else. Games Rooms, Homes and Venues came with the template catalogue's three new categories (Work
Tracker #641); a new category needs no migration, as no stored post holds its id yet.

The month's most liked posts in each category also show in Start a Space, after that category's templates ([Start a
Space "From the Community"](../007-editor/start-diagramming.md#from-the-community)).

## Tags

A tag is normalised before it is stored or matched: lowercased with the locale-free rule (the same in every browser
and on the worker, so `I` is always `i`), NFC-normalised (an accent typed as a separate mark joins its letter, so `café`
is one tag however it was typed), inner whitespace and underscores become a single hyphen, and only letters and digits
of any script (Unicode letters and numbers, with the combining marks that follow them, so `हिन्दी` keeps its vowel signs)
and `-` are kept: punctuation, symbols and emoji are dropped. Repeated and edge hyphens collapse. After normalisation it
is 2 to 24 characters, counted in code points, or it is rejected. Duplicates on one post collapse. The same function
runs in the editor (as you type) and on the worker (authoritative). Tags stored before this rule (plain `a-z`, `0-9`
and `-`) are already in this form, so they stay as stored and still match; a tag that once lost its accent (`caf`)
keeps that spelling until its author edits the listing.

## The Community page

livehuddle keeps no Community pages of its own. `/community` and everything under it is liveworkspace.app's one
Community page (`liveworkspace/apps/site`, `app/community/` and `components/community/`), which livehuddle's router
hands to liveworkspace.app with the address bar unchanged, the same way as the Explorer
(`@liveworkspace/sites/workspace-proxy` `COMMUNITY_ROUTE`, no cookies forwarded). On livehuddle's address the page is
livehuddle's: its posts by default, its words, its colours, its session for My Shares, its telemetry and its help
centre. How the page works out where it is, and how it is served on every app, is in liveworkspace's
[Community](../../../../liveworkspace/docs/specs/007-community/community.md) ("One page for every app", "An app's
Community pages") and [Site](../../../../liveworkspace/docs/specs/010-site/site.md) ("The Community").

- **The header** reads `liveworkspace | livehuddle`, the Explorer's header; livehuddle's logo leads back to the app.
- **Which posts**: a switch beside the search reads **livehuddle** and **All Apps**, the Explorer's switch
  (`@liveworkspace/ui` `AppScopeToggle`). It starts on livehuddle every time the page opens. **All Apps** lists every
  app's posts with every app's categories; **My Shares** is offered only on livehuddle's side. On liveworkspace.app
  the page shows every app's posts, with no switch.
- **A post always opens on its own app's address**: a livehuddle card opens in place, another app's card is a full
  link to that app's `/community/post?id=`.
- Addresses have no trailing slash: `/community/` and `/community/post/?id=` answer one redirect that stays on
  livehuddle.

Browsing needs no sign-in: the page asks for livehuddle's session only for My Shares (below). Pages:

### Gallery (`/community`)

- A welcoming header: the heading, one line on what Community is, and a **Share Your Own** call to action into
  Explorer Home (`/explorer/home`), where the person's documents are: sharing starts from a document they already have.
- **One search box holds the whole query in words.** Plain words search titles, descriptions and tags; each
  `#tag` is a tag the document must have (all of them); one `category:<id>` keeps to one category; one `sort:loved`
  or `sort:copied` orders the results (All and Newest, the defaults, need none). Anything can be typed; the controls
  inside the box's right edge write the same words, each applied at once (and **My Shares**, below, where sign-in
  exists):
  - **Category**: All Categories, then each category with its count of documents. A category with none is left out
    unless it is the one chosen. Choosing one writes its `category:` word (All removes it).
  - **Tags**: the most used tags with their counts. Choosing one adds its `#tag`; choosing it again takes it out.
    The button shows how many tags the search holds.
  - **Sort**: Newest, Most Loved (likes), Most Copied. Choosing one writes its `sort:` word (or removes it for
    Newest).
  - Each control shows an icon and its current value; below the `lg` breakpoint (1024px) only the icon, so they all
    fit beside the text. The text and the controls sit side by side in one row, so typed text never runs under them.
  - **Clear Search** (shown while the box holds anything) clears what was searched for (words, tags, category) and
    keeps the sort and My Shares, like Clear Filters.
- A responsive grid of **cards**, which cascade in (each rises and fades in one beat after the last, within the motion
  budget; not under reduced motion) whenever a new set of results arrives: the post's live image, title, category, up to three tags, the author (picture or
  initial in their colour, and name) with when it was shared beneath ("2 days ago", whole months after the first
  month, at most 11, whole years after the first year), likes and copies. The card opens the post page; the heart likes it in place.
  The first row's four images load at once and first (`fetchpriority="high"`), since one of them is usually the
  largest thing on screen; every later card's image loads lazily.
- **Load More** pages through results (24 per page).
- The whole query lives in the URL as `q` (with its `#tag`, `category:` and `sort:` words), so a filtered view can be
  shared and survives a reload. Older `tag`, `category` and `sort` parameters are read into the search.
- States: a skeleton grid while loading; an empty state per cause (nothing published yet, inviting the person to share one from Explorer Home; no match for these filters
  with a Clear Filters button); an error state with Try Again.

### Post (`/community/post?id=<postId>`)

- An **interactive preview** of the document (the read-only [embed](../013-workspace/embeds.md) in a frame, so it pans,
  zooms and switches tabs). If the frame has not loaded after 15 seconds, the card image shows instead.
- Title, author, publish date, category, tags (each opens the gallery with its `#tag` in the search), and the full
  description.
- The actions, in one panel: **Make a Copy** (opens the document in the editor and copies it into the visitor's own
  documents in one step) and **Open Space** (the read-only viewer, full screen) side by side at equal size, Make a
  Copy leading in colour; beneath them one strip of equal chips, the **Like** toggle with its count ("3 likes"), the
  copy count ("1 copy") and **Report** at the end.
- **Layout**: from the `lg` breakpoint, the preview on the left and a sticky column on the right holding the title block
  above the actions. Narrower, one column: the title block first, then the preview, then the actions (on a phone the
  two action buttons stack).
- **More Like This**: up to six other posts in the same category, most loved first.
- A post that does not exist, was removed or is hidden shows a friendly not-found with a way back to the gallery.
- The page names its own address as canonical, filled in before it reaches the browser (see "Search engines" below)
  and again once the post loads. The static shell, shared by every post, carries none, and its Open Graph block has no
  `og:url`, so a link preview never folds a post into the gallery.
- The gallery's metadata is liveworkspace.app's static head, made livehuddle's by the router before it leaves (see
  "Search engines" below).

### Search engines

Posts are the Community's long tail of search traffic: each is a real diagram with its own title and description. The
page is one static export with one shell for every post, so the router's Community step (`routeCommunity` from
`@liveworkspace/community-site/router`, run before everything else in [the router](../016-platform/router-app.md))
makes the gallery livehuddle's and each post findable and previewable without running the page's script. It acts on
only three things; everything else under `/community` is forwarded to liveworkspace.app as it is.

- **The gallery** (`/community`): the step rewrites liveworkspace.app's head to livehuddle's own: the title
  `Community | livehuddle`, livehuddle's description, and the canonical and `og:url` `https://www.livehuddle.app/community`
  with `og:site_name` `livehuddle Community`.
- **A post's page** (`/community/post?id=<postId>`): the step reads the post from the Community service and rewrites the shell's
  head with the post's own title (`<Title> | livehuddle Community`, as the page sets once it loads), a description
  (the post's, cut at a whole word to 160 characters; a sentence naming the post when it has none), a canonical and
  `og:url` at its own address, the Open Graph and Twitter title and description, and JSON-LD: a `CreativeWork` (name,
  description, category as `genre`, tags as `keywords`, published and modified dates, the author unless the post is
  anonymous, part of the Community) and a `BreadcrumbList` (Community, then the post). The card image stays the brand
  card: a post's own image is SVG, which link previews do not show.
- **A post that is missing, removed or hidden** answers 404 with the same shell, which still shows its friendly
  not-found, so a dead link never indexes as a page.
- **The sitemap** (`/community/sitemap.xml`, listed in the origin's robots.txt beside the marketing and help ones):
  every public post at its canonical address with its last-updated date, newest first, from the Community service's
  sitemap, which reads only ids and dates and caps the list at `COMMUNITY_SITEMAP_MAX` (5,000; one sitemap may hold
  50,000). The step answers it with an hour's caching; switched off, the sitemap is empty.
- **When the service cannot answer** (an error, or no reply within `API_TIMEOUT_MS`, 1.5 seconds) the
  post page is the shell exactly as built and the sitemap answers 503 with `Retry-After`. Nothing about the page
  depends on the step: it only adds what crawlers read.
- **Cost**: each post page view makes one extra Community service read (one post's metadata) before the HTML is sent,
  since HTML is never cached ([Router app](../016-platform/router-app.md)). The timeout bounds what a slow service can
  add.

## Viewing a post's document

Opening a post's document uses a dedicated **community link**: a view-role share link the post owns. It differs from an
ordinary view link in exactly these ways:

- It never expires, covers all tabs, and is not listed among the owner's share links (the Community section manages it).
- Visitors never join the document's realtime room: no presence, no cursors on the author's document, no live stream. They
  see the latest saved state on load.
- Visitors are not asked their name, are not added to "Shared with you", and the author is not emailed that someone
  joined.
- It is a **content-only pass**: it reads the document, its tabs and images, and copies it. Nothing else a view link
  can reach answers it: not comments or their authors' pictures, not the document's timeline, not agent changeset
  history, not the Q&A board, and not any door added later (it fails closed). Comment threads are left out of the
  tabs it reads, and assigned actions keep their text and status but not who they are assigned to or by.
- Visits and copies through it are not recorded in the author's timeline (the copy count stands in for copies).
- While the post is not public the link grants nothing to anyone, its image included, and answers only "not found"
  (never that the document is trashed or asks for a password). Not public means: hidden; its document in the Trash or a
  team library; its document now owned by someone other than the post's author (a teammate moved it out of a team into
  their own library); a share password set on its document; or the Community switched off.
- What it shows is redacted for strangers: the document carries no owner name, colour, folder or origin, and every card
  image, thumbnail and per-tab image is drawn from the redacted document (no comment threads or their authors, no action
  assignees, no roll-call or Q&A names, no Participant's adder key; a Notice Board's or Calendar Wall's notes keep their words but read as pinned by **Someone**, and an Arcade
  Machine's High Scores keep their scores but read as **Player 1**, **Player 2** and so on, with no signer keys),
  cached apart from the owner's own snapshot. The document overview counts no
  comment threads. The deck keeps its slides without their presenter notes, which are what the presenter means to
  say, not what the document shows.
- The viewer shows a slim **Community bar**: "Shared to the Community by <author>", **Back to Community** and **Make a
  Copy**. It owns a strip across the very top of the window, and the whole header starts below it: the menu card,
  the mode strip, the corner card (Share, the account) and the top-right controls float over the canvas under the
  bar, never over it (the owner, 2026-11-30: "the shared to the community banner is behind the header"). On a phone
  the bar may wrap to two lines and the header moves down with it, and side by side it spans both panes above the
  header. Without the bar the header is where it always is.
- It is read-only for **everyone, the author included**: the post page's preview and Open Space never open the document
  for editing. The author's Community bar offers **Edit Your Space** (their own document) in place of Make a Copy.

Making a copy works as for any view link ([Auth + guest access](../014-identity/auth-and-guest-access.md)), signed in or
not, and the copy carries exactly what the viewer shows: no comments, no people on its actions, and items without
their assignee or votes, authored by the neutral "Someone". Each distinct person
who copies a post's document counts once toward its copy count. The post page's Make a Copy opens the viewer with
`?copy=1`; that parameter copies only through a Community link, never through any other share link.

A copy through a Community link is **named after the post**: its title, as the visitor saw it in the gallery
(capped like any name). The author's own document name was never published, so it doesn't travel with the copy.
A name the caller sends still wins, and copies through any other share link keep `Copy of <document name>`.

A share password ([Share password](../013-workspace/share-password.md)) and a post exclude each other: a document with a
password cannot be published (the band disables Share to Community: "Remove the share password to share it to the
Community."), and a listed post locks Password Protection in the same dialog ("Remove it from the Community to set a
password."; the shared dialog's `passwordLockedReason`). A password already set can still be removed. The post's
link is a public link at the index: should its document take a password anyway (a hidden post, or through the
API), the link closes and answers 404, never a password prompt, and the next check closes the listing.

## Document lifecycle

- **Trash**: moving a document to the Trash removes its post (its likes, copies and reports with it), unless reports
  hid it, which stays final; its post page shows not-found. Restoring the document does not bring the post back: its
  author shares it to the Community again ([liveworkspace community.md](../../../../liveworkspace/docs/specs/007-community/community.md#what-lives-where)).
- **Archiving** removes the post the same way (Archived drops every link), and unarchiving does not bring it back.
- **Permanent delete**: deletes the post with it. The gallery catches up within one Community sweep at most (about
  fifteen minutes); the post's link, card image and copy close at once.
- **Moving into a team library**: the post stops being listed, since team documents cannot be published.
- **Deleting an account**: deletes the account's posts at once, with its documents, and the record of copies it took of other
  people's posts (their copy counts drop by one).
- **Copying** a published document does not publish the copy.

## Likes

One like per browser per post, keyed by a random **community key** the Community page keeps in the browser on livehuddle's origin
(`livehuddle:v2:community-key`, the key livehuddle's own Community app kept, so hearts carry over). It is not the
guest owner id: liking must never put an owner credential on the wire from a public page. Liking again is idempotent;
unliking removes it.

A **network** is the caller's address range (IPv4 /24, IPv6 /56), so one person cannot pass for many by rotating
addresses inside what they hold. It is only ever stored as a one-way hash salted with the post id, so it cannot be
compared across posts. Every like and every copy is remembered (a browser still sees its own heart), but a post's like
count and copy count each take **at most five from any one network**: enough for an office sharing one address range,
too few for one person to move the counts or the home page's six. The write limit on likes and reports is per network
too.

## Reports and moderation

- Anyone can report a post with a reason (Spam, Offensive, Personal Information, Copyright, Something Else) and an
  optional note of up to 300 characters. One report per browser per post.
- A post is **hidden automatically** once reports have come from three distinct browsers on three distinct networks
  (address ranges, as for likes), so rotating addresses inside one range counts once.
- **Moderation is self-serve: nobody reviews posts by hand.** Reports are the only moderation, there is no operator
  role and no moderation page, so the hosted service and a deployment work the same way with nothing to configure.
- **Hidden is final.** Nobody can restore a hidden post, and its author can neither edit nor remove it (removing would
  clear its reports and let the same document be published again). It stays visible to its author alone: marked
  **Hidden after reports** in the Share dialog, with no Edit Listing or Remove, and marked **Hidden** in My Shares.
  It still counts toward the author's post limit. Deleting the document deletes the post.
- A hidden post does not stand in the way of a share password: its link is closed for good.
- An author is not told their post was hidden beyond what the Share dialog and My Shares show.
- **Legal takedowns**: with no moderation tooling, a post that must come down for legal reasons is removed directly in
  the database by whoever runs the service.

Hiding takes effect at once at the Community service. What browsers and caches may still hold is short: a post, a list or a card
image for at most 30 seconds, the home page's six for a minute.

## My Shares

A signed-in author can narrow the gallery to their own posts, to review them and see how they are doing.
**My Shares**, a toggle inside the search box (beside Category, Tags and Sort; an icon only below `lg`), writes
`is:mine` into the search, so it combines with every other search word and stays in the address like them.

- It lists the author's own posts, **hidden ones included** (marked **Hidden**; a hidden post's card opens the
  document in the editor, since its public page is gone). Trashed documents' posts are not listed.
- Above the grid, **Your Shares** totals all their posts, likes and copies, whatever the search narrows to.
- Signed out, it says **Sign in to see your shares.** with a Sign In button that returns to the same view; with
  nothing shared yet, **You haven't shared anything yet.** with Share Your Own.
- If sign-in has not loaded after 10 seconds (a blocked script, a network failure), it says **We couldn't load the
  Community.** with **Try Again**, which reloads the page.
- The rest of the Community needs no identity, so the page asks for livehuddle's session only once My Shares is on
  (`liveworkspace/apps/site/lib/explorer/app-session.ts` `appAccount`, which asks `POST /api/auth/token` only when
  livehuddle's signed-in hint is set). The api answers `GET /api/community/mine` (signed-in session
  required, never cached); the public list ignores `is:mine`.
- Turning it on is tracked as `Community·Selected·Mine`.

## Featured on the home page

The landing page carries a **From the Community** section under the template gallery: six documents, the
most liked over the last three months, topped up (when fewer than six were liked in that time) with the best
of all time by likes and copies, newest first on a tie. Public posts only, credited as they are in the
gallery (Anonymous when the author chose it). The page is static, so the six load after it: placeholder cards
hold their space. With fewer than six to show (a young Community, or the service unreachable), the section is not
shown at all. **Explore
the Community** leads to the gallery. The Community service answers
`GET liveworkspace.app/api/community/featured?app=livehuddle.app`, cacheable for one minute, and answers it from
Cloudflare's edge cache for that minute (every home page visit asks; the facets read is edge-cached the same way
for its 30 seconds; [Web performance](../016-platform/web-performance.md)).

## Where Community is linked from

- The Explorer panel's footer row of links (Home, Explorer, **Community**, Help).
- The shared site footer, and the marketing sitemap (`/community`).
- The Share dialog's **Community** section, and the [help articles](../../../../liveworkspace/docs/specs/017-help/help-centre.md) **Sharing to the
  Community** and **Finding Canvases in the Community** under Collaboration, Sharing and Embeds.

## Help

Community surfaces deep link those two help articles, each a quiet link with the help glyph (the full placement list
is in [Contextual help links](../018-help/contextual-help-links.md)):

- The gallery's header: **How the Community Works** (Finding Canvases in the Community) as a link ending the lead,
  and **How Sharing Works** (Sharing to the Community) as a secondary button to the left of Share Your Own (on a
  phone, below it).
- My Shares' **Your Shares** summary: **Managing Your Shares** (Sharing to the Community).
- The report dialog: **How Reports Work** (Finding Canvases in the Community).
- The landing page's From the Community section: **How the Community Works** beside Explore the Community.
- In the editor, the Share dialog's **Community** section label and the **Share to Community** dialog's header carry
  the editor's help link to Sharing to the Community.

A click is tracked as every help deep link is (`UI·Opened·<article id>`).

## Abuse limits

Liking and reporting are rate limited per network (the caller's address range) by the Community service's own
limiter, since their callers are anonymous. Publishing is an owner's document write and goes through the api's
ordinary per-owner write limiter. Bodies are capped at the sizes above. Public list responses are
cacheable for a short time.

## Telemetry

Under [Telemetry](../017-telemetry/telemetry.md), category `Community`, reusing the closed action vocabulary and adding
only `Liked`, `Unliked` and `Reported`. Types are preset values, never post content:

- Editor: `Community·Shared·<Category>` on publish, `Community·Changed·<Category>` on Edit Listing,
  `Community·Removed·Post` on Remove From Community, `Community·Copied·StartWith` on choosing a Community tile in
  Start a Space.
- The Community page: `Community·Opened·Post`, `Community·Liked·Post`, `Community·Unliked·Post`, `Community·Copied·Post`,
  `Community·Reported·<Reason>`, `Community·Searched·Query`, `Community·Selected·<Category|Tag|Sort|Mine>`
  (Category, Tag, Sort and Mine from the four controls inside the search box), sent in livehuddle's name by
  liveworkspace.app's page while it is on livehuddle's address (`liveworkspace/apps/site/lib/community/telemetry.ts`);
  on liveworkspace.app it sends nothing. There are no operator or moderation events.
- The [telemetry dashboard](../017-telemetry/telemetry.md) has a **Community** tab and a Community group of cards
  (publishing, engagement, discovery, reports).

`<Category>` is the category's telemetry type (`Campus`, `Office`, `Recreation`, ...); `<Reason>` is `Spam`, `Offensive`,
`PersonalInfo`, `Copyright` or `Other`.

## Turning the Community off

The Community can be switched off remotely, with no redeploy of the apps: set the api worker's `COMMUNITY_ENABLED` to
`false` (a plain variable or a secret; `0` and `off` count too). Unset, or anything else, leaves it on, so a deployment
needs nothing. `GET /api/capabilities` reports it as `communityEnabled`.

While it is off:

- Every Community route answers 404 (the gallery, posts, likes, reports, featured, My Shares, an owner's post), and
  every community link is closed: its document, card image and copy all answer as missing. Nothing is deleted;
  turning it back on restores everything as it was.
- It disappears from every interface: the **Community** link in the Explorer footer row and the site footer, the landing page's
  section, the Community section of the Share dialog and the editor's Public badge. Visiting `/community` sends
  you to the home page (the page's gate asks livehuddle's `/api/capabilities`). A listed post does not stand in the way of a share password.
- The apps learn it from the capabilities endpoint after they load, so a Community link can show for a moment before
  it goes. Until the endpoint answers (or if it cannot be reached) they assume the Community is on: only an explicit
  `false` hides it.
- The help centre's Community articles and the marketing sitemap are static and stay.

## Configuration

Community needs liveworkspace's Community service, which holds the listings: an api without `COMMUNITY_KEY` reports
the Community off, and `COMMUNITY_URL` and `NEXT_PUBLIC_COMMUNITY_API` point at the service
(`liveworkspace/apps/community`). The snapshot cache renders images. The pages are liveworkspace.app's; livehuddle's
router reads the service at its `COMMUNITY_URL` var for the gallery's and a post's head and the sitemap (local
`http://localhost:3000/api/community`, staging `https://staging.liveworkspace.app/api/community`, production the
default); unreachable, the pages are served exactly as built. Nothing is published until someone publishes. Publishing and My Shares need sign-in, which
every build offers.

## Out of scope

- Hand-picked featured posts (staff picks); author profile pages; comments on posts; following authors.
- Publishing a single tab; frozen snapshots.
- A sign-in form inside the Community page (My Shares links to the editor's `/sign-in/`).
