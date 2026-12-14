/**
 * «Вінок» in the world (./wreath.ts): the round goes by its pattern in whole repeats, one place empty, three flowers to
 * choose from and one of them fits; nothing shows the answer before it is given; the right flower fills the place, a
 * wrong one rocks and stays - the hint by its three rungs (the way, the pattern's leaves, the right flower pulsing);
 * closed, nothing of it is left.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../../core/audio';
import { createRng } from '../../core/rng';
import type { Key, SpokenKey } from '../../ui/strings';
import { createWorldScope } from '../scope';
import { UNITS } from '../tasks/pattern';
import type { TaskHooks } from '../taskviews/panel';
import { WREATH_COLORS, WREATH_KINDS, WREATH_WIDTH, generateWreath, wreathMesh, showWreathInWorld, type WorldWreath, type WreathSpec } from './wreath';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

const LINES = { prompt: 'wreath_ask', way: 'wreath_hint_1', together: 'wreath_hint_2' } as unknown as { prompt: SpokenKey; way: SpokenKey; together: SpokenKey };
const SEEDS = 40;

function listen() {
  const heard = { prompts: [] as Key[], hints: [] as SpokenKey[], wrong: 0, good: 0 };
  const quick = () => Promise.resolve() as Spoken;
  const hooks: TaskHooks = {
    prompt: (k) => { heard.prompts.push(k); }, number: () => {}, good: () => { heard.good++; },
    wrong: () => { heard.wrong++; return quick(); }, hint: (k) => { heard.hints.push(k); return quick(); },
  };
  return { hooks, heard };
}
const open = (spec: WreathSpec, hooks: TaskHooks, scene = new THREE.Scene()) =>
  ({ scene, w: showWreathInWorld(scene, spec, { x: 2, z: 4, facing: 0.4 }, hooks, { groundY: () => 0, reach: 60, scope: createWorldScope(new THREE.Scene()) }) });
const tapAt = (w: WorldWreath, i: number) => { const p = w.targets()[i].pos; return w.tap((v) => (v.distanceTo(p) < 1e-6 ? 0 : 1000)); };
/** The period of the round: the colour's pattern, and on level 5 the kind's too. */
const repeats = (ring: string[], period: number) => ring.every((f, i) => f === ring[(i + period) % ring.length]);

describe('«Вінок» - the description', () => {
  it.each([1, 2, 3, 4, 5])('level %i: 8 to 12 flowers in whole repeats of the pattern, one empty place, one flower of three fits it', (level) => {
    for (let k = 0; k < SEEDS; k++) {
      const { body } = generateWreath(level, createRng(`wreath-${level}-${k}`), LINES);
      const n = body.ring.length;
      expect(n).toBeGreaterThanOrEqual(8); expect(n).toBeLessThanOrEqual(12);
      const units = body.unit.split('/');
      for (const u of units) expect(n % u.length).toBe(0);
      expect(repeats(body.ring, Math.max(...units.map((u) => u.length)) * (units.length > 1 ? Math.min(...units.map((u) => u.length)) : 1))).toBe(true);
      expect(body.options).toHaveLength(3);
      expect(new Set(body.options).size).toBe(3);
      expect(body.options.filter((o) => o === body.ring[body.gap])).toHaveLength(1);
      expect(body.options[body.answer]).toBe(body.ring[body.gap]);
      for (const f of [...body.ring, ...body.options]) expect(Object.keys(WREATH_COLORS)).toContain(f.split(' ')[0]);
      // the place is told by the flowers next to it: the one a period on either side is the same flower
      const p = units.length > 1 ? 6 : units[0].length;
      expect(body.ring[(body.gap + p) % n]).toBe(body.ring[body.gap]);
    }
  });

  it('levels 1-3: the pattern of «Patterns» of that level, the empty place the last before the bow; one kind of flower', () => {
    for (const level of [1, 2, 3]) {
      for (let k = 0; k < SEEDS; k++) {
        const { body } = generateWreath(level, createRng(`wreath-low-${level}-${k}`), LINES);
        expect(UNITS(level)).toContain(body.unit);
        expect(body.gap).toBe(body.ring.length - 1);
        expect(new Set([...body.ring, ...body.options].map((f) => f.split(' ')[1])).size).toBe(1);
      }
    }
  });

  it('level 4: the empty place in the middle of the round, a third of it from the bow on either side at least', () => {
    for (let k = 0; k < SEEDS; k++) {
      const { body } = generateWreath(4, createRng(`wreath-4-${k}`), LINES);
      const n = body.ring.length;
      expect(body.gap).toBeGreaterThanOrEqual(n / 3);
      expect(n - 1 - body.gap).toBeGreaterThanOrEqual(n / 3 - 1);
      expect([...UNITS(2), ...UNITS(3)]).toContain(body.unit);
    }
  });

  it('level 5: the colour and the kind by two patterns (2 and 3); neither the colour nor the kind alone tells the answer', () => {
    for (let k = 0; k < SEEDS; k++) {
      const { body } = generateWreath(5, createRng(`wreath-5-${k}`), LINES);
      const [cu, ku] = body.unit.split('/');
      expect([cu.length, ku.length].sort()).toEqual([2, 3]);
      const [c, kind] = body.ring[body.gap].split(' ');
      expect(body.options.filter((o) => o.split(' ')[0] === c)).toHaveLength(2);
      expect(body.options.filter((o) => o.split(' ')[1] === kind)).toHaveLength(2);
      // every flower to choose from is one of the round's colours and kinds: none is out by a glance
      const colors = new Set(body.ring.map((f) => f.split(' ')[0])), kinds = new Set(body.ring.map((f) => f.split(' ')[1]));
      for (const o of body.options) { expect(colors.has(o.split(' ')[0])).toBe(true); expect(kinds.has(o.split(' ')[1])).toBe(true); }
    }
  });
});

describe('«Вінок» in the world', () => {
  it.each([1, 2, 3, 4, 5])('level %i: the empty place holds no flower, the three to choose from look alike in size and light; the right one fills it', async (level) => {
    const spec = generateWreath(level, createRng(`wreath-show-${level}`), LINES);
    const { hooks, heard } = listen();
    const { w } = open(spec, hooks);
    expect(heard.prompts).toEqual(['wreath_ask']);
    expect(w.places).toHaveLength(spec.body.ring.length);
    const flowersAt = (i: number) => w.places[i].children.filter((c) => c.userData.key).length;
    expect(flowersAt(spec.body.gap)).toBe(0);
    for (let i = 0; i < w.places.length; i++) if (i !== spec.body.gap) expect(flowersAt(i)).toBe(1);
    w.update(0.3);
    const look = (o: THREE.Object3D) => [o.scale.x, ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity];
    for (const o of w.options) expect(look(o)).toEqual(look(w.options[0]));
    expect(w.targets().filter((t) => t.right)).toHaveLength(1);
    expect(w.targets().every((t) => t.lit === false)).toBe(true);
    expect(tapAt(w, spec.body.answer)).toBe(true);
    for (let t = 0.3; t < 1.2; t += 0.05) w.update(t);
    const right = w.options[spec.body.answer];
    const place = w.places[spec.body.gap].getWorldPosition(new THREE.Vector3());
    expect(Math.hypot(right.position.x - place.x, right.position.z - place.z)).toBeLessThan(0.02);
    expect(right.position.y).toBeGreaterThan(place.y);
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: true, wrong: 0 });
    expect(heard.good).toBe(1);
  });

  it('three wrong flowers: each rocks and stays, "try again" and the rung: the way, the pattern\'s leaves, the right one pulsing', async () => {
    const spec = generateWreath(4, createRng('wreath-wrong'), LINES);
    const { hooks, heard } = listen();
    const { w } = open(spec, hooks);
    const wrongAt = spec.body.options.findIndex((_, i) => i !== spec.body.answer);
    const leaves = () => new Set(w.places.map((p) => ((p.children[0] as THREE.Mesh).material as THREE.Material).uuid)).size;
    expect(leaves()).toBe(1);
    for (let r = 1; r <= 3; r++) {
      const home = w.options[wrongAt].position.clone();
      tapAt(w, wrongAt);
      await vi.runAllTimersAsync();
      for (let t = 0; t < 1; t += 0.1) w.update(10 * r + t);
      expect(w.options[wrongAt].position.distanceTo(home)).toBeLessThan(1e-9);
      expect(w.state().wrongs).toBe(r);
      expect(w.state().rung).toBe(r);
      if (r === 1) expect(leaves()).toBe(1);
      if (r === 2) expect(leaves()).toBe(2);
    }
    expect(heard.wrong).toBe(3);
    expect(heard.hints).toEqual(['wreath_hint_1', 'wreath_hint_2', 'h3_show']);
    w.update(40.27);
    const right = w.options[spec.body.answer];
    expect(w.targets().filter((t) => t.lit).map((t) => t.right)).toEqual([true]);
    expect(((right as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity).toBeGreaterThan(0.3);
    for (const o of w.options) if (o !== right) expect(((o as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity).toBe(0);
    w.solve();
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: true, wrong: 3 });
  });

  it('closed: unsolved, and nothing of it is left in the scene', async () => {
    const spec = generateWreath(2, createRng('wreath-close'), LINES);
    const { hooks } = listen();
    const { scene, w } = open(spec, hooks);
    expect(scene.children.length).toBe(1);
    w.close();
    await expect(w.done).resolves.toEqual({ solved: false, wrong: 0 });
    expect(scene.children.length).toBe(0);
    expect(w.targets()).toEqual([]);
  });

  it('no flower near white under the bloom (src/core/renderer.ts, 0.9): every colour\'s brightest channel lit stays below', () => {
    for (const hex of Object.values(WREATH_COLORS)) {
      const c = new THREE.Color(hex);
      expect(0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b).toBeLessThan(0.6);
    }
  });

  it('the whole wreath for the pond (wreathMesh): a flower on every place, 1.1 m across at most, plain meshes a world can merge', () => {
    for (const level of [2, 5]) {
      const spec = generateWreath(level, createRng(`wreath-mesh-${level}`), LINES);
      const g = wreathMesh(spec);
      const keys: string[] = [];
      g.traverse((o) => {
        if (o.userData.key) keys.push(o.userData.key as string);
        expect((o as THREE.InstancedMesh).isInstancedMesh).toBeFalsy();
        const m = (o as THREE.Mesh).material;
        if ((o as THREE.Mesh).isMesh) expect((m as THREE.Material).type).toBe('MeshStandardMaterial');
      });
      expect(keys).toEqual(spec.body.ring);
      const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
      expect(Math.max(size.x, size.z)).toBeLessThanOrEqual(1.1);
      expect(WREATH_WIDTH).toBeLessThanOrEqual(1.1);
    }
  });

  it('every kind of flower built without a warning of three (a warning reddens the walkthrough)', () => {
    const warn = vi.spyOn(console, 'warn');
    const seen = new Set<string>();
    for (let seed = 0; seed < SEEDS; seed++) for (const level of [1, 3, 5]) {
      const spec = generateWreath(level, createRng(`wreath-warn-${level}-${seed}`), LINES);
      for (const k of spec.body.ring) for (const kind of WREATH_KINDS) if (String(k).includes(kind)) seen.add(kind);
      wreathMesh(spec);
    }
    expect([...seen].sort()).toEqual([...WREATH_KINDS].sort());
    expect(warn.mock.calls.map((c) => c.join(' '))).toEqual([]);
    warn.mockRestore();
  });
});
