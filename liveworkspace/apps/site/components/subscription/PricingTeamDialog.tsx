'use client';

// Choose a Team (liveworkspace/docs/specs/019-subscription/subscription.md "The pricing page"): what Pro for Teams'
// card opens, signed in. The person's teams, one choice each with what it would pay or where it stands, the one button
// the upgrade dialog would show for the team chosen, and Create a New Team. Loaded only when the card's button is
// pressed.

import { useId } from 'react';
import { TeamTile } from '@liveworkspace/account-menu/team-tile';
import { lucidePlus, lucideUsers } from '@liveworkspace/icons/lucide';
import {
  seatsFor,
  type MeResponse,
  type OwnerScope,
  type PriceList,
  type TeamSubscription,
} from '@liveworkspace/subscription';
import { ProBadge, teamTotal, upgradeAction } from '@liveworkspace/subscription-ui';
import {
  Button,
  CompactEmptyState,
  Dialog,
  DialogFooter,
  lucideGlyph,
  Spinner,
} from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { pricingTeamHeroArt } from './PricingTeamHeroArt';

const PlusIcon = lucideGlyph(lucidePlus, 16);
const TeamsIcon = lucideGlyph(lucideUsers, 18);

/** What a team's row says under its name: what it would pay on Free, or where it stands. */
export function teamChoiceLine(team: TeamSubscription, prices: PriceList | null): string {
  if (team.tier !== 'free') return 'Has Pro for Teams';
  const members = `${team.members} ${team.members === 1 ? 'member' : 'members'}`;
  if (team.role !== 'admin') return `${members}. Only an admin can subscribe`;
  return prices
    ? `${members}, so ${seatsFor(team.members)} seats, ${teamTotal(prices, team.members)} a month`
    : members;
}

export default function PricingTeamDialog({
  me,
  prices,
  team,
  onPick,
  onCreate,
  busy,
  error,
  onLeave,
  onAskAdmin,
  onClose,
}: {
  me: MeResponse;
  prices: PriceList | null;
  /** The team chosen: the first the person runs that is still on Free, until they pick another. */
  team: TeamSubscription | null;
  onPick: (teamId: string) => void;
  /** Create a New Team: the Explorer's New Team dialog in this one's place. */
  onCreate: () => void;
  /** The owner whose checkout or portal is on its way. */
  busy: OwnerScope | null;
  /** Why the last checkout or portal did not open. */
  error: string | null;
  onLeave: (owner: OwnerScope, how: 'checkout' | 'portal') => void;
  onAskAdmin: (owner: OwnerScope) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const lineId = useId();
  const { teams } = me;
  const action = upgradeAction(me, false, 'team', team);
  const leaving = busy !== null;
  // What the button does for the team chosen; null where nothing can be done (said in the line over the footer).
  const press =
    action.kind === 'checkout' || action.kind === 'portal'
      ? () => onLeave(action.owner, action.kind)
      : action.kind === 'ask_admin'
        ? () => onAskAdmin(action.owner)
        : null;
  // The line over the footer: why nothing can be pressed, else what the button does.
  const line =
    action.kind === 'none'
      ? `${action.reason}.`
      : action.kind === 'checkout'
        ? 'Monthly for the team’s seats, with no yearly commitment.'
        : action.kind === 'portal'
          ? 'Change seats, payment or cancel in Manage Billing.'
          : 'Only an admin can subscribe the team: ask them, and they see it in Settings.';

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md" closeOnEscape={!leaving}>
      <HeroDialogHeader
        art={pricingTeamHeroArt}
        titleId={titleId}
        title="Choose a Team"
        subtitle="Pro for Teams covers everything in one team’s library."
        onClose={onClose}
      />
      {teams.length === 0 ? (
        <div className="px-6 py-6" data-team-choices="none">
          <CompactEmptyState
            icon={<TeamsIcon />}
            title="No Teams Yet"
            description="A team shares one library. Create one here, then subscribe it."
          />
        </div>
      ) : (
        <fieldset
          className="m-0 flex min-h-0 flex-col gap-3 border-0 px-6 pt-5 pb-4"
          aria-describedby={lineId}
        >
          <legend className="float-left mb-3 p-0 text-[13px] font-semibold text-slate-800 dark:text-slate-100">
            Your Teams
          </legend>
          <ul
            data-team-choices={teams.length}
            className="clear-left m-0 flex max-h-[min(20rem,45dvh)] list-none flex-col gap-2 overflow-y-auto p-0.5"
          >
            {teams.map((candidate) => (
              <li key={candidate.teamId}>
                <TeamChoice
                  team={candidate}
                  line={teamChoiceLine(candidate, prices)}
                  chosen={candidate.teamId === team?.teamId}
                  disabled={leaving}
                  onPick={onPick}
                />
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      <div className="flex flex-col gap-3 px-6 pb-4">
        {error ? (
          <Callout tone="error" role="alert" size="md">
            {error}
          </Callout>
        ) : null}
        {teams.length > 0 ? (
          <p
            id={lineId}
            data-team-action={action.kind}
            className="m-0 min-h-[1lh] text-xs leading-normal text-slate-500 dark:text-slate-400"
          >
            {line}
          </p>
        ) : null}
      </div>
      <DialogFooter>
        {teams.length > 0 ? (
          <Button
            variant="ghost"
            className="mr-auto whitespace-nowrap"
            aria-label="Create a New Team"
            aria-haspopup="dialog"
            disabled={leaving}
            onClick={onCreate}
          >
            <PlusIcon />
            {/* A phone's sheet keeps each label on one line: the shorter name, and its close button stands for Cancel. */}
            <span className="sm:hidden">New Team</span>
            <span className="hidden sm:inline">Create a New Team</span>
          </Button>
        ) : null}
        <Button
          variant="ghost"
          className={teams.length > 0 ? 'max-sm:hidden' : undefined}
          disabled={leaving}
          onClick={onClose}
        >
          Cancel
        </Button>
        {teams.length === 0 ? (
          <Button aria-haspopup="dialog" onClick={onCreate}>
            <PlusIcon />
            Create a Team
          </Button>
        ) : (
          <Button
            className="whitespace-nowrap"
            disabled={!press || (leaving && busy !== team?.owner)}
            busy={!!team && busy === team.owner}
            aria-haspopup={action.kind === 'ask_admin' ? 'dialog' : undefined}
            onClick={press ?? undefined}
          >
            {team && busy === team.owner ? <Spinner /> : null}
            {action.label}
          </Button>
        )}
      </DialogFooter>
    </Dialog>
  );
}

/** One team as a choice: a radio the whole row selects, its tile, name, line, and its Pro badge once subscribed. */
function TeamChoice({
  team,
  line,
  chosen,
  disabled,
  onPick,
}: {
  team: TeamSubscription;
  line: string;
  chosen: boolean;
  disabled: boolean;
  onPick: (teamId: string) => void;
}) {
  const inputId = useId();
  return (
    <label
      htmlFor={inputId}
      data-team-choice={team.teamId}
      className={`flex min-h-14 items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors motion-reduce:transition-none ${
        disabled ? 'cursor-default opacity-70' : 'cursor-pointer'
      } has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700 ${
        chosen
          ? 'border-brand-600 bg-brand-50/70 dark:border-brand-400 dark:bg-brand-500/10'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'
      }`}
    >
      <input
        id={inputId}
        type="radio"
        name="pricing-team"
        value={team.teamId}
        checked={chosen}
        disabled={disabled}
        onChange={() => onPick(team.teamId)}
        className="peer size-4 shrink-0 cursor-pointer accent-brand-700 outline-none disabled:cursor-default dark:accent-brand-400"
      />
      <TeamTile name={team.name} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
          <bdi className="min-w-0 truncate">{team.name}</bdi>
          {team.tier === 'free' ? null : (
            <ProBadge form="solid" size="sm" label={`${team.name} Has Pro for Teams`} />
          )}
        </span>
        <span className="text-xs leading-normal text-slate-500 dark:text-slate-400">{line}</span>
      </span>
    </label>
  );
}
