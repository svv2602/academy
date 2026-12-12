import { beforeEach, describe, expect, it, vi } from 'vitest';

// the search of the nuts (./tracks.ts) and the cards (whose.ts) stand in: what is tested is how the request goes in two talks
const search = vi.hoisted(() => ({
  state: { active: false, asking: false, nuts: [] as unknown[] },
  start: vi.fn(), reask: vi.fn(async () => {}), update: vi.fn(), goal: vi.fn(() => null), cheat: vi.fn(() => false),
  tracks: { dispose: vi.fn() },
  done: null as null | (() => void),
}));
const look = vi.hoisted(() => ({ winter: true, pack: true, asked: true, shown: [] as { x: number; z: number; facing: number }[] }));
vi.mock('./tracks', () => ({ createNutsSearch: () => search }));
const trail = vi.hoisted(() => ({ laid: [] as unknown[], disposed: 0 }));
vi.mock('../../game/prints', () => ({ createTracks: () => ({ lay: (l: unknown) => trail.laid.push(l), dispose: () => { trail.disposed++; }, count: 0 }) }));
vi.mock('../../game/season', () => ({ isWinter: () => look.winter, seasonAsked: () => look.asked }));
vi.mock('../../game/season-pack', () => ({ seasonsHere: () => look.pack }));
vi.mock('../../game/worldtasks/whose', () => ({
  TRAIL_ANIMALS: ['fox', 'hare'],
  generateWhose: (level: number, animal: string) => ({ type: 'whose', level, animal }),
  showWhoseInWorld: (_s: unknown, _spec: unknown, at: { x: number; z: number; facing: number }) => { look.shown.push(at); return { at }; },
}));

import { WHOSE_AT, WINTER_COUNTED, createWinterRequest } from './winter-request';
import { WINTER_KEY } from './winter-pack';

const npc = { def: { id: 'shustrik', emoji: '🐿️', heading: 0 }, pos: { x: 10, z: -4 } } as never;

function setup() {
  const g = { ws: { flags: {} as Record<string, boolean> }, persist: vi.fn(), rng: () => 0.3, scene: {}, groundY: () => 1, touch: false, hooksFor: () => ({}) } as never;
  const scope = { own: vi.fn() } as never;
  const play = vi.fn(async () => ({ solved: true, wrong: 0 }));
  return { g: g as { ws: { flags: Record<string, boolean> }; persist: ReturnType<typeof vi.fn> }, req: createWinterRequest(g, scope, play), play };
}

beforeEach(() => {
  search.state.active = false; search.state.asking = false;
  search.start.mockReset().mockImplementation((_n: unknown, done: () => void) => { search.state.active = true; search.done = done; });
  search.reask.mockClear();
  look.winter = true; look.pack = true; look.asked = true; look.shown = [];
});

describe('Shustrik\'s request of the winter, «Сліди на снігу»', () => {
  it('is the sticker of the forest\'s winter, a task of classifying up to level 5', () => {
    const { req } = setup();
    expect(req.ask.key).toBe(WINTER_KEY);
    expect(req.ask.task.skill).toBe('classify');
    expect(req.ask.top).toBe(5);
    expect(req.ask.thanks).toBe('shustrik_snow_thanks');
  });

  it('is asked only in the winter with the pack of the seasons here, under ?debug once a pass set the season', () => {
    const { req } = setup();
    expect(req.ask.on()).toBe(true);
    look.pack = false; expect(req.ask.on()).toBe(false);
    look.pack = true; look.winter = false; expect(req.ask.on()).toBe(false);
    look.winter = true; look.asked = false; expect(req.ask.on()).toBe(false);
  });

  it('the first talk lays the prints to the nuts and gives nothing; while they are searched for he says his words of a meeting', async () => {
    const { req, play } = setup();
    expect(typeof req.ask.ask === 'function' ? req.ask.ask() : req.ask.ask).toBe('shustrik_snow_ask');
    const r = await req.ask.task.run(npc, 3);
    expect(r.solved).toBe(false);
    expect(search.start).toHaveBeenCalledTimes(1);
    expect(play).not.toHaveBeenCalled();
    expect(req.state).toEqual({ searching: true, counted: false });
    expect(req.ask.on()).toBe(false);
    // the question «скільки?» closed: the talk asks it again, no new search
    search.state.asking = true;
    expect(req.ask.on()).toBe(true);
    expect((await req.ask.task.run(npc, 3)).solved).toBe(false);
    expect(search.reask).toHaveBeenCalledTimes(1);
    expect(search.start).toHaveBeenCalledTimes(1);
  });

  it('counted, the next talk asks whose prints with the cards before him, and plays them in the world', async () => {
    const { g, req, play } = setup();
    await req.ask.task.run(npc, 2);
    search.state.active = false; search.state.asking = false;
    search.done!();
    expect(g.ws.flags[WINTER_COUNTED]).toBe(true);
    expect(g.persist).toHaveBeenCalled();
    expect(req.ask.on()).toBe(true);
    expect(typeof req.ask.ask === 'function' ? req.ask.ask() : req.ask.ask).toBe('shustrik_whose_ask');
    const r = await req.ask.task.run(npc, 2);
    expect(r.solved).toBe(true);
    expect(play).toHaveBeenCalledTimes(1);
    expect(search.start).toHaveBeenCalledTimes(1);
    // the stranger's trail laid while the cards are open, taken away after
    expect(trail.laid).toHaveLength(1);
    expect(trail.disposed).toBe(1);
    // before him along his heading, facing him
    expect(look.shown[0].x).toBeCloseTo(10);
    expect(look.shown[0].z).toBeCloseTo(-4 + WHOSE_AT);
    expect(look.shown[0].facing).toBeCloseTo(Math.PI);
  });

  it('counted in an earlier visit (the world\'s flag): the whose prints at once', async () => {
    const { g, req, play } = setup();
    g.ws.flags[WINTER_COUNTED] = true;
    await req.ask.task.run(npc, 1);
    expect(search.start).not.toHaveBeenCalled();
    expect(play).toHaveBeenCalledTimes(1);
  });
});
