/** The sounds of nature in the game (./nature.ts), on a pretended audio context. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const param = () => ({ value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() });
const node = () => ({ connect: vi.fn(), disconnect: vi.fn() });
const ctx = {
  currentTime: 0,
  createGain: vi.fn(() => ({ ...node(), gain: param() })),
  createBufferSource: vi.fn(() => ({ ...node(), buffer: null, loop: false, start: vi.fn(), stop: vi.fn(), onended: null })),
  createStereoPanner: vi.fn(() => ({ ...node(), pan: param() })),
  createBuffer: vi.fn((_c: number, n: number) => ({ length: n, copyToChannel: vi.fn() })),
};
const out = node();
vi.mock('./audio', () => ({ natureOut: () => ({ ctx, out }) }));

const { DUCK, natureState, tickNature } = await import('./nature');
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('the sounds of nature in the game', () => {
  beforeEach(() => { ctx.currentTime = 0; });

  it('a place is made off the frame that asks, then its beds loop and rise; a line takes it down; a place left fades', async () => {
    tickNature('fairy', 0, false);
    expect(natureState.ready).toBe(false);
    await flush();
    expect(natureState).toMatchObject({ place: 'fairy', ready: true, beds: 2, calls: 4, inWorker: false });
    expect(natureState.mb).toBeGreaterThan(0.5);
    expect(natureState.mb).toBeLessThan(3);
    const sources = ctx.createBufferSource.mock.results.map((r) => r.value);
    expect(sources.filter((s) => s.loop)).toHaveLength(2);
    // a line: down to DUCK, and back
    tickNature('fairy', 0, true);
    const duck = ctx.createGain.mock.results.map((r) => r.value).find((g) => g.gain.setTargetAtTime.mock.calls.some((c: number[]) => c[0] === DUCK));
    expect(duck).toBeDefined();
    tickNature('fairy', 0, false);
    expect(duck.gain.setTargetAtTime.mock.calls.at(-1)[0]).toBe(1);
    // the calls come by the context's clock
    ctx.currentTime = 30;
    tickNature('fairy', 0, false);
    expect(natureState.played).toBeGreaterThan(0);
    // another place: the old one fades out, the new one is asked for
    tickNature('sea', 0, false);
    expect(natureState).toMatchObject({ place: 'sea', ready: false });
    await flush();
    expect(natureState).toMatchObject({ place: 'sea', ready: true, beds: 1, calls: 1 });
    expect(natureState.made.map((m) => m.place)).toEqual(['fairy', 'sea']);
  });

  it('a place with no set is silent', async () => {
    tickNature('probe', 0, false);
    await flush();
    expect(natureState).toMatchObject({ place: 'probe', ready: false });
  });
});
