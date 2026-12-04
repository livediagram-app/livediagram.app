'use client';

// liveplanner's PlacementBrowser (list layout): choose a space (My Work or a team), then drill into its
// folders; a card selects, a double-click (or Enter) picks at once, and New Folder makes one where you are. Where the
// host can make teams, the spaces end with New Team (livediagram's Move dialog): the team is made on the spot and
// opened, its root chosen.
// Placements are strings so a selection compares by value: `unsorted`, `folder:<id>`, `team:<id>`,
// `team:<id>:folder:<id>`.

import { useMemo, useState, type ReactNode } from 'react';
import { FOLDER_NAME_MAX } from '@liveworkspace/index-client';
import { BackBar, Button, isComposingKey } from '@liveworkspace/ui';
import { compareNames } from '../data/name-order';
import { TEAM_CREATE_UNCONFIRMED, teamErrorMessage } from '../data/teams';
import {
  recheckMadeTeam,
  RefreshTeamsButton,
  type CreateTeam,
  type FindTeam,
} from '../teams/RefreshTeamsButton';
import {
  ChevronRightIcon,
  FolderPlaceIcon,
  FolderStackIcon,
  NewFolderIcon,
  PersonalSpaceIcon,
  TeamPlaceIcon,
} from '../ui/icons';

export type PickerFolder = { id: string; name: string; parentId: string | null };

const NO_FOLDERS: PickerFolder[] = [];
export type PickerTeam = {
  id: string;
  name: string;
  folders: PickerFolder[];
  // A space drawn as a team is (Offline, with its local folders): its own glyph, line and root's name.
  icon?: ReactNode;
  sub?: string;
  rootLabel?: string;
};
export type Destination = { teamId: string | null; folderId: string | null };
/** A place that is a space of its own, holding no folders (Archived, Offline): listed under the spaces, after a
 *  divider, its `value` the placement chosen. */
export type PlacementSpace = { value: string; label: string; sub: string; icon: ReactNode };

/** Archived's placement, and Offline's for an item kept only here. */
export const ARCHIVED_PLACEMENT = 'archived';
export const THIS_BROWSER_PLACEMENT = 'this-browser';

export function placementValue(teamId: string | null, folderId: string | null): string {
  if (teamId) return folderId ? `team:${teamId}:folder:${folderId}` : `team:${teamId}`;
  return folderId ? `folder:${folderId}` : 'unsorted';
}

export function parsePlacement(placement: string): Destination {
  if (placement.startsWith('folder:')) return { teamId: null, folderId: placement.slice(7) };
  if (placement.startsWith('team:')) {
    const rest = placement.slice(5);
    const sep = rest.indexOf(':folder:');
    return sep >= 0
      ? { teamId: rest.slice(0, sep), folderId: rest.slice(sep + 8) }
      : { teamId: rest, folderId: null };
  }
  return { teamId: null, folderId: null };
}

const PERSONAL = 'personal';
const NO_SPACES: readonly PlacementSpace[] = [];

// The longest team name accounts keep (liveworkspace/apps/accounts teams.ts TEAM_NAME_MAX_LENGTH).
const TEAM_NAME_MAX = 80;

function pathTo(byId: Map<string, PickerFolder>, id: string | null): PickerFolder[] {
  const path: PickerFolder[] = [];
  const seen = new Set<string>();
  let at = id ? byId.get(id) : undefined;
  while (at && !seen.has(at.id)) {
    seen.add(at.id);
    path.unshift(at);
    at = at.parentId ? byId.get(at.parentId) : undefined;
  }
  return path;
}

export function PlacementBrowser({
  placement,
  onPlacement,
  onCommitPlacement,
  folders,
  teams: hostTeams = [],
  showPersonal = true,
  onCreateFolder,
  onCreateTeam,
  onFindTeam,
  spaces = NO_SPACES,
}: {
  spaces?: readonly PlacementSpace[];
  placement: string;
  onPlacement: (value: string) => void;
  onCommitPlacement?: (value: string) => void;
  folders: PickerFolder[];
  teams?: PickerTeam[];
  showPersonal?: boolean;
  onCreateFolder?: (
    name: string,
    parentId: string | null,
    teamId: string | null,
  ) => Promise<PickerFolder | null>;
  /** New Team on the spaces: makes one and answers it, or the refusal's code (null for one with none). */
  onCreateTeam?: CreateTeam;
  /** Refresh after New Team's unconfirmed answer: the team named so, made after all, or null for none. */
  onFindTeam?: FindTeam;
}) {
  const chosen = parsePlacement(placement);
  // Teams made here, shown at once (the host's list catches up after).
  const [made, setMade] = useState<PickerTeam[]>([]);
  const teams = useMemo(
    () => [...hostTeams, ...made.filter((m) => !hostTeams.some((t) => t.id === m.id))],
    [hostTeams, made],
  );
  // The spaces are shown wherever there is a choice, and wherever New Team can make one.
  const hasOverview =
    (showPersonal ? 1 : 0) + teams.length + spaces.length > 1 ||
    Boolean(showPersonal && onCreateTeam);
  const special = spaces.some((s) => s.value === placement);
  // Opens where the current placement is: its space, and the folder holding it; on the spaces for a space of its own.
  const [space, setSpace] = useState<string | null>(() =>
    special
      ? null
      : (chosen.teamId ?? (showPersonal ? PERSONAL : hasOverview ? null : (teams[0]?.id ?? null))),
  );
  const spaceFolders = useMemo(
    () =>
      space === PERSONAL ? folders : (teams.find((t) => t.id === space)?.folders ?? NO_FOLDERS),
    [space, folders, teams],
  );
  const byId = useMemo(() => new Map(spaceFolders.map((f) => [f.id, f])), [spaceFolders]);
  const [openId, setOpenId] = useState<string | null>(() => {
    const parent = chosen.folderId ? byId.get(chosen.folderId)?.parentId : null;
    return parent ?? null;
  });
  const [naming, setNaming] = useState(false);
  const [namingTeam, setNamingTeam] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);
  // The name New Team last sent, while its answer is unconfirmed: what Refresh looks for.
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const teamFailed = (message: string | null, name: string | null = null) => {
    setTeamError(message);
    setUnconfirmed(name);
  };
  // Straight into the new team, its root chosen: the point of making it here is to file in it.
  const openMade = (team: { id: string; name: string }) => {
    setMade((m) => [...m, { id: team.id, name: team.name, folders: [] }]);
    setNamingTeam(false);
    teamFailed(null);
    setSpace(team.id);
    setOpenId(null);
    onPlacement(`team:${team.id}`);
  };

  if (space === null) {
    return (
      <div className="flex flex-col gap-1">
        <BackBar label="Choose a Space" gap="tight" />
        {showPersonal ? (
          <PlacementCard
            label="My Work"
            sub="Your folders"
            icon={<PersonalSpaceIcon />}
            selected={!special && chosen.teamId === null}
            drills
            onSelect={() => {
              setSpace(PERSONAL);
              setOpenId(null);
              if (special || chosen.teamId !== null) onPlacement('unsorted');
            }}
          />
        ) : null}
        {teams.map((t) => (
          <PlacementCard
            key={t.id}
            label={t.name}
            sub={t.sub ?? 'Team'}
            icon={t.icon ?? <TeamPlaceIcon />}
            selected={!special && chosen.teamId === t.id}
            drills
            onSelect={() => {
              setSpace(t.id);
              setOpenId(null);
              if (special || chosen.teamId !== t.id) onPlacement(`team:${t.id}`);
            }}
          />
        ))}
        {onCreateTeam ? (
          namingTeam ? (
            <NameField
              placeholder="Team name"
              label="New team name"
              maxLength={TEAM_NAME_MAX}
              error={teamError}
              errorAction={
                unconfirmed !== null && onFindTeam ? (
                  <RefreshTeamsButton
                    busy={checking}
                    onClick={() => {
                      setChecking(true);
                      void recheckMadeTeam(onFindTeam, unconfirmed)
                        .then((found) => {
                          if (found.ok) openMade(found.value);
                          else if (found.error !== TEAM_CREATE_UNCONFIRMED)
                            teamFailed(teamErrorMessage(found.error));
                        })
                        .finally(() => setChecking(false));
                    }}
                  />
                ) : null
              }
              onCancel={() => {
                setNamingTeam(false);
                teamFailed(null);
              }}
              onCreate={async (name) => {
                const team = await onCreateTeam(name).catch(() => null);
                if (team && 'id' in team) return openMade(team);
                if (team?.error === TEAM_CREATE_UNCONFIRMED)
                  return teamFailed(teamErrorMessage(TEAM_CREATE_UNCONFIRMED), name);
                teamFailed('That team could not be made. Try again.');
              }}
            />
          ) : (
            <PlacementCard
              label="New Team"
              sub="Create a New Team"
              icon={<TeamPlaceIcon />}
              selected={false}
              onSelect={() => setNamingTeam(true)}
            />
          )
        ) : null}
        {spaces.length > 0 ? (
          <>
            <hr className="my-1 border-slate-200 dark:border-slate-700" />
            {spaces.map((s) => (
              <PlacementCard
                key={s.value}
                label={s.label}
                sub={s.sub}
                icon={s.icon}
                selected={placement === s.value}
                onSelect={() => onPlacement(s.value)}
                onCommit={() => onCommitPlacement?.(s.value)}
              />
            ))}
          </>
        ) : null}
      </div>
    );
  }

  const teamId = space === PERSONAL ? null : space;
  const shownTeam = teamId ? teams.find((t) => t.id === teamId) : undefined;
  const spaceName = teamId ? (shownTeam?.name ?? 'Team') : 'My Work';
  const open = openId ? byId.get(openId) : undefined;
  const children = spaceFolders
    .filter((f) => f.parentId === (open?.id ?? null))
    .sort((a, b) => compareNames(a.name, b.name));
  const hasKids = (id: string) => spaceFolders.some((f) => f.parentId === id);
  const valueFor = (folderId: string | null) => placementValue(teamId, folderId);
  const chain = new Set(
    chosen.teamId === teamId ? pathTo(byId, chosen.folderId).map((f) => f.id) : [],
  );
  const trail = pathTo(byId, open?.id ?? null);
  const back =
    trail.length > 0
      ? () => setOpenId(trail.length > 1 ? trail[trail.length - 2]!.id : null)
      : hasOverview
        ? () => setSpace(null)
        : undefined;

  return (
    <div className="flex flex-col gap-1">
      {/* The back bar (docs/specs/004-interface-design/back-bar.md): where Back goes, and the level open as its
          chip. With nowhere to go back to, it stands as the space's heading: the space's own name, never "Choose a
          Space" when there is none to choose. */}
      <BackBar
        label={
          trail.length > 1
            ? trail[trail.length - 2]!.name
            : open || !hasOverview
              ? spaceName
              : 'Choose a Space'
        }
        current={open ? open.name : hasOverview ? spaceName : undefined}
        onClick={back}
        gap="tight"
      />
      {/* Where the heading above already names the space (one space, at its top), the top level's card doesn't name
          it again. */}
      <PlacementCard
        label={
          open
            ? open.name
            : teamId
              ? (shownTeam?.rootLabel ?? 'Team Library')
              : hasOverview
                ? 'My Work'
                : 'Top level'
        }
        sub={
          open
            ? 'This folder'
            : !hasOverview
              ? teamId
                ? 'Top level'
                : 'Not in a folder'
              : teamId
                ? spaceName
                : 'Top level'
        }
        icon={
          open ? (
            <FolderPlaceIcon />
          ) : teamId ? (
            (shownTeam?.icon ?? <TeamPlaceIcon />)
          ) : (
            <PersonalSpaceIcon />
          )
        }
        selected={placement === valueFor(open?.id ?? null)}
        onSelect={() => onPlacement(valueFor(open?.id ?? null))}
        onCommit={() => onCommitPlacement?.(valueFor(open?.id ?? null))}
      />
      {children.map((f) =>
        hasKids(f.id) ? (
          <PlacementCard
            key={f.id}
            label={f.name}
            sub="Open folder"
            icon={<FolderStackIcon />}
            selected={chain.has(f.id)}
            drills
            onSelect={() => {
              setOpenId(f.id);
              if (!chain.has(f.id)) onPlacement(valueFor(f.id));
            }}
          />
        ) : (
          <PlacementCard
            key={f.id}
            label={f.name}
            sub={open ? 'Subfolder' : 'Folder'}
            icon={<FolderPlaceIcon />}
            selected={placement === valueFor(f.id)}
            onSelect={() => onPlacement(valueFor(f.id))}
            onCommit={() => onCommitPlacement?.(valueFor(f.id))}
          />
        ),
      )}
      {onCreateFolder ? (
        naming ? (
          <NameField
            placeholder="Folder name"
            label="New folder name"
            maxLength={FOLDER_NAME_MAX}
            onCancel={() => setNaming(false)}
            onCreate={async (name) => {
              const made = await onCreateFolder(name, open?.id ?? null, teamId);
              setNaming(false);
              if (made) onPlacement(valueFor(made.id));
            }}
          />
        ) : (
          <PlacementCard
            label={open ? 'New Subfolder' : 'New Folder'}
            sub={open ? `In ${open.name}` : 'Create here'}
            icon={<NewFolderIcon />}
            selected={false}
            onSelect={() => setNaming(true)}
          />
        )
      ) : null}
    </div>
  );
}

function PlacementCard({
  label,
  sub,
  icon,
  selected,
  drills = false,
  onSelect,
  onCommit,
}: {
  label: string;
  sub: string;
  icon: ReactNode;
  selected: boolean;
  drills?: boolean;
  onSelect: () => void;
  onCommit?: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      onDoubleClick={onCommit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && onCommit && selected) {
          e.preventDefault();
          onCommit();
        }
      }}
      className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition ${
        selected
          ? 'border-brand-400 bg-brand-50/70 dark:border-brand-400/60 dark:bg-brand-500/10'
          : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
      }`}
    >
      <span
        className={`grid size-8 shrink-0 place-items-center rounded-lg ${
          selected
            ? 'bg-brand-600 text-white'
            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
        }`}
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
          {label}
        </span>
        <span className="truncate text-xs text-slate-500 dark:text-slate-400">{sub}</span>
      </span>
      {drills ? (
        <span className="shrink-0 text-slate-400">
          <ChevronRightIcon />
        </span>
      ) : null}
    </button>
  );
}

function NameField({
  onCreate,
  onCancel,
  placeholder,
  label,
  maxLength,
  error = null,
  errorAction = null,
}: {
  onCreate: (name: string) => Promise<void>;
  onCancel: () => void;
  placeholder: string;
  label: string;
  maxLength: number;
  error?: string | null;
  // An action said with the error, after it (New Team's Refresh).
  errorAction?: ReactNode;
}) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-wrap items-center gap-2 rounded-lg border border-brand-300 px-3 py-2 dark:border-brand-500/50"
      onSubmit={(e) => {
        e.preventDefault();
        const next = name.trim();
        if (!next || busy) return;
        setBusy(true);
        void onCreate(next).finally(() => setBusy(false));
      }}
    >
      <input
        autoFocus
        value={name}
        maxLength={maxLength}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (isComposingKey(e)) {
            e.stopPropagation();
            return;
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
          }
        }}
        placeholder={placeholder}
        aria-label={label}
        className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none dark:text-slate-100"
      />
      <Button
        variant="none"
        type="submit"
        busy={busy}
        className="text-sm font-semibold text-brand-700 disabled:opacity-60 dark:text-brand-300"
      >
        {busy ? 'Creating…' : 'Create'}
      </Button>
      {error ? (
        <p role="alert" className="w-full text-xs text-rose-600 dark:text-rose-400">
          {error}
          {errorAction ? <> {errorAction}</> : null}
        </p>
      ) : null}
    </form>
  );
}
