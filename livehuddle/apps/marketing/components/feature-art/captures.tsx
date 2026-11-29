// The cards that show the Space (docs/specs/019-marketing/marketing-site.md "Card illustrations"): each a crop of a
// real capture of the 3D Space (../captures.ts, taken by scripts/space-captures/), so every room, piece and
// character is what the Space draws today. A few add one small mark the local capture cannot show (a camera, a
// shared screen, a knock, a teammate's selection, a Follow), in the editor's own pill look, never a drawn room or
// character.

import type { ReactNode } from 'react';
import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import type { CaptureName } from '../captures';
import { SpaceCapture } from '../SpaceCapture';
import { at } from './card-delay';

/** A capture filling the card's frame, with any mark over it. */
export function CaptureArt({ name, children }: { name: CaptureName; children?: ReactNode }) {
  return (
    <Frame>
      <SpaceCapture name={name} decorative className="absolute inset-0 size-full object-cover" />
      {children}
    </Frame>
  );
}

const MARK =
  'fa-a-pop absolute flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-800 shadow-md ring-1 ring-slate-900/10 dark:bg-slate-900/95 dark:text-slate-100 dark:ring-white/10';

/** One mark on a capture: a pill in the editor's look, its dot in the person's colour, at `place` in the frame. */
export function ShotMark({
  place,
  colour,
  delay = 0.4,
  children,
}: {
  place: string;
  colour?: string;
  delay?: number;
  children: ReactNode;
}) {
  return (
    <span className={`${MARK} ${place}`} style={at(delay)}>
      {colour ? (
        <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: colour }} />
      ) : null}
      {children}
    </span>
  );
}

// Spaces: walking in.
export const WalkInArt = () => <CaptureArt name="room" />;
export const Space3DArt = () => <CaptureArt name="model" />;
export const CharacterArt = () => <CaptureArt name="looks" />;
export const DaylightArt = () => <CaptureArt name="daylight" />;
export const WildlifeArt = () => <CaptureArt name="wildlife" />;
export const RiverArt = () => <CaptureArt name="river" />;
// Spaces: rooms to meet in.
export const ArriveArt = () => <CaptureArt name="arrive" />;
export const FurnitureArt = () => <CaptureArt name="furniture" />;
export const RoomBuilderArt = () => <CaptureArt name="room-builder" />;
export const ReceptionistArt = () => <CaptureArt name="host" />;
export const SocialArt = () => <CaptureArt name="social" />;
export const PortalArt = () => <CaptureArt name="portal" />;
// Spaces: saying hello.
export const EveryoneArt = () => <CaptureArt name="everyone" />;
export const StatusArt = () => <CaptureArt name="status" />;
export const BubbleArt = () => <CaptureArt name="bubble" />;
export const ReactArt = () => <CaptureArt name="react" />;
export const CameraArt = () => <CaptureArt name="dial" />;

// Meetings.
export const TalkNearArt = () => <CaptureArt name="talk" />;
export const PrivateRoomArt = () => (
  <CaptureArt name="private-room">
    <ShotMark place="bottom-2 left-2" colour="#047857">
      Meeting Room · private call
    </ShotMark>
  </CaptureArt>
);
export const CameraBubbleArt = () => (
  <CaptureArt name="talk">
    <ShotMark place="bottom-2 left-2" colour="#10b981">
      Sam&rsquo;s camera, to the two beside him
    </ShotMark>
  </CaptureArt>
);
export const ScreenShareArt = () => (
  <CaptureArt name="private-room">
    <ShotMark place="bottom-2 left-2" colour="#8b5cf6">
      Priya is sharing her screen
    </ShotMark>
  </CaptureArt>
);
export const StageArt = () => <CaptureArt name="stage" />;
export const KnockArt = () => (
  <CaptureArt name="private-room">
    <span
      className="fa-a-pop absolute right-2 bottom-2 rounded-lg bg-white/95 p-2 text-[11px] shadow-md ring-1 ring-slate-900/10 dark:bg-slate-900/95 dark:ring-white/10"
      style={at(0.4)}
    >
      <span className="block font-semibold text-slate-800 dark:text-slate-100">
        Maya is knocking
      </span>
      <span className="mt-1.5 flex gap-1.5">
        <span className="rounded-full bg-brand-700 px-2 py-0.5 font-semibold text-white">
          Let In
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
          Not Now
        </span>
      </span>
    </span>
  </CaptureArt>
);
export const DoNotDisturbArt = () => <CaptureArt name="dnd" />;
export const TeamPiecesArt = () => <CaptureArt name="team-pieces" />;

// Collaborate.
export const SelectedPieceArt = () => (
  <CaptureArt name="model">
    <ShotMark place="top-2 left-2" colour="#ef4444">
      Kit is moving the Sofa
    </ShotMark>
  </CaptureArt>
);
export const PieceUndoArt = () => (
  <CaptureArt name="model">
    <ShotMark place="top-2 left-2">Undo · Move Sofa</ShotMark>
  </CaptureArt>
);
export const FollowArt = () => (
  <CaptureArt name="room">
    <ShotMark place="top-2 right-2" colour="#10b981">
      Following Sam
    </ShotMark>
  </CaptureArt>
);
