/**
 * The residents of the final chapter as the hub loads them (./final-play.ts loadResidents): a world's own file is asked
 * for only with the network there or that world whole in the cache; a load that fails, and one not asked for, is the
 * resident's figure - never a failure of the hub, never a word in the console.
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

const asked: string[] = [];
let failing = new Set<string>();
const fakeRig = () => { const root = new THREE.Group(), model = new THREE.Group(); root.add(model); return { root, model, clips: new Map() }; };
vi.mock('../../core/assets', () => ({
  rig: async (path: string) => { asked.push(path); if (failing.has(path)) throw new Error(`no ${path}`); return fakeRig(); },
  tint: () => {},
}));
// the adult's rig has her bones: the queen's regalia hang on her spine and head (src/game/regalia.ts)
const adultRig = () => {
  const r = fakeRig(), spine = new THREE.Bone(), head = new THREE.Bone();
  r.model.add(spine); spine.add(head);
  return { ...r, bones: { spine_03: spine, Head: head }, headBone: head, setLook: () => {} };
};
vi.mock('../../game/hero', () => ({ buildAdult: async () => { asked.push('adult'); return adultRig(); } }));
// the achievements' scenes are of the page (src/ui/achieve.ts): not loaded here
vi.mock('../../ui/achieve', () => ({ bindAchievements: () => {} }));

const { loadResidents, figureRig } = await import('./final-play');

describe('the queen of the chapter', () => {
  it('wears her regalia (mantle, loose hair, crown) on her bones, as in her world', async () => {
    const got = await loadResidents(async () => 'ready', () => true);
    const names: string[] = [];
    got[0].rig.root.traverse((o) => { if (o.name.startsWith('regalia-')) names.push(o.name); });
    expect(names.sort()).toEqual(['regalia-crown', 'regalia-hair', 'regalia-mantle']);
  });
});
const { RESIDENTS, ownFile } = await import('./final');

afterEach(() => { asked.length = 0; failing = new Set(); vi.restoreAllMocks(); });

describe('the residents of the chapter, loaded', () => {
  it('online: every one with its model', async () => {
    const got = await loadResidents(async () => 'partial', () => true);
    expect(got.map((l) => l.figure).filter(Boolean)).toHaveLength(0);
    expect(asked).toHaveLength(RESIDENTS.length);
  });

  it('offline: a world whole in the cache with its models, another as figures - its files never asked for', async () => {
    const said = vi.spyOn(console, 'warn'), err = vi.spyOn(console, 'error');
    const got = await loadResidents(async (w) => (w === 'forest' ? 'partial' : 'ready'), () => false);
    const figures = RESIDENTS.filter((_, i) => got[i].figure).map((r) => r.id);
    expect(figures).toEqual(RESIDENTS.filter((r) => r.world === 'forest').map((r) => r.id));
    expect(asked.some((p) => p.startsWith('forest/'))).toBe(false);
    // the first world's and the bird are the core's: asked for whatever the cache says
    expect(asked).toContain('animals_pack/Fox');
    expect(asked).toContain('creatures/bird');
    expect(said).not.toHaveBeenCalled(); expect(err).not.toHaveBeenCalled();
  });

  it('a load that fails, and a status that cannot be read: the figure, and the rest go on', async () => {
    failing = new Set(['sea/bulk']);
    const got = await loadResidents(async () => { throw new Error('no cache'); }, () => true);
    expect(RESIDENTS.filter((_, i) => got[i].figure).map((r) => r.id)).toEqual(['bulk']);
    const off = await loadResidents(async () => { throw new Error('no cache'); }, () => false);
    expect(RESIDENTS.filter((_, i) => off[i].figure).length).toBe(RESIDENTS.filter(ownFile).length);
  });

  it('a figure is one mesh of its colours, as tall as its figure (and as high as it floats)', () => {
    for (const r of RESIDENTS) {
      const rig = figureRig(r), meshes: THREE.Mesh[] = [];
      rig.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
      expect(meshes, r.id).toHaveLength(1);
      const bb = new THREE.Box3().setFromObject(rig.root);
      expect(bb.max.y, r.id).toBeGreaterThan(Math.max(r.figure.h, r.figure.r * 2) * 0.95 + (r.figure.lift ?? 0));
      expect(bb.min.y, r.id).toBeGreaterThanOrEqual((r.figure.lift ?? 0) - 1e-6);
    }
  });
});
