/** The sky of the forest (./sky.ts, Л7): the dome's steps under the bloom's threshold, the evening as it was, the clouds. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cloudPack, skyDome } from '../../game/meadow/meadow';
import { HALF } from './layout';
import { MAGIC_LOOK } from './magic';
import { FOREST_CLOUDS, FOREST_DOME_NAME, FOREST_SKY, FOREST_SKY_HEX, FOREST_SUN } from './sky';

const lum = (c: readonly number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

describe('the sky of the forest', () => {
  it('the dome\'s steps are linear and under the bloom\'s threshold; with no magic its horizon and middle are the evening\'s haze and background', () => {
    for (const k of ['horizon', 'mid', 'top'] as const) for (let i = 0; i < 2; i++) {
      // linear, as the shader writes them into the picture
      expect(FOREST_SKY[k][i]).toEqual(new THREE.Color(FOREST_SKY_HEX[k][i]).toArray());
      // under the bloom's threshold (src/core/renderer.ts, 0.9) with room to spare: no step of the sky glows
      expect(lum(FOREST_SKY[k][i])).toBeLessThan(0.88);
    }
    // the evening the customer took, and its gold with the magic: the dome's horizon is the haze; no step lighter than
    // the flat sky it replaces with the same magic
    expect(FOREST_SKY_HEX.horizon).toEqual(MAGIC_LOOK.haze);
    for (let i = 0; i < 2; i++) for (const k of ['mid', 'top'] as const) expect(lum(FOREST_SKY[k][i])).toBeLessThanOrEqual(lum(new THREE.Color(MAGIC_LOOK.background[i]).toArray()));
    // the top darker than the middle, with no magic and with all of it
    for (let i = 0; i < 2; i++) expect(lum(FOREST_SKY.top[i])).toBeLessThan(lum(FOREST_SKY.mid[i]));
    for (const c of [FOREST_SUN.disc, FOREST_SUN.warm]) for (const x of c) expect(x).toBeLessThanOrEqual(1);
    // the sun's disc low, where her camera sees it over the crowns: 8-20 degrees up
    const up = Math.atan2(FOREST_SUN.dir[1], Math.hypot(FOREST_SUN.dir[0], FOREST_SUN.dir[2])) * 180 / Math.PI;
    expect(up).toBeGreaterThan(8); expect(up).toBeLessThan(20);
  });

  it('the dome takes the forest\'s numbers and its name; the clouds are one pack of a few, no shadow, high over the crowns, in the haze', () => {
    const scene = new THREE.Scene();
    const dome = skyDome(scene, { fog: ['#ecc6a0', '#ecc6a0'], fogNear: 60, fogFar: [170, 170], hemi: [1, 1], sun: [1, 1], horizon: FOREST_SKY.horizon, mid: FOREST_SKY.mid, top: FOREST_SKY.top }, 170);
    dome.sky.name = FOREST_DOME_NAME;
    const u = (dome.sky.material as THREE.ShaderMaterial).uniforms;
    expect((u.uM0.value as THREE.Vector3).toArray()).toEqual([...FOREST_SKY.mid[0]]);
    expect((u.uT1.value as THREE.Vector3).toArray()).toEqual([...FOREST_SKY.top[1]]);
    const clouds = cloudPack(scene, FOREST_CLOUDS);
    expect(clouds.mesh.count).toBeGreaterThanOrEqual(4); expect(clouds.mesh.count).toBeLessThanOrEqual(6);
    expect(clouds.mesh.castShadow).toBe(false);
    expect((clouds.mesh.material as THREE.MeshStandardMaterial).fog).toBe(true);
    // where a cloud wraps round it is past the haze from anywhere on the map (the map is HALF each way)
    expect(FOREST_CLOUDS.wrap - HALF).toBeGreaterThan(HALF * 2.4);
    const m = new THREE.Matrix4(), p = new THREE.Vector3();
    for (let i = 0; i < clouds.mesh.count; i++) {
      clouds.mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m);
      expect(p.y).toBeGreaterThanOrEqual(FOREST_CLOUDS.height[0]);
      expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(FOREST_CLOUDS.radius[1]);
    }
    expect(scene.children.filter((c) => (c as THREE.Mesh).isMesh)).toHaveLength(2);
  });
});
