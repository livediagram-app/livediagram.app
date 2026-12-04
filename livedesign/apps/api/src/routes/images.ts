// /api/images — the gallery, uploads and the auth-gated byte read (docs/specs/009-elements/images.md). The
// images live in liveworkspace's media service (liveworkspace/docs/specs/006-media/media.md, src/media.ts): this route keeps
// who may do what, and the service keeps the bytes, the dedupe and the caps.

import {
  ACCEPTED_IMAGE_TYPES,
  IMAGE_SOURCE_HEADER,
  imageSourceOf,
  ORIGINAL_NAME_MAX,
  imageTooLargeBody,
  MEDIA_ID_MAX,
  parseUnusedImageIds,
  withoutRetained,
} from '@liveworkspace/media';
import {
  galleryStorageOf,
  imageUploadAllowance,
  readImageUpload,
} from '@liveworkspace/api-kit/image-upload';
import {
  galleryUsage,
  IMAGE_GRANT_IDS_MAX,
  parseImageGrantIds,
  type MediaClient,
} from '@liveworkspace/media';
import { designRoom } from '../design-client';
import { imageSummary, MEDIA_APP, mediaClient, mediaImageOwnerFor, mediaOwner } from '../media';
import {
  badRequest,
  CORS_HEADERS,
  forbidden,
  imagesUnavailable,
  json,
  notFound,
} from '../responses';
import { requireOwner, type RouteContext } from './context';
import { resolveDesignGrant } from './design-grant';
import { clientFor } from './index-adapters';
import { accountsTeamReader, createTeamAccess } from '@liveworkspace/index-app';
import {
  pickerTeamGallery,
  readsTeamPicture,
  requestGalleryOf,
  uploadGalleryOf,
  type GalleryTeamsReader,
} from '@liveworkspace/media';
import { accountCredentials } from '../auth/accounts';

// A team's gallery (liveworkspace/docs/specs/006-media/media.md "Team galleries"): every member sees, uploads to and
// places from it; its admins delete. The caller's teams are their token's claim, and accounts' answer when the claim
// lacks the team in question (one joined since), remembered a moment (@liveworkspace/index-app createTeamAccess).
const teamAccess = createTeamAccess();
const teamsOf =
  (ctx: RouteContext, person: string): GalleryTeamsReader =>
  (need) =>
    teamAccess.teamsOf(
      accountsTeamReader(accountCredentials(ctx.env)),
      person,
      ctx.teams ?? null,
      need,
    );

// `?team=` is a person's or their token's, never a workbench session's (it reaches its one design only).
const teamParam = (ctx: RouteContext): string | null =>
  ctx.workbench ? null : ctx.url.searchParams.get('team');

// The caller's grant on `?d=`, read at most once a request (an upload's gallery and its allowance both ask).
function itemGrantOf(ctx: RouteContext) {
  const d = ctx.url.searchParams.get('d');
  let read: ReturnType<typeof resolveDesignGrant> | null = null;
  return async () => {
    if (!d) return null;
    const grant = await (read ??= resolveDesignGrant(ctx, d));
    return grant && !(grant instanceof Response) ? grant : null;
  };
}

// Without the service (a deployment without MEDIA_KEY) every endpoint answers 503, so the editor hides
// images rather than falling through to a generic 500.
export async function handleImages(ctx: RouteContext): Promise<Response> {
  const { request, env, url, segments, resolveOwner } = ctx;
  if (segments[1] !== 'images') return notFound();
  const media = mediaClient(env);
  if (!media) return imagesUnavailable();

  // GET /api/images: the owner's gallery, from every app. Owner only. A design of theirs placing one uploaded in
  // another app serves it: whose an image is is the service's answer, wherever it was uploaded.
  if (segments.length === 2 && request.method === 'GET') {
    const owner = requireOwner(ctx);
    if (owner instanceof Response) return owner;
    const teams = teamsOf(ctx, owner);
    // `?team=`: that team's gallery, for a member (media.md "Team galleries"); else the caller's own.
    const gallery = await requestGalleryOf({
      own: await mediaOwner(owner),
      team: teamParam(ctx),
      teams,
    });
    if (!gallery) return notFound();
    const listed = await media.list(gallery.owner);
    if (!listed.ok) return serviceAnswer(listed);
    // A picker on a team's design (`?d=`) also gets that team's pictures, to show first.
    const team =
      gallery.team || ctx.workbench
        ? null
        : await pickerTeamGallery({
            item: itemGrantOf(ctx),
            teams,
            list: async (teamOwner) => {
              const read = await media.list(teamOwner);
              return read.ok ? read.value.images.map(imageSummary) : null;
            },
          });
    return json({
      images: listed.value.images.map(imageSummary),
      ...galleryStorageOf(listed.value),
      ...(team ? { team } : {}),
    });
  }

  // POST /api/images: upload, deduped. Body: the raw image bytes. Owner only. The service checks the
  // type against the bytes, dedupes, caps the gallery and strips JPEG metadata; the declared type and
  // length are checked here first so a refused file never leaves this Worker.
  if (segments.length === 2 && request.method === 'POST') {
    const owner = requireOwner(ctx);
    if (owner instanceof Response) return owner;
    const declaredType = (request.headers.get('Content-Type') ?? '').toLowerCase();
    if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(declaredType)) {
      return json(
        { error: 'unsupported_type', acceptedTypes: ACCEPTED_IMAGE_TYPES },
        { status: 415 },
      );
    }
    const declaredLen = Number(request.headers.get('Content-Length') ?? '0');
    if (!Number.isFinite(declaredLen) || declaredLen <= 0) {
      return badRequest('missing or invalid Content-Length');
    }
    // The largest image this caller may send: 10 MB, or with Pro on the better of their own tier and the tier of the
    // owner of the item named in `?d=` (liveworkspace/docs/specs/006-media/media.md "With Pro on"). Read from their
    // entitlements, never from the request, and checked before a byte of the body is read.
    // The gallery it goes to: `?team=`, or the team of the design it is for, or the caller's own (media.md "Team
    // galleries"). A team's picture counts against the team's Image Storage.
    const itemGrant = itemGrantOf(ctx);
    const gallery = await uploadGalleryOf({
      own: await mediaOwner(owner),
      team: teamParam(ctx),
      item: itemGrant,
      teams: teamsOf(ctx, owner),
    });
    if (!gallery) return notFound();
    const uploader = gallery.owner;
    const allowance = await imageUploadAllowance(env, MEDIA_APP, uploader, itemGrant);
    if (declaredLen > allowance.maxBytes) {
      return json(imageTooLargeBody(allowance, declaredLen), { status: 413 });
    }
    // The hash shortcut answers a bare hash with the gallery row without reading a byte, so only the
    // owner's own editor sends it: a workbench session or an API token acts for the owner without being
    // them, and could probe the gallery for any file it can hash. They upload the body, and the service
    // still dedupes on its real hash.
    const headerSha = (request.headers.get('X-Image-Sha256') ?? '').toLowerCase();
    const sha256 =
      !ctx.workbench && !ctx.token && /^[0-9a-f]{64}$/.test(headerSha) ? headerSha : null;
    // Read whole (at most the limit checked above) so the service gets an exact length. Content-Length is the
    // client's word; the body is the truth.
    const bytes = await readImageUpload(request, allowance);
    if (!bytes) return json(imageTooLargeBody(allowance, null), { status: 413 });
    const uploaded = await media.upload({
      owner: uploader,
      ...(allowance.itemOwner ? { itemOwner: allowance.itemOwner } : {}),
      bytes,
      contentType: declaredType,
      byteSize: bytes.byteLength,
      width: Number(request.headers.get('X-Image-Width') ?? '0'),
      height: Number(request.headers.get('X-Image-Height') ?? '0'),
      originalName: originalNameOf(request.headers.get('X-Image-Original-Name')),
      sha256,
      // An API token's upload names its tool (the MCP's upload_image, the CLI's `image add`) so the gallery can say
      // Made by AI (liveworkspace/docs/specs/006-media/media.md "Uploaded by a tool"); the editor never sends one.
      source: ctx.token ? imageSourceOf(request.headers.get(IMAGE_SOURCE_HEADER)) : null,
    });
    if (!uploaded.ok) return serviceAnswer(uploaded);
    const { image, deduped } = uploaded.value;
    return json({
      image: imageSummary(image),
      deduped,
      ...(gallery.team ? { team: { id: gallery.team.id, name: gallery.team.name } } : {}),
    });
  }

  // GET /api/images/usage: owner-only. The inverse index the Explorer's Image Gallery shows: imageId →
  // [{ id, name, app }] for every item, in any app, the caller can open that places it, from the media service's
  // references (each item sends its own) with the names from the index. An image nothing places has no entry.
  // See docs/specs/013-workspace/folders.md + docs/specs/009-elements/images.md.
  if (segments.length === 3 && segments[2] === 'usage' && request.method === 'GET') {
    const owner = requireOwner(ctx);
    if (owner instanceof Response) return owner;
    const gallery = await requestGalleryOf({
      own: await mediaOwner(owner),
      team: teamParam(ctx),
      teams: teamsOf(ctx, owner),
    });
    if (!gallery) return notFound();
    return imageUsage(ctx, media, gallery.owner);
  }

  // GET /api/images/unused?d=<designId>&ids=a,b: which of the caller's own pictures nothing but design `d` uses, in any
  // app (docs/specs/009-elements/images.md "Deleting an unused picture"). Signed in only: a guest, an API token and a
  // workbench session never get the offer. One read of the media service; the editor reads `d` itself.
  if (segments.length === 3 && segments[2] === 'unused' && request.method === 'GET') {
    const owner = requireOwner(ctx);
    if (owner instanceof Response) return owner;
    if (!ctx.accountUserId || ctx.token || ctx.workbench) return forbidden();
    const d = url.searchParams.get('d');
    if (!d || d.length > MEDIA_ID_MAX) return badRequest('invalid_design');
    const ids = parseUnusedImageIds(url.searchParams.get('ids'));
    if (!ids) return badRequest('invalid_ids');
    const answered = await media.unused(await mediaOwner(owner), d, ids);
    if (!answered.ok) return serviceAnswer(answered);
    // The service leaves `d`'s own reference out, and that reference counts what `d`'s kept snapshots name, which
    // the editor, reading only the live tabs, never sees: the design itself answers those, so a restore never meets a
    // picture deleted from storage (liveworkspace/docs/specs/006-media/media.md "Unused after a delete"). A room that
    // can't answer means no offer.
    const { unused } = answered.value;
    const retained =
      unused.length === 0
        ? []
        : await designRoom(env, d)
            .retainedImages(unused)
            .catch(() => null);
    if (retained === null) return imagesUnavailable();
    return json({ unused: withoutRetained(unused, retained) });
  }

  // POST /api/images/grants?d=<designId>: a Participant's placement claim (docs/specs/009-elements/images.md
  // "Placement grants"). Body `{ ids }`. Their placement reaches the design through its room, which knows no person,
  // so it leaves no edit key to grant on; the editor claims the images before it sends the ops. The design grants
  // each of `ids` the caller uploaded, while the index lets the caller add to it (Participant or Editor). Anyone
  // else's image, or an unknown id, is left alone, so a claim can only share the caller's own pictures.
  if (segments.length === 3 && segments[2] === 'grants' && request.method === 'POST') {
    const owner = requireOwner(ctx);
    if (owner instanceof Response) return owner;
    // A workbench session is its owner's, on their own design: their images serve there without a grant.
    if (ctx.workbench) return notFound();
    const d = url.searchParams.get('d');
    if (!d) return badRequest('missing d');
    const ids = parseImageGrantIds(await request.json().catch(() => null));
    if (!ids) return badRequest(`ids must be 1 to ${IMAGE_GRANT_IDS_MAX} image ids`);
    const grant = await resolveDesignGrant(ctx, d);
    if (grant instanceof Response) return grant;
    if (!grant) return notFound();
    if (grant.level === 'view' || grant.trashed) return forbidden();
    const granted = await designRoom(env, d).grantOwnImages(ids, owner);
    return json({ granted });
  }

  // GET /api/images/:id: byte read. Auth: owner of the
  // image, OR caller has read access to the design named
  // by `?d=<designId>` (owner or X-Share-Code) AND that
  // design references this image.
  if (segments.length === 3 && request.method === 'GET') {
    const imageId = segments[2]!;
    const callerOwner = resolveOwner();
    const imageOwner = await mediaImageOwnerFor(media, imageId, callerOwner);
    if (imageOwner === null) return notFound();
    // A design-scope workbench session (docs/specs/013-workspace/workbench-embeds.md) never takes the owner
    // shortcut and reads through its own design only, so it cannot walk its owner's gallery by id. A workspace
    // session reaches the gallery, as the Explorer does, so it reads as its person.
    const workbench = ctx.workbench?.scope === 'design' ? ctx.workbench : null;
    let allowed = !workbench && callerOwner === imageOwner;
    // A team's picture, read by one of its members, as an owner reads their own (media.md "Team galleries").
    if (!allowed && !workbench && callerOwner && ctx.accountUserId) {
      allowed = await readsTeamPicture(imageOwner, teamsOf(ctx, callerOwner));
    }
    if (!allowed) {
      const d = url.searchParams.get('d');
      if (d && (!workbench || d === workbench.designId)) {
        // The reader may read design `d` (the index's grant, a share link's included), AND that design places
        // this image AND may serve it: the image's owner owns `d`, or `d` holds a placement grant (a teammate's
        // or collaborator's upload, or a copy). A tab-scoped visitor
        // (docs/specs/013-workspace/tab-scoped-share-links.md) reads the images their own tab uses, not every
        // image in the design. Answered by the design's own object, from its reference index.
        const grant = await resolveDesignGrant(ctx, d);
        if (grant instanceof Response) return grant;
        if (grant) {
          const room = designRoom(env, d);
          // A Community post's link opens nothing once the post is hidden or off the Community (grantOn's
          // rule, docs/specs/009-elements/images.md "Readers"): the image read runs outside the room, where
          // grantOn never sees the post, so it asks the room, beside the serve check. Only a link visitor's read
          // asks.
          const [serves, post] = await Promise.all([
            room.servesImage(imageId, grant.tab),
            grant.shareCode ? room.community() : null,
          ]);
          allowed = serves && !(post && !post.open && post.code === grant.shareCode);
          if (!allowed) console.warn('[images] not servable by design', { designId: d, imageId });
        }
      }
    }
    if (!allowed) return notFound();
    const object = await media.bytes(imageId);
    if (!object?.body) return notFound();
    const headers = new Headers(CORS_HEADERS);
    headers.set('Content-Type', object.contentType);
    // Private cache: each authorised viewer caches their own
    // copy on disk. No shared-CDN leak. An image's bytes never
    // change under its id, so cached bytes stay valid.
    headers.set('Cache-Control', 'private, max-age=31536000, immutable');
    // The stored type is the sniffed one; never let a browser re-guess it.
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(object.body, { headers });
  }

  // DELETE /api/images/:id: gallery delete. Owner only, which the
  // service checks. Existing references on designs stay; the
  // renderer falls back to a broken-image placeholder.
  if (segments.length === 3 && request.method === 'DELETE') {
    const imageId = segments[2]!;
    const owner = requireOwner(ctx);
    if (owner instanceof Response) return owner;
    // `?team=`: one of the team's pictures, deleted by its admins alone (media.md "Team galleries").
    const gallery = await requestGalleryOf({
      own: await mediaOwner(owner),
      team: teamParam(ctx),
      teams: teamsOf(ctx, owner),
    });
    if (!gallery) return notFound();
    if (gallery.team && !gallery.team.admin) return json({ error: 'admin_only' }, { status: 403 });
    const removed = await media.remove(gallery.owner, imageId);
    if (!removed.ok) return serviceAnswer(removed);
    return json({ ok: true });
  }

  return notFound();
}

// The items, in every app, that place each image (@liveworkspace/media galleryUsage): the gallery lists every app's
// images, so an image placed only in another app's items is used there, not "Not used". Every item is looked up, in
// batches; one in the Trash still counts, marked; an image whose items could not be checked is listed as unchecked
// (liveworkspace/docs/specs/006-media/media.md "Usage").
async function imageUsage(
  ctx: RouteContext,
  media: MediaClient,
  galleryOwner: string,
): Promise<Response> {
  const answered = await media.usage(galleryOwner);
  if (!answered.ok) return serviceAnswer(answered);
  // Held by a Library item: used, though no document places them (libraries.md "Pictures").
  const library = answered.value.library ?? [];
  if (Object.keys(answered.value.usage).length === 0) {
    return json({ usage: {}, unchecked: [], library });
  }
  const client = clientFor(ctx);
  if (client instanceof Response) return client;
  // Gone, another app's id or not the caller's to open: the index leaves it out.
  return json(
    await galleryUsage(answered.value.usage, async (ids) => (await client.lookupItems(ids)).items, {
      library,
    }),
  );
}

// A refusal from the service, passed on as it came (a full gallery, an unsupported file), except one
// that is about this api's own key or the service itself, which the editor can do nothing about.
function serviceAnswer(failed: { status: number; body: Record<string, unknown> }): Response {
  if (failed.status === 401 || failed.status >= 500) {
    console.error('[images] media service answered', failed.status, failed.body);
    return imagesUnavailable();
  }
  return json(failed.body, { status: failed.status });
}

/** The uploaded file's own name: percent-encoded by the editor (a header is Latin-1 only), read raw from an
 *  older client whose name does not decode, cut to ORIGINAL_NAME_MAX characters. Null when none was sent. */
export function originalNameOf(header: string | null): string | null {
  if (header === null) return null;
  let name = header;
  try {
    name = decodeURIComponent(header);
  } catch {
    // An older client's raw name (a lone `%`): kept as sent.
  }
  return Array.from(name).slice(0, ORIGINAL_NAME_MAX).join('');
}
