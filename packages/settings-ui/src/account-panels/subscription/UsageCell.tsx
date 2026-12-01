'use client';

import { useId, useState } from 'react';
import type { MeResponse, SubscriptionSummary } from '@liveworkspace/subscription';
import { useSubscription } from '@liveworkspace/subscription-ui';
import { UsageList, usageScopeLine } from '@liveworkspace/subscription-ui/usage-list';
import { Select } from '@liveworkspace/ui';
import { SETTINGS_CARD_SLOT } from '../../SettingsGroup';
import { CellFallback, CellSkeleton } from './states';

/** The selector's value for the personal library: no team id is empty. */
const PERSONAL = '';

/**
 * Your Usage (subscription.md "Settings, Subscription"): the shared usage list (UsageList) over the person's own
 * subscription, each group in the Settings card's slot. In a team, Show Usage For picks whose: the personal library
 * (the first, and where it opens) or one of their teams, whose usage everyone in it may see.
 */
export function SubscriptionUsageCell() {
  const load = useSubscription();
  const [picked, setPicked] = useState(PERSONAL);
  if (load.status !== 'ready')
    return <CellFallback load={load} skeleton={<CellSkeleton rows={5} />} />;
  const { me } = load;
  // A team the person has since left reads as the personal library again.
  const team = me.teams.find((candidate) => candidate.teamId === picked) ?? null;
  const summary: SubscriptionSummary = team ?? me.personal;
  return (
    <UsageList
      summary={summary}
      sectionClassName={SETTINGS_CARD_SLOT}
      before={
        me.teams.length > 0 ? (
          <UsageFor me={me} value={team?.teamId ?? PERSONAL} onChange={setPicked} />
        ) : null
      }
    />
  );
}

function UsageFor({
  me,
  value,
  onChange,
}: {
  me: MeResponse;
  value: string;
  onChange: (teamId: string) => void;
}) {
  const fieldId = useId();
  const lineId = useId();
  const team = me.teams.find((candidate) => candidate.teamId === value) ?? null;
  return (
    <div
      data-usage-for={team ? team.teamId : 'personal'}
      className={`flex flex-col gap-1.5 px-4 py-3 ${SETTINGS_CARD_SLOT}`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <label
          htmlFor={fieldId}
          className="shrink-0 text-[13px] font-medium text-slate-700 dark:text-slate-200"
        >
          Show Usage For
        </label>
        <Select
          id={fieldId}
          value={value}
          aria-describedby={lineId}
          onChange={(event) => onChange(event.target.value)}
          className="min-w-0 flex-[1_1_12rem] sm:max-w-72"
        >
          <option value={PERSONAL}>Personal Library</option>
          {me.teams.map((candidate) => (
            <option key={candidate.teamId} value={candidate.teamId}>
              {candidate.name}
            </option>
          ))}
        </Select>
      </div>
      <p
        id={lineId}
        aria-live="polite"
        className="m-0 text-xs leading-normal text-slate-500 dark:text-slate-400"
      >
        {usageScopeLine(team, team ? `${team.name}’s` : undefined)}
      </p>
    </div>
  );
}
