'use client';

// Who's inside, on the Room Sign (docs/specs/009-elements/screen-and-room-sign.md "Who's inside, on the door"): up to
// three faces, each the person's initials on a disc of their colour, at the end of the plaque's name line, a fourth
// person and more as +N; a hover card naming everyone; and, while your character walks up to the sign, a name tag
// hanging under the plaque. Drawn from the sign's own snapshot (meeting-live.ts), so it re-renders only with it.
import { initialsOf } from '@liveworkspace/model-core/names';
import { ROOM_SIGN_ART } from '@livehuddle/document';
import { HoverCard } from '@livehuddle/ui';
import type { SignPerson } from '@/lib/office/meeting-live';

const A = ROOM_SIGN_ART;

/** The most faces on the plaque; past it the last disc reads +N. */
export const SIGN_FACES_MAX = 3;
/** The most names the hover card lists before "and N more". */
export const SIGN_NAMES_MAX = 8;
/** The most names the walk-up tag lists. */
export const SIGN_TAG_MAX = 3;

// The faces' geometry on the plaque's 136 × 72 design box: discs of FACE, each STEP along, the last one's right edge at
// RIGHT, centred on the name line.
const FACE = 15;
const STEP = 11;
const RIGHT = 126;
const CY = A.name.y - A.name.size / 2 + 1;

/** How wide the faces run for `count` people, in design px (0 with nobody). */
export function signFacesWidth(count: number): number {
  const discs = Math.min(count, SIGN_FACES_MAX) + (count > SIGN_FACES_MAX ? 1 : 0);
  return discs === 0 ? 0 : FACE + (discs - 1) * STEP;
}

/** A person's name as the sign lists it: yours with "(you)". */
const listed = (p: SignPerson) => (p.self ? `${p.name} (you)` : p.name);

/** "Sam (you), Priya, Jo", at most `max` names and then "and 3 more". */
export function signNames(people: readonly SignPerson[], max: number): string {
  const shown = people.slice(0, max).map(listed);
  const rest = people.length - shown.length;
  if (rest > 0) return `${shown.join(', ')} and ${rest} more`;
  if (shown.length <= 1) return shown.join('');
  return `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`;
}

export function RoomSignFaces({ people }: { people: readonly SignPerson[] }) {
  if (people.length === 0) return null;
  const width = signFacesWidth(people.length);
  const faces = people.slice(0, SIGN_FACES_MAX);
  const more = people.length - faces.length;
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const t = A.tones;
  const disc = (i: number) => ({
    left: pct(i * STEP, width),
    width: pct(FACE, width),
    height: '100%',
    boxShadow: `0 0 0 1px ${t.plate}, 0 1px 1px rgb(0 0 0 / 0.25)`,
    fontSize: `${(6.5 / A.plaque.w) * 100}cqw`,
  });
  return (
    <HoverCard
      title="Who's Inside"
      description={signNames(people, SIGN_NAMES_MAX)}
      className="pointer-events-auto absolute"
      style={{
        left: pct(RIGHT - width, A.plaque.w),
        top: pct(CY - FACE / 2, A.plaque.h),
        width: pct(width, A.plaque.w),
        height: pct(FACE, A.plaque.h),
      }}
    >
      <span data-room-sign-faces={people.length} className="relative block h-full w-full">
        {faces.map((p, i) => (
          <span
            key={p.id}
            aria-hidden
            className="absolute top-0 flex items-center justify-center rounded-full font-semibold leading-none text-white"
            style={{ ...disc(i), background: p.color, zIndex: SIGN_FACES_MAX - i }}
          >
            {initialsOf(p.name)}
          </span>
        ))}
        {more > 0 ? (
          <span
            aria-hidden
            data-room-sign-more={more}
            className="absolute top-0 flex items-center justify-center rounded-full font-semibold leading-none"
            style={{ ...disc(faces.length), background: t.frame, color: t.plate }}
          >
            +{more}
          </span>
        ) : null}
      </span>
    </HoverCard>
  );
}

/** The faces' right-hand reach into the name line, in design px, so the name is cut short before them. */
export function signNameRight(count: number): number {
  return count === 0 ? 14 : A.plaque.w - RIGHT + signFacesWidth(count) + 4;
}

/** The name tag under the plaque while you walk up to it: "Priya, Jo and 2 more". */
export function RoomSignTag({ people }: { people: readonly SignPerson[] }) {
  if (people.length === 0) return null;
  return (
    <span
      data-room-sign-tag=""
      role="status"
      className="pointer-events-none absolute left-1/2 top-full mt-1 max-w-[220px] -translate-x-1/2 truncate whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium leading-tight shadow-sm motion-safe:animate-fade-in"
      style={{ background: A.tones.frame, color: A.tones.plate }}
    >
      <span className="text-optical-line max-w-full truncate align-top">
        {signNames(people, SIGN_TAG_MAX)}
      </span>
    </span>
  );
}
