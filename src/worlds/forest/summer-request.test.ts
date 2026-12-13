// @vitest-environment happy-dom
/**
 * Kolyuchka's request of the summer, «Ягоди» (./summer-request.ts): asked only in the forest's summer with the pack of the
 * seasons here; two baskets of berries before him, off the maze, the composition of a number with the forest's look;
 * his two full baskets by him once it is done (./summer-things.ts).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

const look = vi.hoisted(() => ({ season: 'summer', pack: true, asked: true }));
vi.mock('../../game/season', () => ({ season: { get now() { return look.season; } }, seasonAsked: () => look.asked }));
vi.mock('../../game/season-pack', () => ({ seasonsHere: () => look.pack }));

import { mulberry32 } from '../../core/util';
import { createWorldScope } from '../../game/scope';
import { strings } from '../../seasons/strings-seasons';
import { BASKET, BERRIES_AT, BERRIES_EDGE, BERRIES_VIEW, BERRY_LOOK, MAZE_OFF, SUMMER_KEY, berriesPlace, createSummerRequest } from './summer-request';
import { HEAP, SUMMER_MADE, basketsBeside, buildBerryBaskets, fullBasketGeometry } from './summer-things';
import { HALF, MAZE_IN, SECRET_CLEARINGS, inMaze } from './layout';
import { placeTrees } from './scenery';
import { colliders } from './terrain';

const hooks = () => ({ prompt: vi.fn(), wrong: vi.fn(() => Promise.resolve()), hint: vi.fn(() => Promise.resolve()), good: vi.fn(), number: vi.fn() });
/** Kolyuchka as the forest places him (./index.ts FRIENDS): by the maze's way in, the maze straight before him. */
const hedgehog = { x: MAZE_IN.x + 3.25, z: MAZE_IN.z - 2, heading: -1.6 };
const npc = { def: { id: 'kolyuchka', emoji: '🦔', heading: hedgehog.heading }, pos: { x: hedgehog.x, z: hedgehog.z } };
const box = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!; };

beforeEach(() => { look.season = 'summer'; look.pack = true; look.asked = true; });

describe('Kolyuchka\'s request of the summer, «Ягоди»', () => {
  it('is the sticker of the forest\'s summer, «Склад числа» to its top, asked and thanked in his words', () => {
    const ask = createSummerRequest({ rng: mulberry32(3) } as never, {} as never, vi.fn());
    expect(ask.key).toBe(SUMMER_KEY);
    expect(ask.task.skill).toBe('compose');
    expect(ask.top).toBe(5);
    for (const k of [ask.ask as string, ask.thanks]) {
      expect(strings.table.uk[k as keyof typeof strings.table.uk], k).toBeTruthy();
      expect((strings.cast as Record<string, { world: string; who: string }>)[k]).toEqual({ world: 'forest', who: 'kolyuchka' });
    }
  });

  it('is asked only in the summer with the pack here, under ?debug once a pass set the season', () => {
    const ask = createSummerRequest({ rng: mulberry32(3) } as never, {} as never, vi.fn());
    expect(ask.on()).toBe(true);
    for (const s of ['winter', 'spring', 'autumn']) { look.season = s; expect(ask.on(), s).toBe(false); }
    look.season = 'summer'; look.pack = false; expect(ask.on()).toBe(false);
    look.pack = true; look.asked = false; expect(ask.on()).toBe(false);
  });

  it('a basket and a berry, each in its colours, their feet at the ground; nine berries fit in the basket\'s opening', () => {
    for (const g of [BERRY_LOOK.container(), BERRY_LOOK.item()]) {
      expect(g.getAttribute('color')).toBeTruthy();
      expect(box(g).min.y).toBeCloseTo(0, 2);
    }
    expect(box(BERRY_LOOK.container()).max.y).toBeLessThan(BASKET.h + 0.05);
    const berry = box(BERRY_LOOK.item()), wide = berry.max.x - berry.min.x;
    // a berry big enough to count on a phone held upright, narrower than the step between two in a row of four
    expect(berry.max.y - berry.min.y).toBeGreaterThan(0.18);
    expect(wide).toBeLessThan((BERRY_LOOK.r * 1.5) / 3);
    // the farthest place of a thing in a container (src/game/worldtasks/compose.ts `slot`): 0.75 r across, 0.55 r deep
    expect(BERRY_LOOK.r * Math.hypot(0.75, 0.55) + wide / 2).toBeLessThan(BASKET.r);
    expect(BERRY_LOOK.top).toBeLessThan(BASKET.h);
  });

  it('the baskets lie inside the map: the camera\'s way keeps BERRIES_EDGE from the rim, even when he faces out', () => {
    const n = { pos: { x: 0, z: HALF - 8 }, def: { heading: 0 } };
    const p = berriesPlace(n as never);
    expect(BERRIES_AT).toContain(Math.round(Math.hypot(p.x - n.pos.x, p.z - n.pos.z)));
    const a = p.facing - Math.PI;
    for (let t = 1.5; t <= 5.5; t += 0.75) expect(Math.hypot(p.x + Math.sin(a) * t, p.z + Math.cos(a) * t)).toBeLessThan(HALF - BERRIES_EDGE);
  });

  it('in the forest\'s own trees a place is found for Kolyuchka, off the maze, no trunk a crown near the camera\'s way', () => {
    const { trees } = placeTrees();
    for (const t of trees) colliders.push({ x: t.x, z: t.z, r: 0.45 * t.s });
    try {
      const p = berriesPlace(npc as never);
      // not the fallback straight before him - that is in the maze
      const fallback = { x: hedgehog.x + Math.sin(hedgehog.heading) * BERRIES_AT[0], z: hedgehog.z + Math.cos(hedgehog.heading) * BERRIES_AT[0] };
      expect(inMaze(fallback.x, fallback.z, MAZE_OFF)).toBe(true);
      expect(Math.hypot(p.x - fallback.x, p.z - fallback.z)).toBeGreaterThan(0.5);
      // the baskets, the tokens 1.6 m before them and the camera's way: off the maze's hedge
      const fx = Math.sin(p.facing), fz = Math.cos(p.facing), sx = -Math.cos(p.facing), sz = Math.sin(p.facing);
      for (const [side, front] of [[-1.4, 0.6], [1.4, 0.6], [-2.4, -2.2], [2.4, -2.2], [0, 0]]) {
        const x = p.x + sx * side - fx * front, z = p.z + sz * side - fz * front;
        expect(inMaze(x, z, MAZE_OFF), `(${x.toFixed(1)}, ${z.toFixed(1)})`).toBe(false);
      }
      const a = p.facing - Math.PI;
      // the camera's way as far as a phone held upright puts it, off the secrets' clearings (the roots stood in it)
      expect(BERRIES_VIEW).toBeGreaterThanOrEqual(7.5);
      for (let t = 1.5; t <= BERRIES_VIEW; t += 0.75) {
        const x = p.x + Math.sin(a) * t, z = p.z + Math.cos(a) * t;
        expect(Math.hypot(x, z)).toBeLessThan(HALF - BERRIES_EDGE);
        expect(inMaze(x, z, MAZE_OFF)).toBe(false);
        for (const c of SECRET_CLEARINGS) expect(Math.hypot(x - c.x, z - c.z), 'in a secret\'s clearing').toBeGreaterThanOrEqual(c.clear);
        for (const c of trees) expect(Math.hypot(x - c.x, z - c.z) - 0.45 * c.s).toBeGreaterThan(3);
      }
    } finally { colliders.length = 0; }
  });

  it('plays before him the composition with the forest\'s look; solved, his baskets are made, else not', async () => {
    const scene = new THREE.Scene(), made = vi.fn();
    const g = { rng: mulberry32(5), scene, groundY: () => 0, touch: false, hooksFor: () => hooks() } as never;
    let solved = false;
    const play = vi.fn(async () => { expect(scene.getObjectByName('compose-task')).toBeTruthy(); return { solved, wrong: 0 }; });
    const ask = createSummerRequest(g, createWorldScope(scene), play, { x: 1, z: 2, facing: 0 }, made);
    await ask.task.run(npc as never, 3);
    expect(made).not.toHaveBeenCalled();
    solved = true;
    await ask.task.run(npc as never, 3);
    expect(made).toHaveBeenCalledOnce();
  });
});

describe('his two full baskets once it is done', () => {
  it('stand at his sides, off the maze and away from the task\'s baskets', () => {
    const { trees } = placeTrees();
    for (const t of trees) colliders.push({ x: t.x, z: t.z, r: 0.45 * t.s });
    try {
      const at = berriesPlace(npc as never);
      for (const b of basketsBeside(hedgehog)) {
        expect(Math.hypot(b.x - hedgehog.x, b.z - hedgehog.z)).toBeGreaterThan(0.8);
        expect(Math.hypot(b.x - hedgehog.x, b.z - hedgehog.z)).toBeLessThan(1.3);
        expect(inMaze(b.x, b.z)).toBe(false);
        expect(Math.hypot(b.x - at.x, b.z - at.z)).toBeGreaterThan(2.5);
        for (const c of trees) expect(Math.hypot(b.x - c.x, b.z - c.z), `in a trunk at (${c.x.toFixed(1)}, ${c.z.toFixed(1)})`).toBeGreaterThan(0.45 * c.s + 0.5);
      }
    } finally { colliders.length = 0; }
  });

  it('are one mesh of its own name, a basket heaped with berries each, light', () => {
    const one = fullBasketGeometry(), plain = BERRY_LOOK.container();
    expect(one.getAttribute('position').count).toBe(plain.getAttribute('position').count + HEAP * BERRY_LOOK.item().getAttribute('position').count);
    expect(box(one).max.y).toBeGreaterThan(BASKET.h + 0.1);
    const scene = new THREE.Scene(), made = buildBerryBaskets(scene, basketsBeside(hedgehog), () => 0);
    expect(scene.getObjectByName(SUMMER_MADE)).toBe(made.mesh);
    expect(scene.children.length).toBe(1);
    expect(made.mesh.geometry.getAttribute('position').count / 3).toBeLessThan(2000);
    made.dispose();
    expect(scene.children.length).toBe(0);
  });
});
