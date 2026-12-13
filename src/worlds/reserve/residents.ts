import type * as THREE from 'three';
import { rig, type Rig } from '../../core/assets';
import { Actor } from '../../game/actor';
import type { Game } from '../../game/context';
import { LANDS, type Place } from './layout';

/**
 * The residents of «Заповідник» as models (docs/worlds/world-6.md «Персонажи»; the customer's word of 2026-12-13 on the
 * reserve, «заповідник - ок», and of 2026-12-10 on the models, «принимай решение по моделям самостоятельно - у нас уже
 * согласован основной стиль»): Tripo models of models-src/reserve/ (CREDITS.md), each one skinned mesh of about 3 000
 * triangles over one texture, with its own skeleton and the clips Idle, Talk, Walk and Yes - one draw call each. The
 * world asks for them as `reserve/<id>` (worlds-data/reserve/models/reserve/ in a build that has the world).
 *
 * The polar bear cub stands by the berg of the polar land - its north shore, the bears' (docs/worlds/world-6.md «Полярний
 * край») - a resident of no chain: it plays its rest and nothing more.
 */

/** m, each model's height beside her 1.53 (the grey figures' of ./index.ts FIGURE, the cub's own). */
export const MODEL_HEIGHT: Readonly<Record<string, number>> = {
  burmylo: 1.2, leleka: 1.5, shustriachka: 0.7, povilna: 0.8, kovzanchyk: 0.8, vedmezha: 0.9,
};
/**
 * The white residents' texture, dimmed: lit white plumage and fur in the sun went over the bloom's threshold
 * (src/core/renderer.ts, 0.9) and the stork's head glowed in a halo at q2. 0.85 still glowed, 0.75 is calm
 * (pictures at q2, dpr 2, 2026-12-13).
 */
export const WHITE_DIM: Readonly<Record<string, number>> = { leleka: 0.75, vedmezha: 0.75 };

/** The cub of the polar land: by the berg (its middle LANDS.polar - (7, 5)), off the rink, the ice holes and Kovzanchyk; it faces the land's middle. */
export const CUB: Place & { id: string; r: number; heading: number } = (() => {
  const x = LANDS.polar.x - 4, z = LANDS.polar.z - 8;
  return { id: 'vedmezha', x, z, r: 0.4, heading: Math.atan2(LANDS.polar.x - x, LANDS.polar.z - z) };
})();

/** Every model, by its id (as the forest's and the sea's: a file that does not come fails the world's load). */
export async function loadResidentRigs(): Promise<Record<string, Rig>> {
  const got = await Promise.all(Object.entries(MODEL_HEIGHT).map(async ([id, h]) => [id, await rig(`reserve/${id}`, h)] as const));
  for (const [id, r] of got) {
    const k = WHITE_DIM[id];
    if (k) r.model.traverse((o) => { if ((o as THREE.Mesh).isMesh) ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color.setScalar(k); });
  }
  return Object.fromEntries(got);
}

/** The cub at its place, resting; `update` plays its clip. */
export function placeCub(g: Game, rigs: Record<string, Rig>): { actor: Actor; update(dt: number): void } | null {
  const r = rigs[CUB.id];
  if (!r) return null;
  const actor = new Actor(r);
  actor.root.position.set(CUB.x, g.groundY(CUB.x, CUB.z), CUB.z);
  actor.heading = CUB.heading; actor.root.rotation.y = CUB.heading;
  actor.play('Idle');
  g.ground.block(CUB.x, CUB.z, CUB.r + 0.3);
  g.scene.add(actor.root);
  return { actor, update: (dt) => actor.update(dt) };
}
