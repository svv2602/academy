/**
 * The time of day (./daytime.ts): the evening and the morning by the hour; the tint laid over what the world set and
 * taken off exactly, frame after frame, without compounding; never darker than SUN_LOW / HEMI_LOW of the day; a world's
 * own say; under ?debug - noon.
 */
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { EVENING, HEMI_LOW, LAMP_UP, NIGHT_LOW, SUN_LOW, createDaytime, daytimeState, lamp, lampsOf, phaseOf, uDusk, uLamps, uNight } from './daytime';

describe('the hour', () => {
  it('the day is the day; the evening comes from 16:30 to 18:00, turns into the cosy night 20:00-21:00', () => {
    expect(phaseOf(12)).toEqual({ dusk: 0, dawn: 0, night: 0 });
    expect(phaseOf(EVENING[0]).dusk).toBe(0);
    expect(phaseOf(17.25).dusk).toBeCloseTo(0.5, 5);
    expect(phaseOf(19)).toEqual({ dusk: 1, dawn: 0, night: 0 });
    expect(phaseOf(20.5)).toEqual({ dusk: 0.5, dawn: 0, night: 0.5 });
    for (const h of [21, 22, 23.9, 0, 3, 5]) expect(phaseOf(h)).toEqual({ dusk: 0, dawn: 0, night: 1 });
  });
  it('the morning comes up as the night goes, golden pink, and is gone by 9:30', () => {
    expect(phaseOf(5.5).night).toBeCloseTo(0.5, 5);
    expect(phaseOf(6.5)).toEqual({ dusk: 0, dawn: 1, night: 0 });
    expect(phaseOf(7.5)).toEqual({ dusk: 0, dawn: 1, night: 0 });
    expect(phaseOf(9.5)).toEqual({ dusk: 0, dawn: 0, night: 0 });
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
  it('the night is bluer and never under NIGHT_LOW of the day', () => {
    daytimeState.pinned = 23;
    const w = world(), d = createDaytime();
    d.apply(w.scene);
    expect(w.sun.intensity).toBeCloseTo(3 * NIGHT_LOW, 5);
    expect(w.hemi.intensity).toBeCloseTo(1.5 * NIGHT_LOW, 5);
    expect(w.sun.color.b).toBeGreaterThan(w.sun.color.r);
    expect(uNight.value).toBe(1);
    d.undo();
    expect(w.sun.intensity).toBe(3);
  });
  it('the morning brings the haze nearer (its mist) and gives it back', () => {
    daytimeState.pinned = 7;
    const w = world(), d = createDaytime();
    d.apply(w.scene);
    expect((w.scene.fog as THREE.Fog).near).toBeLessThan(10);
    d.undo();
    expect((w.scene.fog as THREE.Fog).near).toBe(10);
  });
  it('the parent\'s «always the day» is noon at any hour; the walkthrough\'s lever still shows its hour', () => {
    daytimeState.pinned = null;
    const w = world(), d = createDaytime();
    d.apply(w.scene, true);
    expect(d.state.hour).toBe(12); expect(w.sun.intensity).toBe(3);
    daytimeState.pinned = 22;
    d.undo(); d.apply(w.scene, true);
    expect(d.state.night).toBe(1);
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

describe('the windows and lanterns (B, 2026-12-09)', () => {
  beforeEach(() => { daytimeState.pinned = 12; });
  const lit = () => {
    const w = world(), m = lamp(new THREE.MeshStandardMaterial({ emissive: '#ffd36b', emissiveIntensity: 0.8 })), half = lamp(new THREE.MeshStandardMaterial({ emissiveIntensity: 1 }), 0.5);
    const plain = new THREE.MeshStandardMaterial({ emissiveIntensity: 0.8 });
    w.scene.add(new THREE.Mesh(new THREE.BoxGeometry(), m), new THREE.Mesh(new THREE.BoxGeometry(), half), new THREE.Mesh(new THREE.BoxGeometry(), plain));
    return { ...w, m, half, plain };
  };
  it('their share: none by day and in the morning, the half at the full evening, all at night', () => {
    expect(lampsOf(0, 0)).toBe(0);
    const at = (h: number) => { const p = phaseOf(h); return lampsOf(p.dusk, p.night); };
    expect(at(12)).toBe(0); expect(at(7)).toBe(0);
    expect(at(19)).toBeCloseTo(0.5, 5); expect(at(22)).toBe(1); expect(at(3)).toBe(1);
  });
  it('a marked glow shines up at night, by its own share; an unmarked one does not; noon changes nothing', () => {
    const w = lit(), d = createDaytime();
    d.apply(w.scene);
    expect(w.m.emissiveIntensity).toBe(0.8); expect(uLamps.value).toBe(0);
    d.undo();
    daytimeState.pinned = 22;
    d.apply(w.scene);
    expect(uLamps.value).toBe(1);
    expect(w.m.emissiveIntensity).toBeCloseTo(0.8 * (1 + LAMP_UP), 5);
    expect(w.half.emissiveIntensity).toBeCloseTo(1 + LAMP_UP * 0.5, 5);
    expect(w.plain.emissiveIntensity).toBe(0.8);
  });
  it('frame after frame the glow is given back exactly: nothing compounds', () => {
    daytimeState.pinned = 22;
    const w = lit(), d = createDaytime();
    for (let i = 0; i < 5; i++) { d.apply(w.scene); d.undo(); }
    expect(w.m.emissiveIntensity).toBe(0.8);
    d.apply(w.scene);
    expect(w.m.emissiveIntensity).toBeCloseTo(0.8 * (1 + LAMP_UP), 5);
  });
  it('the parent\'s «always the day» leaves them as by day', () => {
    daytimeState.pinned = null;
    const w = lit(), d = createDaytime();
    d.apply(w.scene, true);
    expect(w.m.emissiveIntensity).toBe(0.8); expect(uLamps.value).toBe(0);
  });
});
