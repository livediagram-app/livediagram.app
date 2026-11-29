// Two more Spaces in use, for the landing beats (docs/specs/019-marketing/marketing-site.md "Feature scenes"): the
// Virtual Office, where the team at their desks walks over to the meeting room, and the All-Hands Hall, where the
// room sits facing the stage. Pure data in each template's own canvas coordinates (buildTemplate(kind, 0, 0)), as
// hero-space-cast.ts holds the Team Pod's; every seat is the template's own (@livehuddle/avatar seatPoints).

import type { SpaceSceneSpec } from './hero-space-cast';

// The Virtual Office's top row: the Desks room (x -474..486, its door at x -42..54) and the Meeting Room
// (x 476..1036, its door at x 696..816), both y -576..-98, and the corridor under them.
// The Desks room's front row of desks seats face the room (y -416), its back row's face the wall (y -257); the
// meeting table (x 640..872, y -459..-291) seats two each side and one at each end.
const CORRIDOR_Y = -40;

export const OFFICE: SpaceSceneSpec = {
  id: 'virtual-office',
  template: 'virtual-office',
  stage: { x: -480, y: -590, width: 1530, height: 680 },
  cast: [
    // Focusing at his desk, headphones on, for the whole scene.
    {
      name: 'Leo',
      colour: '#f59e0b',
      config: { gender: 'male', clothing: 'flannel', hair: 'curly', size: 'regular' },
      from: { x: -393.75, y: -416.39 },
      start: 0,
      path: [],
      rest: 'down',
      sits: true,
      headphones: true,
    },
    {
      name: 'Ana',
      colour: '#8b5cf6',
      config: { gender: 'female', clothing: 'suit', hair: 'long', size: 'regular' },
      from: { x: -273.75, y: -416.39 },
      start: 0,
      path: [],
      rest: 'down',
      sits: true,
    },
    // Waiting at the end of the meeting table.
    {
      name: 'Priya',
      colour: '#ec4899',
      config: { gender: 'female', clothing: 'jumper', hair: 'bob', size: 'regular' },
      from: { x: 851.25, y: -386.78 },
      start: 0,
      path: [],
      rest: 'left',
      sits: true,
    },
    // Up from between the desks, out of the Desks room's door, along the corridor and into the Meeting Room.
    {
      name: 'Maya',
      colour: '#10b981',
      config: { gender: 'female', clothing: 'tee', hair: 'ponytail', size: 'regular' },
      from: { x: 30, y: -215 },
      start: 0.4,
      path: [
        { x: 30, y: CORRIDOR_Y },
        { x: 726.25, y: CORRIDOR_Y },
        { x: 726.25, y: -342.78 },
      ],
      rest: 'up',
      sits: true,
    },
    {
      name: 'Sam',
      colour: '#0ea5e9',
      config: { gender: 'male', clothing: 'hoodie', hair: 'short', size: 'regular' },
      from: { x: -150, y: -215 },
      start: 1.2,
      path: [
        { x: -10, y: -215 },
        { x: -10, y: CORRIDOR_Y },
        { x: 786.25, y: CORRIDOR_Y },
        { x: 786.25, y: -342.78 },
      ],
      rest: 'up',
      sits: true,
    },
  ],
  speech: [
    // Ana answers from her desk while the others walk the corridor (longer since the rooms opened out); Maya and Sam
    // speak once they are in.
    { who: 'Priya', text: 'Demo time? 👋', at: 2.0 },
    { who: 'Ana', text: 'Joining from here 👀', at: 4.8 },
    { who: 'Maya', text: 'On my way!', at: 7.6 },
    { who: 'Sam', text: 'Saved you a seat', at: 10.4 },
  ],
};

// The All-Hands Hall's front: the stage (x -200..200, y -760..-600) under its screen, and the front row of
// chairs facing it either side of the aisle (x -171..109), the room's door far below the window's edge.
export const HALL: SpaceSceneSpec = {
  id: 'all-hands-hall',
  template: 'all-hands-hall',
  stage: { x: -700, y: -885, width: 1400, height: 625 },
  cast: [
    // On the stage, facing the room.
    {
      name: 'Ana',
      colour: '#8b5cf6',
      config: { gender: 'female', clothing: 'suit', hair: 'long', size: 'regular' },
      from: { x: -30, y: -650 },
      start: 0,
      path: [],
      rest: 'down',
      reaction: { kind: 'wave', at: 2.0 },
    },
    // The front row, seated with their backs to us.
    ...(
      [
        [
          'Maya',
          '#10b981',
          { gender: 'female', clothing: 'tee', hair: 'ponytail' },
          -379.07,
          -401.62,
        ],
        ['Jo', '#ef4444', { gender: 'male', clothing: 'stripes', hair: 'spiky' }, -294.07, -401.62],
        [
          'Priya',
          '#ec4899',
          { gender: 'female', clothing: 'jumper', hair: 'bob' },
          147.21,
          -401.62,
        ],
        ['Sam', '#0ea5e9', { gender: 'male', clothing: 'hoodie', hair: 'short' }, 317.21, -401.62],
        ['Kit', '#14b8a6', { gender: 'female', clothing: 'dress', hair: 'afro' }, -464.07, -401.62],
        ['Raj', '#6366f1', { gender: 'male', clothing: 'polo', hair: 'buzz' }, 232.21, -401.62],
      ] as const
    ).map(([name, colour, config, x, y]) => ({
      name,
      colour,
      config: { ...config, size: 'regular' as const },
      from: { x, y },
      start: 0,
      path: [],
      rest: 'up' as const,
      sits: true,
    })),
    // In late, up the aisle to a free seat on the front row.
    {
      name: 'Leo',
      colour: '#f59e0b',
      config: { gender: 'male', clothing: 'flannel', hair: 'curly', size: 'regular' },
      from: { x: -31, y: -215 },
      start: 3.0,
      path: [
        { x: -31, y: -401.62 },
        { x: -209.07, y: -401.62 },
      ],
      rest: 'up',
      sits: true,
    },
  ],
  speech: [
    { who: 'Ana', text: 'Welcome, everyone! 👋', at: 2.0 },
    { who: 'Ana', text: 'Three big wins this quarter', at: 5.2 },
    { who: 'Leo', text: 'Sorry, I’m late!', at: 8.4 },
    { who: 'Priya', text: 'Congrats, team! 🎉', at: 11.2 },
  ],
};
