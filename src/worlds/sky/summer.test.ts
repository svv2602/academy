// @vitest-environment happy-dom
/**
 * The summer of the Sky Islands (WORLD-31): the islands' usual look; Lazur's «Повітряні змії» on the map of the year, its
 * kite over her once done - one mesh of its own, no shadow, swaying in the air over her.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { STICKERS, YEAR_REQUESTS } from '../../game/year-map';
import { SEASON_GIFT } from '../../game/build/season-gifts';
import { KITE_AT, KITE_MADE, SUMMER_KEY, buildKite, kitePlace } from './summer-request';

describe('the summer of the islands', () => {
  it('Lazur\'s request is on the map of the year, with its sticker and its gift of the building', () => {
    expect(YEAR_REQUESTS).toContain(SUMMER_KEY);
    expect(STICKERS[SUMMER_KEY]?.art).toBe('kite');
    expect(SEASON_GIFT[SUMMER_KEY]).toBe('kite');
  });

  it('the show stands KITE_AT before her, the child looking back at her', () => {
    const p = kitePlace(10, 20, 0.4);
    expect(Math.hypot(p.x - 10, p.z - 20)).toBeCloseTo(KITE_AT);
    expect(p.facing).toBeCloseTo(0.4 + Math.PI);
  });

  it('her kite: one mesh of its name, no shadow, high over her, swaying', () => {
    const scene = new THREE.Scene();
    const k = buildKite(scene, { x: 1, y: 2, z: 3, heading: 0.4 });
    expect(scene.children).toEqual([k.mesh]);
    expect(k.mesh.name).toBe(KITE_MADE);
    expect(k.mesh.castShadow).toBe(false);
    expect(k.mesh.position.y).toBeGreaterThan(2 + 3);
    expect(Math.hypot(k.mesh.position.x - 1, k.mesh.position.z - 3)).toBeLessThan(2);
    k.update(0); const a = k.mesh.rotation.z;
    k.update(1); expect(k.mesh.rotation.z).not.toBe(a);
    expect(k.mesh.geometry.getAttribute('position').count / 3).toBeLessThan(800);
  });
});
