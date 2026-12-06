/**
 * The numbers of the shared meadow (./meadow.ts) a world may give (the worlds 2-5 come alive by the first world's look,
 * 2026-12-06): grass tufts and motes of light. By default the first world's, to the last instance.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MOTES, TUFT, grassTufts, motes, tuftParts } from './meadow';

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
