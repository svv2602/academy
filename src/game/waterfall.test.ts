import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { uTier } from '../core/materials';
import { uSnow } from './season';
import { createWaterfall, ICE, sheetGrid, SPRAY, WATER } from './waterfall';

const CHOCOLATE = { deep: [0.16, 0.07, 0.03], light: [0.36, 0.18, 0.08], foam: [0.62, 0.46, 0.3], spray: null, opaque: true, winter: 'flow' } as const;
/** What the sheet's settle decides for the next frame (it runs as the sheet is drawn). */
const settle = (w: ReturnType<typeof createWaterfall>) => (w.sheet.onBeforeRender as () => void)();

afterEach(() => { uSnow.value = 0; uTier.value = 2; });

describe('the waterfall (src/game/waterfall.ts)', () => {
  it('is one sheet on one grid and one batch of spray: the draw calls of a flat curtain and one more', () => {
    const w = createWaterfall({ width: 2.2, height: 3.1 }, WATER);
    const meshes: THREE.Object3D[] = [];
    w.root.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) meshes.push(o); });
    expect(meshes).toEqual([w.sheet, w.spray]);
    expect(w.spray!.geometry.attributes.position.count).toBe(SPRAY);
    const [cols, rows] = sheetGrid({ width: 2.2, height: 3.1 });
    expect(w.sheet.geometry.attributes.position.count).toBe((cols + 1) * (rows + 1));
    // a see-through two-sided sheet drawn once, not back and front
    expect(w.sheet.material.forceSinglePass).toBe(true);
    expect(w.sheet.material.side).toBe(THREE.DoubleSide);
  });

  it('keeps the bounds of what its path bends, so that it is not culled while seen', () => {
    const w = createWaterfall({ width: 2, height: 3, bulge: 0.5 }, WATER);
    const s = w.sheet.geometry.boundingSphere!;
    for (const p of [[-1.1, 0, 0], [1.1, 3, 0], [0, 0, 0.6], [1.1, 0, 0.6]]) expect(s.containsPoint(new THREE.Vector3(...p))).toBe(true);
  });

  it('has a grid by its size, never too fine or too coarse', () => {
    expect(sheetGrid({ width: 2.2, height: 3.1 })).toEqual([12, 26]);
    expect(sheetGrid({ width: 0.2, height: 0.3 })).toEqual([4, 6]);
    expect(sheetGrid({ width: 40, height: 40 })).toEqual([16, 32]);
  });

  it('takes its colours and foam from outside', () => {
    const w = createWaterfall({ width: 1, height: 2 }, CHOCOLATE);
    const u = w.sheet.material.uniforms;
    expect(u.uDeep.value.toArray()).toEqual([...CHOCOLATE.deep]);
    expect(u.uFoam.value.toArray()).toEqual([...CHOCOLATE.foam]);
    expect(u.uIceDeep.value.toArray()).toEqual([...ICE.deep]);
  });

  it('thick water is opaque and writes depth; clear water blends and does not', () => {
    const thick = createWaterfall({ width: 1, height: 2 }, CHOCOLATE);
    expect(thick.sheet.material.transparent).toBe(false);
    expect(thick.sheet.material.depthWrite).toBe(true);
    expect(thick.sheet.material.defines).toHaveProperty('FALL_OPAQUE');
    expect(thick.spray).toBeNull();
    const clear = createWaterfall({ width: 1, height: 2 }, WATER);
    expect(clear.sheet.material.transparent).toBe(true);
    expect(clear.sheet.material.depthWrite).toBe(false);
  });

  it('stands frozen in the winter: opaque, no spray; and falls again after it', () => {
    const w = createWaterfall({ width: 2.2, height: 3.1 }, WATER);
    expect(w.frozen()).toBe(false);
    uSnow.value = 1; settle(w);
    expect(w.frozen()).toBe(true);
    expect(w.sheet.material.transparent).toBe(false);
    expect(w.sheet.material.depthWrite).toBe(true);
    expect(w.spray!.visible).toBe(false);
    uSnow.value = 0; settle(w);
    expect(w.sheet.material.transparent).toBe(true);
    expect(w.spray!.visible).toBe(true);
  });

  it('a fall told to flow keeps falling in the winter', () => {
    const w = createWaterfall({ width: 1, height: 2 }, { ...WATER, winter: 'flow' });
    uSnow.value = 1; settle(w);
    expect(w.frozen()).toBe(false);
    expect(w.spray!.visible).toBe(true);
  });

  it('has no spray on q0', () => {
    const w = createWaterfall({ width: 1, height: 2 }, WATER);
    uTier.value = 0; settle(w);
    expect(w.spray!.visible).toBe(false);
    uTier.value = 1; settle(w);
    expect(w.spray!.visible).toBe(true);
  });

  it('a hundred falls share the game\'s clock, snow and night: one uniform each, not copies', () => {
    const falls = Array.from({ length: 100 }, () => createWaterfall({ width: 1, height: 2 }, WATER));
    const clocks = new Set(falls.flatMap((f) => [f.sheet.material.uniforms.uTime, f.spray!.material.uniforms.uTime]));
    const snows = new Set(falls.map((f) => f.sheet.material.uniforms.uSnow));
    expect(clocks.size).toBe(1);
    expect(snows.size).toBe(1);
  });
});
