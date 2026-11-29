# Tags & keywords

One-word tags for directory listings, app stores, GitHub topics, and Product
Hunt. Ranked by how tightly they fit the product, then split by platform so you
can paste the right set into each field.

Built from [`facts.md`](facts.md). No tag may imply something the fact sheet
says not to claim: that means no `video-chat`, `voice-chat` or
`proximity-chat` (calls are off in production), no `whiteboard`,
`diagrams`, `workshops` or `retrospectives` (livediagram's now), and no
`crdt` or `conflict-free`.

## Ranked by fit

**Tier 1, core identity (use these first, almost everywhere)**

`virtual-office` · `remote-work` · `meetings` · `avatars` · `collaboration` ·
`multiplayer` · `realtime`

**Tier 2, strong supporting**

`remote-teams` · `hybrid-work` · `stand-ups` · `presence` · `opensource` ·
`free`

**Tier 3, context-dependent (when a directory wants more, or is dev-focused)**

`3d` · `teamwork` · `mit` · `nextjs` · `cloudflare` ·
`typescript`

## Judgment calls

- **`proximity-chat`** and **`video-chat`** pull search traffic for virtual
  offices, but livehuddle has no voice or video in production yet. Add them
  only once calls are on at livehuddle.app.
- **`3d`** describes the Space honestly (a real WebGL scene, walls up, lit by
  the time of day) and finds the right crowd, but it isn't the product; keep it
  to directories that want more.
- Reserve the tech tags (`nextjs`, `cloudflare`, `typescript`) for
  developer surfaces (GitHub, dev directories). They mean nothing to a general
  audience.

## By platform

**GitHub topics** (lowercase, hyphenated where multi-word; dev audience, so tech
tags belong here):

```
virtual-office remote-work meetings avatars collaboration multiplayer
realtime presence open-source nextjs cloudflare typescript
durable-objects
```

**Product Hunt topics** (pick from their fixed taxonomy; closest matches):

```
Remote Work · Meetings · Productivity · Open Source · SaaS
```

**Generic directory keywords** (general audience; no tech jargon):

```
virtual office remote work meetings stand-ups avatars collaboration
multiplayer realtime remote teams hybrid work free open source
```

**App store / short keyword field** (tightest, highest-fit only):

```
virtual office, meetings, remote work, avatars, collaboration
```
