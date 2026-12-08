/**
 * The sounds of nature in the game (the customer's words of 2026-12-08: 12:51 «звуки природы из кода … — делаем», 17:5x
 * on the second samples «звуки ок» - no bed of noise, rare low gusts, the sea's low hum and bubbles): the set of the place
 * she is in (./nature-sets.ts) - its beds looping, mono, in the middle; its calls at their random pauses, each panned to a
 * side. Made off the frame by a worker (./nature.worker.ts); the place plays once its buffers are there, rising over
 * NATURE_FADE s, so entering a world never waits for it nor jolts. A change of place fades the old one out and frees it.
 *
 * Quiet: on the bus of nature (src/core/audio.ts, the effects' volume × NATURE_SHARE), and down to DUCK while a line
 * sounds - the cat and the residents are always heard over it. The night (src/game/daytime.ts, 0..1) blends each bed and
 * call from its gain by day to its gain by night: the birds go, the crickets and the owl come. A hidden page stops it
 * with all the sound (the context is suspended; the calls are timed by the context's clock and wait with it).
 * Nothing is saved.
 */
import { natureOut } from './audio';
import { RATE } from './nature-dsp';
import { makeSet, type NatureAsk, type NatureMade } from './nature-make';
import { FIRST, gainAt, NATURE, type BedUse, type CallUse } from './nature-sets';

/** s: a place rises over this once ready; a place left fades out over OUT. */
export const NATURE_FADE = 2, OUT = 0.5;
/** The share of nature while a line sounds, and how fast it goes there and back (the time constant, s). */
export const DUCK = 0.4, DUCK_TAU = 0.1;

interface Live {
  place: string;
  bus: GainNode; duck: GainNode;
  beds: { use: BedUse; src: AudioBufferSourceNode; gain: GainNode }[];
  calls: { use: CallUse; bufs: AudioBuffer[]; next: number }[];
}

/** What the walkthrough reads (`__game.nature()`): the place playing, how it was made and what it holds. */
export const natureState = {
  place: null as string | null, ready: false, beds: 0, calls: 0,
  /** ms the making took, MB of the buffers, whether a worker made them (not the frame). */
  ms: 0, mb: 0, inWorker: false,
  /** Calls played since the place was ready; whether nature is down under a line now. */
  played: 0, ducked: false,
  /** Every place made since the page was loaded. */
  made: [] as { place: string; ms: number; mb: number; inWorker: boolean }[],
};

let want: string | null = null, live: Live | null = null, worker: Worker | null | undefined, seed = 1;
let rand = 0x2545f491;
const random = () => { rand = (Math.imul(rand, 1103515245) + 12345) & 0x7fffffff; return rand / 2147483648; };

function fadeOut(l: Live, ctx: AudioContext) {
  const t = ctx.currentTime;
  l.bus.gain.cancelScheduledValues(t); l.bus.gain.setValueAtTime(l.bus.gain.value, t); l.bus.gain.linearRampToValueAtTime(0, t + OUT);
  setTimeout(() => { for (const b of l.beds) { b.src.stop(); b.src.disconnect(); b.gain.disconnect(); } l.duck.disconnect(); l.bus.disconnect(); }, (OUT + 0.1) * 1000);
}

function build(made: NatureMade, inWorker: boolean) {
  const o = natureOut();
  if (!o || made.place !== want) return;
  const { ctx, out } = o, set = NATURE[made.place];
  const buffer = (d: Float32Array) => { const b = ctx.createBuffer(1, d.length, RATE); b.copyToChannel(d as Float32Array<ArrayBuffer>, 0); return b; };
  const bus = ctx.createGain(), duck = ctx.createGain();
  bus.gain.setValueAtTime(0, ctx.currentTime); bus.gain.linearRampToValueAtTime(1, ctx.currentTime + NATURE_FADE);
  duck.connect(bus); bus.connect(out);
  const beds = made.beds.map((b, i) => {
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buffer(b.data); src.loop = true;
    gain.gain.value = 0;
    src.connect(gain); gain.connect(duck); src.start();
    return { use: set.beds[i], src, gain };
  });
  const calls = made.calls.map((c, i) => ({ use: set.calls[i], bufs: c.data.map(buffer), next: ctx.currentTime + Math.min(set.calls[i].every[0], FIRST) * random() }));
  const samples = made.beds.reduce((a, b) => a + b.data.length, 0) + made.calls.reduce((a, c) => a + c.data.reduce((x, d) => x + d.length, 0), 0);
  live = { place: made.place, bus, duck, beds, calls };
  const mb = +(samples * 4 / 1e6).toFixed(2);
  Object.assign(natureState, { place: made.place, ready: true, beds: beds.length, calls: calls.length, ms: Math.round(made.ms), mb, inWorker, played: 0 });
  natureState.made.push({ place: made.place, ms: Math.round(made.ms), mb, inWorker });
}

function ask(place: string) {
  const a: NatureAsk = { place, seed: seed++ };
  if (worker === undefined) {
    try { worker = typeof Worker === 'undefined' ? null : new Worker(new URL('./nature.worker.ts', import.meta.url), { type: 'module' }); } catch { worker = null; }
    worker?.addEventListener('message', (e: MessageEvent<NatureMade>) => build(e.data, true));
  }
  // no worker (a test, an old browser): made at the next idle moment, off the frame that asked
  if (worker) worker.postMessage(a); else setTimeout(() => build(makeSet(a), false), 0);
}

/**
 * Each frame: `place` - the id of the place she is in (a place with no set is silent); `night` 0..1 (0 - the parent's
 * «always the day»); `speaking` - a line sounds now.
 */
export function tickNature(place: string | null, night: number, speaking: boolean) {
  const o = natureOut();
  if (!o) return;
  const { ctx } = o;
  if (place !== want) {
    want = place;
    if (live) { fadeOut(live, ctx); live = null; }
    Object.assign(natureState, { place, ready: false, beds: 0, calls: 0 });
    if (place && NATURE[place]) ask(place);
  }
  if (!live) return;
  const t = ctx.currentTime;
  for (const b of live.beds) b.gain.gain.setTargetAtTime(gainAt(b.use, night), t, 0.5);
  if (speaking !== natureState.ducked) { natureState.ducked = speaking; live.duck.gain.setTargetAtTime(speaking ? DUCK : 1, t, DUCK_TAU); }
  for (const c of live.calls) {
    if (t < c.next) continue;
    c.next = t + c.use.every[0] + (c.use.every[1] - c.use.every[0]) * random();
    const g = gainAt(c.use, night);
    if (g <= 0.001) continue;
    const src = ctx.createBufferSource(), pan = ctx.createStereoPanner(), gain = ctx.createGain();
    src.buffer = c.bufs[Math.floor(random() * c.bufs.length)];
    pan.pan.value = (random() * 2 - 1) * c.use.pan; gain.gain.value = g;
    src.connect(pan); pan.connect(gain); gain.connect(live.duck);
    src.onended = () => { src.disconnect(); pan.disconnect(); gain.disconnect(); };
    src.start(t);
    natureState.played++;
  }
}
