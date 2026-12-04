// The Library's hosts over an app's API (the sites registry's `imagesPath` and `shapeLibrariesPath`): the person's
// images (`GET`/`POST`, `GET usage`, `GET`/`DELETE <id>`; the media service behind it) and their shape libraries
// (`GET`, `PUT`/`DELETE <id>`, `GET <id>/previews`; a Durable Object behind it), read by a bearer every app's API accepts. liveworkspace.app
// reads them cross-origin with the workspace token; an app's editor passes its own origin and token. Nothing is
// stored here. A shape is drawn by the app's API (one request a library, its every shape as an SVG), since drawing one
// takes the app's renderer.

import { createElement } from 'react';
import {
  ACCEPTED_IMAGE_TYPES,
  IMAGE_TYPES_LABEL,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MB,
} from '@liveworkspace/api-schema/image-limits';
import { isMadeByAiSource } from '@liveworkspace/api-schema/document-source';
import { formatBytes, isOwnerScope } from '@liveworkspace/subscription';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import {
  imageLimitRefusalOf,
  imageStorageOf,
  imageUploadCeiling,
  type ImageStorage,
} from '@liveworkspace/subscription-ui/images';
import { APP_ITEMS, APP_NAMES, isAppName, siteOfApp, type AppName } from '@liveworkspace/sites';
import { ShapePreview } from './ShapePreview';
import { UploadLimitError } from './upload-limit-error';
import type {
  GalleryHost,
  GalleryImage,
  GalleryUse,
  LibraryShape,
  ShapeLibrariesHost,
  ShapeLibrary,
  SpaceLibraryHost,
  SpaceLibraryHosts,
  SpaceLibraryItem,
  WalkthroughEntry,
  WalkthroughsHost,
  WalkthroughUsage,
} from './types';

const ACCEPTED: readonly string[] = ACCEPTED_IMAGE_TYPES;

class LibraryError extends Error {
  readonly status: number;
  readonly code: string | null;
  // The refusal as the api answered it: a tier's limit says its numbers there.
  readonly body: unknown;
  constructor(status: number, code: string | null, body: unknown = null) {
    super(`library: ${status}${code ? ` ${code}` : ''}`);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

type Token = () => Promise<string | null>;

async function call(
  token: Token,
  url: string,
  init: RequestInit = {},
  signal?: AbortSignal,
): Promise<Response> {
  const bearer = await token();
  const headers = new Headers(init.headers);
  if (bearer) headers.set('Authorization', `Bearer ${bearer}`);
  const res = await fetch(url, { ...init, headers, signal });
  if (!res.ok && res.status !== 503) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new LibraryError(res.status, body?.error ?? null, body);
  }
  return res;
}

/** What an upload refusal says. */
export function uploadRefusal(e: unknown): string {
  const code = e instanceof LibraryError ? e.code : null;
  switch (code) {
    case 'unsupported_type':
      return `That file type isn’t supported. Use a ${IMAGE_TYPES_LABEL}.`;
    case 'file_too_large':
      // With Pro on this is a file past what any tier takes: a tier's own limit is the server's to say, and is drawn
      // as the shared notice (UploadLimitError).
      return `That image is too large. Images can be up to ${
        proOn() ? formatBytes(imageUploadCeiling(MAX_IMAGE_BYTES)) : `${MAX_IMAGE_MB} MB`
      }.`;
    case 'gallery_full':
      return 'Your gallery is full. Delete an image to make room.';
    default:
      return 'Upload failed.';
  }
}

type WireImage = {
  id: string;
  contentType: string;
  byteSize: number;
  width: number;
  height: number;
  originalName?: string;
  createdAt: number;
  // The tool that uploaded it (liveworkspace/docs/specs/006-media/media.md "Uploaded by a tool").
  source?: string;
};

async function imageSize(file: File): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}

// One use as the Gallery shows it: this app's item opens on the host's origin; another app's (the gallery lists every
// app's images, so their uses are every app's) on that app's site, named with its app. An older api sends no app:
// this app's. One in the Trash is marked and has no link (it opens nowhere until restored).
type WireUse = { id: string; name: string; app?: string; trashed?: boolean };

function galleryUse(host: AppName, use: WireUse, itemUrl: (id: string) => string): GalleryUse {
  const app = use.app && isAppName(use.app) ? use.app : host;
  const trashed = use.trashed === true;
  const mark = trashed ? { trashed } : {};
  if (app === host) {
    return { id: use.id, title: use.name, ...(trashed ? {} : { href: itemUrl(use.id) }), ...mark };
  }
  const site = siteOfApp(app);
  return {
    id: use.id,
    title: use.name,
    ...(trashed
      ? {}
      : { href: `${site.url}${APP_ITEMS[app].itemPath}${encodeURIComponent(use.id)}` }),
    app: site.name,
    ...mark,
  };
}

// `?team=<id>` on each call for a team's gallery (liveworkspace/docs/specs/006-media/media.md "Team galleries").
const teamQuery = (team: string | null, joiner = '?') =>
  team ? `${joiner}team=${encodeURIComponent(team)}` : '';

function galleryHost(
  app: AppName,
  path: string,
  token: Token,
  origin: string,
  team: string | null = null,
): GalleryHost {
  const base = `${origin}${path}`;
  const q = teamQuery(team);
  const item = APP_ITEMS[app];
  const itemUrl = (id: string) => `${origin}${item.itemPath}${encodeURIComponent(id)}`;
  // What the last list said the gallery uses of its owner's Image Storage (Pro on only).
  let storage: ImageStorage | null = null;
  // A team's gallery: whether the person is one of its admins, who alone delete (the last list's `space`).
  let admin = team === null;
  return {
    storage: () => storage,
    canDelete: () => admin,
    list: async (signal) => {
      const res = await call(token, `${base}${q}`, {}, signal);
      if (res.status === 503) return null;
      const body = (await res.json()) as {
        images: WireImage[];
        storage?: unknown;
        space?: { admin?: boolean };
      };
      storage = imageStorageOf(body.storage);
      if (team !== null) admin = body.space?.admin === true;
      return body.images.map((i): GalleryImage => ({
        id: i.id,
        name: i.originalName ?? null,
        contentType: i.contentType,
        byteSize: i.byteSize,
        width: i.width,
        height: i.height,
        createdAt: i.createdAt,
        ...(isMadeByAiSource(i.source) ? { madeByAi: true } : {}),
      }));
    },
    usage: async (signal) => {
      const res = await call(token, `${base}/usage${q}`, {}, signal);
      // Unreachable, or an api that could read nothing: nothing was checked.
      if (res.status === 503) return { uses: {}, unchecked: 'all' };
      const body = (await res.json()) as {
        usage: Record<string, WireUse[]>;
        unchecked?: string[];
        library?: string[];
        unknown?: boolean;
      };
      if (body.unknown) return { uses: {}, unchecked: 'all' };
      const uses: Record<string, GalleryUse[]> = {};
      for (const [id, list] of Object.entries(body.usage)) {
        uses[id] = list.map((u) => galleryUse(app, u, itemUrl));
      }
      return {
        uses,
        unchecked: new Set(body.unchecked ?? []),
        library: new Set(body.library ?? []),
      };
    },
    imageBlob: async (image, signal) => {
      const res = await call(token, `${base}/${encodeURIComponent(image.id)}`, {}, signal).catch(
        () => null,
      );
      return res && res.ok ? res.blob() : null;
    },
    remove: async (image) => {
      await call(token, `${base}/${encodeURIComponent(image.id)}${q}`, { method: 'DELETE' });
    },
    upload: async (file) => {
      if (!ACCEPTED.includes(file.type))
        throw new Error(uploadRefusal(new LibraryError(415, 'unsupported_type')));
      // Over the media service's cap (with Pro on, over what any tier takes): refused before the file is decoded,
      // read or sent.
      if (file.size > imageUploadCeiling(MAX_IMAGE_BYTES))
        throw new Error(uploadRefusal(new LibraryError(413, 'file_too_large')));
      try {
        const { width, height } = await imageSize(file);
        const bytes = await file.arrayBuffer();
        const headers = new Headers({
          'Content-Type': file.type,
          'X-Image-Width': String(width),
          'X-Image-Height': String(height),
        });
        if (file.name) headers.set('X-Image-Original-Name', encodeURIComponent(file.name));
        await call(token, `${base}${q}`, { method: 'POST', headers, body: bytes });
      } catch (e) {
        const limit = e instanceof LibraryError ? imageLimitRefusalOf(e.body) : null;
        if (limit) throw new UploadLimitError(uploadRefusal(e), limit);
        throw new Error(uploadRefusal(e), { cause: e });
      }
    },
    helpHref: `${origin}/help/explorer/image-gallery/`,
  };
}

// How many library versions' drawings a host keeps at once.
const PREVIEWS_KEPT = 20;

// A library as the app keeps it: its shapes carry their drawing, which a change sends back whole.
type WireLibrary = ShapeLibrary & { items: (LibraryShape & Record<string, unknown>)[] };

function shapeLibrariesHost(path: string, token: Token, origin: string): ShapeLibrariesHost {
  const base = `${origin}${path}`;
  const put = (library: ShapeLibrary, body: unknown) =>
    call(token, `${base}/${encodeURIComponent(library.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  // Which library each listed shape is in, and each library version's drawings, so a library is drawn once per
  // version however many tiles show it. At most PREVIEWS_KEPT versions are kept; a failed read is forgotten.
  const libraryOf = new WeakMap<LibraryShape, WireLibrary>();
  const drawings = new Map<string, Promise<Record<string, string>>>();
  const drawn = (library: WireLibrary) => {
    const key = `${library.id}@${library.updatedAt ?? 0}`;
    let pending = drawings.get(key);
    if (!pending) {
      const url = `${base}/${encodeURIComponent(library.id)}/previews?v=${library.updatedAt ?? 0}`;
      pending = call(token, url)
        .then((res) => (res.ok ? res.json() : { previews: {} }))
        .then((body) => (body as { previews: Record<string, string> }).previews);
      pending.catch(() => drawings.delete(key));
      drawings.set(key, pending);
      if (drawings.size > PREVIEWS_KEPT) drawings.delete(drawings.keys().next().value!);
    }
    return pending;
  };
  const load = async (shape: LibraryShape): Promise<string | null> => {
    const library = libraryOf.get(shape);
    if (!library) return null;
    return (await drawn(library))[shape.id] ?? null;
  };
  return {
    list: async (signal) => {
      const res = await call(token, base, {}, signal);
      const body = (await res.json()) as { libraries: WireLibrary[] };
      for (const library of body.libraries)
        for (const shape of library.items) libraryOf.set(shape, library);
      return [...body.libraries].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
    },
    renderShape: (shape) => createElement(ShapePreview, { shape, load }),
    rename: async (library, name) => {
      try {
        await put(library, { name });
        return { ok: true };
      } catch (e) {
        const taken = e instanceof LibraryError && e.code === 'shape_library_name_taken';
        return {
          ok: false,
          error: taken ? 'You already have a library with that name.' : 'That name didn’t save.',
        };
      }
    },
    remove: async (library) => {
      await call(token, `${base}/${encodeURIComponent(library.id)}`, { method: 'DELETE' });
    },
    removeShape: async (library, shape) => {
      await put(library, { items: library.items.filter((s) => s.id !== shape.id) });
    },
    nameMax: 120,
    helpHref: `${origin}/help/explorer/shape-libraries/`,
  };
}

/** The list's `limits` as the library's meter takes them (walkthroughs.md "The Explorer's Walkthroughs"), or null with
 *  Pro off or anything malformed. */
export function walkthroughUsageOf(value: unknown): WalkthroughUsage | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const count = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  if (!count(v.stored) || !count(v.maxMs)) return null;
  const storedLimit = v.storedLimit;
  if (storedLimit !== null && !count(storedLimit)) return null;
  const owner = v.storedOwner ?? v.owner;
  return {
    stored: v.stored,
    storedLimit,
    maxMs: v.maxMs,
    owner: isOwnerScope(owner) ? owner : null,
  };
}

/** The person's walkthroughs over the app's door (`<path>?mine=1`, `<path>/<id>/media?d=`, `<path>/<id>?d=`); with
 *  `space` (`personal` or a team id), those on that space's items (`<path>?space=`, a space's page). */
function walkthroughsHost(
  path: string,
  token: Token,
  origin: string,
  space: string | null = null,
): WalkthroughsHost {
  const base = `${origin}${path}`;
  let usage: WalkthroughUsage | null = null;
  const at = (entry: WalkthroughEntry, rest = '') =>
    `${base}/${encodeURIComponent(entry.id)}${rest}?d=${encodeURIComponent(entry.item)}`;
  const listUrl = space ? `${base}?space=${encodeURIComponent(space)}` : `${base}?mine=1`;
  return {
    list: async (signal) => {
      const res = await call(token, listUrl, {}, signal);
      if (!res.ok) return [];
      const body = (await res.json()) as { walkthroughs: WalkthroughEntry[]; limits?: unknown };
      usage = walkthroughUsageOf(body.limits);
      return body.walkthroughs;
    },
    usage: () => usage,
    media: async (entry, signal) => (await call(token, at(entry, '/media'), {}, signal)).blob(),
    remove: async (entry) => {
      await call(token, at(entry), { method: 'DELETE' });
    },
    share: async (entry, on) => {
      const res = await call(token, at(entry, '/share'), { method: on ? 'PUT' : 'DELETE' });
      if (!res.ok) return null;
      const { walkthrough } = (await res.json()) as { walkthrough: WalkthroughEntry };
      // The door's answer has no item; the entry keeps its own.
      return { ...entry, ...walkthrough, item: entry.item };
    },
  };
}

// A space's Library items over the app's Library door (libraries.md "In the Explorer"): the door lists every item the
// person may place, so the space's are picked out here (Personal's, or the team's); an old shape library's items, read
// in place, are left to My Work's imported shape libraries below them.
type WireLibraryItem = SpaceLibraryItem & {
  scope: 'personal' | 'team';
  teamId: string | null;
  legacy?: unknown;
};

function spaceLibraryHost(
  path: string,
  token: Token,
  origin: string,
  team: string | null,
): SpaceLibraryHost {
  const base = `${origin}${path}`;
  const at = (item: SpaceLibraryItem) => `${base}/${encodeURIComponent(item.id)}`;
  return {
    list: async (signal) => {
      const res = await call(token, base, {}, signal);
      if (res.status === 503) return { items: [], canTidy: false };
      const body = (await res.json()) as {
        items: WireLibraryItem[];
        teams: { id: string; role: string }[];
      };
      const role = team === null ? 'admin' : body.teams.find((t) => t.id === team)?.role;
      if (!role) return null;
      const items = body.items
        .filter((i) =>
          team === null
            ? i.scope === 'personal' && !i.legacy
            : i.scope === 'team' && i.teamId === team,
        )
        .map((i): SpaceLibraryItem => ({
          id: i.id,
          title: i.title,
          folder: i.folder,
          preview: i.preview,
          updatedAt: i.updatedAt,
        }));
      return { items, canTidy: role === 'admin' };
    },
    rename: async (item, title) => {
      await call(token, at(item), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
    },
    remove: async (item) => {
      await call(token, at(item), { method: 'DELETE' });
    },
  };
}

export type AppLibraryHosts = {
  gallery?: GalleryHost;
  shapeLibraries?: ShapeLibrariesHost;
  walkthroughs?: WalkthroughsHost;
  /** Each space's Library pages (one-explorer.md "A space's tabs"), built on first ask and kept. */
  spaces?: (team: string | null) => SpaceLibraryHosts;
};

/** Each space's pages, one set per space for the page's life: `make` builds a team's (null: My Work's). */
function spacesOf(make: (team: string | null) => SpaceLibraryHosts) {
  const made = new Map<string | null, SpaceLibraryHosts>();
  return (team: string | null) => {
    let hosts = made.get(team);
    if (!hosts) made.set(team, (hosts = make(team)));
    return hosts;
  };
}

/**
 * The app whose API reads the person's images in `app`'s Explorer (one-explorer.md "A space's tabs", Work Tracker
 * 1572): `app` itself where it keeps an `imagesPath`, else the first app that does. Images are the platform's (the
 * media service keeps them for every app), so every app's Explorer shows the Gallery in every space; liveplanner,
 * whose API keeps none, reads them through another app's. Null only if no app keeps images.
 */
export function galleryAppOf(app: AppName): AppName | null {
  if (APP_ITEMS[app].imagesPath) return app;
  return APP_NAMES.find((other) => APP_ITEMS[other].imagesPath !== null) ?? null;
}

/** Where a space's images are read: the gallery app, its path and its API's origin. */
type GallerySource = { app: AppName; path: string; origin: string };

/** One app's pages for a space: its gallery (My Work's is the person's own), its walkthroughs on the space's items,
 *  and its Library items. */
function appSpaceHosts(
  app: AppName,
  token: Token,
  origin: string,
  team: string | null,
  own: { gallery?: GalleryHost; shapeLibraries?: ShapeLibrariesHost },
  images: GallerySource | null,
): SpaceLibraryHosts {
  const { walkthroughsPath, libraryPath } = APP_ITEMS[app];
  const gallery =
    team === null
      ? own.gallery
      : images
        ? galleryHost(images.app, images.path, token, images.origin, team)
        : undefined;
  return {
    ...(gallery ? { gallery } : {}),
    ...(walkthroughsPath
      ? { walkthroughs: walkthroughsHost(walkthroughsPath, token, origin, team ?? 'personal') }
      : {}),
    ...(libraryPath ? { library: spaceLibraryHost(libraryPath, token, origin, team) } : {}),
    ...(team === null && own.shapeLibraries ? { shapeLibraries: own.shapeLibraries } : {}),
  };
}

// One set per app, origin and token reader for the page's life, so the Explorer's reads key on stable objects.
const cache = new WeakMap<Token, Map<string, AppLibraryHosts>>();

/** The app's Library hosts: a page only where it keeps one, the Gallery in every app (galleryAppOf). `origin` is the
 *  app's API (its site by default); `originOf` is where another app's API answers, for an app whose images another
 *  app's API reads (its site by default). */
export function appLibraryHosts(
  app: AppName,
  {
    token,
    origin = siteOfApp(app).url,
    originOf = (other) => siteOfApp(other).url,
  }: { token: Token; origin?: string; originOf?: (app: AppName) => string },
): AppLibraryHosts {
  let byApp = cache.get(token);
  if (!byApp) cache.set(token, (byApp = new Map<string, AppLibraryHosts>()));
  const key = `${app} ${origin}`;
  let hosts = byApp.get(key);
  if (!hosts) {
    const { shapeLibrariesPath, walkthroughsPath } = APP_ITEMS[app];
    const galleryApp = galleryAppOf(app);
    const images: GallerySource | null = galleryApp
      ? {
          app: galleryApp,
          path: APP_ITEMS[galleryApp].imagesPath!,
          origin: galleryApp === app ? origin : originOf(galleryApp),
        }
      : null;
    const own = {
      ...(images ? { gallery: galleryHost(images.app, images.path, token, images.origin) } : {}),
      ...(shapeLibrariesPath
        ? { shapeLibraries: shapeLibrariesHost(shapeLibrariesPath, token, origin) }
        : {}),
    };
    hosts = {
      ...own,
      ...(walkthroughsPath
        ? { walkthroughs: walkthroughsHost(walkthroughsPath, token, origin) }
        : {}),
      spaces: spacesOf((team) => appSpaceHosts(app, token, origin, team, own, images)),
    };
    byApp.set(key, hosts);
  }
  return hosts;
}

/** Walkthroughs from several apps' doors as one list, newest first: each entry's media, delete and share go back to
 *  the door it came from. Each door's answer joins the list as it arrives (`listParts`), so a slow or failing app
 *  never holds back the others; a door that fails leaves its entries out, and only all of them failing fails the
 *  list. The usage is the person's own tier, the same from every door, so the first that answered says it. */
export function mergedWalkthroughsHost(hosts: readonly WalkthroughsHost[]): WalkthroughsHost {
  const doorOf = new Map<string, WalkthroughsHost>();
  const door = (entry: WalkthroughEntry) => doorOf.get(entry.id) ?? hosts[0]!;
  // Deleted while a slower door was still answering: never put back by its answer.
  const removed = new Set<string>();
  const listParts: NonNullable<WalkthroughsHost['listParts']> = (signal, onPart) =>
    new Promise((resolve, reject) => {
      let entries: WalkthroughEntry[] = [];
      let settled = 0;
      let failed = 0;
      let firstError: unknown = null;
      const settle = () => {
        settled += 1;
        if (settled < hosts.length) return;
        if (failed === hosts.length) reject(firstError);
        else resolve(entries);
      };
      hosts.forEach((host) => {
        host.list(signal).then(
          (answer) => {
            for (const entry of answer) doorOf.set(entry.id, host);
            entries = [...entries, ...answer]
              .filter((e) => !removed.has(e.id))
              .sort((a, b) => b.createdAt - a.createdAt);
            onPart?.(entries, settled + 1 === hosts.length);
            settle();
          },
          (e: unknown) => {
            failed += 1;
            if (failed === 1) firstError = e;
            // The last door failing still ends the list for whoever answered.
            if (settled + 1 === hosts.length && failed < hosts.length) onPart?.(entries, true);
            settle();
          },
        );
      });
    });
  return {
    list: (signal) => listParts(signal),
    listParts,
    usage: () => {
      for (const host of hosts) {
        const usage = host.usage?.() ?? null;
        if (usage) return usage;
      }
      return null;
    },
    media: (entry, signal) => door(entry).media(entry, signal),
    remove: async (entry) => {
      await door(entry).remove(entry);
      removed.add(entry.id);
    },
    share: async (entry, on) => (await door(entry).share?.(entry, on)) ?? null,
  };
}

// One set per token and preferred app, for the page's life.
const everyAppCache = new WeakMap<Token, Map<string, AppLibraryHosts>>();

/**
 * The Library of a page that is no one app's (liveworkspace.app reached from no app, Work Tracker 1493), where the
 * Library used to be only the last app's, so a person last in liveplanner had no Image Gallery at all:
 * - the Image Gallery, one for every app (the media service lists the person's images from every app, and each
 *   app's usage names every app's items), read through `prefer` when it keeps one, else the first app that does;
 * - Shape Libraries, through the app that keeps them (`prefer` first);
 * - Walkthroughs, every app's in one list (mergedWalkthroughsHost).
 * `originOf` is where each app's API answers (its site by default).
 */
export function everyAppLibraryHosts(
  prefer: AppName,
  {
    token,
    originOf = (app) => siteOfApp(app).url,
    apps = APP_NAMES,
  }: { token: Token; originOf?: (app: AppName) => string; apps?: readonly AppName[] },
): AppLibraryHosts {
  let byPrefer = everyAppCache.get(token);
  if (!byPrefer) everyAppCache.set(token, (byPrefer = new Map<string, AppLibraryHosts>()));
  let hosts = byPrefer.get(prefer);
  if (hosts) return hosts;
  const order = [prefer, ...apps.filter((app) => app !== prefer)];
  const each = order.map((app) => appLibraryHosts(app, { token, origin: originOf(app), originOf }));
  const gallery = each.find((h) => h.gallery)?.gallery;
  const shapeLibraries = each.find((h) => h.shapeLibraries)?.shapeLibraries;
  const doors = each.flatMap((h) => (h.walkthroughs ? [h.walkthroughs] : []));
  const merged = (list: readonly WalkthroughsHost[]) =>
    list.length > 1
      ? { walkthroughs: mergedWalkthroughsHost(list) }
      : list.length === 1
        ? { walkthroughs: list[0]! }
        : {};
  // A space's pages from every app: the first app's gallery and Library items, every app's walkthroughs in one list.
  const spaces = spacesOf((team) => {
    const spaced = each.flatMap((h) => {
      const s = h.spaces?.(team);
      return s ? [s] : [];
    });
    const spaceGallery = spaced.find((s) => s.gallery)?.gallery;
    const library = spaced.find((s) => s.library)?.library;
    return {
      ...(spaceGallery ? { gallery: spaceGallery } : {}),
      ...(library ? { library } : {}),
      ...(team === null && shapeLibraries ? { shapeLibraries } : {}),
      ...merged(spaced.flatMap((s) => (s.walkthroughs ? [s.walkthroughs] : []))),
    };
  });
  hosts = {
    ...(gallery ? { gallery } : {}),
    ...(shapeLibraries ? { shapeLibraries } : {}),
    ...merged(doors),
    spaces,
  };
  byPrefer.set(prefer, hosts);
  return hosts;
}
