# Welcome wizard

Status: **built** ([blueprint](blueprints/welcome-wizard.md)). Asked for by the owner on 2026-12-05 (Work Tracker
1587). Details marked "(decided)" were decided by the builder and stand until the owner overturns them.

Owner, 2026-12-05: "a new knowledgebase opens with every setting at its default, and the few settings that shape it
most are buried in Settings. When someone starts a new knowledgebase, they should land on a welcome screen that lets
them set the key things in an amazing, intuitive way, as a quick wizard: Choose a Theme, Set the AI Editing Settings,
Page Review Period. It has to feel quick and beautiful, not like a form: live previews of each choice, sensible
defaults so it can be skipped, and everything stays changeable later."

## What it is

A centred modal of three short steps that a new knowledgebase's creator sees once, right after the knowledgebase's
start screen ([Describe to set up](describe-to-set-up.md) "The start screen"): **Theme**, **AI Editing** and
**Review Period**. Each step is one setting the knowledgebase already has, shown with what it does to a page, its
current value chosen. Nothing new is stored: each choice is the setting its own door changes later.

| Step          | The setting                                                                             | Changed later from                     |
| ------------- | --------------------------------------------------------------------------------------- | -------------------------------------- |
| Theme         | The Knowledgebase Style's theme ([Page surface](page-surface.md) "Knowledgebase Style") | The footer's Style, Fine-tune, Colours |
| AI Editing    | [AI Editing](ai-editing.md)'s level and Remove Verification When AI Edits               | The knowledgebase's menu, AI Editing   |
| Review Period | The [Review Period](verification.md#the-review-period)                                  | Page Health's Review Period link       |

## When it shows, and to whom

- **One first run, in order (decided).** The start screen comes first: it decides what the knowledgebase holds. The
  wizard follows it, once the knowledgebase is on screen, so its previews and its words are about a knowledgebase
  that exists. It waits while the start screen shows, and while Describe to Set Up or Import (opened from the start)
  is open; it shows when they close, whether they made pages or were cancelled. The two are never on screen together.
- **Only for a knowledgebase just made here.** `/new` (every way it is reached: the Explorer's New, Home, a template
  or structure link, Start Blank) and the workspace frame's create in place offer it on the knowledgebase they make,
  in the browser tab that made it (kept for that tab's session, so a reload during the wizard shows it again). It is
  never stored on the knowledgebase: no other person, device or browser tab sees it, and a knowledgebase that existed
  before never does.
- **Once.** Finishing or skipping ends it for good; it never comes back, in that tab or anywhere.
- **Its creator, as an Editor of the whole knowledgebase**, outside an embed, a workbench pane and a Community view:
  the session that may change those settings ([Knowledgebases and pages](knowledgebases-and-pages.md#share-roles)).
  The creator always is one. A Participant, a Viewer, a link to one page and a share link's visitor never see it.
- **Kept Offline** (a guest's new knowledgebase, or Offline chosen): AI Editing is not offered there (there is no
  server for an agent to reach), so the wizard is two steps, Theme and Review Period.

## The modal

- Centred (never at the top), one steady height whatever step shows, and on a phone a sheet from the foot. The shared
  hero header ([Dialog hero header](../../../../liveworkspace/docs/specs/004-index/dialog-hero-header.md)) with its own
  art: a sparkle over three small things on the band, a palette card, a shield with a tick and a calendar page with a
  tick, one for each step. Title **Welcome to <name>** (the knowledgebase's name, once a structure or Describe to Set
  Up named it), or **Welcome to Your Knowledgebase** while it is untitled; line "Three quick choices to make it
  yours. Change any of them later." (two choices when kept Offline: "Two quick choices ..."). Its close skips.
- **The steps** under the header: a row of the steps' names, each with its number, the current one marked
  (`aria-current="step"`) and the ones passed ticked. Each name is a button: any step can be visited in any order,
  since every step already holds a value.
- **The body** of a step: its question as a heading, one plain line under it, then its choices. Moving to the next
  step slides it in from the right, Back from the left (the chrome motion budget's view step; none under reduced
  motion). The focus moves to the step's heading as it arrives.
- **The footer:** **Skip** at the left on every step; **Back** from the second step; **Next** on every step but the
  last, which has **Finish** (primary). Enter on a choice chooses it, never finishes.

### Step 1, Theme

- Heading **Choose a Theme**, line "Every page of this knowledgebase wears it: its headings, links, quotes and the app
  around them."
- **Every theme** a person can pick in Knowledgebase Style's Colours (the seasonal ones are worn only through their
  looks, so they are not here) as a card: a small live page of writing in that theme, drawn in the knowledgebase's
  own typefaces and in the reader's light or dark, as the Colours panel's cards are; under it the theme's name. Three
  to a row (two on a phone), in a list that scrolls inside the steady body.
- **One click picks it**, and the knowledgebase behind the modal takes it at once (the app's accent, the page's
  headings): a preview on this screen only, as the Style dialog previews. Skip, or leaving the editor, puts the saved
  theme back; Finish keeps it.
- The current theme (Lime, the product's own, on a new knowledgebase) is chosen when the wizard opens.

### Step 2, AI Editing

- Heading **How Far May AI Go?**, line "When an AI app you connect (Claude, ChatGPT, Cursor) wants to change a page,
  this decides whether it may rewrite pages or only suggest changes for a person to accept."
- AI Editing's own three cards, with their pictures and words and Remove Verification When AI Edits under Edit Any
  Page, exactly as [AI Editing](ai-editing.md) "The dialog" draws them; the knowledgebase's level is chosen (Suggest
  Edits Only on a new one, its **Default** pill on it). Under them, AI Editing's own quiet line about roles.

### Step 3, Review Period

- Heading **How Often Should Pages Be Reviewed?**, line "A verified page comes due for review this long after it was
  last verified, so nobody trusts a page that has gone stale."
- The Review Period's five choices (Every 30 Days, Every 90 Days, Every 180 Days, Every Year, Never) as Page Health's
  panel draws them, the knowledgebase's period chosen (Every 90 Days on a new one); two to a row on a phone, so the
  meaning below them shows without scrolling.
- **What it means for a page**, beside the choices (under them on a phone, without the small page), following each
  pick: a small page with a green **Verified** tick today, a line along to an amber **Review Due** pill at the date the period gives it ("Review
  due 5 Mar"), and one line: "A page verified today comes due for review on 5 Mar, and its owner is reminded." Under
  **Never** the page keeps no tick or pill and the line says "Pages never come due. Verification is off: no ticks, no
  reminders, and Page Health leaves it out."

## Skip, Back and Finish

- **Skip** (every step, the close, and Escape) ends the wizard and saves nothing: every setting stays as it was, the
  defaults on a new knowledgebase, and a theme previewed on step 1 goes back. Its hover card says "Keep the defaults.
  You can change these any time." (decided: one Skip for the whole wizard, since every step already shows its
  default; a person who wants one step's default leaves it as it is and presses Next.)
- **Back** goes to the step before, its choice kept as it was left.
- **Finish** saves every choice that differs from what is stored, in one go, and lands on the knowledgebase:
  - the Review Period and AI Editing are one write of the knowledgebase's settings (`PUT .../knowledge-settings` with
    only the fields that changed), the same write AI Editing's Save and the Review Period panel make;
  - the theme is one change of the Knowledgebase Style through its one door, one undo step, as Style's Apply does;
  - kept Offline, the period is written to the knowledgebase's record in this browser, as the panel does.
  - Nothing changed is nothing written. While the write is out Finish reads "Saving" and the choices are locked.
  - **A failed write** keeps the wizard open on its step with a callout in words ("Your choices could not be saved.
    Check your connection and try again."; a refusal: "Only an Editor of this knowledgebase can change these
    settings."), the choices kept, and nothing half-saved: the theme is applied only once the settings write
    succeeds.
  - Once saved, a toast: "All set. Change these any time from Style, AI Editing and Page Health."

## Share roles

| Action                 | Editor (its creator, in this tab) | Participant | Viewer |
| ---------------------- | --------------------------------- | ----------- | ------ |
| See the welcome wizard | yes                               | no          | no     |
| Save its choices       | yes                               | no          | no     |
| See what it chose      | yes                               | yes         | yes    |

## Keyboard and screen readers

- The modal is a dialog named by its title. Tab moves through the steps' row, the step's choices and the footer.
- Each step's choices are one radio group named by its heading: the arrow keys move between the choices and choose
  them, as AI Editing's cards and the Review Period's rows already do; the theme cards are a radio group too.
- The step row is a list of buttons, the current one `aria-current="step"`; each passed step says it is done.
- The Review Period's "what it means" is a live region (polite), so the date is read as the choice changes.
- Every control is 44 px tall at least on a touch screen.

## Telemetry

`UI·Used·KnowledgeWelcomeFinished` on Finish and `UI·Used·KnowledgeWelcomeSkipped` on Skip, each three fixed words.
On Finish, each setting that changed sends its own event before it is written, the ones its own door sends:
`Tab·Changed·Colours` for the theme, `UI·Changed·AiEditingSuggest`, `AiEditingUnverified` or `AiEditingAny`,
`UI·Toggled·AiEditUnverifiesOn` or `AiEditUnverifiesOff`, and `UI·Used·ReviewPeriodChanged`. Which theme or period
was chosen is never sent.
