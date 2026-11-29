// The Spaces cards' crops (docs/specs/019-marketing/marketing-site.md "Feature category pages"): [x, y, width,
// height] in each template's own canvas coordinates (buildTemplate(kind, 0, 0)), about the card frame's 3:1, shared by
// the cards that show the same corner of a room. space-cards.test.tsx holds each crop on the pieces it is about and
// every card's cast inside its crop, on a seat or on clear floor, so a template rebuilt under them fails a test
// rather than a card.

export type Crop = readonly [number, number, number, number];

/** The Team Pod's meeting table: the back row's chips down to the feet of the two at its ends. */
export const POD_TABLE: Crop = [-388, -232, 756, 242];
/** The Team Pod's floor by its Avatar Pad, between the desks and the Timer, where the team walks. */
export const POD_FLOOR: Crop = [-560, 8, 600, 192];
/** The Team Pod's Avatar Pad, the desks and the rug beside it. */
export const POD_PAD: Crop = [-615, -10, 600, 195];
/** The Team Pod's Avatar Pad with room above it for the Receptionist's bubble. */
export const POD_ARRIVALS: Crop = [-640, -100, 870, 282];
/** The Virtual Office's Desks room: the two at their desks, their chips whole under the room's name. */
export const OFFICE_DESKS: Crop = [-470, -580, 650, 210];
/** The Desks room's two rows of desks, for the cards that single one out. */
export const OFFICE_DESK_ROWS: Crop = [-500, -472, 600, 200];
/** The Meeting Room down to its table, the three sat round it in the shot with room above their chips for a bubble. */
export const OFFICE_MEETING: Crop = [462.5, -598, 680, 215];
/** The corridor under the Desks room, its door and the walk along it. */
export const OFFICE_CORRIDOR: Crop = [-140, -220, 720, 240];
/** The All-Hands Hall's front: the stage under its screen and the front row facing it. */
export const HALL_FRONT: Crop = [-730, -845, 1460, 465];

/** The Desks room's front-row desk the piece cards single out (the template's own: Ana's). */
export const OFFICE_DESK = { x: -333.75, y: -445.51, w: 120, h: 112 } as const;
