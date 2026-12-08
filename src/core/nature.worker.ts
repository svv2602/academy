/**
 * The worker that synthesizes a place's sounds of nature (./nature.ts): the beds and every variant of its calls, made
 * off the frame, handed back as transferred buffers. Its answer carries the time it took.
 */
import { makeSet, type NatureAsk } from './nature-make';

self.onmessage = (e: MessageEvent<NatureAsk>) => {
  const made = makeSet(e.data);
  (self as unknown as Worker).postMessage(made, [...made.beds.map((b) => b.data.buffer), ...made.calls.flatMap((c) => c.data.map((d) => d.buffer))]);
};
