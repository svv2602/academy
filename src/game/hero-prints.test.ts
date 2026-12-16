import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Game } from './context';
import { FEET, FULL, LIFE, POOL, PrintPool, SHADE, fadeOf, installHeroPrints, CAT_STRIDE, PAW, SOLE, catPaw, printMaterial, printsGeometry, stepFoot, STRIDE, type Gait } from './hero-prints';
import { printAt as fairyPrint } from '../worlds/fairy/terrain';
import { POND, CASTLE } from '../worlds/fairy/layout';
import { printAt as forestPrint } from '../worlds/forest/terrain';
import { STREAM, STREAM_HALF } from '../worlds/forest/layout';
import { printAt as sweetPrint } from '../worlds/sweet/terrain';
import { hubPrint } from '../worlds/hub/winter-look';
import { season } from './season';

describe('her footprints (src/game/hero-prints.ts)', () => {
  it('a print is whole for FULL of its life, then fades to nothing', () => {
    expect(fadeOf(0, 10)).toBe(1);
    expect(fadeOf(10 * FULL, 10)).toBe(1);
    const mid = fadeOf(10 * (FULL + (1 - FULL) / 2), 10);
    expect(mid).toBeGreaterThan(0.3); expect(mid).toBeLessThan(0.7);
    expect(fadeOf(10, 10)).toBe(0);
    expect(fadeOf(99, 10)).toBe(0);
    // the snow keeps them longest, the wet path dries soon
    expect(LIFE.snow).toBeGreaterThan(LIFE.sand);
    expect(LIFE.sand).toBeGreaterThan(LIFE.mud);
  });

  it('a step of the way leaves a print of the lower foot, the feet in turn, none while she stands', () => {
    const gait: Gait = { side: -1, since: 0 };
    // a walk of frames of 0.1 m: the left foot down for 6 frames, then the right, and so on (uneven frames are only longer moves)
    const sides: number[] = [];
    for (let f = 0; f < 60; f++) {
      const left = Math.floor(f / 6) % 2 === 0;
      const s = stepFoot(gait, f % 7 === 3 ? 0.3 : 0.1, left ? [0.02, 0.15] : [0.15, 0.02]);
      if (s !== null) sides.push(s);
    }
    expect(sides.length).toBeGreaterThanOrEqual(8);
    sides.forEach((s, i) => { if (i) expect(s).not.toBe(sides[i - 1]); });
    // a foot that stays lowest (a hop on one leg, a glide) leaves no second print in a row
    const hop: Gait = { side: -1, since: 0 };
    const one = Array.from({ length: 30 }, () => stepFoot(hop, 0.2, [0, 0.1])).filter((s) => s !== null);
    expect(one).toEqual([0]);
    // standing, turning on the spot: no way gone, no print
    const still: Gait = { side: -1, since: 0 };
    expect(Array.from({ length: 50 }, () => stepFoot(still, 0, [0, 0.1])).some((s) => s !== null)).toBe(false);
    expect(STRIDE).toBeGreaterThan(0.3);
  });

  it('the pool lays a new print in the place of the oldest and frees what melted', () => {
    const pool = new PrintPool(4);
    const p = (x: number) => ({ x, y: 0, z: 0, yaw: 0, side: (x % 2) as 0 | 1, who: 'hero' as const, ground: 'snow' as const, life: 10 });
    for (let i = 0; i < 6; i++) pool.add(p(i));
    expect(pool.count).toBe(4);
    expect(pool.items.map((q) => q!.x).sort()).toEqual([2, 3, 4, 5]);
    pool.tick(9.9); expect(pool.count).toBe(4);
    pool.tick(0.2); expect(pool.count).toBe(0);
    expect(POOL).toBe(128);   // hers and the cat's, some 10 m behind them
  });

  it('a hundred prints, hers and the cat\'s, are one geometry and one material: one draw call, a few triangles', () => {
    const geo = printsGeometry(), m = printMaterial();
    const mesh = new THREE.InstancedMesh(geo, m, 100);
    expect(mesh.geometry).toBe(geo);
    expect((geo.index?.count ?? geo.getAttribute('position').count) / 3).toBeLessThanOrEqual(240);   // two soft ovals and five small ones
    // the rim fades to nothing, the middle is full
    const e = [...(geo.getAttribute('aEdge').array as Float32Array)];
    expect(Math.min(...e)).toBe(0); expect(Math.max(...e)).toBe(1);
    expect(m.transparent && !m.depthWrite && m.polygonOffset).toBe(true);
    expect(m.userData.noSnow).toBe(true);
    // two parts: the sole (0), its toe to +z, longer than wide; the paw (1), a pad and four toes ahead of it, small
    const pos = geo.getAttribute('position'), part = geo.getAttribute('aPart');
    const box = (k: number) => { const b = new THREE.Box3(); for (let i = 0; i < pos.count; i++) if (part.getX(i) === k) b.expandByPoint(new THREE.Vector3().fromBufferAttribute(pos, i)); return b; };
    const sole = box(0), paw = box(1);
    expect(sole.max.y - sole.min.y).toBeLessThan(1e-6);
    expect(sole.max.z - sole.min.z).toBeCloseTo(SOLE.length, 2);
    expect(sole.max.z - sole.min.z).toBeGreaterThan(sole.max.x - sole.min.x);
    expect(paw.max.z).toBeGreaterThan(PAW.reach * 0.8);                          // the toes before the pad
    expect(paw.max.x - paw.min.x).toBeLessThan(SOLE.width);                      // smaller than her sole
    // the shader draws an instance's other part to a point
    const sh = { vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>' } as unknown as THREE.WebGLProgramParametersWithUniforms;
    m.onBeforeCompile(sh, {} as THREE.WebGLRenderer);
    expect(sh.vertexShader).toMatch(/abs\(aPart - aKind\) > 0\.5\) transformed = vec3\(0\.0\)/);
    for (const k of Object.keys(SHADE)) expect(SHADE[k as keyof typeof SHADE].alpha).toBeLessThanOrEqual(0.6);   // a dent, not a patch: the ground shows through (the customer, 2026-12-12)
  });

  it('the cat leaves a paw every CAT_STRIDE of its way, left and right in turn, none standing', () => {
    const paws: Gait = { side: -1, since: 0 };
    const sides = Array.from({ length: 50 }, () => catPaw(paws, 0.05)).filter((x) => x !== null);
    expect(sides.length).toBe(Math.floor((50 * 0.05) / CAT_STRIDE + 1e-9));
    sides.forEach((x, i) => { if (i) expect(x).not.toBe(sides[i - 1]); });
    const still: Gait = { side: -1, since: 0 };
    expect(Array.from({ length: 50 }, () => catPaw(still, 0)).some((x) => x !== null)).toBe(false);
  });

  it('only the live prints are drawn, each keeping its own place and fade when one between them melts', () => {
    const scene = new THREE.Scene(), root = new THREE.Group(), cat = new THREE.Group();
    const bones = FEET.map((name) => { const b = new THREE.Object3D(); b.name = name; root.add(b); return b; });
    // the ground changes along her way: the wet stretch in the middle dries before the snow round it
    const under = (x: number) => (x > 2 && x < 4 ? 'mud' as const : 'snow' as const);
    const prints = installHeroPrints({
      scene, hero: { root, heading: Math.PI / 2 }, cat: { root: cat }, started: () => true, paused: false, onWorld: () => {},
      world: {}, ground: { height: () => 0, print: (x: number) => under(x) },
    } as unknown as Game);
    const mesh = prints.mesh, at = new THREE.Vector3(), m4 = new THREE.Matrix4();
    const fade = mesh.geometry.getAttribute('aFade');
    const drawn = () => Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m4); at.setFromMatrixPosition(m4); return { x: +at.x.toFixed(3), fade: +(fade.getX(i)).toFixed(3) }; });
    const alive = () => prints.state().prints.map((p) => ({ x: +p.x.toFixed(3), fade: +(p.fade * SHADE[p.ground].alpha).toFixed(3) }));

    expect(mesh.count).toBe(0);
    for (let f = 0; f < 11; f++) {
      root.position.x = f * 0.6;
      bones[0].position.y = f % 2 ? 0.2 : 0; bones[1].position.y = f % 2 ? 0 : 0.2;
      root.updateMatrixWorld(true);
      prints.update(0.05, true);
    }
    const all = prints.state().count;
    expect(all).toBeGreaterThan(6);
    expect(mesh.count).toBe(all);
    expect(drawn()).toEqual(alive());

    prints.age(LIFE.mud);
    const left = prints.state().count;
    expect(left).toBeLessThan(all);
    expect(left).toBeGreaterThan(0);
    expect(prints.state().prints.every((p) => p.ground === 'snow')).toBe(true);
    expect(mesh.count).toBe(left);
    expect(drawn()).toEqual(alive());

    prints.age(LIFE.snow);
    expect(mesh.count).toBe(0);
    expect(mesh.visible).toBe(false);
    expect(printMaterial().forceSinglePass).toBe(true);
  });

  it('the heroine has the bones of the feet it follows', () => {
    // the bone names in the JSON chunk of each model
    const names = (path: string) => {
      const buf = readFileSync(new URL(path, import.meta.url));
      const len = buf.readUInt32LE(12);
      const json = JSON.parse(buf.subarray(20, 20 + len).toString('utf8')) as { nodes?: { name?: string }[] };
      return new Set((json.nodes ?? []).map((n) => n.name));
    };
    for (const path of ['../../public/models/hero-new/child.glb']) {
      const have = names(path);
      for (const f of FEET) expect(have.has(f), `${path}: ${f}`).toBe(true);
    }
  });
});

describe('what each world leaves prints in (WorldGround.print)', () => {
  const was = season.now;
  it('the first world: the pond\'s sand and its wet edge in the summer, snow in the winter, never the water nor the castle\'s yard', () => {
    season.now = 'summer';
    // along a line from the pond's middle outwards: water, then mud, then sand, then grass
    const along = Array.from({ length: 40 }, (_, i) => fairyPrint(POND.x + i * 0.4, POND.z, false));
    const first = along.findIndex((v) => v !== null);
    expect(along.slice(0, first).every((v) => v === null)).toBe(true);
    expect(along[first]).toBe('mud');
    expect(along).toContain('sand');
    expect(along[along.length - 1]).toBeNull();
    expect(fairyPrint(0, 10, false)).toBeNull();          // the meadow of the spawn: grass
    expect(fairyPrint(0, 10, true)).toBe('snow');
    expect(fairyPrint(CASTLE.x, CASTLE.z + 3, true)).toBeNull();
    expect(fairyPrint(POND.x, POND.z, true)).toBeNull();
    season.now = was;
  });

  it('the forest: the stream\'s wet banks only; the Sweet Land: sugar and the chocolate banks', () => {
    const a = STREAM[2], b = STREAM[3], len = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    expect(forestPrint(mx, mz)).toBeNull();
    expect(forestPrint(mx + nx * (STREAM_HALF + 0.6), mz + nz * (STREAM_HALF + 0.6))).toBe('mud');
    expect(forestPrint(mx + nx * (STREAM_HALF + 6), mz + nz * (STREAM_HALF + 6))).toBeNull();
    const sweet = Array.from({ length: 60 }, (_, i) => sweetPrint(-30 + i, 9));
    expect(sweet).toContain('sand');
  });

  it('the hub: snow in its winter, nothing in its summer', () => {
    season.now = 'winter'; expect(hubPrint(3, 4)).toBe('snow');
    season.now = 'summer'; expect(hubPrint(3, 4)).toBeNull();
    season.now = was;
  });
});
