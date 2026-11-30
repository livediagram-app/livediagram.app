// What a host lends the Explorer beyond the index (livediagram's Library and imports): the person's images from its
// media source, their shape libraries, the tools it imports from, and verbs of its own on an item's menu. Each is
// optional: an app without one simply doesn't show it. The Explorer never stores any of it; the host reads and writes
// its own source (the media service through the app, a Durable Object behind the app's API).

import type { OwnerScope } from '@liveworkspace/subscription';
import type { ImageStorage } from '@liveworkspace/subscription-ui/images';
import type { ReactNode } from 'react';
import type { Item } from '@liveworkspace/index-client';
import type { Placement } from '../types';

// ---------- The Image Gallery ----------------------------------------------------------------------------------

/** One of the person's images. */
export type GalleryImage = {
  id: string;
  name?: string | null;
  contentType?: string;
  byteSize: number;
  width: number;
  height: number;
  createdAt?: number;
  /** Uploaded by an AI assistant through an app's MCP server: the Gallery shows it Made by AI. */
  madeByAi?: boolean;
};

/** An item that places an image. `app` names another app's ("livediagram"); absent, the host's own. `trashed` while
 *  it is in the Trash: still a use (a restore brings the picture back), shown without a link. */
export type GalleryUse = {
  id: string;
  title: string;
  href?: string;
  app?: string;
  trashed?: boolean;
};

/** Which items place each image, by image id (an image placed nowhere is absent), and the images whose usage could
 *  not be checked: listed, or 'all' when the usage could not be read at all. An unchecked image is never unused.
 *  `library`: the images a Library item holds (liveworkspace/docs/specs/006-media/libraries.md "Pictures"), used
 *  though no item places them; absent from an older api. */
export type GalleryUsage = {
  uses: Record<string, GalleryUse[]>;
  unchecked: ReadonlySet<string> | 'all';
  library?: ReadonlySet<string>;
};

export type GalleryHost = {
  /** The person's images, newest first; null when images are off where the host keeps them. */
  list: (signal?: AbortSignal) => Promise<GalleryImage[] | null>;
  /** Which items place each image, and which images could not be checked. */
  usage?: (signal?: AbortSignal) => Promise<GalleryUsage>;
  /** An image's bytes, for its tile (a browser can't send the person's credentials from an <img>). */
  imageBlob: (image: GalleryImage, signal?: AbortSignal) => Promise<Blob | null>;
  /** Delete one. Items that place it show a broken picture. */
  remove: (image: GalleryImage) => Promise<void>;
  /** Add one. A refusal throws an Error whose message is said as it is (an UploadLimitError where a tier's limit
   *  refused it, which the pane draws as the shared notice). Without it there is no upload. */
  upload?: (file: File) => Promise<void>;
  /** With Pro on: what the last `list` said the gallery uses of its owner's Image Storage, for the meter. Null with
   *  Pro off, or before a list. */
  storage?: () => ImageStorage | null;
  /** Whether the person may delete its pictures, as the last `list` said: a team's gallery's admins alone (media.md
   *  "Team galleries"). Absent: they may (their own gallery). */
  canDelete?: () => boolean;
  /** The gallery's help article. */
  helpHref?: string;
};

// ---------- Shape libraries ------------------------------------------------------------------------------------

/** One reusable shape. A host may keep more on it (its drawing), which `renderShape` reads. */
export type LibraryShape = { id: string; title: string; width?: number; height?: number };

export type ShapeLibrary = { id: string; name: string; items: LibraryShape[]; updatedAt?: number };

export type RenameResult = { ok: true } | { ok: false; error: string };

export type ShapeLibrariesHost = {
  /** The person's libraries, newest first. */
  list: (signal?: AbortSignal) => Promise<ShapeLibrary[]>;
  rename: (library: ShapeLibrary, name: string) => Promise<RenameResult>;
  remove: (library: ShapeLibrary) => Promise<void>;
  /** Take one shape out of a library. */
  removeShape: (library: ShapeLibrary, shape: LibraryShape) => Promise<void>;
  /** A shape drawn small. Drawing one takes the app's editor, so a host without it shows a plain tile. */
  renderShape?: (shape: LibraryShape) => ReactNode;
  /** The longest name a library may have. */
  nameMax?: number;
  helpHref?: string;
};

// ---------- Import from ----------------------------------------------------------------------------------------

/** A tool the host imports from. `libraries`: it also brings in shape libraries (draw.io's). */
export type ImportSource = { id: string; name: string; icon?: ReactNode; libraries?: boolean };

export type ImportHost = {
  sources: readonly ImportSource[];
  /** Import from `source`: `items` land at `placement`, as New's do; `libraries` go to Shape Libraries. */
  onImport: (
    source: ImportSource,
    target: { what: 'items' | 'libraries'; placement: Placement },
  ) => void;
};

// ---------- The host's verbs on an item's menu -----------------------------------------------------------------

/** A verb the host adds to an item's menu (Take Offline, say), after the Explorer's own. One that returns a promise
 * moves the item somewhere the lists can't guess, so they load again once it settles. */
export type ItemMenuVerb = {
  id: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void | Promise<unknown>;
};

export type ItemMenuHost = (item: Item) => readonly ItemMenuVerb[];

/** One of the person's walkthroughs on the Library's Walkthroughs page. */
export type WalkthroughEntry = {
  id: string;
  // The item it was recorded on.
  item: string;
  title: string;
  author: string | null;
  durationMs: number;
  mediaType: string;
  mediaBytes: number;
  camera: boolean;
  // A video of the screen (shareable by a public link), and its link's code while it is on.
  screen?: boolean;
  shareCode?: string | null;
  createdAt: number;
  // False where the person may not delete it (a space's page: another person's recording). Absent: they may.
  canDelete?: boolean;
};

/** The person's walkthroughs in the app (liveworkspace/docs/specs/006-media/walkthroughs.md "The Explorer's
 *  Walkthroughs"): listed, played from a blob read with their token, and deleted for good. */
export type WalkthroughsHost = {
  list: (signal?: AbortSignal) => Promise<WalkthroughEntry[]>;
  /** The list in parts, where it comes from several apps (mergedWalkthroughsHost): `onPart` hears the list so far,
   *  newest first, as each app answers, and `done` once every app has. Settles as `list` does. */
  listParts?: (
    signal?: AbortSignal,
    onPart?: (entries: WalkthroughEntry[], done: boolean) => void,
  ) => Promise<WalkthroughEntry[]>;
  media: (entry: WalkthroughEntry, signal?: AbortSignal) => Promise<Blob>;
  remove: (entry: WalkthroughEntry) => Promise<void>;
  /** A screen recording's public link on or off: the entry as it now is, or null when it couldn't be. */
  share?: (entry: WalkthroughEntry, on: boolean) => Promise<WalkthroughEntry | null>;
  /** With Pro on, what the person's own tier keeps, as the last list answered it; null with Pro off. */
  usage?: () => WalkthroughUsage | null;
  helpHref?: string;
};

/** The person's walkthroughs against their own tier (walkthroughs.md "The Explorer's Walkthroughs"), in every app. */
export type WalkthroughUsage = {
  stored: number;
  /** Null keeps any number. */
  storedLimit: number | null;
  maxMs: number;
  owner: OwnerScope | null;
};

// ---------- A space's Library pages ------------------------------------------------------------------------------

/** One Library item as a space's Shape Libraries page shows it (liveworkspace/docs/specs/006-media/libraries.md "In
 *  the Explorer"). */
export type SpaceLibraryItem = {
  id: string;
  title: string;
  folder: string;
  // Its tile's drawing, an SVG, or null for none.
  preview: string | null;
  updatedAt: number;
};

/** A space's Library items over the app's Library door (`GET /api/library`, `PUT`/`DELETE <id>`). */
export type SpaceLibraryHost = {
  /** The space's items, and whether the person may tidy them (Personal's are theirs; a team's, its admins'). Null
   *  for a team the person is not in. */
  list: (signal?: AbortSignal) => Promise<{ items: SpaceLibraryItem[]; canTidy: boolean } | null>;
  rename: (item: SpaceLibraryItem, title: string) => Promise<void>;
  remove: (item: SpaceLibraryItem) => Promise<void>;
};

/** One space's Library pages: My Work's (`team` null) or a team's. Each only where the host keeps that page. */
export type SpaceLibraryHosts = {
  gallery?: GalleryHost;
  walkthroughs?: WalkthroughsHost;
  library?: SpaceLibraryHost;
  // My Work's alone: the shape libraries imported from draw.io, below its Library items.
  shapeLibraries?: ShapeLibrariesHost;
};

/** Everything above, as the Explorer and the panel take it. */
export type LibraryHostProps = {
  /** Each space's Library pages (one-explorer.md "A space's Library pages"), by team id (null: My Work's). Without it,
   *  My Work's are the hosts below and teams have none. Building one reads nothing. */
  spaces?: (team: string | null) => SpaceLibraryHosts;
  /** The Image Gallery: a Library row and its view, `/explorer/images`. */
  gallery?: GalleryHost;
  /** Shape Libraries: a Library row and its view, `/explorer/shape-libraries`. */
  shapeLibraries?: ShapeLibrariesHost;
  /** Walkthroughs: a Library row and its view, `/explorer/walkthroughs`. */
  walkthroughs?: WalkthroughsHost;
  /** Import from: a toolbar wherever New files an item, and on Shape Libraries for the sources that bring libraries. */
  imports?: ImportHost;
  /** The host's own verbs on an item's menu. */
  itemMenu?: ItemMenuHost;
  /** History on an item's menu: what happened to the item. On by default. An editor turns it off: the open item's
   *  History is in its footer's Tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md). */
  history?: boolean;
};
