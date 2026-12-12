/**
 * What nature sounds like in each place (the customer's word of 2026-12-08 12:51; the lead's plan: a set of its own for
 * each world, the hub and «Моя галявина»; the night by src/game/daytime.ts - quieter, other voices): the beds that loop
 * and the calls that come now and then, each with its gain by day and by night (`night` 0..1 blends them). Pure: the
 * game's mixer (src/core/nature.ts) and the offline render of the samples (`renderMix`) read the same table.
 */
import { bird, bubble, breeze, chime, crickets, farGull, gusts, highWind, hum, lapping, leaves, owl, RATE, splash, underwater, woodpecker } from './nature-dsp';

export type BedId = 'breeze' | 'leaves' | 'underwater' | 'highWind' | 'crickets' | 'lapping' | 'gusts' | 'gustsHigh' | 'hum';
export type CallId = 'birdTrill' | 'birdWhistle' | 'birdChirp' | 'birdLow' | 'owl' | 'woodpecker' | 'bubble' | 'chime' | 'farGull' | 'splash';

/** The makers of the beds and of the calls (a call has a few variants by its seed). */
export const BEDS: Readonly<Record<BedId, (seed: number) => Float32Array>> = {
  breeze, leaves, underwater, highWind, crickets, lapping,
  // without a hiss (the customer of 2026-12-08 17:5x): rare low gusts, the sea's low hum
  gusts: (s) => gusts(s, 1, 240), gustsHigh: (s) => gusts(s, 2, 320), hum,
};
export const CALLS: Readonly<Record<CallId, (seed: number) => Float32Array>> = {
  birdTrill: (s) => bird(s, 0), birdWhistle: (s) => bird(s, 1), birdChirp: (s) => bird(s, 2), birdLow: (s) => bird(s, (s % 3) as 0 | 1 | 2, 0.8),
  owl, woodpecker, bubble, chime, farGull, splash,
};
/** Variants of each call made for a place (seeds 1..VARIANTS). */
export const VARIANTS = 3;

export interface BedUse { id: BedId; day: number; night: number }
export interface CallUse {
  id: CallId; day: number; night: number;
  /** s between two calls of it, at random within. */
  every: readonly [number, number];
  /** How far to the sides it may sound (0 - in the middle, 1 - fully to a side). */
  pan: number;
}
export interface NatureSet { beds: readonly BedUse[]; calls: readonly CallUse[] }

const BIRDS = (g: number, every: readonly [number, number]): CallUse[] => (['birdTrill', 'birdWhistle', 'birdChirp'] as const).map((id) => ({ id, day: g, night: 0, every: [every[0] * 3, every[1] * 3] as const, pan: 0.8 }));
const MEADOW: NatureSet = {
  beds: [{ id: 'gusts', day: 0.7, night: 0.4 }, { id: 'crickets', day: 0, night: 0.55 }],
  calls: [...BIRDS(0.5, [2, 7]), { id: 'owl', day: 0, night: 0.55, every: [40, 90], pan: 0.7 }],
};

/** The sets by the place (the world's id, src/worlds/index.ts, or its frame's `natureKey`, src/game/loop.ts): a place not here is silent. */
export const NATURE: Readonly<Record<string, NatureSet>> = {
  fairy: MEADOW,
  glade: MEADOW,
  hub: { beds: [{ id: 'gusts', day: 0.6, night: 0.35 }, { id: 'crickets', day: 0, night: 0.5 }], calls: [...BIRDS(0.4, [3, 9]), { id: 'owl', day: 0, night: 0.5, every: [45, 100], pan: 0.7 }] },
  forest: {
    beds: [{ id: 'gusts', day: 0.8, night: 0.45 }, { id: 'crickets', day: 0, night: 0.45 }],
    calls: [{ id: 'birdLow', day: 0.5, night: 0, every: [4, 12], pan: 0.8 }, { id: 'woodpecker', day: 0.35, night: 0, every: [25, 50], pan: 0.9 }, { id: 'owl', day: 0, night: 0.6, every: [30, 70], pan: 0.7 }],
  },
  sea: { beds: [{ id: 'hum', day: 0.6, night: 0.45 }], calls: [{ id: 'bubble', day: 0.35, night: 0.25, every: [0.6, 3], pan: 0.7 }] },
  sweet: {
    beds: [{ id: 'gusts', day: 0.4, night: 0.25 }, { id: 'crickets', day: 0, night: 0.35 }],
    calls: [{ id: 'chime', day: 0.3, night: 0.15, every: [3, 9], pan: 0.8 }],
  },
  sky: {
    beds: [{ id: 'gustsHigh', day: 0.8, night: 0.5 }, { id: 'crickets', day: 0, night: 0.25 }],
    calls: [{ id: 'farGull', day: 0.3, night: 0, every: [8, 20], pan: 0.9 }],
  },
  // «Заповідник» by its land (the world's `natureKey`, src/worlds/reserve/land-sound.ts): the yard a meadow's; the forest
  // low birds and a woodpecker, an owl at night; the steppe larks' trills over crickets day and night; the shore far
  // gulls and splashes; the desert a high wind, rare, crickets at night; the polar land a high wind and a splash now and
  // then from the ice holes, no birds
  'reserve:yard': MEADOW,
  'reserve:forest': {
    beds: [{ id: 'gusts', day: 0.7, night: 0.4 }, { id: 'crickets', day: 0, night: 0.4 }],
    calls: [{ id: 'birdLow', day: 0.5, night: 0, every: [4, 12], pan: 0.8 }, { id: 'woodpecker', day: 0.35, night: 0, every: [20, 45], pan: 0.9 }, { id: 'owl', day: 0, night: 0.6, every: [30, 70], pan: 0.7 }],
  },
  'reserve:steppe': {
    beds: [{ id: 'gusts', day: 0.5, night: 0.3 }, { id: 'crickets', day: 0.3, night: 0.55 }],
    calls: [{ id: 'birdTrill', day: 0.45, night: 0, every: [3, 9], pan: 0.8 }],
  },
  'reserve:shore': {
    beds: [{ id: 'gusts', day: 0.6, night: 0.4 }],
    calls: [{ id: 'farGull', day: 0.45, night: 0.1, every: [5, 14], pan: 0.9 }, { id: 'splash', day: 0.3, night: 0.25, every: [6, 16], pan: 0.7 }],
  },
  'reserve:desert': {
    beds: [{ id: 'gustsHigh', day: 0.45, night: 0.3 }, { id: 'crickets', day: 0, night: 0.45 }],
    calls: [],
  },
  'reserve:polar': {
    beds: [{ id: 'gustsHigh', day: 0.7, night: 0.55 }],
    calls: [{ id: 'splash', day: 0.25, night: 0.2, every: [10, 25], pan: 0.7 }],
  },
};

/** s: the first of each call comes within this. */
export const FIRST = 12;
/** The gain of a bed or a call at `night` 0..1. */
export const gainAt = (u: { day: number; night: number }, night: number) => u.day + (u.night - u.day) * night;

/**
 * The set of a place rendered offline for `seconds` s at `night` 0..1 (the samples the customer hears, the tests): the
 * beds looping in the middle, the calls at their random pauses, each panned (equal power) to its own side. Stereo, -1..1.
 */
export function renderMix(set: NatureSet, night: number, seconds: number, seed = 1): { l: Float32Array; r: Float32Array } {
  const n = Math.floor(seconds * RATE), l = new Float32Array(n), r = new Float32Array(n);
  for (const b of set.beds) {
    const g = gainAt(b, night);
    if (g <= 0) continue;
    const loop = BEDS[b.id](seed * 31 + b.id.length);
    for (let i = 0; i < n; i++) { const v = loop[i % loop.length] * g * Math.SQRT1_2; l[i] += v; r[i] += v; }
  }
  let s = seed * 977 + 13;
  const rand = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 2147483648; };
  for (const c of set.calls) {
    const g = gainAt(c, night);
    if (g <= 0) continue;
    const variants = Array.from({ length: VARIANTS }, (_, k) => CALLS[c.id](seed * 101 + k + 1));
    // the first of a call within FIRST s (an owl does not wait a minute for the night to begin), then at its pauses
    for (let t = Math.min(c.every[0], FIRST) * rand(); t < seconds; t += c.every[0] + (c.every[1] - c.every[0]) * rand()) {
      const v = variants[Math.floor(rand() * VARIANTS)], pan = (rand() * 2 - 1) * c.pan, a = (pan + 1) * Math.PI / 4;
      const gl = Math.cos(a) * g, gr = Math.sin(a) * g, at = Math.floor(t * RATE);
      for (let i = 0; i < v.length && at + i < n; i++) { l[at + i] += v[i] * gl; r[at + i] += v[i] * gr; }
    }
  }
  let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(l[i]), Math.abs(r[i]));
  if (m > 0.95) for (let i = 0; i < n; i++) { l[i] *= 0.95 / m; r[i] *= 0.95 / m; }
  return { l, r };
}
