/**
 * The numbers of the shared meadow (./meadow.ts) a world may give (the worlds 2-5 come alive by the first world's look,
 * 2026-12-06): grass tufts, motes of light, the sky and its lights, the creatures. By default the first world's, to the
 * last instance.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { COUNTS, createHerd, flowerGeometry, type Habitat } from './creatures';
import { CLOUDS, FIREFLY, MOTES, SKY, TUFT, cloudPack, driftSpots, grassTufts, inDrift, motes, skyDome, tuftParts, withMagic, type SkyLook } from './meadow';
import { uDusk, uNight } from '../daytime';

const field = { ground: () => 0, radius: 30, skip: () => false };
const matrices = (ms: THREE.InstancedMesh[]) => ms.flatMap((m) => Array.from({ length: m.count }, (_, i) => { const x = new THREE.Matrix4(); m.getMatrixAt(i, x); return x.elements.map((e) => +e.toFixed(5)).join(','); }));

describe('grass tufts', () => {
  it('the defaults are the first world\'s: given or left out, the same tufts in the same places', () => {
    const a = grassTufts(new THREE.Scene(), 400, field);
    const b = grassTufts(new THREE.Scene(), 400, { ...field, seed: 5, look: { ...TUFT }, range: 38 });
    expect(matrices(b)).toEqual(matrices(a));
    expect(matrices(a).length).toBeGreaterThan(100);
  });

  it('density: thin keeps fewer of the tries than the default, 0 none; a seed of its own puts them elsewhere', () => {
    const all = matrices(grassTufts(new THREE.Scene(), 2000, field)).length;
    expect(matrices(grassTufts(new THREE.Scene(), 2000, { ...field, density: () => 0.05 })).length).toBeLessThan(all);
    expect(matrices(grassTufts(new THREE.Scene(), 50, { ...field, density: () => 0 }))).toEqual([]);
    expect(matrices(grassTufts(new THREE.Scene(), 200, { ...field, seed: 9 }))).not.toEqual(matrices(grassTufts(new THREE.Scene(), 200, field)));
  });

  it('one pack: one InstancedMesh for the whole meadow; round its own middle', () => {
    const one = grassTufts(new THREE.Scene(), 300, { ...field, range: 'one' });
    expect(one).toHaveLength(1);
    const away = grassTufts(new THREE.Scene(), 300, { ...field, range: 'one', center: { x: 100, z: -50 } })[0];
    away.computeBoundingBox();
    const c = away.boundingBox!.getCenter(new THREE.Vector3());
    expect(Math.hypot(c.x - 100, c.z + 50)).toBeLessThan(12);
  });

  it('the look: its colours at the root and the tip, its height', () => {
    const { geo } = tuftParts({ base: '#ff0000', tip: '#0000ff', height: [1, 0] });
    const col = geo.getAttribute('color'), pos = geo.getAttribute('position');
    expect([col.getX(0), col.getZ(2)]).toEqual([1, 1]);
    expect(pos.getY(2)).toBeCloseTo(1, 5);
  });
});

describe('motes of light', () => {
  const uniforms = (o: Parameters<typeof motes>[3]) => {
    const s = new THREE.Scene(); motes(s, 50, 0, o);
    return ((s.children[0] as THREE.Points).material as THREE.ShaderMaterial).uniforms;
  };
  it('by default the first world\'s warm white, as the shader wrote it, its sizes, no second colour', () => {
    const u = uniforms({});
    expect(u.uColor.value.toArray()).toEqual([1, 0.95, 0.7]);
    expect(u.uShare.value).toBe(0);
    expect(u.uSize.value.toArray()).toEqual([...MOTES.size]);
  });
  it('at night they become fireflies (the time of day\'s shares, read as they are), all of them unless a world says less', () => {
    const u = uniforms({});
    expect(u.uFlyK.value).toBe(1);
    expect(u.uFly.value.toArray()).toEqual([...FIREFLY]);
    expect(u.uNight).toBe(uNight); expect(u.uDusk).toBe(uDusk);
    expect(uniforms({ night: 0 }).uFlyK.value).toBe(0);
  });
  it('a colour, sizes and a second colour for a share of them', () => {
    const u = uniforms({ color: [0.5, 0.8, 1], size: [0.2, 0.05], second: { color: [1, 1, 0.3], share: 0.25 } });
    expect(u.uColor.value.toArray()).toEqual([0.5, 0.8, 1]);
    expect(u.uColor2.value.toArray()).toEqual([1, 1, 0.3]);
    expect(u.uShare.value).toBe(0.25);
    expect(u.uSize.value.toArray()).toEqual([0.2, 0.05]);
  });
  it('their height above her', () => {
    const s = new THREE.Scene(); motes(s, 200, 0, { height: [10, 1] });
    const y = ((s.children[0] as THREE.Points).geometry.getAttribute('position') as THREE.BufferAttribute);
    for (let i = 0; i < y.count; i++) expect(y.getY(i)).toBeGreaterThanOrEqual(10);
  });
});

describe('the sky and its lights', () => {
  const base: SkyLook = { fog: ['#d9ecf7', '#f9e0f0'], fogNear: 70, fogFar: [130, 140], hemi: [1.25, 1.55], sun: [2.6, 3.0] };
  const read = (look: SkyLook) => {
    const d = skyDome(new THREE.Scene(), look, 400);
    const u = (d.sky.material as THREE.ShaderMaterial).uniforms;
    const cam = d.sun.shadow.camera;
    return {
      grad: ['uH0', 'uH1', 'uM0', 'uM1', 'uT0', 'uT1', 'uSunDir', 'uDisc', 'uWarm'].map((k) => (u[k].value as THREE.Vector3).toArray().map((x) => +x.toFixed(6))),
      lights: [d.hemi.color.getHexString(), d.hemi.groundColor.getHexString(), d.sun.color.getHexString()],
      shadow: [cam.left, cam.right, cam.top, cam.bottom, cam.near, cam.far],
      offset: d.sunOffset.toArray().map((x) => +x.toFixed(6)),
    };
  };
  it('by default the first world\'s, as its shader and lights wrote them before (the numbers here are those)', () => {
    const n = new THREE.Vector3(0.45, 0.62, 0.35).normalize().toArray().map((x) => +x.toFixed(6));
    expect(read(base)).toEqual({
      grad: [[1, 0.86, 0.8], [1, 0.86, 0.9], [0.62, 0.84, 1], [0.86, 0.8, 1], [0.3, 0.58, 0.98], [0.42, 0.56, 1], n, [1, 0.9, 0.7], [1, 0.82, 0.55]],
      lights: [new THREE.Color('#d6ecff').getHexString(), new THREE.Color('#d2dcae').getHexString(), new THREE.Color('#fff1d6').getHexString()],
      shadow: [-26, 26, 26, -26, 1, 120],
      offset: [27, 37.2, 21],
    });
    expect(read({ ...base, ...SKY })).toEqual(read(base));
  });
  it('a world\'s own: colours of the sky, where the sun is, the lights, the reach of the shadow', () => {
    const r = read({ ...base, horizon: [[0.1, 0.2, 0.3], [0.4, 0.5, 0.6]], sunDir: [0, 1, 0], disc: [1, 0, 0], hemiSky: '#ff0000', sunColor: '#00ff00', shadow: { half: 40, far: 200 } });
    expect(r.grad.slice(0, 2)).toEqual([[0.1, 0.2, 0.3], [0.4, 0.5, 0.6]]);
    expect(r.grad[6]).toEqual([0, 1, 0]);
    expect(r.grad[7]).toEqual([1, 0, 0]);
    expect([r.lights[0], r.lights[2]]).toEqual(['ff0000', '00ff00']);
    expect(r.shadow).toEqual([-40, 40, 40, -40, 1, 200]);
    expect(r.offset).toEqual([0, 60, 0]);
  });
});

describe('the creatures', () => {
  const hab = (pond: boolean): Habitat => ({
    ground: () => 0,
    flowers: Array.from({ length: 6 }, (_, i) => new THREE.Vector3(i * 2, 0, 0)),
    perches: Array.from({ length: 5 }, (_, i) => new THREE.Vector3(0, 4, i * 3)),
    ...(pond ? { pond: { x: 10, z: 10, r: 4, water: -0.3 } } : {}),
  });
  const kinds = (h: ReturnType<typeof createHerd>) => h.all.map((c) => c.kind).join(',');
  const places = (h: ReturnType<typeof createHerd>) => h.all.map((c) => c.pos.toArray().map((x) => +x.toFixed(5)).join(','));
  it('by default the first world\'s numbers and seed: the same herd in the same places', () => {
    const a = createHerd(hab(true)), b = createHerd(hab(true), { ...COUNTS }, 77);
    expect(places(b)).toEqual(places(a));
    expect(a.all).toHaveLength(COUNTS.fairy + COUNTS.bird + COUNTS.fish);
  });
  it('counts of a world\'s own; what it leaves out is the first world\'s', () => {
    const h = createHerd(hab(true), { bird: 2, fish: 0 });
    expect(kinds(h)).toBe('fairy,fairy,fairy,fairy,bird,bird');
  });
  it('no pond: no fish, and the rest live and step as ever', () => {
    const h = createHerd(hab(false));
    expect(h.all.some((c) => c.kind === 'fish')).toBe(false);
    expect(h.all).toHaveLength(COUNTS.fairy + COUNTS.bird);
    for (let i = 0; i < 200; i++) h.update(0.1);
    for (const c of h.all) expect(Number.isFinite(c.pos.x + c.pos.y + c.pos.z)).toBe(true);
  });
});

describe('clouds in one pack, the fairies\' flower, the drifts', () => {
  it('one InstancedMesh of its own soft geometry: count, height, colour, glow, haze; they drift and wrap round', () => {
    const s = new THREE.Scene();
    const c = cloudPack(s, { count: 5, height: [40, 41], color: '#ff0000', glow: '#00ff00', glowLevel: { base: 0.2, full: 0.9 }, fog: true, wrap: 50, speed: [10, 10] });
    expect(s.children.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh)).toHaveLength(1);
    expect(c.mesh.count).toBe(5);
    const mat = c.mesh.material as THREE.MeshStandardMaterial;
    expect([mat.color.getHexString(), mat.emissive.getHexString(), mat.emissiveIntensity, mat.fog]).toEqual(['ff0000', '00ff00', 0.2, true]);
    expect(mat.userData.magicGlow).toEqual({ base: 0.2, full: 0.9 });
    const at = (i: number) => { const m = new THREE.Matrix4(); c.mesh.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m); };
    expect(at(0).y).toBeGreaterThanOrEqual(40);
    for (let t = 0; t < 30; t++) c.update(1);
    for (let i = 0; i < 5; i++) expect(Math.abs(at(i).x)).toBeLessThanOrEqual(50 + 10);
    expect(c.mesh.geometry.index ? c.mesh.geometry.index.count / 3 : c.mesh.geometry.getAttribute('position').count / 3).toBeLessThan(1200);
  });
  it('by default the first world\'s sixteen with its glow', () => {
    const c = cloudPack(new THREE.Scene());
    expect(c.mesh.count).toBe(CLOUDS.count);
    expect((c.mesh.material as THREE.MeshStandardMaterial).userData.magicGlow).toEqual(CLOUDS.glowLevel);
  });
  it('the fairies\' flower is shared: a stem and five petals', () => {
    expect(flowerGeometry().getAttribute('position').count).toBeGreaterThan(30);
  });
  it('drift spots lie in the drifts, off what is skipped; withMagic shows the base until the magic', () => {
    const spots = driftSpots(80, { radius: 40, skip: (x) => x < 0 });
    expect(spots.length).toBeGreaterThan(20);
    for (const p of spots) { expect(p.x).toBeGreaterThanOrEqual(0); expect(inDrift(p.x, p.z)).toBe(true); }
    const mesh = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 6);
    withMagic([{ mesh, idx: [0, 2, 4, 5] }], 3);
    expect(mesh.count).toBe(2);
    expect(mesh.userData.magicCount).toEqual({ base: 2, full: 4 });
  });
});
