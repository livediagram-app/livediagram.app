import { describe, expect, it } from 'vitest';
import { steadyFacing } from './walk';
import { AVATAR_SIZES, avatarScale } from './config';
import { AVATAR_SIZE_SCALE } from './size-scale';
import {
  AVATAR_SPAWN_GAP,
  avatarBox,
  avatarFigureHeight,
  avatarPortraitBox,
  avatarSpawnBelow,
  avatarSpawnFromButton,
  AVATAR_HEIGHT,
  AVATAR_JUMP_VELOCITY,
  AVATAR_SPEED,
  AVATAR_FASTEST_WALK,
  AVATAR_WIDTH,
  avatarWalkSpeed,
  arrowDirection,
  centredCamera,
  facingFromDelta,
  followCorrection,
  hitTestAvatar,
  jumpStep,
  peerPushTarget,
  stepTowards,
  viewportOffsetCentredOn,
  waveFrame,
} from './walk';

describe('avatarWalkSpeed', () => {
  // A Regular walk cycle (two steps) is 21.2 sprite px of ground in the packs' own walk clips (3d-engine.md
  // "Characters"), a sprite px 2.5 canvas px at size 1: each size's pace is a brisk 2.9 to 3.9 steps a second.
  const stepsPerSecond = (scale: number) => (avatarWalkSpeed(scale) / (21.2 * 2.5 * scale)) * 2;

  it("walks Regular at AVATAR_SPEED, a brisk person's pace of under three and a half steps a second", () => {
    expect(avatarWalkSpeed(AVATAR_SIZE_SCALE.regular)).toBeCloseTo(AVATAR_SPEED, 6);
    expect(stepsPerSecond(AVATAR_SIZE_SCALE.regular)).toBeGreaterThan(3);
    expect(stepsPerSecond(AVATAR_SIZE_SCALE.regular)).toBeLessThan(3.6);
  });

  it('takes quicker steps for Small and longer strides for Tall, every size at a walking cadence', () => {
    const { small, regular, tall } = AVATAR_SIZE_SCALE;
    expect(avatarWalkSpeed(small)).toBeLessThan(AVATAR_SPEED);
    expect(avatarWalkSpeed(tall)).toBeGreaterThan(AVATAR_SPEED);
    expect(stepsPerSecond(small)).toBeGreaterThan(stepsPerSecond(regular));
    expect(stepsPerSecond(tall)).toBeLessThan(stepsPerSecond(regular));
    for (const scale of Object.values(AVATAR_SIZE_SCALE)) {
      expect(stepsPerSecond(scale)).toBeGreaterThan(2.7);
      expect(stepsPerSecond(scale)).toBeLessThan(4);
      expect(avatarWalkSpeed(scale)).toBeLessThanOrEqual(AVATAR_FASTEST_WALK);
    }
  });
});

describe('stepTowards', () => {
  it('walks at a constant speed toward the target', () => {
    const { pos, arrived } = stepTowards({ x: 0, y: 0 }, { x: 1000, y: 0 }, 0.5);
    expect(pos.x).toBeCloseTo(AVATAR_SPEED * 0.5);
    expect(pos.y).toBe(0);
    expect(arrived).toBe(false);
  });

  it('does not overshoot: a long frame lands exactly on the target', () => {
    const { pos, arrived } = stepTowards({ x: 0, y: 0 }, { x: 10, y: 0 }, 1);
    expect(pos).toEqual({ x: 10, y: 0 });
    expect(arrived).toBe(true);
  });

  it('walks diagonals at the same speed as straight lines', () => {
    const { pos } = stepTowards({ x: 0, y: 0 }, { x: 1000, y: 1000 }, 0.5);
    expect(Math.hypot(pos.x, pos.y)).toBeCloseTo(AVATAR_SPEED * 0.5);
  });

  it('arrives when already within the epsilon, without jittering', () => {
    const { pos, arrived } = stepTowards({ x: 100, y: 100 }, { x: 100.5, y: 100 }, 0.016);
    expect(arrived).toBe(true);
    expect(pos).toEqual({ x: 100.5, y: 100 });
  });

  it('stands still with no target', () => {
    const { pos, arrived } = stepTowards({ x: 5, y: 5 }, null, 0.016);
    expect(pos).toEqual({ x: 5, y: 5 });
    expect(arrived).toBe(false);
  });
});

describe('arrowDirection', () => {
  it('mirrors a single held key', () => {
    expect(arrowDirection({ right: true })).toEqual({ x: 1, y: 0 });
    expect(arrowDirection({ up: true })).toEqual({ x: 0, y: -1 });
  });

  it('normalises a diagonal so it is not faster', () => {
    const d = arrowDirection({ down: true, right: true });
    expect(Math.hypot(d!.x, d!.y)).toBeCloseTo(1);
  });

  it('cancels opposite keys', () => {
    expect(arrowDirection({ left: true, right: true })).toBeNull();
    expect(arrowDirection({})).toBeNull();
  });
});

describe('facingFromDelta', () => {
  it('picks the dominant axis', () => {
    expect(facingFromDelta(-30, 5)).toBe('left');
    expect(facingFromDelta(30, -5)).toBe('right');
    expect(facingFromDelta(5, 30)).toBe('down');
    expect(facingFromDelta(-5, -30)).toBe('up');
  });

  it('gives a tie to the vertical facing, so a straight-down walk stays front-on', () => {
    expect(facingFromDelta(20, 20)).toBe('down');
  });

  it('keeps the caller in charge when there is no movement', () => {
    expect(facingFromDelta(0, 0)).toBeNull();
  });
});

describe('followCorrection', () => {
  const size = { width: 1000, height: 800 };

  it('is a no-op while the avatar is comfortably inside', () => {
    expect(followCorrection({ x: 500, y: 400 }, size, 1)).toEqual({ x: 0, y: 0 });
  });

  it('pans the content right when the avatar nears the left edge', () => {
    const c = followCorrection({ x: 20, y: 400 }, size, 1, 120);
    expect(c.x).toBe(100); // needs to sit 120px in
    expect(c.y).toBe(0);
  });

  it('pans the content left when the avatar nears the right edge', () => {
    const c = followCorrection({ x: 980, y: 400 }, size, 1, 120);
    expect(c.x).toBe(-100);
  });

  it('divides by zoom, since the offset is applied before the scale', () => {
    const c = followCorrection({ x: 20, y: 400 }, size, 2, 120);
    expect(c.x).toBe(50);
  });

  it('clamps a margin wider than half the viewport so the edges cannot fight', () => {
    const c = followCorrection({ x: 300, y: 400 }, { width: 600, height: 800 }, 1, 400);
    expect(c.x).toBe(0);
  });
});

describe('jumpStep', () => {
  it('rises then falls, and reports the landing', () => {
    // Integrate a whole hop at 60fps and watch it come back down.
    let lift = 0.001;
    let vy = AVATAR_JUMP_VELOCITY;
    let peak = 0;
    let frames = 0;
    let landed = false;
    while (!landed && frames < 600) {
      const step = jumpStep(lift, vy, 1 / 60);
      lift = step.lift;
      vy = step.vy;
      landed = step.landed;
      peak = Math.max(peak, lift);
      frames += 1;
    }
    expect(landed).toBe(true);
    expect(lift).toBe(0);
    // A hop worth seeing from across a room, over in well under a second.
    expect(peak).toBeGreaterThan(50);
    expect(peak).toBeLessThan(100);
    expect(frames / 60).toBeLessThan(1);
  });

  it('clamps to the ground rather than going negative', () => {
    const step = jumpStep(1, -900, 1 / 30);
    expect(step).toEqual({ lift: 0, vy: 0, landed: true });
  });
});

describe('waveFrame', () => {
  it('cycles through three frames', () => {
    expect(waveFrame(0, 1000)).toBe(0);
    expect(waveFrame(120, 1000)).toBe(1);
    expect(waveFrame(240, 1000)).toBe(2);
    expect(waveFrame(360, 1000)).toBe(0);
  });

  it('reports null once the wave is over, so the flag comes down', () => {
    expect(waveFrame(1001, 1000)).toBeNull();
    expect(waveFrame(-1, 1000)).toBeNull();
  });
});

describe('hitTestAvatar', () => {
  const feet = { x: 100, y: 200 };

  it('hits the body above the feet', () => {
    expect(hitTestAvatar(feet, { x: 100, y: 200 - AVATAR_HEIGHT / 2 })).toBe(true);
    expect(hitTestAvatar(feet, { x: 100 + AVATAR_WIDTH / 2 - 1, y: 199 })).toBe(true);
  });

  it('misses beside, below, and above the sprite', () => {
    expect(hitTestAvatar(feet, { x: 100 + AVATAR_WIDTH, y: 190 })).toBe(false);
    expect(hitTestAvatar(feet, { x: 100, y: 210 })).toBe(false);
    expect(hitTestAvatar(feet, { x: 100, y: 200 - AVATAR_HEIGHT - 5 })).toBe(false);
  });

  it('follows the character into the air mid-jump', () => {
    const midAir = { x: 100, y: 200 - 60 - 10 }; // 10px above a 60px hop's feet
    expect(hitTestAvatar(feet, midAir)).toBe(false);
    expect(hitTestAvatar(feet, midAir, 60)).toBe(true);
  });
});

describe('peerPushTarget', () => {
  // A regular-size character: the sprite is 40x56 at scale 1, drawn centred on
  // its feet, so this box runs 30px either side and 84px up from (0, 0).
  const peer = (id: string, x: number, y: number) => ({ id, feet: { x, y }, scale: 1.5 });

  it('returns null when the click missed everyone', () => {
    expect(peerPushTarget([peer('a', 0, 0)], { x: 400, y: 0 }, { x: -100, y: 0 })).toBeNull();
  });

  it('picks the peer under the click', () => {
    const hit = peerPushTarget([peer('a', 0, 0), peer('b', 300, 0)], { x: 300, y: -40 }, null);
    expect(hit?.id).toBe('b');
  });

  it('shoves away from the pusher and stops short of the target', () => {
    // Standing to the LEFT of them: the shove points right (+x), and we stand
    // one reach short of their feet on our side.
    const hit = peerPushTarget([peer('a', 200, 0)], { x: 200, y: -40 }, { x: 0, y: 0 });
    expect(hit).not.toBeNull();
    expect(hit!.dx).toBeCloseTo(1);
    expect(hit!.dy).toBeCloseTo(0);
    expect(hit!.standAt.x).toBeLessThan(200);
    expect(Math.hypot(hit!.standAt.x - 200, hit!.standAt.y)).toBeCloseTo(46);
  });

  it('pushes down when the pusher has no character yet', () => {
    // No position of our own (the mode was just entered) still has to yield a
    // direction — a zero vector would leave the target unmoved.
    const hit = peerPushTarget([peer('a', 0, 0)], { x: 0, y: -20 }, null);
    expect(hit?.dx).toBe(0);
    expect(hit?.dy).toBe(1);
  });

  it('pushes down rather than nowhere when both stand on the same spot', () => {
    const hit = peerPushTarget([peer('a', 50, 50)], { x: 50, y: 30 }, { x: 50, y: 50 });
    expect(hit?.dx).toBe(0);
    expect(hit?.dy).toBe(1);
  });

  it('honours the peer size, so a click beside a small character misses', () => {
    const small = { id: 'a', feet: { x: 0, y: 0 }, scale: 1 };
    // 25px out: inside a regular character's 30px half-width, outside a small
    // one's 20px.
    expect(peerPushTarget([small], { x: 25, y: -10 }, null)).toBeNull();
    expect(peerPushTarget([{ ...small, scale: 1.5 }], { x: 25, y: -10 }, null)).not.toBeNull();
  });
});

// docs/specs/008-canvas/avatar-mode.md "Entering from a button"
describe('avatarSpawnFromButton', () => {
  const button = { x: 100, y: 50, width: 40, height: 20 };

  it('stands the character centred below an Avatar button that enters the mode', () => {
    expect(avatarSpawnFromButton(button, 'avatar', 'select', 1)).toEqual({
      x: 120,
      y: 70 + AVATAR_SPAWN_GAP + avatarFigureHeight(1),
    });
  });

  it('sets nothing for a press that leaves Avatar mode, or a button of another mode', () => {
    expect(avatarSpawnFromButton(button, 'avatar', 'avatar', 1)).toBeNull();
    expect(avatarSpawnFromButton(button, 'laser', 'select', 1)).toBeNull();
  });
});

// Work Tracker #346: the opening character stood over the Walk In button and hid its label.
describe('avatarSpawnBelow', () => {
  // A Spaces template's Walk In button (104 x 96), its label along the bottom.
  const walkIn = { x: 2000, y: 100, width: 104, height: 96 };

  it.each(AVATAR_SIZES.map((size) => [size.id, avatarScale(size.id)] as const))(
    'keeps the whole %s figure, its tallest hair included, clear of the button',
    (_size, scale) => {
      const feet = avatarSpawnBelow(walkIn, scale);
      // The sprite's drawn box, from the same geometry AvatarWalker places it with: its top is the jump headroom,
      // so the figure itself starts where the cropped portrait does.
      const box = avatarBox(scale);
      const portrait = avatarPortraitBox(scale);
      const belowFeet = box.height - box.offsetY;
      const figureTop = feet.y + belowFeet - portrait.height;
      expect(figureTop).toBeCloseTo(walkIn.y + walkIn.height + AVATAR_SPAWN_GAP);
      expect(figureTop).toBeGreaterThan(walkIn.y + walkIn.height);
      // Centred on the button, so it reads as standing in front of it.
      expect(feet.x).toBe(walkIn.x + walkIn.width / 2);
    },
  );

  it('stands a bigger character further down, so each size keeps the same gap', () => {
    const small = avatarSpawnBelow(walkIn, avatarScale('small'));
    const tall = avatarSpawnBelow(walkIn, avatarScale('tall'));
    expect(tall.y - small.y).toBeCloseTo(
      avatarFigureHeight(avatarScale('tall')) - avatarFigureHeight(avatarScale('small')),
    );
  });

  it('measures the figure from its feet to the top of its tallest hair', () => {
    expect(avatarFigureHeight()).toBeGreaterThan(AVATAR_HEIGHT);
    expect(avatarFigureHeight(2)).toBeCloseTo(avatarFigureHeight(1) * 2);
  });
});

describe('viewportOffsetCentredOn', () => {
  it('centres the portal in the viewport', () => {
    const offset = viewportOffsetCentredOn(
      { x: 500, y: 300, width: 100, height: 100 },
      { width: 1000, height: 800 },
    );
    // Portal centre (550, 350) lands at the viewport centre (500, 400).
    expect(offset).toEqual({ x: -50, y: 50 });
  });

  it('centres at any zoom, since the canvas scales about the viewport centre', () => {
    const size = { width: 1000, height: 800 };
    const offset = viewportOffsetCentredOn({ x: 0, y: 0, width: 100, height: 100 }, size);
    expect(offset).toEqual({ x: 450, y: 350 });
    // On screen, with scale(z) about the centre: centre + z * (p + offset - centre) is the middle for every zoom.
    for (const z of [0.25, 0.5, 2, 4]) {
      expect(size.width / 2 + z * (50 + offset.x - size.width / 2)).toBe(size.width / 2);
      expect(size.height / 2 + z * (50 + offset.y - size.height / 2)).toBe(size.height / 2);
      // And the follow camera reads that offset as already centred on the point.
      const p = { x: 50, y: 50 };
      expect(centredCamera(offset, p, p, size, z)).toEqual(offset);
    }
  });
});

describe('steadyFacing keeps a diagonal walk steady (avatar-mode.md "Arrow keys")', () => {
  it('keeps the facing along either axis of a near-45 degree step', () => {
    expect(steadyFacing(1, 1.05, 'right')).toBe('right');
    expect(steadyFacing(1.05, 1, 'down')).toBe('down');
  });
  it('keeps left and up on a diagonal heading that way, and turns when the heading opposes the facing', () => {
    expect(steadyFacing(-1, -1.05, 'left')).toBe('left');
    expect(steadyFacing(-1.05, -1, 'up')).toBe('up');
    expect(steadyFacing(1, -1.05, 'left')).toBe('up');
    expect(steadyFacing(1.05, 1, 'up')).toBe('right');
  });
  it('turns to the larger axis when the current facing runs along neither', () => {
    expect(steadyFacing(1.05, 1, 'up')).toBe('right');
  });
  it('turns to the larger axis off the diagonal, and nothing for no step', () => {
    expect(steadyFacing(3, 1, 'down')).toBe('right');
    expect(steadyFacing(0, 0, 'down')).toBeNull();
  });
});
