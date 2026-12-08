/** A place's sounds of nature made into buffers (./nature-sets.ts): what the worker of ./nature.worker.ts answers. Pure. */
import { BEDS, CALLS, NATURE, VARIANTS, type BedId, type CallId } from './nature-sets';

export interface NatureAsk { place: string; seed: number }
export interface NatureMade {
  place: string;
  beds: { id: BedId; data: Float32Array }[];
  calls: { id: CallId; data: Float32Array[] }[];
  /** ms the making took. */
  ms: number;
}

export function makeSet({ place, seed }: NatureAsk): NatureMade {
  const t0 = performance.now(), set = NATURE[place];
  if (!set) return { place, beds: [], calls: [], ms: 0 };
  const beds = set.beds.map((b) => ({ id: b.id, data: BEDS[b.id](seed * 31 + b.id.length) }));
  const calls = set.calls.map((c) => ({ id: c.id, data: Array.from({ length: VARIANTS }, (_, k) => CALLS[c.id](seed * 101 + k + 1)) }));
  return { place, beds, calls, ms: performance.now() - t0 };
}
