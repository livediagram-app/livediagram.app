// A character in the hero office (docs/specs/019-marketing/marketing-site.md "Hero"), drawn in the 3D view's look:
// round, lit from the left and shaded on the right (the scene's `hh-round` gradient laid over the body and head), in
// three-quarter view toward its right, so turning it round (the scene mirrors it) says which way it walks. Feet on
// (0, 0), FIGURE_UNITS tall standing; the scene scales it to the room. Its legs and arms are the groups the scene's CSS
// swings while it walks.

import { SEAT_DROP, type Hair, type Look, type Pose } from './scene';

const SHOE = '#1f2937';
const INK = '#1f2937';

function hairOf(hair: Hair, colour: string) {
  switch (hair) {
    case 'short':
      return (
        <path
          fill={colour}
          d="M-11 -74C-12 -86-2-89 5-87.5C11-86 12.5-80 11-75C9-79 6-80.5 2-81C-3-81-6-79-7.5-76L-8.5-71C-10-72-11-73-11-74Z"
        />
      );
    case 'crop':
      return (
        <path
          fill={colour}
          d="M-10.8 -75C-11-85-3-87.5 3-86.8C9-86 11.5-81 10.8-77C7-80 2-81.5-3-80.5C-6-79.5-8-77-8.6-73Z"
        />
      );
    case 'bob':
      return (
        <path
          fill={colour}
          d="M-12.5 -65C-14.5-80-8-88.5 1-88C9.5-87.5 13.5-81 12.5-72L11.5-67C10.5-74 9-79 4-80.5C-1-81-5-78-6.5-73L-7-65Z"
        />
      );
    case 'long':
      return (
        <path
          fill={colour}
          d="M-12.5 -55C-15-72-12.5-87 0-88C9-88.5 13.5-81 12.5-72L11.5-66C10.5-74 8.5-79 4-80.5C-1-81-5-78-6.5-72L-6-55Z"
        />
      );
    case 'bun':
      return (
        <g fill={colour}>
          <circle cx={-5} cy={-87} r={5.5} />
          <path d="M-11 -73C-12-85-3-88.5 3-87.5C10-86.5 12.5-81 11-76C8-79.5 3-81-2-80.5C-6-80-8.5-77-9-71Z" />
        </g>
      );
    case 'curly':
      return (
        <g fill={colour}>
          {[
            [-9, -78],
            [-6, -84],
            [0, -86.5],
            [6, -85],
            [10, -80],
            [-10.5, -72],
          ].map(([cx, cy]) => (
            <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={5} />
          ))}
        </g>
      );
  }
}

/** The head, neck and hair, facing three-quarters to the right; from behind, all hair. */
function Head({ look, back }: { look: Look; back?: boolean }) {
  return (
    <g>
      <rect x={-3.2} y={-67} width={6.4} height={6} rx={1.5} fill={look.skin} />
      <circle cx={0} cy={-75} r={10.5} fill={look.skin} />
      {back ? (
        <circle cx={0} cy={-76} r={11} fill={look.hairColour} />
      ) : (
        <>
          <ellipse cx={-8.6} cy={-74} rx={2.1} ry={3} fill={look.skin} />
          <circle cx={2.6} cy={-75} r={1.35} fill={INK} />
          <circle cx={7.4} cy={-75} r={1.35} fill={INK} />
          <path
            d="M3 -70.2q2.3 1.7 4.6 0"
            fill="none"
            stroke="#7c2d12"
            strokeWidth={1.1}
            strokeLinecap="round"
          />
        </>
      )}
      {hairOf(look.hair, look.hairColour)}
      <circle cx={0} cy={-75} r={10.5} fill="url(#hh-round)" />
    </g>
  );
}

/** The torso and arms, the arms the groups a walk swings. */
function Body({ look }: { look: Look }) {
  return (
    <g>
      <g className="hh-arm hh-arm-l">
        <rect x={-16.5} y={-61} width={6.5} height={25} rx={3.2} fill={look.shirt} />
        <rect x={-16.5} y={-61} width={6.5} height={25} rx={3.2} fill="#0f172a" opacity={0.18} />
        <circle cx={-13.2} cy={-35} r={3.3} fill={look.skin} />
      </g>
      <rect x={-12} y={-63} width={24} height={30} rx={8} fill={look.shirt} />
      <path d="M-4 -63L0 -58.5L4 -63Z" fill={look.skin} />
      <rect x={-12} y={-63} width={24} height={30} rx={8} fill="url(#hh-round)" />
      <g className="hh-arm hh-arm-r">
        <rect x={10} y={-61} width={6.5} height={25} rx={3.2} fill={look.shirt} />
        <rect x={10} y={-61} width={6.5} height={25} rx={3.2} fill="#0f172a" opacity={0.28} />
        <circle cx={13.2} cy={-35} r={3.3} fill={look.skin} />
      </g>
    </g>
  );
}

/** The whole figure in its pose: standing (and walking), sitting facing you, or seated with its back to you. */
export function Figure({ look, pose }: { look: Look; pose: Pose }) {
  if (pose === 'stand') {
    return (
      <g>
        <ellipse cx={0} cy={0} rx={14} ry={4} fill="#0f172a" opacity={0.2} />
        <g className="hh-leg hh-leg-l">
          <rect x={-8} y={-37} width={7} height={33} rx={3.2} fill={look.trousers} />
          <ellipse cx={-4.2} cy={-3} rx={4.8} ry={2.8} fill={SHOE} />
        </g>
        <g className="hh-leg hh-leg-r">
          <rect x={1} y={-37} width={7} height={33} rx={3.2} fill={look.trousers} />
          <ellipse cx={4.6} cy={-3} rx={4.8} ry={2.8} fill={SHOE} />
        </g>
        <Body look={look} />
        <Head look={look} />
      </g>
    );
  }
  const seated = (
    <g transform={`translate(0 ${SEAT_DROP})`}>
      <Body look={look} />
      <Head look={look} back={pose === 'desk'} />
    </g>
  );
  if (pose === 'desk') return seated;
  return (
    <g>
      <ellipse cx={0} cy={0} rx={13} ry={3.5} fill="#0f172a" opacity={0.18} />
      {/* Knees toward you, shins down to the floor. */}
      <rect x={-8.5} y={-17} width={7} height={15} rx={3.2} fill={look.trousers} />
      <rect x={1.5} y={-17} width={7} height={15} rx={3.2} fill={look.trousers} />
      <ellipse cx={-5} cy={-2.6} rx={4.6} ry={2.6} fill={SHOE} />
      <ellipse cx={5} cy={-2.6} rx={4.6} ry={2.6} fill={SHOE} />
      {seated}
      <rect x={-9.5} y={-27} width={8.5} height={12} rx={4} fill={look.trousers} />
      <rect x={1} y={-27} width={8.5} height={12} rx={4} fill={look.trousers} />
    </g>
  );
}
