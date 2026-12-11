import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '../../core/style';
import { BATCH_SHAPES, HOME_SHAPES, PLAIN_KINDS, PLOT_KINDS, RARE_SHAPES, REWARD_SHAPES, ROLE, SHAPES, WALL_KINDS, WORLD_FORMS, WORLD_SHAPES, gateLeafGeometry, lampGlow, roleOf, shapeGeometry, shapeOf, tintOf } from './pieces';
import { emptyGrid, put } from './grid';
import { solidAt } from './collide';
import { roofsOf, tallOf } from './roof';
import { SOLID } from './collide';
import { ICON } from './mode';

const tris = (g?: THREE.BufferGeometry) => (g ? g.getAttribute('position').count / 3 : 0);

describe('the pieces of the building', () => {
  it('each kind of the first version has its shape; the window is a wall of its own shape', () => {
    expect(PLAIN_KINDS.map(shapeOf)).toEqual(['floor', 'wall', 'window', 'door', 'fence', 'path', 'flowerbed', 'lamp', 'bed']);
    expect(WALL_KINDS.map(shapeOf)).toEqual(['wall', 'wall', 'wall']);
    expect(shapeOf('roof')).toBeNull();
    expect(shapeOf('wall_window_rose')).toBe('window');
  });
  it('the colour of a kind is its copy\'s tint: plain white, rose and sky from the palette', () => {
    expect(tintOf('wall').getHexString()).toBe('ffffff');
    expect(`#${tintOf('wall_rose').getHexString()}`).toBe(PALETTE.rose);
    expect(`#${tintOf('wall_sky').getHexString()}`).toBe(PALETTE.sky);
    expect(tintOf('wall_window').getHexString()).toBe('ffffff');
  });
  it('a shape: within its cell of one metre, foot on the ground, coloured by vertex, at most 400 triangles', () => {
    for (const s of [...SHAPES, ...WORLD_SHAPES, ...HOME_SHAPES, ...RARE_SHAPES]) {
      const { body, glow } = shapeGeometry(s);
      for (const g of [body, glow].filter(Boolean) as THREE.BufferGeometry[]) {
        g.computeBoundingBox();
        const b = g.boundingBox!;
        expect(b.min.y, s).toBeGreaterThanOrEqual(-1e-6);
        expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), s).toBeLessThanOrEqual(0.5 + 1e-6);
        expect(g.getAttribute('color'), s).toBeTruthy();
        expect(g.getAttribute('uv'), s).toBeUndefined();
      }
      expect(tris(body) + tris(glow), s).toBeLessThanOrEqual(400);
    }
  });
  it('what glows: the glass of the window, the lantern\'s light - nothing else', () => {
    expect(SHAPES.filter((s) => shapeGeometry(s).glow)).toEqual(['window', 'lamp']);
  });
  it('the rewards (PLAY-65): a bench and a guest\'s house, shapes of their own, not on the bar of the plain kinds; she cannot walk through them; an icon each', () => {
    for (const s of REWARD_SHAPES) {
      expect(SHAPES).toContain(s);
      expect(shapeOf(s)).toBe(s);
      expect(shapeOf(`${s}_rose`)).toBe(s);
      expect([...PLAIN_KINDS, ...PLOT_KINDS]).not.toContain(s);
      expect(SOLID).toContain(s);
      expect(ICON[s]).toBeTruthy();
    }
  });
  it('the worlds\' own (2026-12-07): two a world, each its own shape and icon, white unless coloured', () => {
    expect(Object.values(WORLD_FORMS).flat().sort()).toEqual([...WORLD_SHAPES].sort());
    for (const s of WORLD_SHAPES) {
      expect(s).not.toContain('_');
      expect(shapeOf(s)).toBe(s);
      expect(tintOf(s).getHexString()).toBe('ffffff');
      expect(ICON[s], s).toBeTruthy();
      expect(ROLE[s], s).toBeTruthy();
    }
  });
  it('a world\'s shape does what the shape it stands for does: walls keep her out and get a roof, lanterns light with the lantern\'s light', () => {
    expect(roleOf('logwall')).toBe('wall'); expect(roleOf('gingerwall')).toBe('wall'); expect(roleOf('wall_rose')).toBe('wall');
    const g = emptyGrid(8, 8, 3);
    // a room of the worlds' walls: a ring of three by three, the gingerbread ones on its middle row
    for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) if (x !== 1 || z !== 1) put(g, x, z, z === 1 ? 'gingerwall' : 'logwall');
    expect(roofsOf(g)).toHaveLength(1);
    for (const [k, solid] of [['logwall', true], ['stump', true], ['shellfence', true], ['belllamp', true], ['candylamp', true], ['vane', true],
      ['rosearch', false], ['coralbed', false], ['cloudstep', false]] as const) {
      const c = emptyGrid(2, 2, 3);
      put(c, 0, 0, k);
      expect(solidAt(c, 0, 0), k).toBe(solid);
    }
    expect(tallOf('cloudstep')).toBeLessThan(0.5); expect(tallOf('stump')).toBeLessThan(0.5); expect(tallOf('logwall')).toBe(1);
    const light = lampGlow().getAttribute('position').array;
    for (const s of WORLD_SHAPES) {
      const glow = shapeGeometry(s).glow;
      if (glow) expect([...glow.getAttribute('position').array], s).toEqual([...light]);
    }
    expect(WORLD_SHAPES.filter((s) => shapeGeometry(s).glow)).toEqual(['belllamp', 'candylamp']);
  });
  it('the rare ones of the board\'s days in a row: a shape, an icon and a role each, drawn by the one batch; the star window is a wall, the clock is in her way, the chandelier hangs over her head', () => {
    for (const s of RARE_SHAPES) {
      expect(BATCH_SHAPES).toContain(s);
      expect(s).not.toContain('_');
      expect(shapeOf(s)).toBe(s);
      expect(tintOf(s).getHexString()).toBe('ffffff');
      expect(ICON[s], s).toBeTruthy();
      expect(ROLE[s], s).toBeTruthy();
      expect(shapeGeometry(s).glow, s).toBeUndefined();
    }
    for (const [k, solid] of [['starwindow', true], ['clock', true], ['chandelier', false]] as const) {
      const c = emptyGrid(2, 2, 3);
      put(c, 0, 0, k);
      expect(solidAt(c, 0, 0), k).toBe(solid);
    }
    expect(roleOf('starwindow')).toBe('wall');
    const g = emptyGrid(8, 8, 3);
    for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) if (x !== 1 || z !== 1) put(g, x, z, x === 0 && z === 1 ? 'starwindow' : 'wall');
    expect(roofsOf(g)).toHaveLength(1);
    // nothing of the chandelier lower than her head: she walks under it
    const ch = shapeGeometry('chandelier').body; ch.computeBoundingBox();
    expect(ch.boundingBox!.min.y).toBeGreaterThanOrEqual(0.5);
  });
  it('the home\'s (2026-12-07): the feeder and the gate, plain kinds with an icon each; a gate keeps her out shut and lets her through open', () => {
    for (const s of HOME_SHAPES) { expect(PLOT_KINDS).toContain(s); expect(ICON[s], s).toBeTruthy(); expect(shapeOf(s)).toBe(s); }
    const g = emptyGrid(3, 3, 3);
    put(g, 1, 1, 'gate');
    expect(solidAt(g, 1, 1)).toBe(true);
    expect(solidAt(g, 1, 1, new Set(['1,1']))).toBe(false);
    put(g, 1, 1, 'wall');                                           // a wall over a gate keeps her out, open or not
    expect(solidAt(g, 1, 1, new Set(['1,1']))).toBe(true);
    const leaf = gateLeafGeometry(); leaf.computeBoundingBox();
    expect(leaf.boundingBox!.max.x).toBeLessThanOrEqual(0.5); expect(leaf.boundingBox!.min.x).toBeGreaterThanOrEqual(-0.5);
  });
});
