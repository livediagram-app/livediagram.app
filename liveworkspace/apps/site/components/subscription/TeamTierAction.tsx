'use client';

import { lazy, Suspense, useState } from 'react';
import type { MeResponse, OwnerScope } from '@liveworkspace/subscription';
import {
  initialTeam,
  usePrices,
  useRefreshSubscription,
  useUpgrade,
} from '@liveworkspace/subscription-ui';
import { Button } from '@liveworkspace/ui';

// Choose a Team's code, fetched as the pointer or focus reaches the card's button, so the modal opens at once.
const loadChooser = () => import('./PricingTeamDialog');
const PricingTeamDialog = lazy(loadChooser);
// The Explorer's New Team dialog, fetched only when Create a New Team is pressed.
const PricingNewTeam = lazy(() => import('./PricingNewTeam'));

/**
 * Pro for Teams on the pricing page, signed in (subscription.md "The pricing page"): one button, Get Pro for Teams,
 * that opens Choose a Team. There the person picks the team (or makes one, with the Explorer's own dialog, which
 * comes back chosen) and goes on to its checkout, its billing, or asking its admin.
 */
export function TeamTierAction({
  me,
  busy,
  error,
  leave,
}: {
  me: MeResponse | null;
  busy: OwnerScope | null;
  error: string | null;
  leave: (owner: OwnerScope, how: 'checkout' | 'portal') => void;
}) {
  const prices = usePrices();
  const upgrade = useUpgrade();
  const refresh = useRefreshSubscription();
  // Which modal stands: Choose a Team, or New Team in its place.
  const [open, setOpen] = useState<'choose' | 'create' | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const teams = me?.teams ?? [];
  const team = teams.find((candidate) => candidate.teamId === picked) ?? initialTeam(teams, null);

  return (
    <>
      <Button
        variant="secondary"
        size="md"
        className="min-h-11 w-full"
        disabled={!me || busy !== null}
        aria-haspopup="dialog"
        onPointerEnter={() => void loadChooser()}
        onFocus={() => void loadChooser()}
        onClick={() => setOpen('choose')}
      >
        Get Pro for Teams
      </Button>
      {open === 'choose' && me ? (
        <Suspense fallback={null}>
          <PricingTeamDialog
            me={me}
            prices={prices}
            team={team}
            onPick={setPicked}
            onCreate={() => setOpen('create')}
            busy={busy}
            error={error}
            onLeave={leave}
            onAskAdmin={(owner) => {
              setOpen(null);
              upgrade.openAskAdmin({ owner });
            }}
            onClose={() => setOpen(null)}
          />
        </Suspense>
      ) : null}
      {open === 'create' ? (
        <Suspense fallback={null}>
          <PricingNewTeam
            // Cancelled or made, back to Choose a Team: the team made is chosen there, ready for its checkout.
            onClose={() => setOpen('choose')}
            onMade={async (made) => {
              setPicked(made.id);
              await refresh();
            }}
          />
        </Suspense>
      ) : null}
    </>
  );
}
