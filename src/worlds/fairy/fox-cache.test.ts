// @vitest-environment happy-dom
// The fox's hiding place at the tree of the drawing (./fox-cache.ts, PLAY-55): its places, a game, the mark, the wonder
// and the find of the day it moves - never one more.
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultWorld } from '../../core/save';
import { mulberry32 } from '../../core/util';
import type { Game } from '../../game/context';
import { dailyOf, dailyShift } from '../../game/daily-find';
import { markOf, setMark } from '../../game/marks';
import { createWorldScope } from '../../game/scope';
import { COLLECT, DAILY_PLACES } from './collect';
import { DRAWING_TREE, treeMushrooms, treeTrunks } from './drawing-place';
import { DRAWING_MARK } from './drawing';
import { AWAY_R, CACHE_PLACES, FOX_CACHE_MARK, OFFER_R, cachePlaces, createFoxCache } from './fox-cache';
import { placeTrees } from './scenery';
import { pathDist } from './terrain';

vi.mock('../../core/audio', async (orig) => ({ ...(await orig<typeof import('../../core/audio')>()), sfx: () => {}, willSay: () => true }));
// the card of a choice answers what the test says: the index of the choice, -1 for ✕
const answers: number[] = [];
const shown: string[] = [];
vi.mock('../../ui/choice-card', async (orig) => ({
  ...(await orig<typeof import('../../ui/choice-card')>()),
  chooseOne: (card: { id: string }) => { shown.push(card.id); return Promise.resolve(answers.shift() ?? -2); },
  cardsBusy: () => false, cardsHeld: () => false, actionShown: () => false, actionsNow: () => '',
}));
vi.mock('../../game/say-later', () => ({ calmScreen: () => true }));
const { addStrings } = await import('../../ui/strings');
addStrings((await import('./strings')).strings, false);

const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
afterEach(() => { answers.length = 0; shown.length = 0; dailyShift.at = null; });

describe('the places of the fox\'s hiding place', () => {
  it('the ribbon between the two mushrooms or in the hollow of the right trunk; the bush and its find off the path and the trees', () => {
    const P = cachePlaces(), [m1, m2] = treeMushrooms(), [, right] = treeTrunks();
    expect(far(P.places.mushrooms.at, m1) + far(P.places.mushrooms.at, m2)).toBeCloseTo(far(m1, m2), 6);
    expect(far(P.places.hollow.at, right)).toBeLessThan(0.4);
    const { placed, grove } = placeTrees(mulberry32(2024), 1);
    for (const p of [P.bush, P.find]) {
      expect(pathDist(p.x, p.z), 'off the path').toBeGreaterThan(2);
      for (const t of treeTrunks()) expect(far(p, t), 'off the trunks').toBeGreaterThan(1.5);
      expect([...placed, ...grove].filter((q) => far(q, p) < 1.2)).toEqual([]);
      for (const f of COLLECT.items) expect(far(p, f), 'off the finds').toBeGreaterThan(1.5);
    }
    // where the fox stands is reached from the path, and the tree is within the reach of her offer from the path
    expect(far(P.fox, DRAWING_TREE)).toBeLessThan(OFFER_R);
    for (const k of CACHE_PLACES) expect(far(P.places[k].stand, P.places[k].at)).toBeLessThan(1.3);
  });
});

describe('the find of the day behind the parted branches (a class: never a find more)', () => {
  const world = { id: 'fairy', daily: { places: DAILY_PLACES }, collect: COLLECT };
  it('moved, it is the same find of the same day, at the bush; taken, none more that day; another day or world - its own place', () => {
    const ws = defaultWorld(), day = '2026-12-04';
    const before = dailyOf(world, ws, day)!;
    expect(before).not.toBeNull();
    dailyShift.at = { world: 'fairy', day, x: 1, z: 2 };
    const moved = dailyOf(world, ws, day)!;
    expect(moved).toEqual({ ...before, x: 1, z: 2 });
    // another day, another world: as without the wonder
    expect(dailyOf(world, ws, '2026-12-05')).toEqual((() => { const s = dailyShift.at; dailyShift.at = null; const r = dailyOf(world, ws, '2026-12-05'); dailyShift.at = s; return r; })());
    expect(dailyOf({ ...world, id: 'sea' }, ws, day)).toEqual({ ...before, x: before.x, z: before.z });
    // taken: the day has none more, moved or not
    ws.daily = day;
    expect(dailyOf(world, ws, day)).toBeNull();
    dailyShift.at = null;
    expect(dailyOf(world, ws, day)).toBeNull();
  });
});

describe('a game of the hiding place', () => {
  function world({ done = true, tree = true } = {}) {
    const scene = new THREE.Scene(), ws = defaultWorld(), hero = new THREE.Object3D();
    if (tree) setMark(ws, DRAWING_MARK, 'tree', '2026-12-04');
    const P = cachePlaces();
    hero.position.set(P.fox.x - P.dir.x * 2, 0, P.fox.z - P.dir.z * 2);
    const persist = vi.fn(), lines: string[] = [];
    const root = new THREE.Group();
    const home = new THREE.Vector3(-13.5, 0, 9.5);
    root.position.copy(home);
    const actor = { root, heading: 0, has: () => true, play: vi.fn(), once: vi.fn() };
    const fox = { def: { id: 'fox', heading: 1 }, actor, pos: home, idle: 'Idle' };
    const g = {
      scene, ws, hero: { root: hero }, groundY: () => 0, busy: false, world: { id: 'fairy', daily: { places: DAILY_PLACES }, collect: COLLECT },
      sparks: { burst: () => {} }, persist, speech: { line: (k: string) => { lines.push(k); return Promise.resolve(); } },
    } as unknown as Game;
    const scope = createWorldScope(scene);
    const c = createFoxCache({ g, ws, fox: fox as never, chainDone: () => done }, scope);
    const run = async (s: number) => { for (let t = 0; t < s; t += 1 / 30) { c.update(1 / 30, true); await Promise.resolve(); } };
    return { c, ws, hero, P, lines, persist, root, home, scene, scope, run };
  }

  it('asks once she comes near, hides the ribbon where she chose, runs to the place hinted: empty, then found - the mark, the wonder', async () => {
    const t = world();
    answers.push(1, 0, 1);              // in the hollow; a hint «mushrooms» (empty there), then «hollow»
    await t.run(2);
    expect(t.lines).toContain('fox_cache_ask');
    expect(far(t.root.position, t.P.fox)).toBeLessThan(0.01);
    await t.run(8);
    expect(t.lines).toContain('fox_cache_empty');
    await t.run(8);
    const st = t.c.debug.state();
    expect(st.tries).toEqual(['mushrooms', 'hollow']);
    expect(t.lines).toContain('fox_cache_found');
    expect(markOf(t.ws, FOX_CACHE_MARK)?.v).toBe('hollow');
    expect(t.persist).toHaveBeenCalled();
    await t.run(4);
    expect(t.c.debug.state()).toMatchObject({ phase: 'done', parted: 1 });
    // today's find of the world, not taken, lies behind the bush
    expect(dailyShift.at).toMatchObject({ world: 'fairy', x: t.P.find.x, z: t.P.find.z });
    expect(shown).toEqual(['foxCacheChoice', 'foxCacheHint', 'foxCacheHint']);
    // walked away: the fox home, her talk there again
    t.hero.position.set(DRAWING_TREE.x + AWAY_R + 2, 0, DRAWING_TREE.z);
    await t.run(0.1);
    expect(t.c.home()).toBe(true);
    expect(far(t.root.position, t.home)).toBeLessThan(0.01);
  });

  it('a card taken away with nothing picked (a slow frame, a busy screen) comes again: the fox is not left at home (try 47338142798)', async () => {
    const t = world();
    answers.push(-2, 1, 1);
    await t.run(2);
    expect(t.c.debug.state()).toMatchObject({ phase: 'home', armed: true });
    await t.run(14);
    expect(shown.slice(0, 2)).toEqual(['foxCacheChoice', 'foxCacheChoice']);
    expect(t.c.debug.state().mark).toBe('hollow');
    expect(t.lines.filter((k) => k === 'fox_cache_ask')).toHaveLength(1);
  });

  it('the find of the day taken already: the branches part with no find behind them', async () => {
    const t = world();
    t.ws.daily = (await import('../../game/daily-find')).dailyDay();
    answers.push(0, 0);
    await t.run(16);
    expect(t.c.debug.state()).toMatchObject({ phase: 'done', mark: 'mushrooms' });
    expect(dailyShift.at).toBeNull();
  });

  it('✕ on the first card: the fox goes home and asks no more this visit; nothing before her chain or the tree found', async () => {
    const t = world();
    answers.push(-1);
    await t.run(3);
    expect(t.c.debug.state()).toMatchObject({ phase: 'home', declined: true });
    await t.run(3);
    expect(shown).toEqual(['foxCacheChoice']);
    for (const o of [{ done: false }, { tree: false }]) {
      shown.length = 0;
      const u = world(o);
      await u.run(3);
      expect(shown, JSON.stringify(o)).toEqual([]);
      expect(u.c.home()).toBe(true);
    }
  });

  it('two draw calls: the bush and the hollow one instanced mesh, the ribbon another; gone with the world', () => {
    const t = world();
    const bush = t.scene.getObjectByName('fox-cache-bush') as THREE.InstancedMesh;
    expect(bush.count).toBe(3);
    expect(t.scene.getObjectByName('fox-cache-ribbon')).toBeDefined();
    expect(t.scene.children.filter((o) => o.name.startsWith('fox-cache'))).toHaveLength(2);
    t.scope.dispose();
    expect(t.scene.children.filter((o) => o.name.startsWith('fox-cache'))).toHaveLength(0);
  });
});
