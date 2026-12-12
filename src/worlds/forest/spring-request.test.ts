/**
 * Yasen's request of the spring, «Підсніжники» (./spring-request.ts): asked only in the forest's spring with the pack of
 * the seasons here; up to level 3 two glades of snowdrops in the world before him, from level 4 the card of numbers and a
 * sign (as the first world's glades).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Shown = { at: { x: number; z: number; facing: number }; o: { flower?: { bell?: boolean } } };
const look = vi.hoisted(() => ({ season: 'spring', pack: true, asked: true, glades: [] as Shown[], cards: [] as { level: number }[] }));
vi.mock('../../game/season', () => ({ season: { get now() { return look.season; } }, seasonAsked: () => look.asked }));
vi.mock('../../game/season-pack', () => ({ seasonsHere: () => look.pack }));
vi.mock('../../game/worldtasks/glades', () => ({
  showGladesInWorld: (_s: unknown, _spec: unknown, at: { x: number; z: number; facing: number }, _h: unknown, o: { flower?: { bell?: boolean } }) => { look.glades.push({ at, o }); return { kind: 'glades' }; },
}));
vi.mock('../../game/taskviews/panel', () => ({ showTask: async (spec: { level: number }) => { look.cards.push(spec); return { solved: true, wrong: 0 }; } }));

import { mulberry32 } from '../../core/util';
import { GLADES_AT, SPRING_KEY, SPRING_TOP, createSpringRequest } from './spring-request';

const npc = { def: { id: 'yasen', emoji: '🌳', heading: 0 }, pos: { x: 10, z: -4 } } as never;
const setup = () => {
  // a real sequence: a constant one would make the comparison draw the same two numbers for ever
  const g = { rng: mulberry32(7), scene: {}, groundY: () => 1, touch: false, hooksFor: () => ({}) } as never;
  const play = vi.fn(async () => ({ solved: true, wrong: 0 }));
  return { ask: createSpringRequest(g, {} as never, play), play };
};

beforeEach(() => { look.season = 'spring'; look.pack = true; look.asked = true; look.glades = []; look.cards = []; });

describe('Yasen\'s request of the spring, «Підсніжники»', () => {
  it('is the sticker of the forest\'s spring, a comparison up to level 5, in his words', () => {
    const { ask } = setup();
    expect(ask.key).toBe(SPRING_KEY);
    expect(ask.task.skill).toBe('compare');
    expect(SPRING_TOP).toBe(5);
    expect([ask.ask, ask.thanks]).toEqual(['yasen_snowdrops_ask', 'yasen_snowdrops_thanks']);
  });

  it('is asked only in the spring with the pack here, under ?debug once a pass set the season', () => {
    const { ask } = setup();
    expect(ask.on()).toBe(true);
    look.pack = false; expect(ask.on()).toBe(false);
    look.pack = true; look.season = 'winter'; expect(ask.on()).toBe(false);
    look.season = 'spring'; look.asked = false; expect(ask.on()).toBe(false);
  });

  it('up to level 3: two glades of snowdrops before him, facing him', async () => {
    const { ask, play } = setup();
    for (const level of [1, 2, 3]) await ask.task.run(npc, level);
    expect(play).toHaveBeenCalledTimes(3);
    expect(look.cards).toHaveLength(0);
    // before him, far enough for his trunk not to stand between the glades, looked at towards him
    const at = look.glades[0].at, d = Math.hypot(at.x - 10, at.z + 4);
    expect(d).toBeGreaterThanOrEqual(GLADES_AT[0] - 1e-9);
    expect(d).toBeLessThanOrEqual(GLADES_AT[GLADES_AT.length - 1] + 1e-9);
    expect(Math.sin(at.facing) * (10 - at.x) + Math.cos(at.facing) * (-4 - at.z)).toBeCloseTo(d);
    expect(look.glades[0].o.flower?.bell).toBe(true);
  });

  it('from level 4: the card of numbers and a sign, no glades in the world', async () => {
    const { ask, play } = setup();
    for (const level of [4, 5]) await ask.task.run(npc, level);
    expect(play).not.toHaveBeenCalled();
    expect(look.glades).toHaveLength(0);
    expect(look.cards.map((c) => c.level)).toEqual([4, 5]);
  });
});
