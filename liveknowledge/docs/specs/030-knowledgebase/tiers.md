# Tiers in liveknowledge

What Pro changes in a knowledgebase ([blueprint](blueprints/tiers.md)), on the platform's tiers
([subscription.md](../../../../liveworkspace/docs/specs/019-subscription/subscription.md) "Tiers and limits"). It applies
only with Pro on (`PRO_ENABLED`). With Pro off, every limit and every screen is as it is today.

A knowledgebase follows its **owner's** tier, or its team's for a team's knowledgebase (019 "Who pays for an item").
A guest's knowledgebase has Free's limits, and nobody is offered an upgrade. A knowledgebase that is nobody's yet
has the limits that apply with Pro off.

| Limit                 | Pro off | Free         | Pro     | Pro for Teams        |
| --------------------- | ------- | ------------ | ------- | -------------------- |
| AI Knowledge History  | 90 days | 30 days      | 1 year  | 1 year               |
| Built-in AI           | caps    | credits      | credits | credits              |
| AI Credits, a month   | none    | 50           | 500     | 500 a member, pooled |
| Public Knowledgebases | none    | not included | none    | none                 |

The caps on built-in AI and on Ask ([Search and Ask](search-and-ask.md) "Built-in AI") hold on every tier. They are
abuse bounds, set beside the tier's limits and never replaced by them.

## Pages

Owner, 2026-12-06: an owner's pages over all their knowledgebases are **not limited** on any tier, and Knowledgebase
Pages left the tiers (it was Free 500, Pro 10,000 from 2026-11-22). One knowledgebase holds at most 500 pages
(`MAX_KNOWLEDGEBASE_PAGES`), a fixed bound on every tier and with Pro off, and nothing about it is offered.

- **On an add** (a new page saved, an agent's or the MCP's add, a changeset that makes a page, Automations' Add Tab
  step, a restore from the Trash, and a knowledgebase made with its pages) only the fixed bound is checked, the same
  `page_limit` (409) as with Pro off. Nothing is told to the subscription service.
- **The editor learns the bound** from the document's read (`knowledgeTier: { pagesMax, historyDays, owner?, guest?
}`, absent with Pro off).
- **In the page tree**, from 80% of the bound a meter closes the sidebar (and the phone's Pages sheet): "Pages",
  "420 of 500", and at the bound "This Knowledgebase holds 500 pages, the most one can." with no offer.
- **Import over the bound.** When a file holds more pages than fit, the import panel says so before anything is made:
  "42 more pages fit", "A Knowledgebase holds 500 pages. We'll import the first 42, in the export's order, and leave
  out the other 42.", with Import First 42. The finished import says "Imported 42 of 84 pages. The other 42 were left
  out: this Knowledgebase is full."
- **A new knowledgebase made with more pages than one holds** is refused, and `/new` says "A knowledgebase holds 500
  pages at most." with Back to Explorer.
- **An api from before** still reports its pages to the subscription service until it is deployed again; the service
  answers it yes and counts nothing (019 "Meters").

## Built-in AI on AI credits

Owner, 2026-11-22: built-in AI stays on every tier. With Pro on, each built-in AI operation spends **AI credits**
from the owner's month, what the platform's table says it costs
([subscription.md](../../../../liveworkspace/docs/specs/019-subscription/subscription.md) "What an AI operation
costs"), shown before it starts. Your own Claude or OpenAI key, set on a knowledgebase in your own work or a team's, never spends a credit.

- **What each costs:** an Ask question 1 (Draft a Page is one), a conflict check 1 (whatever pairs it reads), a
  Describe to Set Up suggestion 2 (it may write twice as much; its second ask, when the first cannot be read, is free),
  a Describe Structure draft 1 and a Send to Diagram draft 1 (Work Tracker 1588; each one's second ask is free).
- **Credits are the limit people meet** (Work Tracker 1588; 019 "Credits first, ceilings behind"). The built-in daily
  caps (30 questions a person and 100 a knowledgebase, 10 setups, 10 structures and 10 diagrams a person) hold with Pro
  off. With Pro on, for a knowledgebase whose owner pays, they become abuse ceilings: 500 a person a day for each
  (`BUILT_IN_CEILING_PER_PERSON_PER_DAY`, a whole Pro month) and 2,500 built-in questions a knowledgebase a day
  (`BUILT_IN_CEILING_PER_ITEM_PER_DAY`). At a ceiling the call is refused `built-in-ceiling` (429): "Built-in AI has
  done all it can for you today. Try again tomorrow, or add your team's AI key in AI Settings.", no figure. The hourly
  caps and the caps on every path (a key's too) are unchanged. A guest's knowledgebase, which spends nobody's credits,
  keeps the daily caps.
- **Charged to the owner by someone else, at most 20 a day** (owner's AI credits, per knowledgebase): an Ask or a
  setup, structure or diagram by anyone who is not the owner (or, for a team's knowledgebase, one of its members) first passes a daily cap
  of 20 such operations, as livediagram's photo reads by others do, so a share link is never a way to spend the
  owner's month (019 "Who pays for an item"). Past it they are refused (`ai_by_others_limit`, 429): "Built-in
  AI here has had its fill for today. Try again tomorrow, or add your own AI key." Conflict checks an edit starts keep
  their own daily cap.
- **Spent after the caps pass and before the model is asked**, so a credit is never spent on a call a cap refuses.
  It is not given back when the call fails. A guest's knowledgebase and one that is nobody's spend nothing; the caps
  are all they have.
- **When the month's credits are used**, Ask, Describe to Set Up, Describe Structure and Send to Diagram are refused (`ai_credits_used`, 429, with
  `limit: 'aiCreditsPerMonth'`, and `used` and `max` for the owner or the owning team alone). The conflict check skips that check, says nothing, and is owed again
  after the next edit. When the subscription service refuses the api's own request (its key), the call is refused as
  "AI credits could not be checked" (503), with no upgrade offered.
- **AI Settings says so.** With Pro on, Built-In AI reads "No key to add. Uses AI credits." and its note "Questions,
  conflict checks, drafted pages, Describe to Set Up, Describe Structure and Send to Diagram run on built-in AI, each
  spending AI credits from the owner's month (a question 1, Describe to Set Up 2). Your own key never spends a credit." Your Own Key
  is offered on every tier, with no Pro mark.
- **What people see.** Under the Ask box, beside Set Up and in Describe Structure, a quiet line says what the next one
  costs: "Uses 1 AI credit" under Ask and in Describe Structure, "Uses 2 AI credits" beside Set Up; Ask's AI menu
  says "Included, uses AI credits" for Built-In AI. With Pro off these say the daily allowance, as before. Conflict checks start themselves after an edit, so AI Knowledge's Conflicts
  card says "Each check after an edit uses 1 AI credit." on built-in AI. Once an answer has
  told the owner (or a member of the owning team; nobody else is sent the figures, 019 "What a collaborator is told") their month, the line adds "· 962 left this month" (the Ask stream's
  `X-AI-Credits: <used>/<limit>` header, and the setup answer's `credits`). On a key, the line reads as it does
  today. When the credits are used, a notice replaces the line: "This month's AI credits are used. They start again
  on 1 December. Add your own Claude key to ask now, or Pro gives 500 a month." (in Describe to Set Up, "...to set
  up now..."). Add a Key opens AI Settings for an Editor. Upgrade to Pro follows the shared action rules. A
  collaborator who may not act reads "The owner's AI credits for this month are used." The notice takes the line's
  place (no "Uses 1 AI credit" under it); its button is the upgrade offer, else Add a Key, and with both Add a Key
  follows its sentence. The refused question's own card says "This Month's AI Credits Are Used", "They start again on
  1 December.", never that something went wrong.

## AI Knowledge History

- **Kept for the tier's days:** page reads (`page_reads`) and the agents seen (`agent_seen`) are pruned past the
  owner's AI Knowledge History. That is 30 days on Free and a year on Pro, and 90 days, as today, with Pro off.
  Questions nobody could answer keep their count cap (500) on every tier.
- **Not Read asks only about days kept.** AI Knowledge's Not Read card asks about 90 days, or the days the tier keeps
  where fewer: on Free it is "Not Read in 30 Days", since a read past them is gone and its page would look unread.
- **A period on Most Read**, with Pro on: 30 Days, 90 Days and 1 Year (`GET .../overview?days=30|90|365`, clamped to
  what is kept). The default is 30 Days. A period longer than the tier keeps carries the Pro mark, and choosing it
  opens the upgrade offer rather than the period. Under the card sits the quiet ProNote: "Free keeps 30 days of what
  agents read and asked. Pro keeps a year." with See Pro. A collaborator who cannot act on the owner's tier reads
  "History here is kept for 30 days." With Pro off the card stays as today (7 days, no period).

## Public Knowledgebases

Owner, 2026-12-06 (Free published 1 and Pro 10 from 2026-11-22): publishing to the web is Pro's. Free publishes
none, Pro and Pro for Teams any number, counted over all the owner's knowledgebases. Everything else about Publish to the Web works on every tier, and a published
site's readers and searches are never limited. The rule in full is [Publish to the Web](publishing.md) "Tiers".

- **Counted** by the subscription service's `publicKnowledgebases` gauge, one entry per published knowledgebase, its
  document id. Publish asks for one before anything goes public; Unpublish, the knowledgebase's purge and a move to
  another owner give it back.
- **On Free** Publish is refused (`publish_limit_reached`, 409, with `limit: 'publicKnowledgebases'`, `used` and
  `max: 0`), and the dialog says so before any press: "Publishing to the web comes with Pro. Pro publishes as many as
  you like." with Upgrade to Pro for the owner or a team admin, Ask an Admin for a team's other members (the offer's
  words dropped), and "Publishing to the web comes with Pro." for anyone else.
- **A site published on Free before** keeps its place and keeps answering (019 "An owner over a new limit keeps what
  they have").
- **Sites from before** (published before Pro, or while the service could not be reached) keep answering until
  their first count, as roadmaps do.
- **A guest's knowledgebase** has Free's limit, so it publishes none, and nobody is offered an upgrade.

## Share roles

The limits are the knowledgebase's, and the same for everyone who uses it. Only the owner, and the owning team's
admins, are offered an upgrade. A team's other members are offered Ask an Admin. Viewers and Participants see the
meters and notices with no offer.

## Telemetry

`KnowledgePageLimit` (an add refused at the tier's limit), `KnowledgeImportTrimmed` (an import that left pages out)
and `KnowledgeAiCreditsUsed` (a built-in call refused for the month), each counted, with no item or person named.
