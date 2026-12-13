import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FLUFF_COLOURS, FLUFF_SIZE, FOREST_SNOWFALL, LEAVES_N, MOTES_N, PETAL_COLOURS, PETAL_SIZE, buildAir } from './air';

describe('the air of the forest', () => {
  it('motes and falling leaves: two draws of points round her, no triangles, no shadow; they follow her', () => {
    const scene = new THREE.Scene(), air = buildAir(scene);
    const pts = scene.children.filter((c) => (c as THREE.Points).isPoints) as THREE.Points[];
    expect(pts).toHaveLength(2);
    expect(pts.every((p) => !p.castShadow && !p.frustumCulled)).toBe(true);
    expect(pts.map((p) => p.geometry.drawRange.count === Infinity ? p.geometry.getAttribute('position').count : p.geometry.drawRange.count).sort((a, b) => a - b)).toEqual([LEAVES_N, MOTES_N].sort((a, b) => a - b));
    const at = new THREE.Vector3(12, 1, -30), camera = new THREE.PerspectiveCamera(55, 2, 0.1, 500);
    air.update(at, { domElement: { height: 768 } }, camera);
    for (const p of pts) {
      const u = (p.material as THREE.ShaderMaterial).uniforms;
      expect(u.uCenter.value.toArray()).toEqual([12, 1, -30]);
      expect(u.uScale.value).toBeCloseTo(768 / (2 * Math.tan((55 * Math.PI) / 360)));
    }
  });

  it('in the winter: the snowflakes alone, falling - no leaves, one draw of points fewer', () => {
    const scene = new THREE.Scene(), air = buildAir(scene, 'winter');
    const pts = scene.children.filter((c) => (c as THREE.Points).isPoints) as THREE.Points[];
    expect(pts).toHaveLength(1);
    expect(air.leaves).toBeNull();
    expect((pts[0].material as THREE.ShaderMaterial).defines.FALL).toBe(FOREST_SNOWFALL.fall!.toFixed(3));
    air.update(new THREE.Vector3(1, 0, 2), { domElement: { height: 400 } }, new THREE.PerspectiveCamera());
  });

  it('in the spring: petals in place of the leaves - the same pool, pink and white', () => {
    const scene = new THREE.Scene(), air = buildAir(scene, 'spring');
    const pts = scene.children.filter((c) => (c as THREE.Points).isPoints) as THREE.Points[];
    expect(pts).toHaveLength(2);
    const col = air.leaves!.geometry.getAttribute('aColor'), want = new THREE.Color(PETAL_COLOURS[0]);
    expect([col.getX(0), col.getY(0), col.getZ(0)].map((v) => +v.toFixed(4))).toEqual([want.r, want.g, want.b].map((v) => +v.toFixed(4)));
    // small, and faded out at the lens
    const m = air.leaves!.material as THREE.ShaderMaterial;
    expect(m.uniforms.uSize.value).toBe(PETAL_SIZE);
    expect(m.vertexShader).toContain('-mv.z);');
  });

  it('in a summer of its own: fluff in place of the leaves - the same pool, white, slow and round; the usual summer keeps its leaves', () => {
    const scene = new THREE.Scene(), air = buildAir(scene, 'summer', true);
    expect(scene.children.filter((c) => (c as THREE.Points).isPoints)).toHaveLength(2);
    const col = air.leaves!.geometry.getAttribute('aColor'), want = new THREE.Color(FLUFF_COLOURS[0]);
    expect([col.getX(0), col.getY(0), col.getZ(0)].map((v) => +v.toFixed(4))).toEqual([want.r, want.g, want.b].map((v) => +v.toFixed(4)));
    const m = air.leaves!.material as THREE.ShaderMaterial;
    expect(m.uniforms.uSize.value).toBe(FLUFF_SIZE);
    expect(m.fragmentShader).toContain('length(q)');
    // faded in farther from the lens than a leaf
    expect(m.vertexShader).toContain('smoothstep(3.00, 6.00, -mv.z)');
    expect(m.vertexShader).toContain('-mv.z);');
    const plain = buildAir(new THREE.Scene(), 'summer').leaves!.material as THREE.ShaderMaterial;
    expect(plain.fragmentShader).not.toContain('length(q)');
    expect(plain.uniforms.uSize.value).not.toBe(FLUFF_SIZE);
  });
});
