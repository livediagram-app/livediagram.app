// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LaserOverlay, anyTrailShowing } from './LaserOverlay';
import { DEFAULT_LASER_CONFIG, laserLifetimeMs } from '../../lib/laser-config';

// The fade's frame loop runs only while a trail still shows (docs/specs/008-canvas/laser-panel.md): a peer who
// lasered once and stayed on the tab must not keep this screen rendering sixty times a second.

const lifetime = laserLifetimeMs(DEFAULT_LASER_CONFIG);
let clock = 0;
let frames: FrameRequestCallback[] = [];

beforeEach(() => {
  clock = 0;
  frames = [];
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    frames.push(cb);
    return frames.length;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

// Runs the frames queued so far, as the browser would on its next paint.
function paint() {
  const due = frames;
  frames = [];
  act(() => due.forEach((cb) => cb(clock)));
}

const trail = (t: number) => ({ participantId: 'p', color: '#f00', points: [{ x: 1, y: 2, t }] });

describe('LaserOverlay frame loop', () => {
  it('stops once every trail has faded', () => {
    clock = 10;
    const { container } = render(<LaserOverlay trails={[trail(0)]} zoom={1} />);
    paint();
    expect(frames).toHaveLength(1);
    clock = lifetime + 100;
    paint();
    // The last frame drew the trail gone, and asked for no other.
    expect(frames).toHaveLength(0);
    expect(container.querySelector('circle')).toBeNull();
  });

  it('never loops for a trail that had faded before it was drawn', () => {
    clock = lifetime * 5;
    render(<LaserOverlay trails={[trail(0)]} zoom={1} />);
    paint();
    paint();
    expect(frames).toHaveLength(0);
  });

  it('starts again when a new sample arrives', () => {
    clock = lifetime * 5;
    const { rerender } = render(<LaserOverlay trails={[trail(0)]} zoom={1} />);
    paint();
    expect(frames).toHaveLength(0);
    rerender(<LaserOverlay trails={[trail(clock)]} zoom={1} />);
    expect(frames).toHaveLength(1);
  });

  it('reads one sample per trail', () => {
    expect(anyTrailShowing([trail(0), trail(500)], lifetime + 100)).toBe(true);
    expect(anyTrailShowing([trail(0), { ...trail(0), points: [] }], lifetime + 1)).toBe(false);
  });
});
