import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildSeasonPack, placeAt, seasonPart } from './season-things';

describe('the things of a season in one pack (WORLD-31)', () => {
  it('a hundred parts: one mesh, one material, its own colours, no snow, no shadow cast', () => {
    const scene = new THREE.Scene();
    const parts = Array.from({ length: 100 }, (_, i) => seasonPart(new THREE.BoxGeometry(0.2, 0.2, 0.2), i % 2 ? '#ff8a2a' : '#3d6fd6', placeAt(i, 0, 0)));
    const pack = buildSeasonPack(scene, parts, 'autumn-pack');
    const meshes: THREE.Mesh[] = [];
    scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    expect(meshes).toEqual([pack]);
    expect([pack.name, pack.castShadow, pack.receiveShadow, pack.userData.noSnow, (pack.material as THREE.Material).userData.noSnow]).toEqual(['autumn-pack', false, true, true, true]);
    expect((pack.material as THREE.MeshStandardMaterial).vertexColors).toBe(true);
    expect(pack.geometry.getAttribute('color').count).toBe(pack.geometry.getAttribute('position').count);
    expect(pack.geometry.boundingSphere!.radius).toBeGreaterThan(49);
  });
});
