/**
 * The night sky's moon and stars (./moon.ts): the phase of a date as the calendar has it, the lit share, the lever's pin,
 * and the dome's shader carrying both (no texture: the maria from noise; the stars turning with the game's time).
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { NIGHT_SKY_GLSL, SYNODIC_DAYS, litShare, moonPhase, moonState, phaseNow } from './moon';
import { SKY, skyDome, uAurora } from './meadow';
import { uTime } from '../../core/materials';

const near = (p: number, want: number, tol = 0.02) => Math.min(Math.abs(p - want), 1 - Math.abs(p - want)) < tol;

describe('the phase of the moon by the date', () => {
  it('known moons of the calendar: new, first quarter, full, last quarter', () => {
    expect(near(moonPhase(Date.UTC(2024, 0, 11, 11, 57)), 0)).toBe(true);      // a new moon
    expect(near(moonPhase(Date.UTC(2024, 0, 18, 3, 52)), 0.25)).toBe(true);    // the first quarter
    expect(near(moonPhase(Date.UTC(2024, 0, 25, 17, 54)), 0.5)).toBe(true);    // a full moon
    expect(near(moonPhase(Date.UTC(2024, 1, 2, 23, 18)), 0.75)).toBe(true);    // the last quarter
    expect(near(moonPhase(Date.UTC(2026, 11, 24, 1, 28)), 0.5, 0.03)).toBe(true); // the full moon of 2026-12-24
  });
  it('always 0..1, a month later the same, before 2000 too', () => {
    for (const ms of [0, Date.UTC(1999, 5, 1), Date.UTC(2026, 11, 8), Date.UTC(2040, 2, 3)]) {
      const p = moonPhase(ms);
      expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThan(1);
      expect(near(moonPhase(ms + SYNODIC_DAYS * 86_400_000), p, 1e-6)).toBe(true);
    }
  });
  it('the lit share: none new, all full, half at a quarter', () => {
    expect(litShare(0)).toBeCloseTo(0); expect(litShare(0.5)).toBeCloseTo(1); expect(litShare(0.25)).toBeCloseTo(0.5);
  });
});

describe('the lever and the dome', () => {
  afterEach(() => { moonState.pinned = null; });
  it('a pinned phase is shown, null the date', () => {
    moonState.pinned = 0.25; expect(phaseNow()).toBe(0.25);
    moonState.pinned = null; expect(phaseNow(Date.UTC(2024, 0, 25, 17, 54))).toBeCloseTo(moonPhase(Date.UTC(2024, 0, 25, 17, 54)));
  });
  it('the dome draws them in its own shader: the phase before each draw, the game\'s time, no texture', () => {
    const scene = new THREE.Scene();
    const { sky } = skyDome(scene, { ...SKY, fog: ['#ffffff', '#ffffff'], fogNear: 10, fogFar: [100, 100], hemi: [1, 1], sun: [1, 1] } as never, 100);
    const m = sky.material as THREE.ShaderMaterial;
    expect(m.fragmentShader).toContain('nsMoon(dn, moonDir');
    expect(m.fragmentShader).toContain('nsStars(dn, uMoonTime');
    expect(m.fragmentShader).not.toMatch(/sampler2D|texture2?D?\(/);
    expect(m.uniforms.uMoonTime).toBe(uTime);
    moonState.pinned = 0.5;
    sky.onBeforeRender({} as never, scene, new THREE.PerspectiveCamera(), {} as never, m, {} as never);
    expect(m.uniforms.uMoonPhase.value).toBe(0.5);
    expect(m.uniforms.uMoonLit.value).toBeCloseTo(1);
  });
  it('the northern lights: one uniform of every dome, 0 unless a winter asks for them, in the night only, over the haze', () => {
    const look = { ...SKY, fog: ['#ffffff', '#ffffff'], fogNear: 10, fogFar: [100, 100], hemi: [1, 1], sun: [1, 1] } as never;
    const a = skyDome(new THREE.Scene(), look, 100).sky.material as THREE.ShaderMaterial, b = skyDome(new THREE.Scene(), look, 100).sky.material as THREE.ShaderMaterial;
    expect(a.uniforms.uAurora).toBe(uAurora);
    expect(b.uniforms.uAurora).toBe(uAurora);
    expect(uAurora.value).toBe(0);
    expect(a.fragmentShader).toContain('* uAurora * uNight');
    expect(a.fragmentShader).toContain('smoothstep(0.0, 0.16, vDir.y)) + aurora');
  });
  it('the hash of the stars is Dave Hoskins\' «Hash without Sine», its notice carried', async () => {
    expect(NIGHT_SKY_GLSL).toContain('fract(p * vec3(0.1031, 0.1030, 0.0973))');
    const src = Object.values(import.meta.glob('./moon.ts', { query: '?raw', import: 'default', eager: true }))[0] as string;
    expect(src).toContain('Copyright (c) 2014 David Hoskins');
    expect(src).toContain('Copyright\n * (c) 2026 Cryptopiy');
  });
});
