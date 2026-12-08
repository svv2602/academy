// @vitest-environment happy-dom
/**
 * The juice of the screen (src/ui/juice.ts): a layer that never takes a tap and draws only while something flies; the
 * spring on `scale`, quieter with «reduce motion»; the flash of stars won (not of the save's count), the gift card's pop.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

type Juice = typeof import('./juice');
let j: Juice;
let ui: typeof import('./ui');
let cards: typeof import('./choice-card');
let frames: FrameRequestCallback[] = [];
let now = 0, reduce = false;
const g = globalThis as Record<string, unknown>;

/** Runs the queued frames `n` times, `ms` apart. */
const run = (n: number, ms = 50) => { for (let i = 0; i < n; i++) { const f = frames; frames = []; now += ms; f.forEach((cb) => cb(now)); } };

beforeAll(async () => {
  g.__BUILD_DATE__ = '2026-12-08'; g.__BUILD_COMMIT__ = 'abc1234';
  document.body.innerHTML = '<div id="hud"><span class="pill"><b id="stars">0</b></span><span class="pill"><b id="crystals">0</b></span></div><div id="bubble"></div>';
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => new Proxy({}, { get: () => () => {}, set: () => true }) as never);
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.push(cb); return frames.length; });
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce && q.includes('reduce'), media: q }));
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  j = await import('./juice');
  ui = await import('./ui');
  cards = await import('./choice-card');
  j.installJuice();
});
beforeEach(() => { j.juiceState.on = true; reduce = false; run(40); });
afterEach(() => { document.getElementById('trade')?.remove(); });

const press = (b: Element) => b.dispatchEvent(new (window as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 80 }));
const button = () => { const b = document.createElement('button'); b.textContent = 'ok'; document.body.appendChild(b); return b; };

describe('the layer', () => {
  it('is a canvas straight under the body that takes no tap, and draws only while something flies', () => {
    const before = j.juiceState.bursts;
    press(button());
    const fx = document.getElementById('fx')!;
    expect(fx.localName).toBe('canvas');
    expect(fx.parentElement).toBe(document.body);
    expect(fx.style.pointerEvents).toBe('none');
    expect(fx.style.position).toBe('fixed');
    expect(j.juiceState.bursts).toBe(before + 1);
    expect(j.juiceState.live).toBe(j.BURST[0]);
    expect(j.juiceState.running).toBe(true);
    run(20);                                   // 1 s: every piece gone
    expect(j.juiceState.live).toBe(0);
    expect(j.juiceState.running).toBe(false);  // the loop stopped
    expect(frames).toHaveLength(0);
  });
  it('keeps at most MAX_PARTS pieces', () => {
    for (let i = 0; i < 20; i++) j.burst(10, 10);
    expect(j.juiceState.live).toBe(j.MAX_PARTS);
  });
  it('does nothing when off (under ?debug until the walkthrough turns it on)', () => {
    j.juiceState.on = false;
    const s = { ...j.juiceState };
    const b = button(), anim = vi.fn();
    (b as unknown as { animate: unknown }).animate = anim;
    press(b); j.flash(1, 1); j.pop(1, 1);
    expect([j.juiceState.springs, j.juiceState.bursts, j.juiceState.flashes, j.juiceState.pops]).toEqual([s.springs, s.bursts, s.flashes, s.pops]);
    expect(anim).not.toHaveBeenCalled();
    expect(j.juiceState.live).toBe(0);
  });
});

describe('the spring of a pressed button', () => {
  const springOf = () => {
    const b = button(), anim = vi.fn();
    (b as unknown as { animate: unknown }).animate = anim;
    press(b);
    return anim.mock.calls[0] as [Record<string, string>[], { duration: number }];
  };
  it('moves `scale` only (a button\'s own transform - pressed down, picked - stays)', () => {
    const [kf] = springOf();
    for (const f of kf) expect(Object.keys(f)).toEqual(['scale']);
    expect(kf.some((f) => Number(f.scale) > 1)).toBe(true);   // a bounce past its size
  });
  it('is barely seen with «reduce motion», with a third of the pieces and no rays', () => {
    reduce = true;
    const [kf, o] = springOf();
    expect(kf.every((f) => Number(f.scale) >= 0.97 && Number(f.scale) <= 1)).toBe(true);
    expect(o.duration).toBeLessThan(200);
    expect(j.juiceState.live).toBe(j.BURST[1]);
    run(40);
    j.flash(5, 5);
    expect(j.juiceState.live).toBe(1 + j.RAYS[1] + 1);        // the ring and one sparkle
  });
});

describe('the flash of stars and the pop of the gift', () => {
  it('flashes when the stars grow, not at the first count (the save\'s) nor for crystals', () => {
    const f0 = j.juiceState.flashes;
    ui.setCounter('stars', '70');
    expect(j.juiceState.flashes).toBe(f0);
    ui.setCounter('stars', '73');
    expect(j.juiceState.flashes).toBe(f0 + 1);
    ui.setCounter('stars', '73');
    ui.setCounter('crystals', '5');
    expect(j.juiceState.flashes).toBe(f0 + 1);
  });
  it('pops when the gift card opens, not for another card', () => {
    const p0 = j.juiceState.pops;
    void cards.chooseOne({ id: 'giftCard', who: '🐱', cls: 'gift-card', closeId: 'giftNo' }, [{ id: 'g1', icon: '🎁', text: 'x' }]);
    expect(j.juiceState.pops).toBe(p0 + 1);
    cards.withdrawCard('giftCard');
    void cards.chooseOne({ id: 'other', who: '🐱', cls: 'explore-card', closeId: 'otherNo' }, [{ id: 'o1', icon: '🌟', text: 'y' }]);
    expect(j.juiceState.pops).toBe(p0 + 1);
    cards.withdrawCard('other');
  });
});

describe('the pieces held still (the walkthrough\'s picture)', () => {
  it('stand in the air while still, and fly out after', () => {
    j.pop(50, 50);
    j.juiceState.still = true;
    run(40);
    expect(j.juiceState.live).toBe(j.POP[0]);
    j.juiceState.still = false;
    run(40);
    expect(j.juiceState.live).toBe(0);
    expect(j.juiceState.running).toBe(false);
  });
});

describe('on a slow device (1-2 frames a second)', () => {
  it('the pieces still fly out in a few frames, not in twenty', () => {
    j.pop(50, 50);
    run(Math.ceil(0.95 / j.MAX_STEP) + 1, 700);                // frames 0.7 s apart
    expect(j.juiceState.live).toBe(0);
    expect(j.juiceState.running).toBe(false);
  });
});
