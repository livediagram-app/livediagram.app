import { afterEach, describe, expect, it } from 'vitest';
import { planDir, planVector, setArrowTurn } from './arrow-turn';

describe('arrow keys steer by the screen (3d-view.md "Turning the camera")', () => {
  afterEach(() => setArrowTurn(0));
  it('maps each screen arrow through the camera turn', () => {
    expect(planDir('up')).toBe('up');
    expect(planDir('up', 1)).toBe('left');
    expect(planDir('right', 1)).toBe('up');
    expect(planDir('up', 2)).toBe('down');
    expect(planDir('up', -1)).toBe('right');
    setArrowTurn(3);
    expect(planDir('up')).toBe('right');
  });
});

describe('the walk stick steers by the camera\'s exact turn (blueprints/walk-stick.md)', () => {
  afterEach(() => setArrowTurn(0));
  const near = (p: { x: number; y: number }, x: number, y: number) => {
    expect(p.x).toBeCloseTo(x);
    expect(p.y).toBeCloseTo(y);
  };
  it('turns a screen push as the arrows turn at a quarter', () => {
    near(planVector({ x: 0, y: -1 }), 0, -1);
    near(planVector({ x: 0, y: -1 }, 1), -1, 0);
    near(planVector({ x: 1, y: 0 }, 1), 0, -1);
    near(planVector({ x: 0, y: -1 }, 2), 0, 1);
  });
  it('follows a free turn between quarters, which the arrows round', () => {
    setArrowTurn(0.5);
    near(planVector({ x: 0, y: -1 }), -Math.SQRT1_2, -Math.SQRT1_2);
    setArrowTurn(0.4);
    expect(planDir('up')).toBe('up');
  });
});
