// @vitest-environment happy-dom
/**
 * The winter of the sea (WORLD-31): Iskorka's lanterns (./lanterns.ts) and her conversation in winter - the request of the
 * season never takes away the offer of her wings (src/game/dialogue.ts).
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { fovFor } from '../../core/renderer';
import { defaultSave, defaultWorld } from '../../core/save';
import type { Game } from '../../game/context';
import { createDialogue } from '../../game/dialogue';
import { createWorldScope } from '../../game/scope';
import { generate } from '../../game/tasks/order';
import { taskFrame } from '../../game/worldtasks/core';
import type { TaskResult } from '../../game/taskviews/panel';
import type { CharacterDef, Npc, WorldTask } from '../../game/world';
import type { WingsOffer } from '../../game/world-wings';
import { addStrings } from '../../ui/strings';
import { strings as seasonStrings } from '../../seasons/strings-seasons';
import { buildLanternGarland, garlandPlaces, showLanternsInWorld } from './lanterns';

const chose: string[] = [];
vi.mock('../../ui/achieve', () => ({ bindAchievements: () => {} }));
vi.mock('../../ui/ui', () => ({ fanfare: () => Promise.resolve() }));
vi.mock('../../ui/dare', async (real) => ({ ...(await real<typeof import('../../ui/dare')>()), askOneMore: () => Promise.resolve(false) }));
vi.mock('../../ui/trade', async (real) => ({ ...(await real<typeof import('../../ui/trade')>()), chooseTalk: () => { chose.push('choice'); return Promise.resolve('bye'); } }));
vi.mock('../../game/stops', () => ({ stopPoint: () => Promise.resolve(), grantNow: () => {} }));
vi.mock('../../game/stage', () => ({ playScene: (_s: unknown, _n: string, f: () => Promise<void>) => f() }));

addStrings(seasonStrings, false);

const ISKORKA: CharacterDef = { id: 'iskorka', emoji: '🐟', x: 0, z: 0, heading: 0, steps: ['compare'], shard: '#fff', again: ['iskorka_again_1'] } as unknown as CharacterDef;
const WINGS: WingsOffer = { who: 'iskorka', wings: 'wings_fin', potion: 'bubbles', price: 25 };

function game(chain: 'new' | 'done', solve: () => boolean) {
  chose.length = 0;
  const save = defaultSave(), ws = defaultWorld(), said: string[] = [];
  if (chain === 'done') { ws.quests.iskorka = 1; ws.final = true; }
  const g = {
    save, ws, plan: {}, rng: () => 0.5, world: { id: 'sea' }, worldId: 'sea',
    hero: { root: new THREE.Object3D(), play: () => {} }, cat: { play: () => {} }, cam: {}, sparks: { burst: () => {} },
    persist: () => {}, refreshHud: () => {}, addStars: () => {}, above: () => new THREE.Vector3(),
    fault: () => {}, praise: () => Promise.resolve(), task: (open: () => Promise<TaskResult>) => open(), hooksFor: () => ({}),
    speech: { line: (k: string) => { said.push(k); return Promise.resolve(); } },
  } as unknown as Game;
  const lanterns: WorldTask = { skill: 'series', run: () => Promise.resolve({ solved: solve(), wrong: 0 }) };
  // the request is asked only of a world done, as ./index.ts gives it
  const season = { iskorka: { key: 'sea:winter', on: () => ws.final, task: lanterns as never, top: 5, ask: 'sea_winter_ask', thanks: 'sea_winter_thanks' } } as const;
  const d = createDialogue(g, {} as never, { characters: [ISKORKA], lines: { partGiven: 'npc_next', allParts: 'go_next', partTitle: 'sea_part', partText: 'sea_count' } as never, tasks: {}, wings: WINGS, season });
  const npc = { def: ISKORKA, actor: { has: () => false }, pos: new THREE.Vector3() } as unknown as Npc;
  return { save, ws, said, d, npc };
}

describe('Iskorka in the winter (the request of the season and the wings)', () => {
  it('a new save: no request, the chain is played as it is', async () => {
    const { said, d, npc } = game('new', () => true);
    await d.talk(npc).catch(() => {});        // the panel step needs a planner: only what was said before it matters
    expect(said).not.toContain('sea_winter_ask');
  });

  it('a world done: the lanterns first; solved - the sticker, the wings offered the next time', async () => {
    const { save, said, d, npc } = game('done', () => true);
    await d.talk(npc);
    expect(said).toContain('sea_winter_ask');
    expect(save.year?.stickers?.['sea:winter']).toBe(true);
    expect(chose).toHaveLength(0);
    said.length = 0;
    await d.talk(npc);
    expect(said).not.toContain('sea_winter_ask');
    expect(said).toContain('iskorka_wings_offer');
    expect(chose).toHaveLength(1);
  });

  it('closed unsolved: the next talk offers the wings, the one after asks for the lanterns again', async () => {
    const { save, said, d, npc } = game('done', () => false);
    await d.talk(npc);
    expect(said).toContain('sea_winter_ask');
    said.length = 0;
    await d.talk(npc);
    expect(said).not.toContain('sea_winter_ask');
    expect(said).toContain('iskorka_wings_offer');
    said.length = 0;
    await d.talk(npc);
    expect(said).toContain('sea_winter_ask');
    expect(save.year?.stickers?.['sea:winter']).toBeUndefined();
  });
});

describe('Iskorka\'s lanterns (./lanterns.ts)', () => {
  it('rise onto the garland only in the order of their numbers; solved, the lanterns of the task go', async () => {
    const scene = new THREE.Scene(), scope = createWorldScope(scene);
    const spec = generate(3, (() => { let s = 3; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })());
    let hung = 0;
    const show = showLanternsInWorld(scene, spec, { x: 0, z: 0, facing: 0 }, { prompt: () => {}, good: () => {}, wrong: () => Promise.resolve() as never, hint: () => Promise.resolve() as never }, { groundY: () => 0, reach: 46, scope, keep: () => { hung++; } });
    expect(show.lanterns).toHaveLength(5);
    expect(show.wrong()).toBe(true);
    expect(show.state().moves).toBe(0);
    show.update(0);
    expect(show.state().wrongs).toBe(1);
    scope.dispose();
    expect(hung).toBe(0);
  });

  it('solved: the garland is asked for with as many lanterns as the task had', () => {
    const hooks = { prompt: () => {}, good: () => {}, wrong: () => Promise.resolve() as never, hint: () => Promise.resolve() as never };
    vi.useFakeTimers();
    for (const level of [1, 3, 5]) {
      const scope = createWorldScope(new THREE.Scene()), spec = generate(level, () => 0.4), kept: number[] = [];
      const show = showLanternsInWorld(new THREE.Scene(), spec, { x: 0, z: 0, facing: 0 }, hooks, { groundY: () => 0, reach: 46, scope, keep: (n) => kept.push(n) });
      const count = show.lanterns.length;
      show.solve();
      vi.runAllTimers();
      expect(kept, `level ${level}`).toEqual([count]);
      scope.dispose();
    }
    vi.useRealTimers();
  });

  it('no number stands before another, in the four sizes; a tap on a lantern or on its number takes that one', () => {
    const rng = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const hooks = { prompt: () => {}, good: () => {}, wrong: () => Promise.resolve() as never, hint: () => Promise.resolve() as never };
    for (const [w, h] of [[832, 384], [390, 844], [1280, 720], [1280, 800]]) {
      for (const level of [1, 2, 3, 4, 5]) {
        const scope = createWorldScope(new THREE.Scene());
        const open = () => showLanternsInWorld(new THREE.Scene(), generate(level, rng(level + 2)), { x: 0, z: 0, facing: 0.7 }, hooks, { groundY: () => 0, reach: 46, scope });
        const show = open(), camera = new THREE.PerspectiveCamera(fovFor(w / h), w / h, 0.3, 600), { cam: c } = taskFrame(show, camera);
        camera.position.set(c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
        camera.lookAt(c.target); camera.updateMatrixWorld();
        const px = (p: THREE.Vector3) => { const q = p.clone().project(camera); return new THREE.Vector2(q.x * w / 2, -q.y * h / 2); };
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        const discs = show.shown!().map((d) => ({ at: px(d.pos), r: px(d.pos).distanceTo(px(d.pos.clone().addScaledVector(right, d.r))) }));
        const bodies = show.targets().map((t) => px(t.pos));
        discs.forEach((a, i) => discs.forEach((b, j) => {
          if (i !== j) expect(a.at.distanceTo(b.at), `${w}x${h} level ${level}: numbers ${i} and ${j}`).toBeGreaterThan(a.r + b.r);
        }));
        // a tap dead on the number, and on the lantern, of the right one: it is taken
        for (const point of [(i: number) => discs[i].at, (i: number) => bodies[i]]) {
          const one = open(), i = one.targets().findIndex((t) => t.right), tap = point(i);
          expect(one.tap((p) => px(p).distanceTo(tap))).toBe(true);
          expect(one.state(), `${w}x${h} level ${level}`).toMatchObject({ moves: 1, wrongs: 0 });
          one.close();
        }
        show.close();
        scope.dispose();
      }
    }
  });

  it('the garland: one mesh over the floor, from left to right as she looks', () => {
    const scene = new THREE.Scene();
    const at = { x: 0, z: 0, facing: 0 };
    const places = garlandPlaces(at, 5, () => 0);
    expect(places).toHaveLength(5);
    // she looks toward +z: her left is +x
    expect(places[0].x).toBeGreaterThan(places[4].x);
    for (const p of places) expect(p.y).toBeGreaterThan(1);
    const mesh = buildLanternGarland(scene, at, 5, () => 0);
    expect(scene.getObjectByName('sea-winter-lanterns')).toBe(mesh);
    mesh.geometry.computeBoundingBox();
    expect(mesh.geometry.boundingBox!.min.y).toBeGreaterThan(0.5);
    mesh.geometry.dispose();
  });
});
