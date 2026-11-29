// The capture scenes: a template, who is in it and where, and how the camera frames it.
const look = (gender, clothing, hair, hairColour, build = 'regular') => ({
  gender,
  clothing,
  hair,
  size: 'regular',
  hairColour,
  build,
});
export const CAST = {
  Ana: { colour: '#ec4899', config: look('female', 'hoodie', 'bun', 'auburn') },
  Leo: { colour: '#0ea5e9', config: look('male', 'jumper', 'short', 'dark-brown') },
  Priya: { colour: '#8b5cf6', config: look('female', 'dress', 'long', 'black', 'slim') },
  Maya: { colour: '#f59e0b', config: look('female', 'flannel', 'curly', 'ginger') },
  Sam: { colour: '#10b981', config: look('male', 'polo', 'afro', 'black', 'broad') },
  Kit: { colour: '#ef4444', config: look('male', 'varsity', 'spiky', 'blonde', 'slim') },
  Noor: { colour: '#14b8a6', config: look('female', 'suit', 'bob', 'dark-brown') },
  Theo: { colour: '#6366f1', config: look('male', 'tee', 'curly', 'brown') },
};
const at = (name, x, y, extra = {}) => ({ name, ...CAST[name], x, y, ...extra });
// Sat on a piece, the feet on the seat's own point (fx, fy as fractions of the piece's box): the receiver keeps the
// seat nearest the feet.
const seated = (name, piece, fx, fy, extra = {}) =>
  at(name, piece.x + piece.width * fx, piece.y + piece.height * fy, {
    ...extra,
    extra: { seatedOn: piece.id, ...(extra.extra ?? {}) },
  });

async function editMode(p, flyout) {
  await p
    .getByRole('button', { name: "I'll Explore" })
    .click()
    .catch(() => {});
  await p.getByRole('button', { name: 'Edit', exact: true }).click();
  await p.waitForTimeout(1500);
  if (flyout) {
    await p.getByRole('button', { name: flyout, exact: true }).click();
    await p.waitForTimeout(1200);
  }
}

export const SCENES = {
  hero: {
    template: 'team-pod',
    people: ({ byShape }) => {
      const table = byShape('meeting-table');
      const sofa = byShape('sofa');
      const desk = byShape('desk', 1);
      return [
        seated('Ana', table, 0.3, 0, { facing: 'down' }),
        seated('Leo', table, 0.7, 0, { facing: 'down' }),
        seated('Priya', table, 0.7, 1, { facing: 'up' }),
        seated('Noor', table, 0.3, 1, { facing: 'up' }),
        at('Sam', table.x + table.width + 40, table.y + table.height * 0.6, {
          facing: 'left',
          extra: { holding: 'coffee' },
          say: 'Morning all! Stand-up?',
        }),
        seated('Kit', desk, 0.5, 1, { facing: 'up', extra: { status: 'focus' } }),
        seated('Maya', sofa, 0.5, 0.5, { facing: 'down' }),
        at('Theo', -400, 0, {
          facing: 'right',
          extra: { reaction: { kind: 'wave', elapsedMs: 400 } },
          say: 'Coffee first',
        }),
      ];
    },
    self: () => ({ x: -250, y: 150, facing: 'up' }),
    zoomOut: 3,
  },
  // The Friday all-hands: Ana on the stage, the team in the front rows, one hand up.
  hall: {
    template: 'all-hands-hall',
    people: ({ els }) => {
      const chair = (x, y) =>
        els.find((e) => e.shape === 'chair' && Math.round(e.x) === x && Math.round(e.y) === y);
      const sit = (name, x, y, extra) =>
        seated(name, chair(x, y), 0.5, 0.5, { facing: 'up', ...extra });
      return [
        at('Ana', 10, -650, {
          facing: 'down',
          extra: { reaction: { kind: 'wave', elapsedMs: 300 } },
        }),
        sit('Leo', -417, -434),
        sit('Priya', -332, -434),
        sit('Noor', -247, -434, { extra: { handUp: true } }),
        sit('Sam', 109, -434),
        sit('Maya', 194, -434),
        sit('Kit', 279, -434),
        sit('Theo', 364, -434),
      ];
    },
    self: () => [
      { x: 0, y: -200 },
      { x: 0, y: -330, facing: 'up' },
    ],
    zoomOut: 2,
  },
  // Our Office: two heads down at their desks, a demo in the Meeting Room, two on their way to it.
  office: {
    template: 'virtual-office',
    people: ({ els, byShape }) => {
      const desks = els.filter((e) => e.shape === 'desk');
      const table = byShape('meeting-table');
      return [
        seated('Leo', desks[1], 0.5, 1, { facing: 'up', extra: { status: 'focus' } }),
        seated('Kit', desks[3], 0.5, 1, { facing: 'up' }),
        seated('Ana', desks[5], 0.5, 1, { facing: 'up', extra: { status: 'dnd' } }),
        seated('Noor', table, 0.3, 0, { facing: 'down' }),
        seated('Theo', table, 0.7, 1, { facing: 'up' }),
        seated('Sam', table, 1, 0.5, { facing: 'left' }),
        at('Priya', table.x - 30, table.y + 120, {
          facing: 'right',
          say: 'Demo in five, come on in',
        }),
        at('Maya', 420, -250, {
          facing: 'right',
          extra: { walking: true, stepFrame: 1, holding: 'coffee' },
        }),
      ];
    },
    self: () => [
      { x: 6, y: 40 },
      { x: 6, y: -150 },
      { x: 150, y: -150, facing: 'right' },
    ],
    zoomOut: 3,
  },
  // The same office, the view walked over to the glass Meeting Room so the private call inside reads whole.
  meeting: {
    template: 'virtual-office',
    people: (ctx) => SCENES.office.people(ctx),
    self: ({ byShape }) => {
      const table = byShape('meeting-table');
      // Along the corridor to just under the room, so the view centres below it and the room stands whole above.
      return [
        { x: 6, y: 40 },
        { x: table.x + table.width / 2, y: 40 },
        { x: table.x + table.width / 2, y: table.y + table.height + 40, facing: 'up' },
      ];
    },
    zoomOut: 1,
  },
  // Five of the team side by side, each in their own look, each doing one of the moves.
  looks: {
    template: 'team-pod',
    people: () => [
      at('Ana', -440, 250, {
        facing: 'down',
        extra: { reaction: { kind: 'cheer', elapsedMs: 300 } },
      }),
      at('Sam', -360, 250, {
        facing: 'down',
        extra: { reaction: { kind: 'wave', elapsedMs: 300 } },
      }),
      at('Priya', -280, 250, {
        facing: 'down',
        extra: { reaction: { kind: 'dance', elapsedMs: 300 } },
      }),
      at('Kit', -200, 250, {
        facing: 'down',
        extra: { reaction: { kind: 'thumbs-up', elapsedMs: 300 } },
      }),
      at('Maya', -120, 250, {
        facing: 'down',
        extra: { reaction: { kind: 'clap', elapsedMs: 300 } },
      }),
    ],
    self: () => ({ x: -280, y: 130, facing: 'down' }),
    zoomIn: 1,
  },
  // The Receptionist's welcome, as a newcomer sees it on arriving.
  reception: { template: 'team-pod', keepWelcome: true },
  // Edit mode: the whole room standing as a model, the palette's Space categories along the top.
  edit: { template: 'team-pod', keepWelcome: true, before: (p) => editMode(p) },
  // The Rooms flyout open: the Room, the Room Builder, Corridors, Doors and Windows.
  editRooms: { template: 'team-pod', keepWelcome: true, before: (p) => editMode(p, 'Rooms') },
  // The Travel flyout open: Portals, the Elevator, Stairs and the Directory.
  editTravel: { template: 'team-pod', keepWelcome: true, before: (p) => editMode(p, 'Travel') },
  // The Meet flyout: the Whiteboard, Easel, Plan Board, Focus Light, Room Sign, Screen and the session tools.
  editMeet: { template: 'team-pod', keepWelcome: true, before: (p) => editMode(p, 'Meet') },
  // The Play flyout: the games and the social pieces.
  editPlay: { template: 'team-pod', keepWelcome: true, before: (p) => editMode(p, 'Play') },
  // Riverside Town out of doors: the river, its bridges, the road, the lamps and the square.
  town: {
    template: 'riverside-town',
    people: ({ els }) => {
      const benches = els.filter((e) => e.shape === 'bench');
      return [
        seated('Ana', benches[1], 0.3, 0.5, { facing: 'down' }),
        seated('Leo', benches[1], 0.7, 0.5, { facing: 'down' }),
        at('Sam', 260, 440, { facing: 'left', extra: { holding: 'coffee' } }),
        at('Maya', -260, 560, { facing: 'right', extra: { walking: true, stepFrame: 1 } }),
        at('Kit', 40, 170, { facing: 'down', extra: { walking: true, stepFrame: 0 } }),
      ];
    },
    self: () => ({ x: 0, y: 520, facing: 'up' }),
    zoomOut: 1,
  },
};
