// A team's gallery (liveworkspace/docs/specs/006-media/media.md "Team galleries"): the media owner `team:<teamId>`, the
// one the Library already copies a team item's pictures into. The service treats it as any owner; each app's api
// decides who acts for it from the caller's teams, by these rules, so the apps can't drift.

/** The index's grant on the item an upload is for, as far as this needs it. */
export type UploadItemGrantLike = {
  level: 'view' | 'participate' | 'edit';
  team: string | null;
  trashed?: boolean;
};

export const TEAM_GALLERY_PREFIX = 'team:';

/** The media owner of a team's gallery. */
export function teamGalleryOwner(teamId: string): string {
  return `${TEAM_GALLERY_PREFIX}${teamId}`;
}

/** The team a gallery owner is, or null for a person's (or a guest's) own. */
export function teamOfGalleryOwner(owner: string | null | undefined): string | null {
  if (!owner || !owner.startsWith(TEAM_GALLERY_PREFIX)) return null;
  const id = owner.slice(TEAM_GALLERY_PREFIX.length);
  return id === '' ? null : id;
}

/** A team as the caller's token (or accounts) names it. */
export type GalleryTeamClaim = { id: string; name?: string | null; role?: string | null };

/** A team gallery the caller may act for: theirs to see, upload to and place from; `admin` also deletes. */
export type GalleryTeam = { id: string; name: string; admin: boolean };

/** The caller's hold on `teamId`'s gallery, or null when they are not in the team. */
export function galleryTeamIn(
  teams: readonly GalleryTeamClaim[] | null | undefined,
  teamId: string | null | undefined,
): GalleryTeam | null {
  if (!teamId) return null;
  const team = (teams ?? []).find((t) => t.id === teamId);
  if (!team) return null;
  return { id: team.id, name: team.name ?? '', admin: team.role === 'admin' };
}

/** The caller's teams, read for one team in question (`need`): the token's claim, and accounts' answer when the
 *  claim lacks it (a team joined since the token was minted). */
export type GalleryTeamsReader = (need: string) => Promise<readonly GalleryTeamClaim[]>;

export type GalleryOf = { owner: string; team: GalleryTeam | null };

/** The gallery a request names: `?team=<id>` (that team's, for a member; `null`, answered 404, for anyone else), or
 *  the caller's own (`own`). */
export async function requestGalleryOf({
  own,
  team,
  teams,
}: {
  own: string;
  team: string | null;
  teams: GalleryTeamsReader;
}): Promise<GalleryOf | null> {
  if (!team) return { owner: own, team: null };
  const held = galleryTeamIn(await teams(team), team);
  return held ? { owner: teamGalleryOwner(held.id), team: held } : null;
}

/**
 * The gallery an upload goes to (media.md "Team galleries", "Which gallery an upload goes to"):
 * - `?team=<id>` (the Explorer's team Gallery): that team's, for a member; `null` (refused, 404) for anyone else.
 * - else, for an item of a team the caller is in and may add to (a grant of edit or participate, not in the Trash):
 *   the team's, so a picture added to a team's document is the team's.
 * - else the caller's own (`own`).
 * `teams` is read only when a team is in question, so a person's own upload costs no lookup.
 */
export async function uploadGalleryOf({
  own,
  team,
  item,
  teams,
}: {
  own: string;
  team: string | null;
  item: () => Promise<UploadItemGrantLike | null>;
  teams: GalleryTeamsReader;
}): Promise<GalleryOf | null> {
  if (team) return requestGalleryOf({ own, team, teams });
  const grant = await item();
  if (!grant?.team || grant.level === 'view' || grant.trashed) return { owner: own, team: null };
  const held = galleryTeamIn(await teams(grant.team), grant.team);
  return held ? { owner: teamGalleryOwner(held.id), team: held } : { owner: own, team: null };
}

/** Whether a caller may read a team gallery's picture directly (a member), as an owner reads their own. */
export async function readsTeamPicture(
  imageOwner: string | null | undefined,
  teams: GalleryTeamsReader,
): Promise<boolean> {
  const team = teamOfGalleryOwner(imageOwner);
  return team !== null && galleryTeamIn(await teams(team), team) !== null;
}

/** The team gallery an image picker shows first on a team's item (media.md "Team galleries", "In the editors"):
 *  the item's team's pictures, for a member, read with `list`; null on anyone else's item, or for anyone else. */
export async function pickerTeamGallery<Image>({
  item,
  teams,
  list,
}: {
  item: () => Promise<UploadItemGrantLike | null>;
  teams: GalleryTeamsReader;
  list: (owner: string) => Promise<Image[] | null>;
}): Promise<{ id: string; name: string; images: Image[] } | null> {
  const grant = await item();
  if (!grant?.team || grant.trashed) return null;
  const held = galleryTeamIn(await teams(grant.team), grant.team);
  if (!held) return null;
  const images = await list(teamGalleryOwner(held.id));
  return images ? { id: held.id, name: held.name, images } : null;
}
