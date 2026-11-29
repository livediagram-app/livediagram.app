// The real captures of the 3D Space (docs/specs/019-marketing/marketing-site.md "Real captures"): every picture of
// the Space on the site, each in public/captures/ once per appearance (<name>-light.webp, <name>-dark.webp, and
// <name>-light-<width>.webp, <name>-dark-<width>.webp for each smaller copy it has). Taken and cut by scripts/space-captures/,
// whose crops.mjs names the same captures at the same sizes; captures.test.ts holds the files to this list.

export type Capture = {
  width: number;
  height: number;
  // What the capture shows, for its alt text where it stands on its own (a card's art is aria-hidden).
  alt: string;
  // The widths of its smaller copies, offered through `srcset` with the full one, so a phone or a 1x screen
  // fetches no more than it draws.
  copies?: readonly number[];
};

// A card's crop: the card frame's proportion (about 304 by 96), at twice its size.
const CARD = { width: 640, height: 200 } as const;
// A beat's window: the whole screen, at the size the beat draws it on a wide screen and a half again.
const SCREEN = { width: 1200, height: 750 } as const;

export const CAPTURES = {
  hero: {
    width: 1600,
    height: 1000,
    copies: [800, 1200],
    alt: 'The Team Pod in livehuddle, in 3D: four of the team round the meeting table, Sam with a coffee asking "Morning all! Stand-up?", Kit focusing at a desk, Maya on the sofa and Theo waving on his way in, with the Receptionist by the Avatar Pad.',
  },
  space: {
    ...SCREEN,
    alt: 'Five teammates in the Team Pod, each in their own outfit, hair and build, cheering, waving, dancing, giving a thumbs up and clapping.',
  },
  hall: {
    ...SCREEN,
    alt: 'The Friday all-hands in the All-Hands Hall: Ana waving from the stage, the team in the front rows facing her, Noor with her hand up.',
  },
  office: {
    ...SCREEN,
    alt: 'The Virtual Office: two of the team at their desks, Ana on Do Not Disturb, and Priya calling "Demo in five, come on in" from the glass Meeting Room.',
  },
  room: { ...CARD, alt: 'The whole Team Pod with the team in it.' },
  model: { ...CARD, alt: 'The Team Pod standing as a 3D model in Edit mode.' },
  looks: { ...CARD, alt: 'Five characters side by side, each in their own look.' },
  react: { ...CARD, alt: 'The team cheering, waving and dancing.' },
  arrive: { ...CARD, alt: 'A newcomer on the Avatar Pad, the Receptionist beside them.' },
  furniture: { ...CARD, alt: 'Desks, a sofa on its rug and a floor lamp in the Team Pod.' },
  'room-builder': {
    ...CARD,
    alt: 'The Rooms flyout: Room, Room Builder, Corridor, Door and Window.',
  },
  host: { ...CARD, alt: 'The Receptionist by the Avatar Pad.' },
  portal: {
    ...CARD,
    alt: 'The Travel flyout: Portal, Avatar Pad, Directory, Signpost, Elevator and Stairs.',
  },
  status: { ...CARD, alt: 'Kit at a desk, Focusing in his name chip.' },
  talk: { ...CARD, alt: 'The team round the meeting table, Sam asking "Morning all! Stand-up?".' },
  dial: { ...CARD, alt: 'The view dial: zoom and turn the Space.' },
  stage: { ...CARD, alt: 'Ana on the stage of the All-Hands Hall.' },
  everyone: { ...CARD, alt: 'The Virtual Office with the team in it.' },
  bubble: { ...CARD, alt: 'Priya calling "Demo in five, come on in" in a speech bubble.' },
  'private-room': {
    ...CARD,
    alt: 'The glass Meeting Room with the team round its table and Priya calling "Demo in five, come on in".',
  },
  dnd: { ...CARD, alt: 'Ana at her desk on Do Not Disturb.' },
  daylight: { ...CARD, alt: 'Riverside Town in daylight: lampposts, festoon lights and benches.' },
  wildlife: { ...CARD, alt: 'A Fish Tank in the Team Pod, its fish swimming about.' },
  river: { ...CARD, alt: 'The river, its bridges and the road through Riverside Town.' },
  'team-pieces': {
    ...CARD,
    alt: 'The Meet flyout: the Whiteboard, the Plan Board and the Focus Light.',
  },
  social: { ...CARD, alt: 'The Play flyout: the games and the social pieces.' },
} satisfies Record<string, Capture>;

export type CaptureName = keyof typeof CAPTURES;

export const CAPTURE_NAMES = Object.keys(CAPTURES) as CaptureName[];

/** Where a capture's file is served from, in an appearance, at its full size or one of its smaller copies. */
export function captureSrc(name: CaptureName, theme: 'light' | 'dark', copy?: number) {
  return `/captures/${name}-${theme}${copy ? `-${copy}` : ''}.webp`;
}
