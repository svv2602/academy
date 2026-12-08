/**
 * The time of day (./daytime.ts): the evening and the morning by the hour; the tint laid over what the world set and
 * taken off exactly, frame after frame, without compounding; never darker than SUN_LOW / HEMI_LOW of the day; a world's
 * own say; under ?debug - noon.
 */
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { EVENING, HEMI_LOW, SUN_LOW, createDaytime, daytimeState, phaseOf, uDusk } from './daytime';

describe('the hour', () => {
  it('the day is the day; the evening comes from 16:30 to 18:00 and stays till the morning; no night', () => {
    expect(phaseOf(12)).toEqual({ dusk: 0, dawn: 0 });
    expect(phaseOf(EVENING[0]).dusk).toBe(0);
    expect(phaseOf(17.25).dusk).toBeCloseTo(0.5, 5);
    expect(phaseOf(EVENING[1]).dusk).toBe(1);
    for (const h of [20, 22, 23.9, 0, 3, 5.9]) expect(phaseOf(h)).toEqual({ dusk: 1, dawn: 0 });
  });
  it('the morning is a little pink, the late evening fading into it', () => {
    expect(phaseOf(7)).toEqual({ dusk: 0, dawn: 1 });
    expect(phaseOf(6).dusk).toBeCloseTo(0.6, 5);
    expect(phaseOf(8.5)).toEqual({ dusk: 0, dawn: 0 });
    expect(phaseOf(9)).toEqual({ dusk: 0, dawn: 0 });
  });
});

function world() {
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight('#d6ecff', '#d2dcae', 1.5), sun = new THREE.DirectionalLight('#fff1d6', 3);
  sun.castShadow = true; sun.position.set(10, 20, 10); sun.target.position.set(0, 0, 0);
  scene.add(hemi, sun, sun.target);
  scene.fog = new THREE.Fog('#d9ecf7', 10, 100); scene.background = new THREE.Color('#bfe3f7');
  return { scene, hemi, sun };
}

describe('the tint over the world', () => {
  beforeEach(() => { daytimeState.pinned = 12; });
  it('noon changes nothing', () => {
    const w = world(), d = createDaytime();
    d.apply(w.scene);
    expect(w.sun.intensity).toBe(3); expect(w.sun.color.getHexString()).toBe('fff1d6'); expect(uDusk.value).toBe(0);
  });
  it('the evening is warmer, the sun where it was and never below SUN_LOW / HEMI_LOW of the day; undo puts back what the world set', () => {
    daytimeState.pinned = 19;
    const w = world(), d = createDaytime();
    d.apply(w.scene);
    expect(w.sun.intensity).toBeCloseTo(3 * SUN_LOW, 5);
    expect(w.hemi.intensity).toBeCloseTo(1.5 * HEMI_LOW, 5);
    expect(w.sun.color.r).toBeGreaterThan(w.sun.color.b + 0.3);           // warm
    expect(w.sun.position.y).toBe(20);                                      // where the world set it: no draw more in its shadow
    expect(uDusk.value).toBe(1);
    d.undo();
    expect(w.sun.intensity).toBe(3); expect(w.hemi.intensity).toBe(1.5);
    expect(w.sun.color.getHexString()).toBe('fff1d6'); expect(w.sun.position.y).toBe(20);
    expect((w.scene.fog as THREE.Fog).color.getHexString()).toBe('d9ecf7');
    expect((w.scene.background as THREE.Color).getHexString()).toBe('bfe3f7');
  });
  it('frame after frame it does not compound, and a world that sets its light keeps it', () => {
    daytimeState.pinned = 19;
    const w = world(), d = createDaytime();
    d.apply(w.scene);
    const once = { power: w.sun.intensity, col: w.sun.color.getHexString(), y: w.sun.position.y };
    for (let i = 0; i < 30; i++) { d.undo(); d.apply(w.scene); }
    expect([w.sun.intensity, w.sun.color.getHexString(), w.sun.position.y]).toEqual([once.power, once.col, once.y]);
    // the world's magic sets a brighter sun in a frame: the evening goes over that one
    d.undo(); w.sun.intensity = 4; d.apply(w.scene);
    expect(w.sun.intensity).toBeCloseTo(4 * SUN_LOW, 5);
  });
  it('a world takes as much of the evening as it says (the sea keeps its water)', () => {
    daytimeState.pinned = 19;
    const w = world(), d = createDaytime();
    w.scene.userData.daytime = { haze: 0, sun: 0.5 };
    d.apply(w.scene);
    expect((w.scene.fog as THREE.Fog).color.getHexString()).toBe('d9ecf7');
    expect(w.sun.intensity).toBeCloseTo(3 * (1 - (1 - SUN_LOW) * 0.5), 5);
  });
});
