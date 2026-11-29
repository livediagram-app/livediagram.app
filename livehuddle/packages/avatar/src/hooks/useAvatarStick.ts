// The touch walk stick's slice of the walk (docs/specs/008-canvas/avatar-mode.md "Walking", blueprints/walk-stick.md):
// while the mode is on, listens to the page's stick channel (walk-stick.ts) and writes its push, turned through the
// camera onto the plan, into the hold the walk loop reads every frame. No React state: a push renders nothing.

import { useEffect, type RefObject } from 'react';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { avatarBindings } from '../bindings';
import { planVector } from '../arrow-turn';
import { walkInputBlocked } from '../walk-guard';
import { listenToStick, STICK_DEAD_ZONE, type StickEvent } from '../walk-stick';
import type { AvatarHeldKeys } from './useAvatarKeys';

// The hold without the stick's push, the arrows and Shift kept; the same hold when it has none.
function withoutStick(held: AvatarHeldKeys): AvatarHeldKeys {
  if (!held.stick) return held;
  const { stick: _stick, ...rest } = held;
  return rest;
}

export function useAvatarStick({
  active,
  heldRef,
  onSteer,
  wakeRef,
}: {
  active: boolean;
  // Mutated in place (not state): the walk loop reads it every frame.
  heldRef: RefObject<AvatarHeldKeys>;
  // The first push of a press: drop a click-walk and stand up (chair.md "Any movement stands you up").
  onSteer: () => void;
  // Wakes the walk loop after a push sets it something to do.
  wakeRef: RefObject<() => void>;
}) {
  const liveRef = useLatest({ onSteer });

  useEffect(() => {
    if (!active) return;
    // This press has steered (its first push stood you up), and whether something cut its steering off (a sit, a
    // shove, a reaction, a jump to a spot reset the hold): then it rests until the thumb lifts.
    let steering = false;
    let spent = false;
    // Whether the hold carries a push this hook wrote, so a reset of the hold is told from a push in the dead zone.
    let wrote = false;
    const drop = () => {
      heldRef.current = withoutStick(heldRef.current);
      wrote = false;
    };
    const onStick = (event: StickEvent) => {
      if (event.kind === 'press') {
        steering = false;
        spent = false;
        return;
      }
      if (event.kind === 'release') {
        steering = false;
        spent = false;
        drop();
        return;
      }
      if (spent) return;
      // Something reset the hold under the press: the stick rests until it is let go (blueprints/walk-stick.md).
      if (wrote && !heldRef.current.stick) {
        spent = true;
        wrote = false;
        return;
      }
      const { push } = event;
      // A reader, a start or a dialog in front of the canvas holds the walk (walk-guard), and a push in the dead zone
      // walks nowhere: either stops the character, the stick still held.
      if (walkInputBlocked() || Math.hypot(push.x, push.y) < STICK_DEAD_ZONE) {
        drop();
        return;
      }
      if (!steering) {
        steering = true;
        liveRef.current.onSteer();
        // That the stick steered, never which way or how far (avatar-mode.md "Telemetry").
        avatarBindings.track('Canvas', 'Used', 'WalkStick');
      }
      heldRef.current = { ...heldRef.current, stick: planVector(push) };
      wrote = true;
      wakeRef.current();
    };
    const stop = listenToStick(onStick);
    return () => {
      stop();
      drop();
    };
  }, [active, heldRef, liveRef, wakeRef]);
}
