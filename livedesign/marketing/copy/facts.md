# Fact sheet

The canonical facts all marketing copy is built from. If something
below stops being true, fix it here first, then propagate to the taglines and
descriptions. Mirrors [Purpose](../../docs/specs/001-project-vision/purpose.md)
and the site-wide pitch in `packages/ui/src/site.ts` (`SITE_PITCH`: "a real-time
editor for logos and wireframes").

## One line

A real-time editor for logos, wireframes, photos and 3D models that works
without signing in. Open a link, design together, show it.

## What it is

A multiplayer page editor in the browser. A design holds tabs, and every tab is
a run of pages of one kind: a logo artboard, a wireframe of a screen, a photo
edited in layers, or a 3D model to print. The editor never sits behind a sign-in wall, so the friction
to start is "open the link, start designing."

## Who it's for

Teams who design and show their work together:

- Founders, marketers and designers making a logo and the kit of files that
  goes with it.
- Product teams sketching the screens of an app or a site as wireframes, and
  walking through them.
- Anyone touching up a photo, a banner or a social image in layers, without a
  desktop image editor.
- Makers designing a part, a sign or a box to 3D print, ready for their slicer.

The unit of value is the team, not the individual.

## Shipped

- Real-time multiplayer: live cursors, selection awareness, per-element merge,
  comments with mentions, Follow (pin your view to someone else's), one realtime room per design.
- Logo pages: artboards with guides, mirroring and shape combining, exported as
  a Logo Kit.
- Wireframe pages: a screen per page, sized to its device, with ready-made
  layouts and web components that lay themselves out.
- Photo pages: a layered pixel editor with adjustments and filters, exported as
  PNG, JPEG, WebP or PSD.
- 3D model pages: parts, holes and fixings on a real printer's build plate,
  a print estimate per colour, exported as 3MF or STL.
- On any page: text, shapes, images, charts, tables, icons, stickers and
  embeds.
- Templates for logos, wireframes, photos and 3D models; themes that restyle a whole tab.
- Show the work: a laser pointer, a spotlight and Zen mode.
- Export pages as PDF, PNG or SVG; export a tab as JSON and import it back.
- Tabs, tab folders and layers; nested folders in the Explorer.
- Share links as passes with three roles (Editor, Participant, Viewer), with optional
  passwords and expiry, revocable any time; embeds that follow the pass's role
  (editable for an Editor pass, look-only otherwise).
- Teams with a shared library of designs.
- Undo and redo, personal to each editor; every change saves on its own.
- Offline Mode: a design can be kept in this browser only.
- Machine access: a public REST API, an MCP server and a CLI.
- Guests get the full editor keyed to their browser; signing in (a
  liveworkspace account) adds sync across devices.
- Anonymous first-party telemetry with a public dashboard at `/telemetry`.

## What it is not

- Not a diagramming tool or a whiteboard (that is livediagram).
- Not a deck builder or a word processor (that is livedocuments).
- Not a desktop app, and no feature is paid.

## Open source and price

- MIT-licensed and publicly viewable.
- Hosted free at livedesign.app, every feature works on the free plan. Pro, a paid tier,
  only raises a few limits; no feature is Pro-only. Don't claim there is no
  paid tier, and don't lead with Pro.
- The open-source core never calls home and never gates features behind a
  license check. Sign-in through liveworkspace accounts is the one optional
  dependency; without it the app runs in full-featured guest mode.

## Stack

Runs entirely on Cloudflare: Workers for the API and routing, Durable Objects
for each design and its realtime room, Static Assets for the Next.js frontends.
No Node-hosted backend, no SSR.

## Links

- Hosted: https://www.livedesign.app
- Editor: https://www.livedesign.app/new
