import * as THREE from 'three';
import type { Save } from '../../core/save';
import { worldClips } from '../../core/voice';
import type { Game } from '../../game/context';
import { loadFailed } from '../../game/boot';
import { createGear } from '../../game/gear';
import { clouds, grassTufts, motes, skyDome, type SkyLook } from '../../game/meadow/meadow';
import { buildWicket } from '../../game/meadow/wicket';
import type { WorldScope } from '../../game/scope';
import { travel } from '../../game/travel';
import type { BuiltWorld, MusicParams, WorldDef, WorldGround, WorldLines } from '../../game/world';
import CLIPS from './clips.json';
import { strings } from './strings';

/**
 * «Моя галявина» (WORLD-29, the customer's words of 2026-12-06): a place of her own, not a world of chains - a meadow in
 * the look of the first world (its sky, motes, clouds and grass, src/game/meadow/), a plot of 8×8 cells where she builds
 * and grows (the building - src/game/build/, PLAY-64; the garden beds - PLAY-68) and a wicket home. Downloaded as the
 * next worlds are, the first after the first world (src/worlds/index.ts): open as soon as the first world is played.
 *
 * The skeleton: the meadow, the flat plot, the wicket. The building, the beds, the guests and the cat's lines come next.
 */

/** m: the radius of the meadow a walker keeps inside; the grass and the ground reach a little further. */
export const RADIUS = 22;
/** The plot (PLAY-64): 8×8 cells of a metre, its middle here; the ground under it is flat (heights of the building). */
export const PLOT = { x: 0, z: -5, w: 8, d: 8 } as const;
/** The wicket home: she arrives in front of it, facing the plot; its action button takes her back to the hub. */
export const WICKET = { x: 0, z: 9, to: 'hub' } as const;
export const SPAWN = { x: 0, z: 6.5 };
const ARRIVAL = { x: SPAWN.x, z: SPAWN.z, facing: Math.atan2(PLOT.x - SPAWN.x, PLOT.z - SPAWN.z) };

/** The sky of the first world with no magic back and with all of it (src/worlds/fairy/sky.ts SKY_LOOK, its numbers). */
export const GLADE_SKY: SkyLook = { fog: ['#d9ecf7', '#f9e0f0'], fogNear: 70, fogFar: [130, 140], hemi: [1.25, 1.55], sun: [2.6, 3.0] };
const SKY_RADIUS = 400;

/** The shared lines of a conversation (the place has no chains: never said here, the frame of a world asks for them). */
const LINES: WorldLines = { partGiven: 'npc_next', allParts: 'go_next', partTitle: 'glade_title', partText: 'glade_title' };

const MUSIC: MusicParams = {
  scale: [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3],
  chords: [[130.8, 196, 329.6], [110, 164.8, 261.6]],
};

/** Flat ground: round obstacles and the edge of the meadow keep a walker in (the building adds its walls here). */
const colliders: { x: number; z: number; r: number }[] = [];
export const ground: WorldGround = {
  height: () => 0,
  resolve(p, radius) {
    for (const c of colliders) {
      const dx = p.x - c.x, dz = p.z - c.z, min = c.r + radius, d = Math.hypot(dx, dz);
      if (d < min && d > 1e-3) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
    }
    const d = Math.hypot(p.x, p.z);
    if (d > RADIUS - 1) { p.x *= (RADIUS - 1) / d; p.z *= (RADIUS - 1) / d; }
  },
  raycast(origin, dir, out) {
    if (dir.y >= 0) return false;
    out.copy(origin).addScaledVector(dir, -origin.y / dir.y).setY(0);
    return true;
  },
  block: (x, z, r) => { colliders.push({ x, z, r }); },
};

/** Inside the plot, with a margin `m` (m): no grass grows there, and the cells stay flat. */
export const onPlot = (x: number, z: number, m = 0) => Math.abs(x - PLOT.x) < PLOT.w / 2 + m && Math.abs(z - PLOT.z) < PLOT.d / 2 + m;

function buildGladeSky(scene: THREE.Scene) {
  return skyDome(scene, GLADE_SKY, SKY_RADIUS);
}
type GladeSky = ReturnType<typeof buildGladeSky>;

/** The meadow joins the scene at once (ground, plot's frame, grass, motes); the clouds are the core's models. */
async function loadGlade(scene: THREE.Scene, _save: Save, touch: boolean) {
  const meadow = new THREE.Mesh(new THREE.CircleGeometry(RADIUS + 14, 64), new THREE.MeshStandardMaterial({ color: '#86c95f', roughness: 0.95 }));
  meadow.rotation.x = -Math.PI / 2; meadow.receiveShadow = true;
  const plot = new THREE.Mesh(new THREE.PlaneGeometry(PLOT.w, PLOT.d), new THREE.MeshStandardMaterial({ color: '#9fd277', roughness: 1 }));
  plot.rotation.x = -Math.PI / 2; plot.position.set(PLOT.x, 0.005, PLOT.z); plot.receiveShadow = true;
  scene.add(meadow, plot);
  const light = motes(scene, touch ? 120 : 180, 0);
  grassTufts(scene, touch ? 1800 : 3000, { ground: () => 0, radius: RADIUS + 10, skip: (x, z) => onPlot(x, z, 0.6) || Math.hypot(x - WICKET.x, z - WICKET.z) < 2.2 });
  const drift = await clouds(scene).catch((e: unknown) => { loadFailed(e); return null; });
  if (!drift) return null;
  return { light, drift };
}
type GladeLoads = NonNullable<Awaited<ReturnType<typeof loadGlade>>>;

function buildGlade(g: Game, L: GladeLoads, sky: GladeSky, scope: WorldScope): BuiltWorld {
  const { scene, save, renderer, camera } = g;
  scope.own(() => { colliders.length = 0; });
  scope.own(worldClips(glade.id, CLIPS));
  const gear = createGear(g.heroRig, g.heroRig.gear, [], g.sparks, () => false);
  buildWicket(scene, WICKET.x, WICKET.z, 0, ground.block);
  const wicket = new THREE.Vector3(WICKET.x, 0, WICKET.z);

  return {
    frame: {
      spots: [{ pos: wicket, r: 2.2, label: 'glade_home', on: () => true, run: () => { void travel(WICKET.to); } }],
      tap: () => false,
      afterMove: (time, grounded) => gear.update(time, grounded),
      update: (dt) => { L.drift(dt); },
      goal: () => null,
      animate: (_dt, time) => { g.flies.update(time); },
      focusDist: () => 6.5,
      beforeRender: (hp) => {
        sky.sun.position.copy(hp).add(sky.sunOffset); sky.sun.target.position.copy(hp);
        L.light.uCenter.value.copy(hp);
        L.light.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
      },
    },
    debug: { npcs: [], more: { plot: PLOT }, talk: () => {}, cheatWorld: () => '' },
    book: { parts: () => [], stats: () => [{ icon: '⭐', label: 'col_stars', value: String(save.stars) }] },
    lines: LINES,
    hud: () => '',
    hudIcon: '🌱',
    gear,
  };
}

/** «Моя галявина»: listed in src/worlds/index.ts, downloaded first after the first world. */
export const glade: WorldDef<GladeLoads, GladeSky> = {
  id: 'glade',
  place: true,
  spawn: SPAWN,
  arrive: () => ARRIVAL,
  ground,
  characters: [],
  strings,
  music: MUSIC,
  sky: buildGladeSky,
  load: loadGlade,
  build: buildGlade,
};
