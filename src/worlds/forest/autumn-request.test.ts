// @vitest-environment happy-dom
/**
 * Shustrik's request of the autumn, «Жолуді» (./autumn-request.ts): asked only in the forest's autumn with the pack of the
 * seasons here; boxes of ten acorns and loose acorns before him, the harvest's show with the forest's look; his stash
 * in the autumn's pack once it is done.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

const look = vi.hoisted(() => ({ season: 'autumn', pack: true, asked: true }));
vi.mock('../../game/season', () => ({ season: { get now() { return look.season; } }, seasonAsked: () => look.asked }));
vi.mock('../../game/season-pack', () => ({ seasonsHere: () => look.pack }));

import { createRng } from '../../core/rng';
import { mulberry32 } from '../../core/util';
import { createWorldScope } from '../../game/scope';
import { PER_SHEAF, generateHarvest, showHarvestInWorld } from '../../game/worldtasks/harvest';
import { ACORNS_AT, ACORNS_EDGE, ACORNS_HINT, ACORNS_LOOK, AUTUMN_KEY, AUTUMN_TOP, acornsHooks, acornsPlace, createAutumnRequest } from './autumn-request';
import { HALF, ZONES } from './layout';
import { placeTrees } from './scenery';
import { colliders } from './terrain';
import { STASH, autumnParts } from './season-pack';

const lines = { ask: 'shustrik_acorns_ask', tens: 'forest_acorns_hint_1', together: 'h2_tens' } as never;
const hooks = () => ({ prompt: vi.fn(), wrong: vi.fn(() => Promise.resolve()), hint: vi.fn(() => Promise.resolve()), good: vi.fn() });
const npc = { def: { id: 'shustrik', emoji: '🐿️', heading: 0 }, pos: { x: 10, z: -4 } } as never;
const size = (g: THREE.BufferGeometry, s: THREE.Vector3) => { g.computeBoundingBox(); return g.boundingBox!.getSize(new THREE.Vector3()).multiply(s); };

beforeEach(() => { look.season = 'autumn'; look.pack = true; look.asked = true; });

describe('Shustrik\'s request of the autumn, «Жолуді»', () => {
  it('is the sticker of the forest\'s autumn, «Лічба» to level 8, asked by the task\'s own question', () => {
    const play = vi.fn(async () => ({ solved: true, wrong: 0 }));
    const ask = createAutumnRequest({ rng: mulberry32(3) } as never, {} as never, play);
    expect(ask.key).toBe(AUTUMN_KEY);
    expect(ask.task.skill).toBe('count');
    expect(AUTUMN_TOP).toBe(8);
    expect(ask.ask).toBeUndefined();
    expect(ask.thanks).toBe('shustrik_acorns_thanks');
  });

  it('is asked only in the autumn with the pack here, under ?debug once a pass set the season', () => {
    const ask = createAutumnRequest({ rng: mulberry32(3) } as never, {} as never, vi.fn());
    expect(ask.on()).toBe(true);
    for (const s of ['winter', 'spring', 'summer']) { look.season = s; expect(ask.on(), s).toBe(false); }
    look.season = 'autumn'; look.pack = false; expect(ask.on()).toBe(false);
    look.pack = true; look.asked = false; expect(ask.on()).toBe(false);
  });

  it('the boxes and the acorns fit the harvest\'s places: a box under its 0.74 m, an acorn under its 0.25 m, low', () => {
    const box = size(ACORNS_LOOK.ten(), new THREE.Vector3().setScalar(ACORNS_LOOK.tenSize));
    const one = size(ACORNS_LOOK.one(), new THREE.Vector3(...ACORNS_LOOK.oneSize));
    expect(box.x).toBeLessThan(0.66);
    expect(box.y).toBeLessThanOrEqual(ACORNS_LOOK.tenTop);
    expect(one.x).toBeLessThan(0.23);
    expect(one.z).toBeGreaterThan(one.x);
    expect(ACORNS_LOOK.thing).toBe('🌰');
  });

  it('as many boxes and acorns as told at every level; the rows of acorns do not touch', () => {
    for (let level = 1; level <= AUTUMN_TOP; level++) {
      const rng = createRng(`acorns-${level}`);
      for (let i = 0; i < 10; i++) {
        const spec = generateHarvest(level, rng, lines, ACORNS_LOOK), scene = new THREE.Scene();
        expect(spec.body.thing).toBe('🌰');
        const show = showHarvestInWorld(scene, spec, { x: 0, z: 0, facing: 0 }, hooks() as never, { groundY: () => 0, reach: 60, scope: createWorldScope(scene), look: ACORNS_LOOK });
        const loose = spec.body.n - spec.body.tens! * PER_SHEAF;
        expect(show.sheaves.count).toBe(spec.body.tens);
        expect(show.ears.count).toBe(loose);
        const m = new THREE.Matrix4(), b = new THREE.Box3();
        show.ears.geometry.computeBoundingBox();
        const ears = Array.from({ length: loose }, (_, k) => { show.ears.getMatrixAt(k, m); return b.copy(show.ears.geometry.boundingBox!).applyMatrix4(m).clone(); });
        for (let k = 0; k + 10 < loose; k++) expect(ears[k].min.z - ears[k + 10].max.z).toBeGreaterThan(0.15);
        for (let k = 0; k + 1 < loose; k++) if (Math.floor(k / 10) === Math.floor((k + 1) / 10)) expect(Math.max(ears[k + 1].min.x - ears[k].max.x, ears[k].min.x - ears[k + 1].max.x), `level ${level}`).toBeGreaterThan(0.02);
        show.close();
      }
    }
  });

  it('the boxes lie inside the map: the camera\'s way keeps ACORNS_EDGE from the rim, even when he faces out', () => {
    // a resident 8 m inside the rim, facing out (heading 0 = +z): straight before him the camera would stand past the rim
    const n = { pos: { x: 0, z: HALF - 8 }, def: { heading: 0 } };
    const p = acornsPlace(n as never);
    expect(ACORNS_AT).toContain(Math.round(Math.hypot(p.x - n.pos.x, p.z - n.pos.z)));
    const a = p.facing - Math.PI;
    for (let t = 1.5; t <= 5.5; t += 0.75) expect(Math.hypot(p.x + Math.sin(a) * t, p.z + Math.cos(a) * t)).toBeLessThan(HALF - ACORNS_EDGE);
  });

  it('in the forest\'s own trees a place is found for Shustrik, no trunk a crown near the camera\'s way, off the rim', () => {
    const { trees } = placeTrees();
    for (const t of trees) colliders.push({ x: t.x, z: t.z, r: 0.45 * t.s });
    try {
      // Shustrik as the forest places him (./index.ts FRIENDS)
      const n = { pos: { x: ZONES.grove.x + 1.5, z: ZONES.grove.z - 1.5 }, def: { heading: 2.4 } };
      const p = acornsPlace(n as never);
      const a = p.facing - Math.PI;
      const fallback = { x: n.pos.x + Math.sin(2.4) * ACORNS_AT[0], z: n.pos.z + Math.cos(2.4) * ACORNS_AT[0] };
      expect(Math.hypot(p.x - fallback.x, p.z - fallback.z)).toBeGreaterThan(0.5);
      for (let t = 1.5; t <= 5.5; t += 0.75) {
        const x = p.x + Math.sin(a) * t, z = p.z + Math.cos(a) * t;
        expect(Math.hypot(x, z)).toBeLessThan(HALF - ACORNS_EDGE);
        for (const c of trees) expect(Math.hypot(x - c.x, z - c.z) - 0.45 * c.s).toBeGreaterThan(3);
      }
    } finally { colliders.length = 0; }
  });

  it('his stash stands in the autumn\'s pack once the request is done, and only then', () => {
    const verts = (stash: { x: number; z: number; facing: number } | null) => autumnParts({ groundY: () => 0, clear: [], stash }).reduce((n, g) => n + g.getAttribute('position').count, 0);
    expect(verts({ x: 5, z: 5, facing: 1 })).toBeGreaterThan(verts(null));
    expect(STASH.length).toBeGreaterThanOrEqual(3);
  });

  it('plays before him the harvest with the forest\'s look', async () => {
    const shown: unknown[] = [];
    const play = vi.fn(async (s: unknown) => { shown.push(s); return { solved: true, wrong: 0 }; });
    const scene = new THREE.Scene();
    const g = { rng: mulberry32(5), scene, groundY: () => 0, touch: false, hooksFor: () => hooks(), camera: { aspect: 2 } } as never;
    const ask = createAutumnRequest(g, createWorldScope(scene), play, { x: 1, z: 2, facing: 0 });
    await ask.task.run(npc, 7);
    expect(play).toHaveBeenCalledOnce();
    expect(scene.getObjectByName('harvest')).toBeTruthy();
  });

  it('his first hint is said in his voice, the second the cat\'s; muted, as every hint', () => {
    const hint = vi.fn(), line = vi.fn();
    let muted = false;
    const g = { hooksFor: () => ({ ...hooks(), hint }), speech: { line, muted: () => muted } } as never;
    const h = acornsHooks(g, '🐿️');
    h.hint(ACORNS_HINT);
    expect(line).toHaveBeenCalledWith(ACORNS_HINT, 'task', 0, '🐿️');
    expect(hint).not.toHaveBeenCalled();
    h.hint('h2_tens');
    expect(hint).toHaveBeenCalledWith('h2_tens');
    muted = true; line.mockClear();
    h.hint(ACORNS_HINT);
    expect(line).not.toHaveBeenCalled();
  });
});
