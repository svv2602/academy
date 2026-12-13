/**
 * The bells and the harp of the effects, synthesized into buffers (the customer's word of 2026-12-13 «ок, отдай, также
 * добавь сейчас в проект то, что можнт быть полезным», the review of outside repositories): the chime of a find, the
 * notes of a right answer, the fanfare of a reward, and the music box's note. Each is rendered once into samples, then
 * played as a buffer (src/core/audio.ts) - no oscillator a tap, no cost a tap. Pure: no DOM, no Web Audio, so Node renders
 * the same samples the customer hears.
 *
 * The two instruments follow «Dawn» (github.com/pwyhack/dawn, scenes/solstice/audio.mjs, MIT, Copyright (c) 2026
 * Patrick Young; CREDITS.md): struck metal as a table of partials - ratio, level, decay, a slow beat between two close
 * tones - and a plucked string by Karplus-Strong with a fractional-delay all-pass, a loop filter that stretches the decay
 * and a warm output low-pass. Rewritten in TypeScript, the tables of its celesta and chime as they are.
 */
import { rng } from './nature-dsp';

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Struck metal: its partials [ratio, level, decay multiplier, beat in Hz], the attack in s and the hammer's noise. */
interface Metal { readonly p: readonly (readonly [number, number, number, number?])[]; readonly atk: number; readonly ham: number }
export const METALS = {
  celesta: { p: [[1, 1, 1], [2, 0.1, 0.3], [3, 0.03, 0.18], [4, 0.05, 0.1]], atk: 0.0015, ham: 0.04 },
  chime: { p: [[1, 1, 1, 0.5], [2, 0.42, 0.55, 0.8], [3.01, 0.25, 0.4], [4.16, 0.14, 0.28], [5.43, 0.07, 0.18], [6.79, 0.035, 0.12]], atk: 0.001, ham: 0.06 },
} as const satisfies Record<string, Metal>;
export type MetalKind = keyof typeof METALS;

/**
 * One struck note of `f` Hz at `sr` samples a second, `dec` s of ring at 440 Hz (higher bars ring shorter), peak 1.
 * `seed` keeps the phases and the hammer's noise the same on every device.
 */
export function bell(sr: number, f: number, kind: MetalKind, dec: number, seed = 1): Float32Array {
  const B: Metal = METALS[kind], rand = rng(seed);
  const d = dec * clamp((440 / f) ** 0.4, 0.35, 1.15);
  const parts = B.p.filter(([r]) => f * r < Math.min(15000, sr * 0.45));
  const len = Math.round(d * Math.max(...parts.map((p) => p[2])) * 4 * sr), out = new Float32Array(len), atkN = B.atk * sr;
  for (const [r, a, dm, beat = 0] of parts) {
    const k = Math.exp(-1 / (d * dm * sr)), w1 = (TAU * f * r) / sr, w2 = (TAU * (f * r + beat)) / sr;
    let e = a / (1 + ((f * r) / 5000) ** 2), p1 = (rand() + 1) * Math.PI, p2 = (rand() + 1) * Math.PI;
    for (let j = 0; j < len && e > 1e-4; j++) {
      const s = beat ? (Math.sin(p1) + 0.4 * Math.sin(p2)) / 1.4 : Math.sin(p1);
      out[j] += s * e * (j < atkN ? j / atkN : 1);
      e *= k; p1 += w1; p2 += w2;
    }
  }
  // the hammer: 5 ms of noise, low-passed by the pitch
  let lo = 0; const aH = 1 - Math.exp((-TAU * Math.min(5000, f * 3)) / sr), hN = Math.min(len, Math.round(0.005 * sr));
  for (let j = 0; j < hN; j++) { lo += (rand() - lo) * aH; out[j] += lo * B.ham * (1 - j / hN); }
  return fadeOut(peakTo(out, 1), sr);
}

/** One plucked string of `f` Hz (Karplus-Strong), `dec` s to fall 60 dB, peak 1. */
export function pluck(sr: number, f: number, dec = 1.6, seed = 1, o: { bright?: number; pick?: number; lp?: number } = {}): Float32Array {
  const { bright = 0.45, pick = 0.42, lp = 3600 } = o, rand = rng(seed);
  const P = sr / f, S = clamp(0.5 - (f - 300) / 3000, 0.2, 0.5);
  const D = Math.floor(P - S - 0.1), fr = P - S - D, C = (1 - fr) / (1 + fr), g = 10 ** (-3 / (f * dec));
  const buf = new Float32Array(D);
  let l1 = 0;
  for (let n = 0; n < D; n++) { l1 += (rand() - l1) * bright; buf[n] = l1; }
  const pp = Math.max(1, Math.round(pick * D));
  for (let n = D - 1; n >= pp; n--) buf[n] -= buf[n - pp];
  let mean = 0, pk = 0;
  for (let n = 0; n < D; n++) mean += buf[n] / D;
  for (let n = 0; n < D; n++) { buf[n] -= mean; pk = Math.max(pk, Math.abs(buf[n])); }
  for (let n = 0; n < D; n++) buf[n] /= pk || 1;
  const len = Math.round((Math.min(dec, 6) * 1.1 + 0.05) * sr), out = new Float32Array(len), aLP = 1 - Math.exp((-TAU * lp) / sr);
  let prev = 0, apx = 0, apy = 0, idx = 0, lo = 0, dcx = 0, dcy = 0;
  for (let n = 0; n < len; n++) {
    const x = buf[idx], avg = (1 - S) * x + S * prev; prev = x;
    const y = C * avg + apx - C * apy; apx = avg; apy = y;
    buf[idx] = y * g; idx = idx + 1 === D ? 0 : idx + 1;
    lo += (x - lo) * aLP;
    const dc = lo - dcx + 0.995 * dcy; dcx = lo; dcy = dc;
    out[n] = dc * Math.min(1, n / 24);
  }
  return fadeOut(peakTo(out, 1), sr);
}

function peakTo(b: Float32Array, peak: number): Float32Array {
  let m = 0; for (const v of b) m = Math.max(m, Math.abs(v));
  if (m > 1e-9) for (let i = 0; i < b.length; i++) b[i] *= peak / m;
  return b;
}
/** The last 0.2 s fall to nothing: a buffer never ends on a click. */
function fadeOut(b: Float32Array, sr: number): Float32Array {
  const n = Math.min(b.length, Math.round(0.2 * sr));
  for (let i = 0; i < n; i++) b[b.length - 1 - i] *= i / n;
  return b;
}

/** A note of an effect: when (s), what plays it, its pitch (Hz), its level. */
type Hit = readonly [at: number, kind: 'pluck' | MetalKind, f: number, level: number];
/**
 * The effects made of these instruments - the pitches of before (src/core/audio.ts had them as sine tones):
 * - chime (a find, a piece of magic): three chime bells up C6 E6 G6;
 * - good (a right answer): three harp notes up G5 B5 D6, a celesta over the last;
 * - fanfare (a reward): the harp up C5 E5 G5, then the chime bells C6 E6 G6 ringing long.
 */
export const SCORES = {
  chime: [[0, 'chime', 1047, 1], [0.08, 'chime', 1319, 0.85], [0.16, 'chime', 1568, 0.8]],
  good: [[0, 'pluck', 784, 1], [0.1, 'pluck', 988, 0.9], [0.2, 'pluck', 1175, 0.95], [0.2, 'celesta', 2350, 0.25]],
  fanfare: [[0, 'pluck', 523, 0.9], [0.15, 'pluck', 659, 0.9], [0.3, 'pluck', 784, 0.95],
    [0.45, 'chime', 1047, 1], [0.75, 'chime', 1319, 0.9], [0.9, 'chime', 1568, 0.9]],
} as const satisfies Record<string, readonly Hit[]>;
export type BellSfx = keyof typeof SCORES;

/** Samples a second of the buffers the game makes (src/core/audio.ts): the highest partial kept is under 14.4 kHz. */
export const BELL_RATE = 32000;
/**
 * How loud each effect may be: the peak and the loudest 50 ms (RMS) of the sine tones of before (src/core/audio.ts up to
 * 2026-12-13, measured; the music box's at the loudest of its notes), never more - the lead's condition of 2026-12-13
 * «громкость не выше нынешней». An effect is brought as near as it can come to both without passing either
 * (src/core/bells.test.ts renders the tones of before and holds it).
 */
export const LOUDNESS = {
  chime: { peak: 0.7, rms: 0.3 }, good: { peak: 0.54, rms: 0.27 }, fanfare: { peak: 0.74, rms: 0.35 }, note: { peak: 0.45, rms: 0.28 },
} as const;

/** The loudest 50 ms of `b` (RMS) and its peak. */
export function loudness(b: Float32Array, sr: number): { peak: number; rms: number } {
  const w = Math.max(1, Math.round(0.05 * sr));
  let peak = 0, best = 0, sum = 0;
  for (let i = 0; i < b.length; i++) {
    peak = Math.max(peak, Math.abs(b[i]));
    sum += b[i] * b[i];
    if (i >= w) sum -= b[i - w] * b[i - w];
    if (i >= w - 1) best = Math.max(best, sum / w);
  }
  return { peak, rms: Math.sqrt(Math.max(0, best)) };
}
/** `b` scaled as loud as `l` lets it: its peak and its loudest 50 ms each at most as `l`'s. */
function within(b: Float32Array, sr: number, l: { peak: number; rms: number }): Float32Array {
  const m = loudness(b, sr), k = Math.min(l.peak / (m.peak || 1), l.rms / (m.rms || 1));
  for (let i = 0; i < b.length; i++) b[i] *= k;
  return b;
}

/** The whole effect `kind`, mono, at `sr`. */
export function renderSfx(kind: BellSfx, sr: number): Float32Array {
  const notes = SCORES[kind].map(([at, k, f, level], i) => ({ at: Math.round(at * sr), level, s: k === 'pluck' ? pluck(sr, f, kind === 'fanfare' ? 2.2 : 1.4, 11 + i) : bell(sr, f, k, kind === 'fanfare' ? 1.3 : 0.9, 11 + i) }));
  const out = new Float32Array(Math.max(...notes.map((n) => n.at + n.s.length)));
  for (const n of notes) for (let j = 0; j < n.s.length; j++) out[n.at + j] += n.s[j] * n.level;
  return within(out, sr, LOUDNESS[kind]);
}

/** The music box's note of `f` Hz (a ring of mushrooms, singing stones, shells): a celesta, ringing a second. */
export function renderNote(f: number, sr: number): Float32Array {
  return within(bell(sr, f, 'celesta', 1.1, Math.round(f)), sr, LOUDNESS.note);
}
