// @vitest-environment happy-dom
/**
 * The queen's hide-and-seek as her chain (./crown-play.ts, the step `hide`): the real scene under the real conversation
 * (src/game/dialogue.ts), frame by frame, with the words said at once. Whatever the save was and wherever the game was left -
 * the world with the crown in her hands, the page in the middle of the search -, the chain gives exactly 9 stars and one shard,
 * once; the mark, the step and the shard are stored together. What gives the hidden queen away, and what does not.
 */
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, defaultWorld, type WorldState } from '../../core/save';
import { CHAINS_FLAG, DROPPED_FLAG, moveAll } from '../../game/chains';
import type { Game } from '../../game/context';
import { createDialogue } from '../../game/dialogue';
import { mulberry32 } from '../../core/util';
import { dayKey } from '../../game/playtime';
import type { Npc, WorldTask } from '../../game/world';
import { BUSHES, dayBefore, DEER_AT, HORNS_AT, QUEEN_AT, stepOut, STUMP, valueOf, type Spot } from './crown';
import { createCrown } from './crown-play';
import { OAKS } from './collect';
import { placeTrees } from './scenery';
import { FRIENDS } from './characters';
import { OLD_STEPS } from './quests';

const shards = vi.hoisted(() => ({ n: 0 }));
vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));
vi.mock('../../ui/achieve', () => ({ bindAchievements: () => {} }));
vi.mock('../../ui/ui', () => ({ fanfare: () => { shards.n++; return Promise.resolve(); } }));
vi.mock('../../ui/dare', async (real) => ({ ...(await real<typeof import('../../ui/dare')>()), askOneMore: () => Promise.resolve(false), askMore: () => Promise.resolve('no') }));
vi.mock('../../game/stops', async (real) => ({ ...(await real<typeof import('../../game/stops')>()), stopPoint: () => Promise.resolve(), grantNow: () => {} }));

const EVERY = { chains1: true, chains2: true };
beforeEach(() => { shards.n = 0; });

/** One entry into the world with the state `ws` (the save of the visit before): the scene and the conversation over it. */
function visit(ws: WorldState = { ...defaultWorld(), flags: { ...EVERY } }) {
  moveAll(ws, FRIENDS, OLD_STEPS);
  const save = defaultSave(), said: string[] = [], bursts: { x: number; z: number }[] = [], stored: WorldState[] = [];
  let stars = 0, worn = true;
  const actor = () => ({ root: new THREE.Object3D(), model: new THREE.Object3D(), heading: 0, has: () => false, play: () => {}, once: () => {}, face: () => {}, update: () => {} });
  const npcs = FRIENDS.map((def) => { const a = actor(); a.root.position.set(def.x, 0, def.z); return { def, actor: a, pos: a.root.position.clone(), mark: new THREE.Mesh(), here: true } as unknown as Npc; });
  const npc = (id: string) => npcs.find((n) => n.def.id === id)!;
  const hero = { root: new THREE.Object3D(), heading: 0, play: () => {} };
  const g = {
    save, ws, worldId: 'fairy', plan: {}, rng: () => 0.5, visit: 1, busy: false, paused: false, auto: null, touch: true, world: { id: 'fairy', characters: FRIENDS },
    scene: new THREE.Scene(), ground: { block: () => {} }, groundY: () => 0,
    hero, cat: { play: () => {} }, cam: { focus: null }, sparks: { burst: (p: THREE.Vector3) => { bursts.push({ x: p.x, z: p.z }); } },
    persist: () => { stored.push(JSON.parse(JSON.stringify(ws)) as WorldState); }, refreshHud: () => {}, addStars: (n: number) => { stars += n; }, above: () => new THREE.Vector3(),
    fault: () => {}, praise: () => Promise.resolve(), task: () => Promise.resolve({ solved: false, wrong: 0 }), hooksFor: () => ({}),
    speech: { line: (k: string) => { said.push(k); return Promise.resolve(); }, later: () => {} },
  } as unknown as Game;
  const done = () => (ws.quests.queen ?? 0) >= npc('queen').def.steps.length;
  const leave: (() => void)[] = [];
  const crown = createCrown({ g, ws, queen: npc('queen'), fox: npc('fox'), deer: npc('deer'), chainDone: done, here: () => true, deerFree: () => true, wearCrown: (on) => { worn = on; } }, { own: (f: () => void) => { leave.push(f); } } as never);
  const stage = { busy: () => g.busy, take: () => { g.busy = true; }, release: () => { g.busy = false; } };
  const d = createDialogue(g, stage, { characters: FRIENDS, lines: { partGiven: 'npc_done', allParts: 'all_shards', partTitle: 'go_next', partText: 'go_next' } as never, tasks: { hide: crown as WorldTask } });
  let time = 0;
  /** `s` seconds of the game, `calm` - the screen is hers. */
  const run = async (s: number, calm = true) => {
    for (let i = 0; i < s * 10; i++) { time += 0.1; crown.update(0.1, time, calm && !g.busy); for (let k = 0; k < 12; k++) await Promise.resolve(); }
  };
  const go = (p: Spot) => { hero.root.position.set(p.x, 0, p.z); };
  const state = () => crown.debug.state();
  const talk = async () => { go({ x: QUEEN_AT.x, z: QUEEN_AT.z + 2 }); await d.talk(npc('queen')); };
  const press = (label: string) => { const s = crown.spots.find((x) => x.label === label)!; expect(s.on(), `${label} is offered`).toBe(true); s.run(); };
  /** From the crown in her hands to the queen hidden, by the stump or by the deer. */
  const hidden = async (way: 'crown_stump' | 'crown_horns' = 'crown_stump') => {
    go(way === 'crown_stump' ? { x: STUMP.x + 1, z: STUMP.z } : HORNS_AT);
    await run(0.2); press(way); await run(way === 'crown_stump' ? 8 : 20);
    go({ x: QUEEN_AT.x + 1, z: QUEEN_AT.z + 2 }); await run(0.5);
    expect(state().phase).toBe('hidden');
  };
  const find = async () => { const b = BUSHES[state().bush]; go({ x: b.x + 2, z: b.z }); await run(1); };
  return { ws, g, crown, d, npc, said, bursts, stored, run, go, state, talk, press, hidden, find, stars: () => stars, worn: () => worn, leave: () => { leave.forEach((f) => f()); }, reload: () => stored.at(-1) };
}
const paid = (v: ReturnType<typeof visit>) => ({ stars: v.stars(), shards: shards.n, step: v.ws.quests.queen, mark: v.ws.marks?.crown?.v });

describe('the queen\'s chain is her hide-and-seek', () => {
  it('a game not begun: one ask in the talk, the crown in her hands, found - 9 stars, one shard, the mark; stored together', async () => {
    const v = visit();
    await v.talk();
    expect(v.said).toEqual(['queen_hide_ask']);           // no greeting, nothing else before the controls are hers
    expect(v.g.busy).toBe(false);
    await v.run(0.2);
    expect(v.said).toEqual(['queen_hide_ask', 'queen_crown_give']);
    expect(v.state()).toMatchObject({ phase: 'carry', quest: true, crown: true });
    await v.hidden(); await v.find();
    expect(paid(v)).toEqual({ stars: 9, shards: 1, step: 1, mark: 'stump:played' });
    expect(v.said.slice(2, 7)).toEqual(['fox_stump_bow', 'queen_count', 'queen_giggle', 'queen_won', 'npc_done']);
    for (const s of v.stored) expect(!!s.marks?.crown, JSON.stringify(s.quests)).toBe((s.quests.queen ?? 0) > 0);
    // home again; nothing more by itself, a talk again pays nothing
    await v.run(1);
    expect(v.state()).toMatchObject({ phase: 'done', quest: false, queen: QUEEN_AT });
    await v.talk(); await v.run(3);
    expect(paid(v)).toEqual({ stars: 9, shards: 1, step: 1, mark: 'stump:played' });
  });

  it('by the deer: the same 9 stars and one shard', async () => {
    const v = visit();
    await v.talk(); await v.hidden('crown_horns'); await v.find();
    expect(paid(v)).toEqual({ stars: 9, shards: 1, step: 1, mark: 'horns:played' });
  });

  it('the world left with the crown in her hands, the page left in the middle of the search: nothing kept, she asks again - 9 stars, one shard in all', async () => {
    for (const where of ['carry', 'hidden'] as const) {
      shards.n = 0;
      const a = visit();
      await a.talk(); await a.run(0.2);
      if (where === 'hidden') { await a.hidden(); await a.run(12); }
      expect(a.state().phase).toBe(where);
      a.g.persist(); a.leave();
      expect(paid(a), where).toEqual({ stars: 0, shards: 0, step: undefined, mark: undefined });
      const b = visit(a.reload());
      expect(b.state()).toMatchObject({ phase: 'idle', quest: false });
      await b.run(3);
      expect(b.said, 'she does not ask by herself: her chain is a talk').toEqual([]);
      await b.talk(); await b.hidden(); await b.find();
      expect(paid(b), where).toEqual({ stars: 9, shards: 1, step: 1, mark: 'stump:played' });
      // and the next entry gives nothing again
      const c = visit(b.reload());
      await c.talk(); await c.run(2);
      expect(paid(c), where).toEqual({ stars: 0, shards: 1, step: 1, mark: 'stump:played' });
    }
  });

  it('a chain done with her story, the game never played: she asks by herself, the game pays no second time', async () => {
    const v = visit({ ...defaultWorld(), quests: { queen: 1 }, flags: { ...EVERY } });
    v.go({ x: QUEEN_AT.x, z: QUEEN_AT.z + 4 }); await v.run(1);
    expect(v.said).toEqual(['queen_hide_ask', 'queen_crown_give']);
    expect(v.state()).toMatchObject({ phase: 'carry', quest: false });
    await v.hidden(); await v.find();
    expect(paid(v)).toEqual({ stars: 0, shards: 0, step: 1, mark: 'stump:played' });
  });

  it('a chain done and the game played: hidden on a later day only, found for nothing', async () => {
    const today = dayKey(new Date());
    const same = visit({ ...defaultWorld(), quests: { queen: 1 }, flags: { ...EVERY }, marks: { crown: { v: valueOf('horns'), day: today } } });
    expect(same.state().phase).toBe('idle');
    const v = visit({ ...defaultWorld(), quests: { queen: 1 }, flags: { ...EVERY }, marks: { crown: { v: valueOf('horns'), day: dayBefore(today) } } });
    expect(v.state()).toMatchObject({ phase: 'hidden', quest: false, goal: null });
    await v.find();
    expect(paid(v)).toEqual({ stars: 0, shards: 0, step: 1, mark: 'horns:played' });
  });

  it('a save of the first chains (one question of three answered): the shard owed is given once by the talk, never by the game', async () => {
    const v = visit({ ...defaultWorld(), quests: { queen: 1 }, flags: {} });
    expect(v.ws.flags).toMatchObject({ [CHAINS_FLAG]: true, [DROPPED_FLAG]: true });
    await v.talk();
    expect(paid(v)).toEqual({ stars: 0, shards: 1, step: 1, mark: undefined });
    v.go({ x: QUEEN_AT.x, z: QUEEN_AT.z + 14 }); await v.run(0.2);
    v.go({ x: QUEEN_AT.x, z: QUEEN_AT.z + 4 }); await v.run(1);
    await v.hidden(); await v.find();
    expect(paid(v)).toEqual({ stars: 0, shards: 1, step: 1, mark: 'stump:played' });
  });

  it('too far with the crown: it is back with the queen, the talk gives it again', async () => {
    const v = visit();
    await v.talk(); await v.run(0.2);
    v.go({ x: 40, z: 40 }); await v.run(0.2);
    expect(v.state()).toMatchObject({ phase: 'idle', quest: false, crown: false });
    expect(v.crown.owner()).toBeNull();
    await v.talk(); await v.hidden(); await v.find();
    expect(paid(v)).toEqual({ stars: 9, shards: 1, step: 1, mark: 'stump:played' });
  });

  it('a talk to her with the crown in hand: the crown\'s words again, the game goes on', async () => {
    const v = visit();
    await v.talk(); await v.run(0.2); await v.talk();
    expect(v.said).toEqual(['queen_hide_ask', 'queen_crown_give', 'queen_crown_give']);
    expect(v.state()).toMatchObject({ phase: 'carry', quest: true });
  });
});

describe('the queen\'s crown', () => {
  it('off her head for the game only: in her hands, on the stump; home again she wears it, the stump empty - and at the next entry', async () => {
    const v = visit();
    await v.run(0.2);
    expect([v.worn(), v.state().crown]).toEqual([true, false]);
    await v.talk(); await v.run(0.2);
    expect([v.worn(), v.state().crown]).toEqual([false, true]);
    await v.hidden();
    v.go({ x: STUMP.x + 1, z: STUMP.z }); await v.run(0.2);
    expect([v.worn(), v.state().crown]).toEqual([false, true]);
    await v.find(); v.go({ x: STUMP.x + 1, z: STUMP.z }); await v.run(1);
    expect(v.state()).toMatchObject({ phase: 'done', crown: false });
    expect(v.worn()).toBe(true);
    const next = visit(v.reload());
    next.go({ x: STUMP.x + 1, z: STUMP.z }); await next.run(0.5);
    expect(next.state()).toMatchObject({ phase: 'idle', crown: false });
    expect(next.worn()).toBe(true);
  });

  it('on a later day it lies on the stump while she hides, and is hers again once she is found', async () => {
    const v = visit({ ...defaultWorld(), quests: { queen: 1 }, flags: { ...EVERY }, marks: { crown: { v: valueOf('stump'), day: dayBefore(dayKey(new Date())) } } });
    v.go({ x: STUMP.x + 1, z: STUMP.z }); await v.run(0.2);
    expect(v.state()).toMatchObject({ phase: 'hidden', crown: true });
    expect(v.worn()).toBe(false);
    await v.find(); v.go({ x: STUMP.x + 1, z: STUMP.z }); await v.run(1);
    expect(v.state()).toMatchObject({ phase: 'done', crown: false });
    expect(v.worn()).toBe(true);
  });

  it('carried too far: back on her head', async () => {
    const v = visit();
    await v.talk(); await v.run(0.2);
    v.go({ x: 40, z: 40 }); await v.run(0.2);
    expect(v.worn()).toBe(true);
  });
});

describe('what gives the hidden queen away', () => {
  const search = async () => { const v = visit(); await v.talk(); await v.hidden(); return v; };

  it('the sparkles: to the stump with the crown, to her place for the count, nowhere while she is looked for', async () => {
    const v = visit();
    expect(v.crown.goal()).toBeNull();
    await v.talk();
    expect(v.crown.goal()).toMatchObject({ x: STUMP.x, z: STUMP.z });
    v.go({ x: STUMP.x + 1, z: STUMP.z }); await v.run(0.2); v.press('crown_stump');
    v.go(DEER_AT); await v.run(8);
    expect(v.state().phase).toBe('ready');
    expect(v.crown.goal()).toMatchObject(QUEEN_AT);
    v.bursts.length = 0;
    v.go({ x: QUEEN_AT.x + 1, z: QUEEN_AT.z + 2 }); await v.run(0.5);
    expect(v.state().phase).toBe('hidden');
    expect(v.crown.goal()).toBeNull();
    // no flash by a bush as she hides, only at her place
    for (const b of v.bursts) for (const q of BUSHES) expect(Math.hypot(b.x - q.x, b.z - q.z)).toBeGreaterThan(4);
    // gone off the hill: back to the stump, not to her bush
    v.go(DEER_AT); await v.run(0.2);
    expect(v.crown.goal()).toMatchObject({ x: STUMP.x, z: STUMP.z });
    expect(v.crown.moves('queen')).toBe(true);
  });

  it('about 10 s: her bush, and only hers, drops leaves; about 20 s: the sparkles lead to it', async () => {
    const v = await search(), b = BUSHES[v.state().bush];
    const until = (t: number) => v.run(t - v.state().searched);
    v.bursts.length = 0;
    await until(9.5);
    expect(v.bursts).toEqual([]);
    expect(v.state()).toMatchObject({ shed: 0, leaves: null });
    await until(11);
    expect(v.state()).toMatchObject({ shed: 1, leaves: b });
    expect(v.g.scene.getObjectByName('crown-leaves')!.visible).toBe(true);
    await until(19.5);
    expect(v.crown.goal()).toBeNull();
    await until(20.5);
    expect(v.crown.goal()).toMatchObject(b);
  });

  it('found, she steps out from behind the bush and faces the heroine; the leaves are gone after her', async () => {
    const v = await search(), b = BUSHES[v.state().bush], hid = v.state().queen;
    v.go({ x: b.x + 2, z: b.z });
    const seen: { x: number; z: number }[] = [];
    v.g.speech.line = ((k: string) => { v.said.push(k); return new Promise<void>((r) => { if (k !== 'queen_giggle') r(); }); }) as never;   // the giggle still sounds
    for (let i = 0; i < 10; i++) { await v.run(0.1); seen.push(v.state().queen); }
    expect(v.state()).toMatchObject({ phase: 'found', out: 1, leaves: null });
    const q = v.state().queen;
    expect(Math.hypot(q.x - hid.x, q.z - hid.z)).toBeGreaterThan(1);
    expect(Math.hypot(q.x - b.x, q.z - b.z)).toBeCloseTo(1.9, 1);
    expect(new Set(seen.map((p) => p.x)).size, 'she walks out, not jumps').toBeGreaterThan(4);
  });

  it('no trunk where she steps out, from whatever side the heroine came', () => {
    for (const density of [1, 0.6]) {
      const p = placeTrees(mulberry32(2024), density), trunks = [...p.placed, ...p.grove, ...p.drawing, ...OAKS];
      BUSHES.forEach((b, i) => {
        for (let k = 0; k < 36; k++) {
          const a = (k / 36) * Math.PI * 2, o = stepOut(i, { x: b.x + Math.sin(a) * 2.4, z: b.z + Math.cos(a) * 2.4 })(1);
          const near = Math.min(...trunks.map((t) => Math.hypot(t.x - o.x, t.z - o.z)));
          expect(near, `bush ${i}, she at ${k * 10} deg, density ${density}`).toBeGreaterThan(1);
        }
      });
    }
  });

  it('the time runs only on a calm screen by the stump', async () => {
    const v = await search(), from = v.state().searched;
    await v.run(15, false);
    expect(v.state().searched).toBe(from);
    v.go(DEER_AT); await v.run(15);
    expect(v.state().searched).toBe(from);
  });

  it('an empty bush rustles once as she comes, says nothing, counts nothing', async () => {
    const v = await search(), hid = v.state().bush, e = (hid + 1) % 3, words = v.said.length;
    v.go({ x: BUSHES[e].x + (BUSHES[e].x < STUMP.x ? -1.5 : 1.5), z: BUSHES[e].z }); await v.run(3);
    expect(v.state()).toMatchObject({ phase: 'hidden', rustled: 1, bush: hid });
    expect(v.said.length).toBe(words);
    expect(paid(v)).toEqual({ stars: 0, shards: 0, step: undefined, mark: undefined });
  });
});
