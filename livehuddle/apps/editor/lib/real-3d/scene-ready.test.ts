import { describe, expect, it } from 'vitest';
import {
  CURTAIN_FADE_MS,
  curtainFadeMs,
  SCENE_READY_TIMEOUT_MS,
  SCENE_SETTLE_MS,
  SCENE_STAGES,
  SceneReadyGate,
} from './scene-ready';

// docs/specs/008-canvas/3d-engine.md "First load": the opening screen waits for every build stage, a settled frame
// and a quiet moment, never past the safety timeout.

/** A clock and timers the test moves by hand. */
function fakeTimers() {
  let now = 0;
  let next = 1;
  const pending = new Map<number, { at: number; fn: () => void }>();
  return {
    timers: {
      now: () => now,
      set: (fn: () => void, ms: number) => {
        const id = next++;
        pending.set(id, { at: now + ms, fn });
        return id;
      },
      clear: (h: unknown) => {
        pending.delete(h as number);
      },
    },
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...pending.entries()]
          .filter(([, t]) => t.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        pending.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = end;
    },
    get pending() {
      return pending.size;
    },
  };
}

function setup() {
  const clock = fakeTimers();
  const gate = new SceneReadyGate({ timers: clock.timers });
  let notified = 0;
  gate.subscribe(() => notified++);
  return { clock, gate, notified: () => notified };
}

/** A first load as the 3D layer reports it: stages, then frames every 16 ms. */
function buildAll(gate: SceneReadyGate) {
  for (const s of SCENE_STAGES) gate.stage(s);
}

describe('SceneReadyGate', () => {
  it('waits for every stage, a settled frame and a quiet moment, then goes ready once', () => {
    const { clock, gate, notified } = setup();
    expect(gate.state).toBe('idle');
    gate.arm();
    expect(gate.state).toBe('waiting');
    // Frames before the board is built never count, however settled.
    gate.stage('code');
    gate.frame(true);
    clock.advance(SCENE_SETTLE_MS * 3);
    expect(gate.state).toBe('waiting');
    gate.stage('board');
    // A frame held compiling programs, or with a character still in its stand-in, puts it off.
    gate.frame(false);
    clock.advance(SCENE_SETTLE_MS * 3);
    expect(gate.state).toBe('waiting');
    gate.frame(true);
    clock.advance(SCENE_SETTLE_MS - 1);
    expect(gate.state).toBe('waiting');
    clock.advance(1);
    expect(gate.state).toBe('ready');
    expect(gate.result).toEqual({
      reason: 'built',
      ms: SCENE_SETTLE_MS * 7,
      stages: SCENE_STAGES.length,
      frames: 3,
    });
    // Ready once: later reports change nothing, and the timeout was let go.
    gate.frame(false);
    gate.stir();
    gate.arm();
    expect(clock.pending).toBe(0);
    expect(gate.state).toBe('ready');
    expect(notified()).toBe(2); // waiting, then ready
  });

  it('counts the stages reported before the editor armed it (the layer can mount first)', () => {
    const { clock, gate } = setup();
    buildAll(gate);
    gate.frame(true); // before arming: ignored
    gate.arm();
    gate.frame(true);
    clock.advance(SCENE_SETTLE_MS);
    expect(gate.result?.reason).toBe('built');
    expect(gate.result?.stages).toBe(2);
  });

  it('starts the quiet moment again when something joins the scene', () => {
    const { clock, gate } = setup();
    gate.arm();
    buildAll(gate);
    gate.frame(true);
    clock.advance(SCENE_SETTLE_MS - 10);
    // A character arrives: its model joins the scene, its first frame holds while its programs compile.
    gate.stir();
    clock.advance(SCENE_SETTLE_MS);
    expect(gate.state).toBe('waiting');
    gate.frame(false);
    gate.frame(true);
    // Settled frames after the first keep the moment running rather than restarting it.
    clock.advance(SCENE_SETTLE_MS / 2);
    gate.frame(true);
    clock.advance(SCENE_SETTLE_MS / 2);
    expect(gate.state).toBe('ready');
    expect(gate.result?.reason).toBe('built');
  });

  it('lets the Space in after the safety timeout when a stage never comes', () => {
    const { clock, gate } = setup();
    gate.arm();
    gate.stage('code');
    // A frame each 16 ms that never settles (a character pack that never arrives).
    for (let t = 0; t < SCENE_READY_TIMEOUT_MS; t += 16) {
      gate.frame(false);
      clock.advance(16);
    }
    expect(gate.state).toBe('ready');
    expect(gate.result).toMatchObject({ reason: 'timeout', ms: SCENE_READY_TIMEOUT_MS, stages: 1 });
    expect(clock.pending).toBe(0);
  });

  it('never waits on the timeout when nothing ever reports (no scene mounts)', () => {
    const { clock, gate } = setup();
    gate.arm();
    clock.advance(SCENE_READY_TIMEOUT_MS - 1);
    expect(gate.state).toBe('waiting');
    clock.advance(1);
    expect(gate.result?.reason).toBe('timeout');
  });

  it("goes ready at once under the test suite's scene switch", () => {
    const { clock, gate } = setup();
    gate.arm(true);
    expect(gate.state).toBe('ready');
    expect(gate.result).toMatchObject({ reason: 'skipped', ms: 0 });
    expect(clock.pending).toBe(0);
  });

  it('measures a typical load: two stages, about a dozen frames, ready a settle after the last newcomer', () => {
    const { clock, gate } = setup();
    gate.arm();
    clock.advance(300); // the 3D code arrives
    gate.stage('code');
    gate.stage('board');
    // Six frames held compiling, then the characters' pack arrives three settled frames later and joins.
    for (let i = 0; i < 6; i++) {
      gate.frame(false);
      clock.advance(16);
    }
    for (let i = 0; i < 3; i++) {
      gate.frame(false); // a character still in its stand-in
      clock.advance(16);
    }
    gate.frame(true);
    clock.advance(SCENE_SETTLE_MS);
    expect(gate.result).toEqual({
      reason: 'built',
      ms: 300 + 9 * 16 + SCENE_SETTLE_MS,
      stages: 2,
      frames: 10,
    });
  });
});

describe('curtainFadeMs', () => {
  it('crossfades, or goes at once under reduced motion', () => {
    expect(curtainFadeMs(false)).toBe(CURTAIN_FADE_MS);
    expect(curtainFadeMs(true)).toBe(0);
  });
});
