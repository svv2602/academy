/**
 * The life by the ways of the sea (./wayside.ts, the customer's «делаем все» of 2026-12-07): where they live, the
 * octopus that hides from her and peeps out, the seahorse that rocks on its strand, the pufferfish that puffs up at a
 * tap; and the schools of ./creatures.ts that part round her with no tap.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PART_M, PART_R, createSeaHerd, type SeaHabitat } from './creatures';
import { HIDE_R, PUFF_S, SEAHORSE_Y, WAY_GAP, createWayHerd, octopusGeometry, pufferGeometry, seahorseGeometry, waysidePlaces, waysideProps, wayProblem } from './wayside';

const flat = () => 0;

describe('where they live', () => {
  const places = waysidePlaces();
  it('three of each kind, by the ways, clear of the zones, the ship, the finds and the floor\'s life', () => {
    expect(['octopus', 'seahorse', 'puffer'].map((k) => places.filter((p) => p.kind === k).length)).toEqual([3, 3, 3]);
    expect(places.map((p) => wayProblem(p)).filter(Boolean)).toEqual([]);
  });
  it(`apart: ${WAY_GAP} m at least`, () => {
    places.forEach((a, i) => places.forEach((b, j) => { if (j > i) expect(Math.hypot(a.x - b.x, a.z - b.z), `${i} ${j}`).toBeGreaterThanOrEqual(WAY_GAP); }));
  });
  it('the same every time (no chance)', () => {
    expect(waysidePlaces()).toEqual(places);
  });
});

describe('what they do', () => {
  const herd = (kind: 'octopus' | 'seahorse' | 'puffer') => createWayHerd([{ kind, x: 0, z: 0 }], flat);
  const run = (h: ReturnType<typeof herd>, s: number, hero: THREE.Vector3 | null) => { for (let t = 0; t < s; t += 0.05) h.update(0.05, hero); };

  it('an octopus: out with nobody near; in as she comes within its distance; out again slowly once she has gone', () => {
    const h = herd('octopus'), c = h.all[0];
    run(h, 2, new THREE.Vector3(20, 0, 0));
    expect(c.k).toBe(1);
    run(h, 0.5, new THREE.Vector3(HIDE_R - 0.5, 0, 0));
    expect(c.k).toBe(0);
    run(h, 0.5, new THREE.Vector3(HIDE_R + 3, 0, 0));
    expect(c.k).toBeGreaterThan(0);
    expect(c.k).toBeLessThan(1);                    // slowly
    run(h, 2, new THREE.Vector3(HIDE_R + 3, 0, 0));
    expect(c.k).toBe(1);
  });
  it('an octopus looks at her', () => {
    const h = herd('octopus');
    run(h, 0.1, new THREE.Vector3(0, 0, -10));
    expect(Math.abs(Math.abs(h.all[0].heading) - Math.PI)).toBeLessThan(1e-6);
  });
  it('a seahorse rocks on its strand at its height, never leaving it', () => {
    const h = herd('seahorse'), c = h.all[0], rolls: number[] = [];
    for (let i = 0; i < 100; i++) { h.update(0.1, null); rolls.push(c.k); expect(Math.hypot(c.pos.x, c.pos.z)).toBe(0); expect(Math.abs(c.pos.y - SEAHORSE_Y)).toBeLessThan(0.05); }
    expect(Math.max(...rolls) - Math.min(...rolls)).toBeGreaterThan(0.3);
  });
  it('a pufferfish swims round its stone; a tap puffs it up, it stops a while and goes on as it was', () => {
    const h = herd('puffer'), c = h.all[0];
    run(h, 1, null);
    const a0 = c.a;
    expect(c.k).toBe(0);
    expect(h.tap(() => 1, 5)).toBe(c);
    run(h, 0.5, null);
    expect(c.k).toBe(1);
    expect(c.a).toBe(a0);
    run(h, PUFF_S, null);
    expect([c.k, c.t]).toEqual([0, 0]);
    run(h, 1, null);
    expect(c.a).toBeGreaterThan(a0);
    expect(c.taps).toBe(1);
  });
  it('a tap out of reach hits nothing; an octopus in its burrow cannot be tapped', () => {
    expect(herd('puffer').tap(() => 9, 5)).toBeNull();
    const o = herd('octopus');
    run(o, 1, new THREE.Vector3(1, 0, 0));
    expect(o.tap(() => 1, 5)).toBeNull();
  });
});

describe('the schools part round her (./creatures.ts)', () => {
  const habitat: SeaHabitat = { ground: flat, schools: [{ x: 0, z: 0, y: 2, r: 3, n: 9, hide: new THREE.Vector3(0, 1, 0), colour: '#fff' }], jellies: [], crabs: [], starfish: [] };
  it('she swims into a school: its fish nearest her move aside; she swims off: they close again', () => {
    const a = createSeaHerd(habitat, 5), b = createSeaHerd(habitat, 5);
    const fish = () => a.all.filter((c) => c.kind === 'fish');
    a.update(0.05); b.update(0.05);
    const her = fish()[0].pos.clone().add(new THREE.Vector3(0.3, 0, 0));
    for (let i = 0; i < 20; i++) { a.update(0.05, undefined, her); b.update(0.05); }
    const nearest = (h: typeof a) => Math.min(...h.all.filter((c) => c.kind === 'fish').map((c) => c.pos.distanceTo(her)));
    expect(nearest(a)).toBeGreaterThan(nearest(b) + 0.3);
    for (const c of fish()) {
      const twin = b.all[a.all.indexOf(c)];
      expect(c.pos.distanceTo(twin.pos)).toBeLessThanOrEqual(PART_M + 1e-6);
    }
    const far = new THREE.Vector3(100, 0, 100);
    for (let i = 0; i < 60; i++) { a.update(0.05, undefined, far); b.update(0.05); }
    for (const c of fish()) expect(c.pos.distanceTo(b.all[a.all.indexOf(c)].pos)).toBeLessThan(1e-6);
  });
  it(`no heroine, or far: the school swims as before (beyond ${PART_R} m nothing moves)`, () => {
    const a = createSeaHerd(habitat, 5), b = createSeaHerd(habitat, 5);
    for (let i = 0; i < 50; i++) { a.update(0.05, undefined, new THREE.Vector3(50, 0, 50)); b.update(0.05); }
    a.all.forEach((c, i) => expect(c.pos.distanceTo(b.all[i].pos)).toBeLessThan(1e-9));
  });
});

describe('the shapes', () => {
  it('small: under 1500 triangles a creature, the props of all of them under 2000', () => {
    for (const geo of [octopusGeometry(), seahorseGeometry(), pufferGeometry()]) expect(geo.getAttribute('position').count / 3).toBeLessThan(1500);
    expect(waysideProps(waysidePlaces(), flat).getAttribute('position').count / 3).toBeLessThan(2000);
  });
});

describe('up high, met by swimming up (src/game/swim.ts)', () => {
  it('the shell on the yard: within her reach (her top and her height over it); it opens at a tap and closes again', async () => {
    const { SHELL_UP, OPEN_S, openOf, nestGeometry, lidGeometry } = await import('./yard-shell');
    const { SWIM_TOP } = await import('../../game/swim');
    expect(SHELL_UP).toBeGreaterThan(SWIM_TOP);
    expect(SHELL_UP).toBeLessThan(SWIM_TOP + 1.2);                   // at her head when she is up
    expect([openOf(Infinity), openOf(-1), openOf(1), openOf(OPEN_S)]).toEqual([0, 0, 1, 0]);
    expect(openOf(0.2)).toBeGreaterThan(0);
    for (const geo of [nestGeometry(), lidGeometry()]) expect(geo.getAttribute('position').count / 3).toBeLessThan(500);
  });
  it('the turtles and the ray swim within her reach now: under her top or just over it', async () => {
    const { TURTLES, RAYS } = await import('./big');
    const { SWIM_TOP } = await import('../../game/swim');
    for (const r of TURTLES) expect(r.up).toBeLessThanOrEqual(SWIM_TOP);
    for (const r of RAYS) expect(r.up).toBeLessThanOrEqual(SWIM_TOP + 1);
  });
});
