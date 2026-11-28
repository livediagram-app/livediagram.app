// The Jukebox tunes' synthesiser (docs/specs/009-elements/social-pieces.md "Jukebox", its blueprint "The tunes"):
// every instrument drawn with Web Audio, nothing recorded. Drums from noise and falling sines, basses, keys, pads,
// leads, bells, a nylon guitar and a flute from oscillators, envelopes and filters; a tune's bus is a low-pass, a
// send to a reverb whose impulse is made here, a compressor and the jukebox's volume. Each note makes a few nodes,
// starts them at its time and stops them after its release, so nothing outlives it.

import type { Tune, VoiceName } from './sequencer';

/** A tune's sound on one context: where its tracks play into, and the way to silence it. */
export type TuneBus = {
  ctx: BaseAudioContext;
  /** Each track's input: its level, its side, its reverb send. */
  tracks: Map<string, AudioNode>;
  /** Fades the tune out in `ms` and frees the bus. */
  close: (ms?: number) => void;
};

const noiseByContext = new WeakMap<BaseAudioContext, AudioBuffer>();
const pulseByContext = new WeakMap<BaseAudioContext, PeriodicWave>();

/** One second of white noise, made once per context (a fixed seed: the same hiss every time). */
function noise(ctx: BaseAudioContext): AudioBuffer {
  let buf = noiseByContext.get(ctx);
  if (buf) return buf;
  buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let seed = 22222;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  noiseByContext.set(ctx, buf);
  return buf;
}

/** A 25% pulse wave, the chiptune lead's reedy square. */
function pulse(ctx: BaseAudioContext): PeriodicWave {
  let wave = pulseByContext.get(ctx);
  if (wave) return wave;
  const n = 32;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.25);
  wave = ctx.createPeriodicWave(real, imag);
  pulseByContext.set(ctx, wave);
  return wave;
}

/** A reverb's impulse: stereo noise dying away over `seconds`, a little darker as it goes. */
export function impulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let seed = 1234 + ch * 777;
    let lp = 0;
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      const white = (seed / 2147483647) * 2 - 1;
      const u = i / len;
      // Smoothed more toward the tail: the room's highs die first.
      lp += (white - lp) * (0.9 - 0.7 * u);
      data[i] = lp * (1 - u) ** 2.5;
    }
  }
  return buf;
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** An envelope on a gain: up to `peak` over `a`, down to `sustain` over `d`, held, then gone over `r` after `len`. */
function adsr(
  g: GainNode,
  at: number,
  len: number,
  peak: number,
  a: number,
  d: number,
  sustain: number,
  r: number,
): number {
  const p = g.gain;
  p.setValueAtTime(0, at);
  p.linearRampToValueAtTime(peak, at + a);
  p.setTargetAtTime(peak * sustain, at + a, d / 3);
  const end = at + Math.max(len, a);
  p.setTargetAtTime(0, end, r / 4);
  return end + r;
}

/** A plucked or struck envelope: a quick rise, then an exponential fall over `decay`. */
function strike(g: GainNode, at: number, peak: number, decay: number, a = 0.004): number {
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(peak, at + a);
  g.gain.exponentialRampToValueAtTime(0.0001, at + a + decay);
  return at + a + decay;
}

function osc(ctx: BaseAudioContext, type: OscillatorType, f: number, detune = 0): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = detune;
  return o;
}

function filter(
  ctx: BaseAudioContext,
  type: BiquadFilterType,
  f: number,
  q = 0.7,
): BiquadFilterNode {
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}

/** Noise through a filter, struck: a drum's hiss. */
function hiss(
  ctx: BaseAudioContext,
  out: AudioNode,
  at: number,
  type: BiquadFilterType,
  f: number,
  peak: number,
  decay: number,
  q = 0.7,
): void {
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  src.loop = true;
  // A different stretch of the noise each hit, chosen by its time: varied, and the same every time.
  const offset = (at * 7.31) % 0.8;
  const g = ctx.createGain();
  src
    .connect(filter(ctx, type, f, q))
    .connect(g)
    .connect(out);
  const end = strike(g, at, peak, decay, 0.001);
  src.start(at, offset);
  src.stop(end + 0.02);
}

/** Oscillators summed into one gain, started at `at` and stopped at `end`. */
function sound(oscs: OscillatorNode[], into: AudioNode, at: number, end: number): void {
  for (const o of oscs) {
    o.connect(into);
    o.start(at);
    o.stop(end + 0.05);
  }
}

/** Plays one note of `voice` into `out`: at `at` on the context's clock, for `len` seconds, pitch `midi`, `vel` hard. */
export function playVoice(
  ctx: BaseAudioContext,
  out: AudioNode,
  voice: VoiceName,
  at: number,
  len: number,
  midi: number,
  vel: number,
): void {
  const f = hz(midi);
  const g = ctx.createGain();
  g.connect(out);
  switch (voice) {
    case 'kick': {
      const o = osc(ctx, 'sine', 140);
      o.frequency.setValueAtTime(140, at);
      o.frequency.exponentialRampToValueAtTime(42, at + 0.12);
      sound([o], g, at, strike(g, at, vel, 0.38, 0.002));
      return;
    }
    case 'snare':
      hiss(ctx, g, at, 'bandpass', 1900, vel * 0.9, 0.16, 0.8);
      sound([osc(ctx, 'triangle', 185)], g, at, strike(g, at, vel * 0.5, 0.09, 0.001));
      return;
    case 'clap':
      for (const dt of [0, 0.011, 0.022])
        hiss(ctx, g, at + dt, 'bandpass', 1400, vel, dt ? 0.03 : 0.18, 1.2);
      return;
    case 'hat':
      hiss(ctx, g, at, 'highpass', 7500, vel, 0.045);
      return;
    case 'openhat':
      hiss(ctx, g, at, 'highpass', 7000, vel, 0.28);
      return;
    case 'ride':
      hiss(ctx, g, at, 'bandpass', 6200, vel * 0.8, 0.5, 1.4);
      sound(
        [osc(ctx, 'square', 3200), osc(ctx, 'square', 4757)],
        g,
        at,
        strike(g, at, vel * 0.05, 0.35),
      );
      return;
    case 'rim':
      hiss(ctx, g, at, 'bandpass', 2600, vel * 0.6, 0.03, 3);
      sound([osc(ctx, 'triangle', 1700)], g, at, strike(g, at, vel * 0.5, 0.04, 0.001));
      return;
    case 'shaker':
      hiss(ctx, g, at, 'highpass', 5200, vel, 0.07);
      return;
    case 'crackle':
      hiss(ctx, g, at, 'highpass', 2500, vel, 0.008);
      hiss(ctx, g, at + 0.031, 'highpass', 3500, vel * 0.5, 0.006);
      return;
    case 'bass': {
      const lp = filter(ctx, 'lowpass', 700);
      lp.connect(g);
      const end = adsr(g, at, len * 0.92, vel * 0.9, 0.008, 0.25, 0.65, 0.08);
      sound([osc(ctx, 'triangle', f), osc(ctx, 'sine', f)], lp, at, end);
      return;
    }
    case 'synthbass': {
      const lp = filter(ctx, 'lowpass', 300, 6);
      lp.frequency.setValueAtTime(2400, at);
      lp.frequency.exponentialRampToValueAtTime(260, at + 0.16);
      lp.connect(g);
      const end = adsr(g, at, len * 0.85, vel * 0.8, 0.004, 0.12, 0.6, 0.05);
      sound([osc(ctx, 'sawtooth', f), osc(ctx, 'sawtooth', f, 9)], lp, at, end);
      return;
    }
    case 'chipbass': {
      const end = adsr(g, at, len * 0.8, vel * 0.85, 0.002, 0.05, 0.9, 0.02);
      sound([osc(ctx, 'triangle', f)], g, at, end);
      return;
    }
    case 'epiano': {
      // A sine body with a bell-like tine a few octaves up that dies fast: an electric piano.
      const tine = ctx.createGain();
      tine.connect(g);
      strike(tine, at, 0.25, 0.35);
      const end = adsr(g, at, len, vel * 0.55, 0.006, 1.6, 0.35, 0.5);
      sound([osc(ctx, 'sine', f), osc(ctx, 'sine', f * 2, 4)], g, at, end);
      sound([osc(ctx, 'sine', f * 7)], tine, at, at + 0.4);
      return;
    }
    case 'pad': {
      const lp = filter(ctx, 'lowpass', 900, 0.4);
      lp.frequency.setValueAtTime(700, at);
      lp.frequency.linearRampToValueAtTime(1800, at + Math.min(len, 3));
      lp.connect(g);
      const end = adsr(g, at, len, vel * 0.3, Math.min(1.2, len * 0.4), 1, 0.8, 1.6);
      sound(
        [osc(ctx, 'sawtooth', f, -8), osc(ctx, 'sawtooth', f, 8), osc(ctx, 'triangle', f / 2)],
        lp,
        at,
        end,
      );
      return;
    }
    case 'lead': {
      const lp = filter(ctx, 'lowpass', 3200, 1.5);
      lp.connect(g);
      const vib = osc(ctx, 'sine', 5.5);
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(12, at + 0.4);
      const a = osc(ctx, 'sawtooth', f);
      const b = osc(ctx, 'square', f, 7);
      vib.connect(depth);
      depth.connect(a.detune);
      depth.connect(b.detune);
      const end = adsr(g, at, len * 0.95, vel * 0.32, 0.01, 0.2, 0.75, 0.12);
      vib.start(at);
      vib.stop(end + 0.05);
      sound([a, b], lp, at, end);
      return;
    }
    case 'chip': {
      const o = ctx.createOscillator();
      o.setPeriodicWave(pulse(ctx));
      o.frequency.value = f;
      const end = adsr(g, at, len * 0.9, vel * 0.35, 0.002, 0.08, 0.7, 0.03);
      sound([o], g, at, end);
      return;
    }
    case 'bell': {
      // A struck sine with an inharmonic partial: a soft bell or a music box.
      const end = strike(g, at, vel * 0.5, Math.max(1.2, len * 1.5));
      const ring = ctx.createGain();
      ring.connect(g);
      ring.gain.value = 0.3;
      sound([osc(ctx, 'sine', f)], g, at, end);
      sound([osc(ctx, 'sine', f * 2.76)], ring, at, at + 0.6);
      return;
    }
    case 'guitar': {
      // Nylon: a bright pluck darkening fast.
      const lp = filter(ctx, 'lowpass', 3000, 0.8);
      lp.frequency.setValueAtTime(3200, at);
      lp.frequency.exponentialRampToValueAtTime(700, at + 0.3);
      lp.connect(g);
      const end = strike(g, at, vel * 0.4, Math.min(1.4, len + 0.4), 0.003);
      sound([osc(ctx, 'triangle', f), osc(ctx, 'sawtooth', f, 3)], lp, at, end);
      return;
    }
    case 'flute': {
      const vib = osc(ctx, 'sine', 4.8);
      const depth = ctx.createGain();
      depth.gain.value = 9;
      const o = osc(ctx, 'sine', f);
      vib.connect(depth).connect(o.detune);
      const end = adsr(g, at, len * 0.95, vel * 0.4, 0.07, 0.3, 0.85, 0.15);
      vib.start(at);
      vib.stop(end + 0.05);
      sound([o, osc(ctx, 'triangle', f * 2)], g, at, end);
      hiss(ctx, g, at, 'bandpass', f * 2, vel * 0.08, 0.12, 2);
      return;
    }
    case 'vibes': {
      const trem = osc(ctx, 'sine', 5);
      const depth = ctx.createGain();
      depth.gain.value = 0.25;
      const body = ctx.createGain();
      body.gain.value = 0.75;
      trem.connect(depth).connect(body.gain);
      body.connect(g);
      const end = strike(g, at, vel * 0.5, Math.max(1, len * 1.4));
      trem.start(at);
      trem.stop(end + 0.05);
      sound([osc(ctx, 'sine', f), osc(ctx, 'sine', f * 4, 2)], body, at, end);
      return;
    }
  }
}

/** A tune's bus on `ctx` into `dest`, at `volume`: every track's input, the filter, the reverb, the compressor. */
export function makeBus(
  ctx: BaseAudioContext,
  tune: Tune,
  volume: number,
  dest: AudioNode,
): TuneBus {
  const out = ctx.createGain();
  // The compressor's own make-up gain lifts the mix: trimmed so a tune peaks near where a mastered track at the
  // same volume would.
  out.gain.value = volume * 0.7;
  out.connect(dest);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.2;
  comp.connect(out);
  const tone = filter(ctx, 'lowpass', tune.tone, 0.5);
  tone.connect(comp);
  let into: AudioNode = tone;
  let wobble: OscillatorNode | null = null;
  if (tune.wobble) {
    // Tape wobble: a short delay whose time drifts slowly, which bends the pitch up and down a touch.
    const delay = ctx.createDelay(0.05);
    delay.delayTime.value = 0.012;
    const lfo = osc(ctx, 'sine', 0.45);
    const depth = ctx.createGain();
    depth.gain.value = 0.0006 * tune.wobble;
    lfo.connect(depth).connect(delay.delayTime);
    lfo.start();
    wobble = lfo;
    delay.connect(tone);
    into = delay;
  }
  const verb = ctx.createConvolver();
  verb.buffer = impulse(ctx, tune.space);
  const verbIn = ctx.createGain();
  verbIn.gain.value = 0.6;
  verbIn.connect(verb).connect(into);
  const tracks = new Map<string, AudioNode>();
  for (const [name, t] of Object.entries(tune.tracks)) {
    const level = ctx.createGain();
    level.gain.value = t.gain;
    let last: AudioNode = level;
    if (t.pan && typeof ctx.createStereoPanner === 'function') {
      const pan = ctx.createStereoPanner();
      pan.pan.value = t.pan;
      level.connect(pan);
      last = pan;
    }
    last.connect(into);
    if (t.reverb) {
      const send = ctx.createGain();
      send.gain.value = t.reverb;
      last.connect(send).connect(verbIn);
    }
    tracks.set(name, level);
  }
  let closed = false;
  return {
    ctx,
    tracks,
    close: (ms = 60) => {
      if (closed) return;
      closed = true;
      const now = ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + ms / 1000);
      setTimeout(() => {
        out.disconnect();
        wobble?.stop();
      }, ms + 40);
    },
  };
}
