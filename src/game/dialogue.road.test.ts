// @vitest-environment happy-dom
/**
 * On the road to what has just opened (./offers.ts `road`) a resident she talks to asks nothing: neither the request of
 * its season nor the errand of the day; nothing is marked, and past the road both are asked as ever (the audit of
 * 2026-12-23: three requests of one resident in half a minute right after the picture that woke the portal).
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, defaultWorld } from '../core/save';
import type { Game } from './context';
import { createDialogue } from './dialogue';
import { offers } from './offers';
import type { CharacterDef, Npc } from './world';

vi.mock('../ui/achieve', () => ({ bindAchievements: () => {} }));
vi.mock('../ui/ui', () => ({ fanfare: () => Promise.resolve() }));
vi.mock('../ui/dare', async (real) => ({ ...(await real<typeof import('../ui/dare')>()), askOneMore: () => Promise.resolve(false) }));
vi.mock('./stops', () => ({ stopPoint: () => Promise.resolve(), grantNow: () => {} }));
vi.mock('./stage', () => ({ playScene: (_s: unknown, _n: string, f: () => Promise<void>) => f() }));
const asked: string[] = [];
vi.mock('./errand-play', () => ({ errandBy: () => () => { asked.push('errand'); return Promise.resolve(); } }));

const BAKER = { id: 'baker', emoji: '🧁', x: 0, z: 0, heading: 0, steps: ['tale'], shard: '#fff', again: ['baker_again'] } as unknown as CharacterDef;
afterEach(() => { asked.length = 0; offers.reset(); offers.read({ save: () => null, busy: () => false }); });

async function talk(road: boolean, season: boolean) {
  const save = defaultSave(), ws = defaultWorld(), said: string[] = [];
  save.worlds.fairy = { ...defaultWorld(), final: true };
  ws.quests.baker = 1;
  const g = {
    save, ws, plan: {}, rng: () => 0.5, world: { id: 'x' },
    hero: { root: new THREE.Object3D(), play: () => {} }, cat: { play: () => {} }, cam: {}, sparks: { burst: () => {} },
    persist: () => {}, refreshHud: () => {}, addStars: () => {}, above: () => new THREE.Vector3(), fault: () => {}, praise: () => Promise.resolve(),
    task: () => { asked.push('season'); return Promise.resolve({ solved: false, wrong: 0 }); }, hooksFor: () => ({}),
    speech: { line: (k: string) => { said.push(k); return Promise.resolve(); } },
  } as unknown as Game;
  const ask = { key: 'x:winter', on: () => season, task: { skill: 'count', run: () => Promise.resolve({ solved: false, wrong: 0 }) }, top: 5, thanks: 'thanks' };
  const d = createDialogue(g, {} as never, { characters: [BAKER], lines: {} as never, tasks: {}, season: { baker: ask as never } });
  offers.on = true; offers.reset(); offers.read({ save: () => save, busy: () => true, road: () => road });
  await d.talk({ def: BAKER, actor: { has: () => false }, pos: new THREE.Vector3() } as unknown as Npc);
  return said;
}

describe('a resident on her road to what has just opened', () => {
  it('no request of the season, no errand: its words of a meeting again', async () => {
    expect(await talk(true, true)).toEqual(['baker_again']);
    expect(asked).toEqual([]);
  });
  it('past the road: the request of the season, and without it the errand of the day', async () => {
    await talk(false, true);
    expect(asked).toEqual(['season']);
    asked.length = 0;
    await talk(false, false);
    expect(asked).toEqual(['errand']);
  });
});
