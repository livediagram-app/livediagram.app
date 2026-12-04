'use client';

// The Focus Light's live face (docs/specs/009-elements/team-pieces.md "Focus Light"): its dome glows red or green with
// a soft halo on the desk round it, by the status of whoever presence says sits at its desk, and stays frosted grey
// while nobody does or they are away. Laid over the light's art, which an export draws off. Re-renders only when its
// own entry in the lights' store changes (lib/office/focus-lights.ts), never on a step.
import {
  FOCUS_LIGHT_DOME,
  FOCUS_LIGHT_DOME_PATH,
  FOCUS_LIGHT_TONES,
  OFFICE_ART,
  type ShapeElement,
} from '@livehuddle/document';
import { avatarStatusLabel } from '@livehuddle/avatar/status';
import { useDeskLight, type DeskLight, type FocusLightColour } from '@/lib/office/focus-lights';
import { Overlay } from './SocialFaces';

const WORD: Record<FocusLightColour, string> = { red: 'Red', green: 'Green', off: 'Off' };

/** What a Focus Light says, for its tooltip and a screen reader: "Focus Light: Red, Priya is Focusing". */
export function focusLightWords(state: DeskLight | undefined): string {
  if (!state || !state.desk) return 'Focus Light: Off, No Desk';
  if (!state.who) return 'Focus Light: Off, nobody at this desk';
  const who = state.self ? `${state.who} (you)` : state.who;
  const status = state.status ? ` is ${avatarStatusLabel(state.status)}` : '';
  return `Focus Light: ${WORD[state.light]}, ${who}${status}`;
}

/** The light's colour, or null while it is off. */
export function focusLightTone(light: FocusLightColour): string | null {
  return light === 'off' ? null : FOCUS_LIGHT_TONES[light];
}

export function FocusLightFace({ element }: { element: ShapeElement }) {
  const state = useDeskLight(element.id);
  const light = state?.light ?? 'off';
  const tone = focusLightTone(light);
  const art = OFFICE_ART['focus-light'].front;
  const d = FOCUS_LIGHT_DOME;
  const words = focusLightWords(state);
  return (
    <Overlay element={element}>
      <svg
        viewBox={`0 0 ${art.width} ${art.height}`}
        className="absolute inset-0 h-full w-full overflow-visible"
        role="img"
        aria-label={words}
        data-focus-light={light}
      >
        <title>{words}</title>
        <g
          className="transition-opacity duration-200 motion-reduce:transition-none"
          style={{ opacity: tone ? 1 : 0 }}
        >
          {/* The halo on the desk round the dome, then the lit dome over the frosted one. */}
          <ellipse
            cx={d.cx}
            cy={d.cy + 2}
            rx={d.rx * 1.9}
            ry={d.ry * 1.6}
            fill={tone ?? 'none'}
            opacity={0.22}
          />
          <path d={FOCUS_LIGHT_DOME_PATH} fill={tone ?? 'none'} />
          <ellipse
            cx={d.cx - 2.6}
            cy={d.top + 4.6}
            rx={1.8}
            ry={2.6}
            fill="#ffffff"
            opacity={0.55}
          />
        </g>
      </svg>
    </Overlay>
  );
}
