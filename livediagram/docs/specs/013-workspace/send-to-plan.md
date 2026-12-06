# Send to Plan

What livediagram sends with [Send to Plan](../../../../liveworkspace/docs/specs/004-index/send-to-plan.md) (Work Tracker 1365), where its entry and chip sit, and who sees them. The
picker, the card, sending again, the chip's states and the limits are the platform's; this file says only what is
livediagram's own.

## What it sends

- **A sticky or a shape with text**: the element menu's **Resources** category, **Send to Plan** ("A card in one of
  your plans"), below Add Note; for a Participant or a Viewer, whose session has no element menu, a **Send to Plan**
  button on the selection toolbar beside Comments. The words are the element's label.
- **A selection of several**: the selection's toolbar, **Send to Plan**. With two or more shapes or stickies with words
  it opens [Make Plan Cards](make-plan-cards.md)' preview read from the selection (arrows become Blocked By, lanes and
  dates count, earlier cards update), which offers One Card Each or One Card with a Checklist (Work Tracker 1594): one
  entry, not two. A selection with fewer (one shape beside a text or an arrow, words only in texts and arrows) opens the
  picker: one card each, or one card with a checklist. Elements with no words are left out; a selection with none has no
  entry.
- **A comment thread**: the thread's header, **Send to Plan** beside Resolve. The words are the thread's first comment,
  and its mention names the assignee.

Each place's link opens this document at the place (`#t=<tab>&el=<element>`, with `&open=comments` for a thread), as
an Inbox row does (lib/collab-deep-link.ts). The words are what the person sees, never the stored markup.

## The chip

- **On the canvas**, one of the element's own indicators ([element-indicators.md](../008-canvas/element-indicators.md)): the plan glyph, a tick once the card is done, the card's title and where it stands on hover. Like every indicator it is never drawn in an export or a thumbnail.
- **In a thread's header**, the thread's own chip in place of the button.

Clicking a chip opens the card in liveplanner in a new browser tab; a chip never takes the canvas's selection, drag or
keys.

## Who sees it

| Role                             | Entry                                                              | Chips |
| -------------------------------- | ------------------------------------------------------------------ | ----- |
| Editor                           | Element menu (Resources), the selection toolbar, a thread's header | Yes   |
| Participant                      | Selection toolbar, a thread's header                               | Yes   |
| Viewer                           | Selection toolbar, a thread's header                               | Yes   |
| Guest, Offline, embed, Community | None (the platform's "Who may send")                               | No    |

A send needs only read access here: what decides is the person's Edit on the plan they pick, which the picker and the
index check. A chip shows only to a reader who can open its plan.

## Telemetry

The platform's Send to Plan events (`UI·Opened·SendToPlan`, `UI·Created·SendToPlan`, `UI·Refused·SendToPlan`, `UI·Opened·SentCard`), sent under this app's name.
