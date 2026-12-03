# Landing funnel

Status: shipped

## What

Measure how the public pages turn visitors into documents: for every call to
action (CTA) that links into the editor, how many people it brought to `/new`,
and how many of those went on to create a document. Read beside the page views
[Page view telemetry](../017-telemetry/page-view-telemetry.md) already counts, that gives a three-step funnel per page and per
button:

1. **Viewed**: the page was viewed (`Page·View·<path>`, [Page view telemetry](../017-telemetry/page-view-telemetry.md)).
2. **Arrived**: somebody followed one of its CTAs and `/new` opened
   (`Cta·Opened·<source>`).
3. **Created**: that visit went on to create a document (`Cta·Created·<source>`).

The dashboard's **Pages** tab opens with the funnel (see Dashboard below).

## Why

Before this the marketing site reported page views and nothing else, so no
change to the landing page could be judged. "Does the hero convert better
than the closing CTA?", "do the template gallery's cards create documents?",
"is Start Blank or Choose Template the stronger header button?", "does anyone start
from a comparison page?" had no answer. [Marketing site](marketing-site.md)'s landing page work (a new
headline, fewer sections, a prompt in the hero) needs a number to move before
any of it is worth doing.

## How attribution travels: in the link, not the person

Every CTA's `href` carries a `via=<source>` query parameter naming **which
button on which kind of page** it is, for example
`/new?via=Home.Hero` or `/new?template=sailboat&via=Home.Gallery`. The source is
baked into the static HTML at build time, so it works with JavaScript off, for
a middle-click or open-in-new-tab, and for a copied link.

The editor's `/new` page reads it once on arrival and then:

- **Strips it from the address bar** (`history.replaceState`, keeping every
  other parameter), so a reload, a bookmark or a Back from the editor never
  counts the same arrival twice, and nobody sees a tracking parameter in the
  URL they share.
- Sends `Cta·Opened·<source>` straight away.
- Holds the source for the life of the page and sends `Cta·Created·<source>`
  beside the usual `Document·Created` when the document is committed, whichever
  link made it (plain `/new`, Start Blank or a template link).

So the marketing site still sends **only page views** ([Page view telemetry](../017-telemetry/page-view-telemetry.md)): no click
handlers, no new emitter. Everything new is sent by the editor, which already
emits.

### What this is not

A source names a button, never a visitor. The three events share nothing that
links them: no id, no session, no timestamp beyond the day. The funnel is
three independent counts divided by each other, exactly as [Telemetry + public transparency dashboard](../017-telemetry/telemetry.md) requires.
It is closer to the `?template=<kind>` a gallery card already carries than to
a referrer: it can only ever say one of the fixed values below, and it says
nothing about where the visitor was before our own page.

## The vocabulary

A source is `<Surface>.<Slot>`, drawn from a closed table,
`CTA_SOURCES` in `@livehuddle/api-schema` (`cta-sources.ts`). One table
serves the link builders, the editor's reader, the ingest validator and the
dashboard, so a CTA can't be linked with a source the editor ignores or the
ingest drops.

| Surface     | Pages it covers                    | Slots                                                                                                                                                                                                                                                                                                                                                            |
| ----------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Home`      | `/`                                | `Header`, `HeaderBlank`, `HeaderDraw`, `HeaderWhiteboard`, `HeaderIllustration`, `HeaderPlan`, `HeaderSession`, `Hero`, `HeroDraw`, `HeroBrainstorm`, `HeroCanvas`, `HeroBuild`, `HeroSearch`, `HeroBlank`, `HeroBlankDraw`, `HeroBlankWhiteboard`, `HeroBlankSession`, `HeroBlankIllustration`, `HeroBlankPlan`, `HeroFan`, `Gallery`, `GalleryDraw`, `Closing` |
| `Feature`   | `/features/<id>`                   | `Header`, `HeaderBlank`, `HeaderDraw`, `HeaderWhiteboard`, `HeaderIllustration`, `HeaderPlan`, `HeaderSession`, `Hero`, `Templates`, `Closing`                                                                                                                                                                                                                   |
| `Compare`   | `/alternatives`, `/alternatives/*` | `Header`, `HeaderBlank`, `HeaderDraw`, `HeaderWhiteboard`, `HeaderIllustration`, `HeaderPlan`, `HeaderSession`, `Card`                                                                                                                                                                                                                                           |
| `Template`  | `/templates`, `/templates/*`       | `Use`, `Closing`                                                                                                                                                                                                                                                                                                                                                 |
| `Faq`       | `/faq`                             | `Header`, `HeaderBlank`, `HeaderDraw`, `HeaderWhiteboard`, `HeaderIllustration`, `HeaderPlan`, `HeaderSession`, `Card`                                                                                                                                                                                                                                           |
| `Ai`        | `/ai`                              | `Header`, `HeaderBlank`, `HeaderDraw`, `HeaderWhiteboard`, `HeaderIllustration`, `HeaderPlan`, `HeaderSession`                                                                                                                                                                                                                                                   |
| `Status`    | `/status`                          | `Header`, `HeaderBlank`, `HeaderDraw`, `HeaderWhiteboard`, `HeaderIllustration`, `HeaderPlan`, `HeaderSession`                                                                                                                                                                                                                                                   |
| `Dashboard` | `/telemetry`                       | `Header`, `HeaderBlank`, `HeaderDraw`, `HeaderWhiteboard`, `HeaderIllustration`, `HeaderPlan`, `HeaderSession`                                                                                                                                                                                                                                                   |
| `Help`      | `/help`, `/help/*`                 | `Header`, `HeaderBlank`, `HeaderDraw`, `HeaderWhiteboard`, `HeaderIllustration`, `HeaderPlan`, `HeaderSession`                                                                                                                                                                                                                                                   |
| `Community` | `/community`, `/community/*`       | `Header`, `HeaderBlank`, `HeaderDraw`, `HeaderWhiteboard`, `HeaderIllustration`, `HeaderPlan`, `HeaderSession`                                                                                                                                                                                                                                                   |

The slots:

- `HeaderBlank`: the shared `SiteHeader`'s Start Blank (`/new?start=blank`, [Start Blank](marketing-site.md#start-blank)),
  outside the marketing pages; a marketing page's bar has no Start Blank, so its `HeaderBlank` never fires.
- `Header` (**retired** in November 2026, Work Tracker 1317, with the header's Choose Template (`/new`):
  no header links it now; the slot stays so its stored history still reads).
- `HeaderDraw` / `HeaderWhiteboard` / `HeaderIllustration` / `HeaderPlan` / `HeaderSession` (**retired** in
  October 2026 with the Start Blank menu, [Start Blank](marketing-site.md#start-blank); the slots
  stay so their stored history still reads): the menu's five rows beside the header's Choose Template: Blank Diagram
  (`/new?blank=1`, keeping `HeaderDraw` so the old Start Blank series carries on), Blank
  Whiteboard (`/new?template=whiteboard`), Blank Illustration
  (`/new?template=blank-illustration`), Blank Plan (`/new?template=blank-plan`) and Blank Space
  (`/new?template=blank-session`). The help centre's header has one
  Open a Space button, its `Header`.
- `Ai` was the Build with AI page's (`/ai`), gone with the MCP server ([Not in livehuddle](../002-project-scope/not-in-livehuddle.md#the-mcp-server-the-cli-and-workbenches)); its header slots stay so the clicks it recorded still parse.
- `Community` ([Community](../025-community/community.md)) has the header slots only: its Share Your Own buttons open
  Explorer Home rather than `/new`, so they are not funnel sources.
- `Hero`: the landing hero's **Open a Space** (`/new`); on a feature page, the category hero's Open a Space. Its
  Browse Templates is an anchor to the gallery on the same page, not a funnel source.
- `HeroDraw` / `HeroBrainstorm` (**retired**; the slots stay in the table so their stored history still reads on the
  dashboard, and no link carries them): an earlier hero's Drawing (`/new?template=whiteboard`) and Brainstorm
  (`/new?browse=brainstorm`).
- `HeroBuild` (**retired** with the hero's stage; the slot stays so its history still
  reads): the **Build yours** button on each of the hero's mode windows, opening the template
  step narrowed to that window's kind (`/new?mode=…` and, for the Mind map and Article, `&q=…`).
- `HeroSearch` and `HeroBlank` (**retired** with the hero's search, when the hero became a Space filling up; the slots
  stay so their history still reads): a template picked from the hero's search, and Start Blank in its bar.
- `HeroBlank<Blank>` (**retired** with the Start Blank menu; the slots stay so their history
  still reads): a row of the menu the hero's search bar held before its Start Blank link, one slot per blank as the
  header's `Header<Blank>` (`HeroBlankDraw` is Blank Diagram, `/new?blank=1`).
- `HeroFan` (**retired** with the hero's card fan; the slot stays so its history still reads): one of the template
  cards fanned along the hero's foot.
- `HeroCanvas` (**retired**: the launch window left the hero; the slot stays so its history still reads): the hero stage's launch window, the mini canvas that grew
  into the editor.
- `Gallery`: any card in the landing template gallery
  (`/new?template=<kind>`). The template itself is already reported by
  `Template·Used`, so it is not repeated in the source. `GalleryDraw` (**retired**
  with the gallery's search) was the blank-canvas link shown when a
  gallery search matched nothing.
- `Templates`: a card in a category page's **Start from a template** band (`/new?template=<kind>`),
  the category's own pick of up to nine templates.
- `Closing`: the shared "Time to start" band (`StartDrawingCta`).
- `Card`: the Open a Space card at the foot of the comparison and FAQ pages.
- `Use` / `Closing` (the `Template` surface, [Template pages](marketing-site.md#template-pages)): a template page's **Use this template**, in its hero and again in its closing band (`/new?template=<kind>`). Since the template pages (Work Tracker 1580), a card in the landing gallery opens its template's page rather than creating it, so `Home.Gallery` counts only the gallery's links that still create (the blanks on Blank Slate); the click that creates from a template page is `Template.Use` or `Template.Closing`.

A link into `/new` from a public page with no source (the Explorer
footer's Editor link, a link inside a help article) is deliberately not a CTA and is not
counted. Adding a CTA means adding its slot to `CTA_SOURCES` and building its
`href` with `ctaHref(href, source)`; `cta-sources.test.ts` pins the table.

### Server validation

`Cta` pairs only with `Opened` and `Created`, and its `type` must be a source
in `CTA_SOURCES` (`isCtaSource`). Anything else is dropped at ingest, so the
public dashboard can never show a hand-posted `Cta` row outside the table. The
editor reads `via` through the same `isCtaSource`, so an unknown value (a
stale link after a slot is renamed, or someone editing the URL) is ignored and
the visit counts as an ordinary `/new`.

## Dashboard

### The Pages section's funnel

The Pages tab ([Page view telemetry](../017-telemetry/page-view-telemetry.md)) opens with a **Landing Funnel** section above the top
pages, for the selected window:

- **A headline strip** across the whole public site: page views of the
  surfaces above, arrivals from their CTAs, documents created from them, and
  the two step rates (views → arrivals, arrivals → created) plus the overall
  rate (views → created).
- **One card per surface**, busiest first: its three counts drawn as a
  shrinking funnel bar with the step rate between each step, then a row per
  slot (label, arrivals, created, and the slot's conversion rate) so the
  buttons on one page can be compared directly. Every slot is listed, unused
  ones included, since a button nobody presses is what this is for spotting.
  When two or more slots created documents, the one that created the most
  (ties to the better conversion) is tagged **Most documents**. A surface with
  no views and no arrivals in the window is left out, with a line naming it.
- Each headline count carries the dashboard's usual trend arrow against the
  span before the window, and the overall rate shows what it was then.

Rates are shown to whole percentages (one decimal under 10%), and as "n/a"
when the step before is zero. They are not capped: the counts are independent,
so a rate over 100% (a page view lost to a closed tab before the beacon, an
arrival from a link copied out of a page) is shown as it is rather than
tidied.

The helpers (`cta-funnel.ts`) are pure and tested apart from the view, like
`page-views.ts`.

### The Dashboard tab

A **Calls to Action** chart stack (CTA Arrivals and Documents from CTAs, headed by
Documents from CTAs) sits beside the funnel in the Pages section, not on the Dashboard.

## Out of scope

- **Click events on the marketing site.** A click that never reaches `/new`
  (the tab was closed first) isn't counted. Counting it would need a click
  handler and a second marketing event, for a gap measured in a fraction of a
  second.
- **Which template a gallery visit created** beyond `Template·Used`, which
  already names it.
- **Attribution beyond the first document.** The source lives for one `/new`
  page; what that person does next is not linked to it.
- Referrers, campaigns and UTM parameters from other sites. The vocabulary is
  our own buttons only.
