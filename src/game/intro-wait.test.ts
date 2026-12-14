// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
let played = true;
vi.mock('./story', () => ({
  playStory: vi.fn(async (_g: unknown, id: string, o: { without?: readonly string[] } = {}) => {
    calls.push(`story ${id} without ${(o.without ?? []).join(',')}`);
    return played;
  }),
  storyOf: vi.fn(() => ({ active: false, stories: [{ id: 'story_intro' }] })),
}));
vi.mock('./flyover', () => ({ tour: vi.fn(async () => { calls.push('tour'); }) }));
vi.mock('../ui/welcome', () => ({ firstDay: vi.fn(() => { calls.push('first day'); }) }));

const mod = await import('./intro-wait');
const { INTRO_CHARACTER_M, INTRO_NEAR_M, INTRO_WAIT_S, deferIntro, introDue, introState, introWaits, introWithout, watchIntro } = mod;

const AT = { x: 22.5, z: -8, without: ['story_intro_4'] as const };
function game(o: { introAt?: typeof AT | undefined; flags?: Record<string, boolean>; intro?: 'waits' | 'short' } = {}) {
  const ws = { quests: {}, final: false, starsTaken: [], flags: o.flags ?? {}, pos: null, intro: o.intro };
  let stored = 0;
  const g = {
    ws, busy: false,
    world: { introAt: 'introAt' in o ? o.introAt : AT, characters: [{ id: 'unicorn' }], npcs: () => [] },
    persist: () => { stored++; },
    speech: { line: (k: string) => { calls.push(`say ${k}`); return Promise.resolve(); } },
    hero: { root: { position: { x: 0, z: 0 } } },
  };
  return { g, ws, stored: () => stored };
}
/** A watch the test moves by hand: distances, the clock, whether the game is free; `step` runs one frame. */
function watch(o: Partial<{ place: number; character: number; now: number; free: boolean }> = {}) {
  const s = { place: 30, character: 20, now: 0, free: true, ...o };
  const queue: (() => void)[] = [];
  return {
    s, queue,
    w: { place: () => s.place, character: () => s.character, now: () => s.now, free: () => s.free },
    next: (fn: () => void) => { queue.push(fn); },
    step: () => { const fn = queue.shift(); fn?.(); },
  };
}
const settle = () => new Promise((r) => { setTimeout(r, 0); });

beforeEach(() => { calls.length = 0; played = true; });

describe('the world\'s scene after the prologue waits at its place (src/game/intro-wait.ts)', () => {
  it('starts at the place, at a character, or after the time - whichever comes first', () => {
    expect(introDue({ place: INTRO_NEAR_M, seconds: 0, character: 99 })).toBe('place');
    expect(introDue({ place: INTRO_NEAR_M + 0.01, seconds: 0, character: 99 })).toBeNull();
    expect(introDue({ place: 99, seconds: 0, character: INTRO_CHARACTER_M })).toBe('character');
    expect(introDue({ place: 99, seconds: INTRO_WAIT_S, character: 99 })).toBe('time');
    expect(introDue({ place: 99, seconds: INTRO_WAIT_S - 0.01, character: 99 })).toBeNull();
    expect(INTRO_NEAR_M).toBe(4);
    expect(INTRO_WAIT_S).toBe(45);
  });

  it('waits only while the save says so and the scene is not seen', () => {
    expect(introWaits({ intro: 'waits', flags: {} })).toBe(true);
    expect(introWaits({ intro: 'waits', flags: { story_intro: true } })).toBe(false);
    expect(introWaits({ intro: 'short', flags: {} })).toBe(false);
    expect(introWaits({ flags: {} })).toBe(false);
  });

  it('the book shows the scene as it was seen: without the greeting only when played at the place', () => {
    expect(introWithout(game({ intro: 'short' }).g as never, 'story_intro')).toEqual(['story_intro_4']);
    expect(introWithout(game({ intro: 'short' }).g as never, 'story_crystal')).toBeUndefined();
    expect(introWithout(game({}).g as never, 'story_intro')).toBeUndefined();
    expect(introWithout(game({ intro: 'waits' }).g as never, 'story_intro')).toBeUndefined();
  });

  it('is put off only in a world with a place for it and the scene not yet seen', () => {
    const a = game();
    expect(deferIntro(a.g as never)).toBe(true);
    expect(a.ws.intro).toBe('waits');
    expect(a.stored()).toBe(1);
    const b = game({ introAt: undefined });
    expect(deferIntro(b.g as never)).toBe(false);
    expect(b.ws.intro).toBeUndefined();
    const c = game({ flags: { story_intro: true } });
    expect(deferIntro(c.g as never)).toBe(false);
    expect(c.ws.intro).toBeUndefined();
  });

  it('near the place it plays the scene without the greeting, then the tour, the first day and the cat\'s hint', async () => {
    const { g, ws } = game({ intro: 'waits' });
    const t = watch();
    watchIntro(g as never, t.w, t.next);
    expect(introState.waiting).toBe(true);
    t.s.place = INTRO_NEAR_M + 1; t.step();
    expect(calls).toEqual([]);
    t.s.place = INTRO_NEAR_M - 1; t.step();
    await settle();
    expect(introState.why).toBe('place');
    expect(ws.intro).toBe('short');
    expect(calls).toEqual(['story story_intro without story_intro_4', 'tour', 'first day', 'say go_next']);
    expect(t.queue).toEqual([]);   // the wait is over
  });

  it('after INTRO_WAIT_S of the game\'s clock, counted only while it runs; a held game is waited for', async () => {
    const { g } = game({ intro: 'waits' });
    const t = watch({ now: 100 });
    watchIntro(g as never, t.w, t.next);
    t.s.now = 100 + INTRO_WAIT_S - 1; t.step();
    expect(calls).toEqual([]);
    t.s.free = false; t.s.now = 100 + INTRO_WAIT_S + 5; t.step();
    expect(calls).toEqual([]);   // a scene or a task holds the game
    t.s.free = true; t.step();
    await settle();
    expect(introState.why).toBe('time');
    expect(calls[0]).toBe('story story_intro without story_intro_4');
  });

  it('as she comes up to a character in the world', async () => {
    const { g } = game({ intro: 'waits' });
    const t = watch();
    watchIntro(g as never, t.w, t.next);
    t.s.character = INTRO_CHARACTER_M - 0.5; t.step();
    await settle();
    expect(introState.why).toBe('character');
  });

  it('the nearest character is read only of those in the world (WorldDef.inOrder)', () => {
    const { g } = game({ intro: 'waits' });
    const far = { pos: { x: 10, z: 0 } }, hidden = { pos: { x: 1, z: 0 }, here: false };
    (g.world as { npcs: () => unknown[] }).npcs = () => [far, hidden];
    expect(mod.introWatch(g as never).character()).toBe(10);
  });

  it('refused in the same frame (another scene took the controls), it waits again', async () => {
    const { g, ws } = game({ intro: 'waits' });
    const t = watch({ place: 1 });
    played = false;
    watchIntro(g as never, t.w, t.next);
    await settle();
    expect(ws.intro).toBe('waits');
    expect(calls).toEqual(['story story_intro without story_intro_4']);
    expect(t.queue.length).toBe(1);   // from the next frame
    played = true; t.step();
    await settle();
    expect(ws.intro).toBe('short');
    expect(calls).toEqual(['story story_intro without story_intro_4', 'story story_intro without story_intro_4', 'tour', 'first day', 'say go_next']);
  });

  it('a world left ends the wait; the save keeps it', () => {
    const { g, ws } = game({ intro: 'waits' });
    const t = watch();
    watchIntro(g as never, t.w, t.next);
    (g as { ws: unknown }).ws = { flags: {} };
    t.s.place = 0; t.step();
    expect(calls).toEqual([]);
    expect(introState.waiting).toBe(false);
    expect(ws.intro).toBe('waits');
  });
});

describe('a reload while the scene waits; the place of a friend not in the world', () => {
  it('a reload while the scene waits starts her at the spawn, not where she stood (near the place: it would start at once)', async () => {
    const src = (await import('node:fs')).readFileSync('src/game/context.ts', 'utf8');
    const part = src.slice(src.indexOf('export function worldPart('), src.indexOf('return { worldId: w.id'));
    expect(part).toMatch(/: introWaits\(ws\) \? \{ x: w\.spawn\.x, z: w\.spawn\.z, facing: ENTRY_HEADING \}\n\s+: \{ x: ws\.pos\?\.\[0\] \?\? w\.spawn\.x/);
  });

  it('a friend not in the world lets a walker through; a place laid out (no height) still keeps clear of it', async () => {
    const { colliders, resolve } = await import('../worlds/fairy/terrain');
    const was = colliders.splice(0);
    try {
      colliders.push({ x: 0, z: -20, r: 0.8, away: true });
      const walker = { x: 0.3, y: 0, z: -20 };
      resolve(walker, 0.4);
      expect(walker).toEqual({ x: 0.3, y: 0, z: -20 });
      const star = { x: 0.3, z: -20 };
      resolve(star, 0.6);
      expect(Math.hypot(star.x, star.z + 20)).toBeCloseTo(1.4, 5);
      colliders[0].away = false;
      resolve(walker, 0.4);
      expect(Math.hypot(walker.x, walker.z + 20)).toBeCloseTo(1.2, 5);
    } finally { colliders.splice(0, colliders.length, ...was); }
  });
});
