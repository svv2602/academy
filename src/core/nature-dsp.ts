/**
 * The sounds of nature, synthesized (the customer's word of 2026-12-08 12:51 «звуки природы из кода … — делаем»): no
 * file, no sample - noise, filters and oscillators written into Float32 buffers, mono, at RATE. Pure: no DOM, no Web
 * Audio, so a worker can run it, and Node too (tools/nature-render.mjs renders the samples the customer hears).
 *
 * The ways of the DSP follow the sound bank of «Sunward Roads» (github.com/Cryptopiy/Claude-Opus-5.5-Effort-Test-Racing-
 * Games, games/6-ultracode-sunward-roads/scripts/audio/sfx_bank.gd, MIT; CREDITS.md): a seeded noise, a smooth random
 * curve, one-pole low and high passes, the RBJ band-pass, a two-pole resonator, the Chamberlin state-variable filter with
 * a cutoff per sample, a train of decaying sparks, and the fold of a loop's tail over its head. Its sounds are not taken
 * (they are CC BY 4.0): every bed and call here is our own.
 */

/** Samples a second of every buffer here. */
export const RATE = 22050;
/** s: a bed's loop, and the fold of its tail over its head. */
export const BED_S = 8, FOLD_S = 0.6;
const TAU = Math.PI * 2;

/** A seeded linear-congruential generator in -1..1 (the same seed, the same sound on every device). */
export function rng(seed: number): () => number {
  let s = (seed * 7919 + 17) & 0x7fffffff;
  return () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 1073741824 - 1; };
}
export function noise(n: number, seed: number): Float32Array {
  const b = new Float32Array(n), r = rng(seed);
  for (let i = 0; i < n; i++) b[i] = r();
  return b;
}
/** A smooth random curve in -1..1: cosine steps between random points `hz` times a second. */
export function smooth(n: number, hz: number, seed: number): Float32Array {
  const step = Math.max(RATE / hz, 2), pts = noise(Math.floor(n / step) + 3, seed + 101), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { const f = i / step, j = Math.floor(f), t = 0.5 - 0.5 * Math.cos(Math.PI * (f - j)); b[i] = pts[j] + (pts[j + 1] - pts[j]) * t; }
  return b;
}
export function lp(b: Float32Array, fc: number): Float32Array {
  const k = 1 - Math.exp(-TAU * fc / RATE); let y = 0;
  for (let i = 0; i < b.length; i++) { y += (b[i] - y) * k; b[i] = y; }
  return b;
}
export function hp(b: Float32Array, fc: number): Float32Array {
  const k = 1 - Math.exp(-TAU * fc / RATE); let y = 0;
  for (let i = 0; i < b.length; i++) { y += (b[i] - y) * k; b[i] -= y; }
  return b;
}
/** The RBJ band-pass, 0 dB at its peak. */
export function bp(b: Float32Array, fc: number, q: number): Float32Array {
  const w = TAU * fc / RATE, alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha, b0 = alpha / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - alpha) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < b.length; i++) { const x = b[i], y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; b[i] = y; }
  return b;
}
/** A two-pole resonator ringing at `f` with quality `q`, normalised. */
export function reso(b: Float32Array, f: number, q: number): Float32Array {
  const w = TAU * f / RATE, r = Math.exp(-Math.PI * (f / q) / RATE), a1 = 2 * r * Math.cos(w), a2 = r * r;
  const g = (1 - r) * Math.sqrt(1 + r * r - 2 * r * Math.cos(2 * w));
  let y1 = 0, y2 = 0;
  for (let i = 0; i < b.length; i++) { const y = a1 * y1 - a2 * y2 + b[i] * g; y2 = y1; y1 = y; b[i] = y; }
  return b;
}
/** The Chamberlin state-variable filter, its cutoff per sample: low-pass (`band` false) or band-pass. */
export function svf(b: Float32Array, cut: (i: number) => number, q: number, band = false): Float32Array {
  const damp = 1 / q, fmax = (Math.sqrt(damp * damp + 4) - damp) * 0.9;
  let lo = 0, bd = 0;
  for (let i = 0; i < b.length; i++) {
    const f = Math.min(2 * Math.sin(Math.PI * Math.min(cut(i), RATE * 0.25) / RATE), fmax);
    lo += f * bd; const hi = b[i] - lo - damp * bd; bd += f * hi; b[i] = band ? bd : lo;
  }
  return b;
}
/** A train of decaying sparks: `density` a second, each dying in `decay` s. */
export function sparks(n: number, density: number, decay: number, seed: number): Float32Array {
  const b = new Float32Array(n), k = Math.exp(-1 / (decay * RATE)), p = density / RATE, r = rng(seed);
  let e = 0;
  for (let i = 0; i < n; i++) { if ((r() + 1) / 2 < p) e += ((r() + 1) / 2) ** 2; e *= k; b[i] = e; }
  return b;
}
/** Folds the last `fold` samples over the head: the loop point is seamless (equal power, as for noise). */
export function loopify(b: Float32Array, fold: number): Float32Array {
  const n = b.length - fold, out = b.slice(0, n);
  for (let i = 0; i < fold; i++) { const t = i / fold; out[i] = b[i] * Math.sqrt(t) + b[n + i] * Math.sqrt(1 - t); }
  return out;
}
export function normalize(b: Float32Array, peak: number): Float32Array {
  let m = 0; for (const v of b) m = Math.max(m, Math.abs(v));
  if (m > 1e-6) for (let i = 0; i < b.length; i++) b[i] *= peak / m;
  return b;
}

// ---------------------------------------------------------------- beds: loops of BED_S s, mono

const bedLength = () => Math.round((BED_S + FOLD_S) * RATE);
const bed = (make: (n: number) => Float32Array, peak: number) => normalize(loopify(make(bedLength()), Math.round(FOLD_S * RATE)), peak);

/** A light wind in the grass: a low-passed noise whose cutoff wanders, a slow swell, a rustle now and then. */
export function breeze(seed: number): Float32Array {
  return bed((n) => {
    const swell = smooth(n, 0.11, seed), wander = smooth(n, 0.15, seed + 1), gate = smooth(n, 0.6, seed + 2);
    const air = svf(noise(n, seed + 3), (i) => 380 + 220 * wander[i], 0.7), rustle = lp(hp(noise(n, seed + 4), 2600), 6000);
    const b = new Float32Array(n);
    for (let i = 0; i < n; i++) { const g = Math.max(gate[i], 0); b[i] = air[i] * 2.2 * (0.45 + 0.55 * (0.5 + 0.5 * swell[i])) + rustle[i] * 0.12 * g * g; }
    return b;
  }, 0.7);
}
/** The wind in the leaves of a forest: a band of rustle that grows with each gust over a low body. */
export function leaves(seed: number): Float32Array {
  return bed((n) => {
    const gust = smooth(n, 0.14, seed), shimmer = smooth(n, 1.3, seed + 1);
    const rustle = lp(bp(noise(n, seed + 2), 1200, 0.9), 3500), body = lp(lp(noise(n, seed + 3), 220), 220);
    const b = new Float32Array(n);
    for (let i = 0; i < n; i++) { const g = 0.3 + 0.7 * (0.5 + 0.5 * gust[i]) ** 1.4; b[i] = rustle[i] * 0.6 * g * (0.75 + 0.25 * shimmer[i]) + body[i] * 7 * (0.5 + 0.5 * g); }
    return b;
  }, 0.7);
}
/** Under the sea: a muffled low rumble that rises and falls, the water heard from inside. */
export function underwater(seed: number): Float32Array {
  return bed((n) => {
    const swell = smooth(n, 0.08, seed), body = lp(lp(lp(noise(n, seed + 1), 160), 160), 160);
    const hush = bp(noise(n, seed + 2), 420, 0.8);
    const b = new Float32Array(n);
    for (let i = 0; i < n; i++) { const s = 0.55 + 0.45 * (0.5 + 0.5 * swell[i]); b[i] = (body[i] * 14 + hush[i] * 0.35) * s; }
    return b;
  }, 0.7);
}
/** The wind high over the islands: a soft whistle that wanders in pitch, a low body, gusts. */
export function highWind(seed: number): Float32Array {
  return bed((n) => {
    const gust = smooth(n, 0.17, seed), tone = smooth(n, 0.23, seed + 1);
    const whistle = svf(noise(n, seed + 2), (i) => 620 + 200 * tone[i], 6, true), body = lp(lp(noise(n, seed + 3), 200), 200);
    const b = new Float32Array(n);
    for (let i = 0; i < n; i++) { const g = 0.25 + 0.75 * (0.5 + 0.5 * gust[i]) ** 1.5; b[i] = (whistle[i] * 1.1 + body[i] * 7) * g; }
    return b;
  }, 0.7);
}
/** Crickets at night: a few singers, each a 4.4-5 kHz tone chirping in groups of pulses at its own pace. */
export function crickets(seed: number): Float32Array {
  return bed((n) => {
    const b = new Float32Array(n), r = rng(seed);
    for (let c = 0; c < 4; c++) {
      const f = 4400 + 600 * (r() + 1) / 2, every = 0.55 + 0.5 * (r() + 1) / 2, pulses = 3 + Math.floor(2 * (r() + 1) / 2), gain = 0.5 + 0.5 * (r() + 1) / 2;
      const start = (r() + 1) / 2 * every;
      for (let t0 = start; t0 < n / RATE; t0 += every * (0.92 + 0.16 * (r() + 1) / 2)) {
        for (let p = 0; p < pulses; p++) {
          const s0 = Math.floor((t0 + p * 0.034) * RATE), len = Math.floor(0.022 * RATE);
          for (let i = 0; i < len && s0 + i < n; i++) { const env = Math.sin(Math.PI * i / len); b[s0 + i] += Math.sin(TAU * f * i / RATE) * env * gain; }
        }
      }
    }
    return b;
  }, 0.6);
}
/** Water lapping at a shore: a low wash that comes and goes. */
export function lapping(seed: number): Float32Array {
  return bed((n) => {
    const wave = smooth(n, 0.35, seed), wash = bp(noise(n, seed + 1), 650, 0.7);
    const b = new Float32Array(n);
    for (let i = 0; i < n; i++) b[i] = wash[i] * Math.max(0, wave[i]) ** 1.5;
    return b;
  }, 0.6);
}

/**
 * Wind without a hiss (the customer of 2026-12-08 17:5x: «есть фоновый шум - его можно убрать?»): silence most of the
 * loop, and `count` soft gusts in it - a noise taken down to its low part (three low passes at `fc` Hz), rising and
 * falling over 2-3 s. No constant bed of noise, nothing high.
 */
export function gusts(seed: number, count = 1, fc = 260): Float32Array {
  const n = Math.round(BED_S * RATE), b = new Float32Array(n), r = rng(seed), body = lp(lp(lp(noise(n, seed + 1), fc), fc), fc);
  for (let k = 0; k < count; k++) {
    const len = Math.floor((2 + (r() + 1) / 2) * RATE), at = Math.floor(((k + 0.15 + 0.5 * (r() + 1) / 2) / count) * (n - len));
    for (let i = 0; i < len; i++) b[at + i] += body[at + i] * Math.sin(Math.PI * i / len) ** 2;
  }
  return normalize(b, 0.6);
}
/** The sea heard from under water, without a hiss: a low hum of two tones a little apart, breathing slowly. */
export function hum(seed: number): Float32Array {
  const n = Math.round(BED_S * RATE), b = new Float32Array(n), r = rng(seed), f = 58 + 6 * (r() + 1) / 2;
  // whole cycles in the loop: the tones and the breath meet themselves at the loop point
  const f1 = Math.round(f * BED_S) / BED_S, f2 = Math.round(f * 1.5 * BED_S) / BED_S, breath = 1 / BED_S;
  for (let i = 0; i < n; i++) { const t = i / RATE; b[i] = (Math.sin(TAU * f1 * t) + 0.35 * Math.sin(TAU * f2 * t)) * (0.6 + 0.4 * Math.sin(TAU * breath * t)); }
  return normalize(b, 0.5);
}

// ---------------------------------------------------------------- calls: short, mono, played now and then

/** A tone gliding from `f0` to `f1` Hz over `s` seconds, a soft envelope, `vib` - a vibrato of that many Hz. */
function glide(f0: number, f1: number, s: number, vib = 0, vibDepth = 0): Float32Array {
  const n = Math.floor(s * RATE), b = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n, f = f0 + (f1 - f0) * t + (vib ? Math.sin(TAU * vib * i / RATE) * vibDepth : 0);
    ph += TAU * f / RATE;
    b[i] = Math.sin(ph) * Math.sin(Math.PI * t) ** 0.7;
  }
  return b;
}
/** Notes laid one after another with gaps (s). */
function phrase(notes: Float32Array[], gaps: number[]): Float32Array {
  const total = notes.reduce((a, b, i) => a + b.length + Math.floor((gaps[i] ?? 0) * RATE), 0), out = new Float32Array(total);
  let at = 0;
  notes.forEach((nt, i) => { out.set(nt, at); at += nt.length + Math.floor((gaps[i] ?? 0) * RATE); });
  return out;
}
/** A bird: three kinds of song - a quick trill, a two-tone whistle, a falling chirp; `low` sings lower (a forest's). */
export function bird(seed: number, kind: 0 | 1 | 2, low = 1): Float32Array {
  const r = rng(seed), k = low * (0.92 + 0.16 * (r() + 1) / 2);
  if (kind === 0) {
    const n = 5 + Math.floor(3 * (r() + 1) / 2);
    return normalize(phrase(Array.from({ length: n }, () => glide(3200 * k, 4100 * k, 0.045)), Array(n).fill(0.025)), 0.8);
  }
  if (kind === 1) return normalize(phrase([glide(3600 * k, 3500 * k, 0.16), glide(2700 * k, 2650 * k, 0.22)], [0.08]), 0.8);
  return normalize(phrase([glide(4200 * k, 2900 * k, 0.09), glide(3900 * k, 2700 * k, 0.09), glide(3600 * k, 2500 * k, 0.12)], [0.06, 0.06]), 0.8);
}
/** An owl: two soft hoots and a longer one, round and low. */
export function owl(seed: number): Float32Array {
  const r = rng(seed), f = 360 + 40 * (r() + 1) / 2;
  const hoot = (s: number) => lp(glide(f * 1.04, f, s, 5, 6), 900);
  return normalize(phrase([hoot(0.3), hoot(0.25), hoot(0.7)], [0.35, 0.2]), 0.8);
}
/** A woodpecker: a burst of knocks on wood, a resonance of the trunk under each. */
export function woodpecker(seed: number): Float32Array {
  const r = rng(seed), n = Math.floor(0.9 * RATE), knocks = new Float32Array(n), count = 10 + Math.floor(6 * (r() + 1) / 2);
  for (let k = 0; k < count; k++) knocks[Math.floor(k * RATE / 17)] = 1 - k / (count * 1.4);
  return normalize(reso(reso(knocks, 1150, 9), 1150, 9), 0.7);
}
/** A bubble rising: a tone sliding up as it dies. */
export function bubble(seed: number): Float32Array {
  const r = rng(seed), f0 = 380 + 400 * (r() + 1) / 2, n = Math.floor(0.09 * RATE), b = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / n; ph += TAU * f0 * (1 + 1.8 * t) / RATE; b[i] = Math.sin(ph) * Math.exp(-5 * t) * Math.min(1, i / 40); }
  return normalize(b, 0.7);
}
/** A little bell, as a drop of sugar ringing: three partials dying slowly, the pitch of a pentatonic scale. */
export function chime(seed: number): Float32Array {
  const r = rng(seed), scale = [1568, 1760, 2093, 2349, 2637, 3136], f = scale[Math.floor((r() + 1) / 2 * scale.length) % scale.length];
  const n = Math.floor(1.6 * RATE), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / RATE; b[i] = (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-3 * t) + 0.2 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-6 * t)) * Math.exp(-2.2 * t) * Math.min(1, i / 30); }
  return normalize(b, 0.6);
}
/** A gull far away over the islands: a call falling and wavering, softened by the distance. */
export function farGull(seed: number): Float32Array {
  const r = rng(seed), k = 0.9 + 0.2 * (r() + 1) / 2;
  return normalize(lp(phrase([glide(1500 * k, 1000 * k, 0.32, 9, 40), glide(1450 * k, 950 * k, 0.28, 9, 40)], [0.12]), 1800), 0.6);
}
/** A splash of a fish in a pond: a short burst of water. */
export function splash(seed: number): Float32Array {
  const n = Math.floor(0.25 * RATE), b = bp(noise(n, seed), 900, 0.9);
  for (let i = 0; i < n; i++) b[i] *= Math.exp(-14 * i / n) * Math.min(1, i / 60);
  return normalize(b, 0.6);
}
