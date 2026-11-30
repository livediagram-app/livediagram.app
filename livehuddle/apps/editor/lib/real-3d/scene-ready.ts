// The first load's "scene ready" gate (docs/specs/008-canvas/3d-engine.md "First load"): the opening screen stays up
// over the editor until the Space's first whole frame is ready, then fades out once. The 3D layer reports what it has
// built and each frame it draws; the gate answers ready once every build stage is in, a frame has drawn with nothing
// still waiting (no program compiling, every character dressed), and a quiet moment has passed with nothing new. A
// safety timeout lets a slow device in anyway. No three.js here: the editor page imports it before the 3D code loads.

import { createListeners } from '@liveworkspace/workbench/lib/listeners';

/** How long the gate waits, from the editor mounting, before it lets the Space show whatever it holds. */
export const SCENE_READY_TIMEOUT_MS = 8000;
/** The quiet moment after a settled frame: nothing new joins the scene and no frame is held for this long. */
export const SCENE_SETTLE_MS = 200;
/** The opening screen's crossfade to the Space. */
export const CURTAIN_FADE_MS = 240;

/** What the 3D layer builds before its first frame counts: its code in and mounted, and the loaded board built. */
export const SCENE_STAGES = ['code', 'board'] as const;
export type SceneStage = (typeof SCENE_STAGES)[number];

/** 'idle' before anything waits on it (no editor yet), 'waiting' while the screen is up, then 'ready'. */
export type SceneReadyState = 'idle' | 'waiting' | 'ready';
/** Why it went ready: built, timed out, or skipped (the test suite's scene switch). */
export type SceneReadyReason = 'built' | 'timeout' | 'skipped';

export type SceneReadyResult = {
  reason: SceneReadyReason;
  /** From the gate arming to ready. */
  ms: number;
  /** The build stages in by then. */
  stages: number;
  /** Frames the layer drew or held while the screen was up. */
  frames: number;
};

type Timers = {
  now: () => number;
  set: (fn: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
};

const browserTimers: Timers = {
  now: () => (typeof performance === 'undefined' ? Date.now() : performance.now()),
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export class SceneReadyGate {
  private status: SceneReadyState = 'idle';
  private readonly built = new Set<SceneStage>();
  private armedAt = 0;
  private frames = 0;
  private timeout: unknown = null;
  private settle: unknown = null;
  private outcome: SceneReadyResult | null = null;
  private readonly listeners = createListeners();
  private readonly timers: Timers;
  private readonly timeoutMs: number;
  private readonly settleMs: number;

  constructor(opts: { timers?: Timers; timeoutMs?: number; settleMs?: number } = {}) {
    this.timers = opts.timers ?? browserTimers;
    this.timeoutMs = opts.timeoutMs ?? SCENE_READY_TIMEOUT_MS;
    this.settleMs = opts.settleMs ?? SCENE_SETTLE_MS;
  }

  get state(): SceneReadyState {
    return this.status;
  }

  /** How it went ready, once it has. */
  get result(): SceneReadyResult | null {
    return this.outcome;
  }

  readonly subscribe = (fn: () => void): (() => void) => this.listeners.subscribe(fn);

  /**
   * The editor is up and the screen waits on the scene: starts the safety timeout. Once a page: an armed or ready
   * gate stays as it is. `skip` (the test suite's scene switch) goes ready at once.
   */
  arm(skip = false): void {
    if (this.status !== 'idle') return;
    this.status = 'waiting';
    this.armedAt = this.timers.now();
    if (skip) {
      this.finish('skipped');
      return;
    }
    this.timeout = this.timers.set(() => this.finish('timeout'), this.timeoutMs);
    this.listeners.notify();
  }

  /** A build stage is in. Reported before arming counts too (the layer can mount first). */
  stage(name: SceneStage): void {
    if (this.status === 'ready' || this.built.has(name)) return;
    this.built.add(name);
  }

  /**
   * A frame the layer ran: `settled` when it drew with nothing still waiting (no program compiling, every character it
   * shows dressed). An unsettled frame, or one before every stage is in, puts the quiet moment off.
   */
  frame(settled: boolean): void {
    if (this.status !== 'waiting') return;
    this.frames += 1;
    if (!settled || this.built.size < SCENE_STAGES.length) {
      this.calm(false);
      return;
    }
    this.calm(true);
  }

  /** Something new joined the scene (a character arriving): the quiet moment starts again from its next frame. */
  readonly stir = (): void => {
    if (this.status === 'waiting') this.calm(false);
  };

  /** Back to idle, as a fresh page (a test's reset). */
  resetForTests(): void {
    if (this.timeout !== null) this.timers.clear(this.timeout);
    if (this.settle !== null) this.timers.clear(this.settle);
    this.timeout = this.settle = null;
    this.status = 'idle';
    this.built.clear();
    this.frames = 0;
    this.outcome = null;
  }

  private calm(on: boolean): void {
    if (!on) {
      if (this.settle !== null) this.timers.clear(this.settle);
      this.settle = null;
      return;
    }
    this.settle ??= this.timers.set(() => this.finish('built'), this.settleMs);
  }

  private finish(reason: SceneReadyReason): void {
    if (this.status === 'ready') return;
    if (this.timeout !== null) this.timers.clear(this.timeout);
    if (this.settle !== null) this.timers.clear(this.settle);
    this.timeout = this.settle = null;
    this.status = 'ready';
    this.outcome = {
      reason,
      ms: this.timers.now() - this.armedAt,
      stages: this.built.size,
      frames: this.frames,
    };
    this.listeners.notify();
  }
}

/** The page's one gate. */
export const sceneReady = new SceneReadyGate();

/** The opening screen's fade: none with reduced motion. */
export function curtainFadeMs(reducedMotion: boolean): number {
  return reducedMotion ? 0 : CURTAIN_FADE_MS;
}
