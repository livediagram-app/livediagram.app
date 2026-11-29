// What crop.mjs cuts from each scene's capture: the scene, the rectangle in the 1440 by 900 screen (CSS pixels;
// the PNGs are twice that), and the width it is written at. Every name here is one in components/captures.ts, at
// the size listed there. A card's crop keeps the card frame's proportion (3.2 to 1); a beat's is the whole screen.
// SITE_CROPS are the liveworkspace site's (liveworkspace/apps/site/public/captures/, its apps section and hub).
const SCREEN = [0, 0, 1440, 900];
const card = (from, rect) => ({ from, rect, width: 640 });
const screen = (from) => ({ from, rect: SCREEN, width: 1200 });

export const CROPS = {
  hero: { from: 'hero', rect: SCREEN, width: 1600, copies: [800, 1200], quality: 0.65 },
  space: screen('looks'),
  hall: screen('hall'),
  office: screen('office'),
  room: card('hero', [0, 130, 1440, 450]),
  model: card('edit', [130, 195, 1260, 394]),
  looks: card('looks', [290, 360, 880, 275]),
  react: card('looks', [150, 240, 1120, 350]),
  arrive: card('reception', [380, 200, 700, 219]),
  furniture: card('hero', [0, 150, 700, 219]),
  'room-builder': card('editRooms', [230, 72, 868, 271]),
  host: card('hero', [470, 150, 560, 175]),
  portal: card('editTravel', [475, 72, 868, 271]),
  status: card('hero', [40, 170, 432, 135]),
  talk: card('hero', [850, 130, 580, 181]),
  dial: card('edit', [1008, 700, 432, 135]),
  stage: card('hall', [80, 60, 1280, 400]),
  everyone: card('office', [0, 130, 1440, 450]),
  bubble: card('office', [1008, 140, 432, 135]),
  'private-room': card('meeting', [100, 60, 1280, 400]),
  dnd: card('office', [720, 215, 384, 120]),
  daylight: card('town', [0, 60, 1440, 450]),
  wildlife: card('edit', [1000, 528, 272, 85]),
  river: card('town', [0, 58, 800, 250]),
  'team-pieces': card('editMeet', [504, 150, 746, 233]),
  social: card('editPlay', [432, 526, 704, 220]),
};

export const SITE_CROPS = {
  // The Team Pod under the app window's own bar: the canvas between the editor's toolbar and its call bar (16:10).
  huddle: { from: 'hero', rect: [184, 70, 1072, 670], width: 1280 },
  // Ana, cheering, head and shoulders, for the hub and the Live by default card (square, under her name chip).
  character: { from: 'looks', rect: [276, 405, 110, 110], width: 160 },
};
