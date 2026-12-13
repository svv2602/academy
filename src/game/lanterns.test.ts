import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { uTime } from '../core/materials';
import {
  AIR_FLOW, FLOAT_LIFE, FLOAT_MAX, SKY_LIFE, SKY_MAX, WAVES, WEEK, airFlow, createFloatLights, createSkyLanterns, daysBetween,
  eveningKey, feastNow, feastRecord, isEvening, riseAt,
} from './lanterns';

afterEach(() => { uTime.value = 0; });

describe('when the feast is', () => {
  it('an evening only (from the lamps of the evening to the morning), never in «Завжди день»', () => {
    expect(isEvening(12)).toBe(false);
    expect(isEvening(16)).toBe(false);
    expect(isEvening(17)).toBe(true);
    expect(isEvening(23.5)).toBe(true);
    expect(isEvening(2)).toBe(true);
    expect(isEvening(7)).toBe(false);
    expect(feastNow(null, '2026-12-13', 18, false)).toBe(true);
    expect(feastNow(null, '2026-12-13', 18, true)).toBe(false);
    expect(feastNow(null, '2026-12-13', 12, false)).toBe(false);
  });

  it('the first evening she plays, all that evening; then again a week or more later, not before', () => {
    const rec = { day: '2026-12-13', sent: 3 };
    expect(feastNow(rec, '2026-12-13', 22, false)).toBe(true);
    for (let d = 1; d < WEEK; d++) expect(feastNow(rec, `2026-12-${13 + d}`, 19, false)).toBe(false);
    expect(feastNow(rec, '2026-12-20', 19, false)).toBe(true);
    expect(feastNow(rec, '2027-01-05', 19, false)).toBe(true);   // a long time away: the next evening is a feast
  });

  it('the small hours belong to the evening before: a feast begun at nine goes on past midnight', () => {
    expect(eveningKey(new Date(2026, 11, 14, 1, 30), 1.5)).toBe('2026-12-13');
    expect(eveningKey(new Date(2026, 11, 13, 21, 0), 21)).toBe('2026-12-13');
    expect(eveningKey(new Date(2027, 0, 1, 0, 30), 0.5)).toBe('2026-12-31');
    expect(daysBetween('2026-12-28', '2027-01-04')).toBe(7);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);   // over the change of the clock
  });

  it('a damaged record reads as none; a good one as it is', () => {
    for (const x of [null, 5, 'x', {}, { day: 3 }, { day: '13.12.2026', sent: 1 }]) expect(feastRecord(x)).toBeNull();
    expect(feastRecord({ day: '2026-12-13', sent: 4, asked: true })).toEqual({ day: '2026-12-13', sent: 4, asked: true });
    expect(feastRecord({ day: '2026-12-13', sent: -2, asked: 'yes' })).toEqual({ day: '2026-12-13', sent: 0 });
  });
});

describe('the wind (airFlow of codevember-2026)', () => {
  it('is free of divergence: what flows into a little box flows out of it', () => {
    const e = 1e-3;
    for (const [x, y, z, t] of [[0.3, 1.2, -0.7, 0], [2, -1, 4, 13.5], [-3.3, 0.1, 0.9, 101]]) {
      const d = (i: number) => {
        const a: [number, number, number] = [x, y, z], b: [number, number, number] = [x, y, z];
        a[i] += e; b[i] -= e;
        return (airFlow(a, t)[i] - airFlow(b, t)[i]) / (2 * e);
      };
      expect(Math.abs(d(0) + d(1) + d(2))).toBeLessThan(1e-6);
    }
  });

  it('moves - eddies of a size, not still air - and the shader has the same ten waves', () => {
    let most = 0;
    for (let i = 0; i < 50; i++) most = Math.max(most, Math.hypot(...airFlow([i * 0.37, i * 0.11, -i * 0.23], i)));
    expect(most).toBeGreaterThan(0.1);
    expect(most).toBeLessThan(2);
    expect(WAVES).toHaveLength(10);
    expect(AIR_FLOW.match(/o \+= /g)).toHaveLength(10);
  });
});

describe('the sky lanterns', () => {
  it('rise slowly at first, then steadily, and fade high over the valley', () => {
    expect(riseAt(0)).toBe(0);
    expect(riseAt(1)).toBeLessThan(0.2);
    expect(riseAt(SKY_LIFE)).toBeGreaterThan(25);
    for (let a = 1; a <= SKY_LIFE; a++) expect(riseAt(a)).toBeGreaterThan(riseAt(a - 1));
  });

  it('are one draw call, drawn only while one of them is in the sky; a new one takes the oldest\'s place', () => {
    const scene = new THREE.Scene();
    const sky = createSkyLanterns(scene);
    expect(scene.children).toEqual([sky.mesh]);
    expect(sky.mesh.visible).toBe(false);
    for (let i = 0; i < SKY_MAX + 5; i++) { uTime.value = i * 0.5; sky.launch(new THREE.Vector3(i, 1, 0)); }
    expect(sky.aloft()).toBe(SKY_MAX);
    // the five first gave way: the oldest start left is the sixth's
    const starts = sky.mesh.geometry.getAttribute('aStart').array as Float32Array;
    expect(Math.min(...Array.from({ length: SKY_MAX }, (_, i) => starts[i * 4 + 3]))).toBe(2.5);
    sky.update();
    expect(sky.mesh.visible).toBe(true);
    uTime.value += SKY_LIFE + 1;
    sky.update();
    expect(sky.aloft()).toBe(0);
    expect(sky.mesh.visible).toBe(false);
    sky.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('a hundred launched make no new material, geometry or mesh', () => {
    const scene = new THREE.Scene();
    const sky = createSkyLanterns(scene);
    const before = { g: sky.mesh.geometry, m: sky.mesh.material, n: scene.children.length };
    for (let i = 0; i < 100; i++) { uTime.value = i; sky.launch(new THREE.Vector3()); }
    expect(sky.mesh.geometry).toBe(before.g);
    expect(sky.mesh.material).toBe(before.m);
    expect(scene.children.length).toBe(before.n);
    sky.dispose();
  });
});

describe('the lights on the water', () => {
  it('one draw call, at most FLOAT_MAX, drawn only while one burns', () => {
    const scene = new THREE.Scene();
    const lights = createFloatLights(scene, 0.2);
    expect(lights.mesh.visible).toBe(false);
    for (let i = 0; i < FLOAT_MAX + 3; i++) { uTime.value = i; lights.place(i, -i); }
    expect(lights.lit()).toBe(FLOAT_MAX);
    lights.update();
    expect(lights.mesh.visible).toBe(true);
    uTime.value += FLOAT_LIFE + 1;
    lights.update();
    expect(lights.mesh.visible).toBe(false);
    lights.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('have a candle, a flame, petals and a leaf (the winter keeps the candle and the flame)', () => {
    const scene = new THREE.Scene();
    const lights = createFloatLights(scene, 0);
    const parts = new Set(Array.from(lights.mesh.geometry.getAttribute('aPart').array as Float32Array));
    expect([...parts].sort()).toEqual([0, 1, 2, 3]);
    expect(lights.mesh.geometry.getAttribute('position').count / 3).toBeLessThan(150);
    lights.dispose();
  });
});
