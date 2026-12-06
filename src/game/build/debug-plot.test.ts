// @vitest-environment happy-dom
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { defaultSave } from '../../core/save';
import { PLOT_PLACE, installDebugPlot, plotAsked, plotLevers } from './debug-plot';

function host(world = 'fairy') {
  const watchers: ((now: 'leave' | 'enter') => void)[] = [];
  const g = {
    scene: new THREE.Scene(), save: defaultSave(), hero: { root: new THREE.Object3D(), heading: 0, play: () => {} },
    groundY: () => 0, persist: vi.fn(), busy: false, world: { id: world },
    ground: { resolve: () => {}, height: () => 0, block: () => {} } as never,
    onWorld: (fn: (now: 'leave' | 'enter') => void) => { watchers.push(fn); },
  };
  return { g, change: (to: string) => { for (const w of watchers) w('leave'); g.scene.clear(); g.world.id = to; for (const w of watchers) w('enter'); } };
}
const stage = () => ({ busy: () => false, take: () => {}, release: () => {} });
const tick = () => new Promise((ok) => setTimeout(ok, 0));

describe('the testing plot of «Моя галявина»', () => {
  it('asked only with ?debug and its own word; the game loads it only so', () => {
    expect(plotAsked(true, new URLSearchParams('debug&build-plot'))).toBe(true);
    expect(plotAsked(false, new URLSearchParams('build-plot'))).toBe(false);
    expect(plotAsked(true, new URLSearchParams('debug'))).toBe(false);
    // src/main.ts: the plot's module is imported behind the flag and the word only - no line of it on the game's own way
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).toMatch(/if \(debug && params\.has\('build-plot'\)\) \{\s*void import\('\.\/game\/build\/debug-plot'\)/);
    expect(main.match(/debug-plot/g)).toHaveLength(1);
  });
  it('its group is the world\'s: in the scene in the fairies, gone in another world, back after the change of world', async () => {
    const { g, change } = host();
    const plot = installDebugPlot(g as never, stage as never);
    await tick();
    expect(plot.view()?.group.parent).toBe(g.scene);
    change('hub');
    await tick();
    expect(plot.view()).toBeNull();
    change('fairy');
    await tick();
    expect(plot.view()?.group.parent).toBe(g.scene);
    expect(plotLevers(plot).state().inScene).toBe(true);
  });
  it('writes the fields of the agreement: the place\'s build and beds; the next day a step more, ripe stays ripe', async () => {
    const { g } = host();
    const plot = installDebugPlot(g as never, stage as never);
    await tick();
    (g.save.worlds[PLOT_PLACE] as unknown as Record<string, unknown>).beds = { '1,2': { plant: 'carrot', steps: 0, day: '2026-12-06' } };
    plot.nextDay(); plot.nextDay(); plot.nextDay();
    expect(plot.beds()['1,2'].steps).toBe(2);
    expect(plot.view()!.counts()['plant-carrot']).toBe(1);
    expect(g.persist).toHaveBeenCalled();
  });
});
