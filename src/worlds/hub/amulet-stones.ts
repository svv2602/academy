/**
 * The stones of the amulet «Колесо року» at the arches of the hub (WORLD-31 step 3, ../../game/amulet.ts): with the
 * amulet four stones are set in the posts of every open arch, on its side of the glade, at her eye's height - the winter
 * and the spring on the left post, the summer and the autumn on the right (the top of an arch is under the line of the
 * speech bubble from the camera behind her: stones up there were not seen). A stone of a season that world is made for is lit (its colour); the season she will
 * enter in is the big one - the real season, or the one she tapped. A stone of a season not made yet is dark and takes
 * no tap. Only a ring of four round stones: no rays, no cross, no sign of any kind (the lead's of 2026-12-11).
 *
 * One InstancedMesh for every stone of every arch (one draw call, no shadow), lit by its colour (no light of its own).
 * A tap is found on the screen as the ring's mushrooms are (./ring-notes.ts ringTapped).
 */
import * as THREE from 'three';
import { SEASONS, type Season } from '../../game/season';
import { ARCH } from './arch-look';
import { PORTALS } from './layout';

/** The colours of the stones (the medallion's, src/game/hero-season.ts), and of a dark one. */
export const STONE_COLOUR: Readonly<Record<Season, string>> = { winter: '#9fd8ff', spring: '#8fd46a', summer: '#ffd24a', autumn: '#ff9a4a' };
export const DARK_STONE = '#4b4a5a';
/** m: a stone's radius; the chosen one grows by `big`; the heights of the upper and the lower stone of a post; how far out of the post's face. */
export const STONES = { r: 0.17, big: 1.45, high: 1.95, low: 1.3, out: 0.14 } as const;

/** Where the stone `i` (the order of SEASONS) of the arch `shelf` stands, in the hub's metres. Pure. */
export function stoneAt(shelf: number, i: number): THREE.Vector3 {
  const p = PORTALS[shelf];
  // the arch's frame: x across the passage, y up, z through it (+z out of the glade); the stones stand on the glade's side.
  // Seen from the glade the arch's -x is on the right: the winter and the spring go on +x (her left), in that order down
  const lx = (i < 2 ? 1 : -1) * ARCH.post, ly = i % 2 === 0 ? STONES.high : STONES.low, lz = -(ARCH.depth / 2 + STONES.out);
  const c = Math.cos(p.facing), s = Math.sin(p.facing);
  return new THREE.Vector3(p.x + lx * c + lz * s, ly, p.z - lx * s + lz * c);
}

export interface StoneArch { shelf: number; world: string }

/**
 * The stones of `arches` (the open ones). `lit(world, season)` - whether a stone is lit; `chosen(world)` - the season
 * shown big. `show(k)` grows them in (0..1: the Queen's gift) or shows them at once.
 */
export function buildAmuletStones(scene: THREE.Scene, arches: readonly StoneArch[], lit: (world: string, s: Season) => boolean, chosen: (world: string) => Season) {
  const geo = new THREE.IcosahedronGeometry(STONES.r, 1);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  mat.userData.noSnow = true;
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, arches.length * SEASONS.length));
  mesh.name = 'hub-amulet-stones'; mesh.userData.noSnow = true;
  mesh.castShadow = false; mesh.frustumCulled = false;
  const at = arches.flatMap((a) => SEASONS.map((s, i) => ({ ...a, season: s, pos: stoneAt(a.shelf, i) })));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), col = new THREE.Color();
  let grown = 0;
  const paint = (time = 0) => {
    at.forEach((x, n) => {
      const on = lit(x.world, x.season), big = on && chosen(x.world) === x.season;
      // the chosen stone breathes a little, so she sees which one is hers
      const k = grown * (big ? STONES.big * (1 + 0.06 * Math.sin(time * 2.4 + x.shelf)) : 1);
      mesh.setMatrixAt(n, m.compose(x.pos, q, sc.setScalar(Math.max(0.001, k))));
      mesh.setColorAt(n, col.set(on ? STONE_COLOUR[x.season] : DARK_STONE));
    });
    mesh.count = at.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  scene.add(mesh);
  return {
    mesh,
    /** Every stone: its arch, world, season and place (the walkthrough taps them, ?debug). */
    stones: at,
    /** 0..1: how grown in they are (0 - not there: before the gift). */
    show(k: number) { grown = Math.max(0, Math.min(1, k)); mesh.visible = grown > 0; paint(); },
    update(time: number) { if (grown > 0) paint(time); },
    /** The stone tapped (its index in `stones`), by the screen: null - none within `px`, or the stones not there. */
    tapped(screenDist: (p: THREE.Vector3) => number, px: number): number | null {
      if (grown <= 0) return null;
      let best: number | null = null, bd = px;
      at.forEach((x, n) => { const d = screenDist(x.pos); if (d <= bd) { bd = d; best = n; } });
      return best;
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); mesh.dispose(); },
  };
}
export type AmuletStones = ReturnType<typeof buildAmuletStones>;
