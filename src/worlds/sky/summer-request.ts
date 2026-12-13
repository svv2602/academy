/**
 * Lazur's request of the summer, «Повітряні змії» (WORLD-31, docs/worlds/seasons.md «Просьбы жителей»): once her chain is
 * done, in the islands' summer, her kite has lost its tail - the bows of a pattern tied on a string before her, the end of
 * it bare; which bow comes next (src/game/worldtasks/kite.ts, the panel's «Закономірності» at every level, its hint the
 * panel's). Solved, the dialogue gives the stars and the sticker of the map of the year (src/game/dialogue.ts `SeasonAsk`),
 * and her kite flies over her with its tail from then on, every summer (`buildKite`, a mesh of its own: KITE_MADE).
 */
import * as THREE from 'three';
import type { Game } from '../../game/context';
import type { SeasonAsk } from '../../game/dialogue';
import { season, seasonAsked } from '../../game/season';
import { seasonsHere } from '../../game/season-pack';
import type { TaskResult } from '../../game/taskviews/panel';
import type { Npc } from '../../game/world';
import type { WorldScope } from '../../game/scope';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { painted } from '../../game/worldtasks/parts-mesh';
import { KITE_TOP_LEVEL, bowGeometry, generateKite, kiteGeometry, showKiteInWorld } from '../../game/worldtasks/kite';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The key of the request: its cell on the map of the year (src/game/year-map.ts). */
export const SUMMER_KEY = 'sky:summer';
/** The name of the kite that flies over Lazur once her request is done (the pass's step 5c `mesh`). */
export const KITE_MADE = 'sky-kite';
/** m before Lazur where the middle of the tail hangs. */
export const KITE_AT = 3.6;
/** m: Lazur's kite over her - how high, how far behind her. */
const FLY = { y: 4.2, back: 1.5 } as const;

/** Where the show stands before a resident: its middle, the way the child looks at it. */
export const kitePlace = (x: number, z: number, heading: number) => ({ x: x + Math.sin(heading) * KITE_AT, z: z + Math.cos(heading) * KITE_AT, facing: heading + Math.PI });

/**
 * Lazur's kite in the air: the kite and a tail of bows in the summer's colours (a row of the pattern of level 1), its
 * string down to her; one mesh of vertex colours, no shadow. It sways in the wind (`update`).
 */
export function buildKite(scene: THREE.Scene, at: { x: number; y: number; z: number; heading: number }): { mesh: THREE.Mesh; update: (t: number) => void } {
  const tailOf = ['#e0473c', '#3b7be0', '#f0c22a', '#e0473c', '#3b7be0', '#f0c22a'];
  const parts: THREE.BufferGeometry[] = [kiteGeometry()];
  tailOf.forEach((paint, i) => parts.push(bowGeometry({ paint, shape: 'bow' }).scale(0.7, 0.7, 0.7).translate(Math.sin(i * 0.9) * 0.25, -0.45 - i * 0.55, 0)));
  // the tail's string and the string down to her hand
  parts.push(painted(new THREE.BoxGeometry(0.02, 0.55 * tailOf.length, 0.02).translate(0, -0.45 - 0.55 * (tailOf.length - 1) / 2, 0), '#fdfbf2'));
  const down = FLY.y - 1.1;
  parts.push(painted(new THREE.BoxGeometry(0.015, Math.hypot(down, FLY.back), 0.015).translate(0, -Math.hypot(down, FLY.back) / 2, 0)
    .rotateX(-Math.atan2(FLY.back, down)), '#fdfbf2'));
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const geo = mergeGeometries(flat);
  for (const p of [...parts, ...flat]) p.dispose();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
  mesh.name = KITE_MADE;
  const bx = at.x - Math.sin(at.heading) * FLY.back, bz = at.z - Math.cos(at.heading) * FLY.back;
  mesh.position.set(bx, at.y + FLY.y, bz);
  mesh.rotation.y = at.heading;
  scene.add(mesh);
  return { mesh, update: (t) => { mesh.rotation.z = Math.sin(t * 1.3) * 0.08; mesh.position.y = at.y + FLY.y + Math.sin(t * 0.9) * 0.15; } };
}

export function createSummerRequest(g: Game, scope: WorldScope, play: (show: WorldTaskShow) => Promise<TaskResult>, made: () => void): SeasonAsk {
  const run = (n: Npc, level: number): Promise<TaskResult> => {
    const spec = generateKite(level, g.rng);
    const p = kitePlace(n.def.x, n.def.z, n.def.heading);
    const show = showKiteInWorld(g.scene, spec, { ...p, y: g.groundY(p.x, p.z) }, g.hooksFor(n.def.emoji),
      { reach: g.touch ? 70 : 46, scope, upright: (g.camera?.aspect ?? 1) < 1 });
    // solved: her kite flies over her at once (`buildKite`)
    return play(show).then((r) => { if (r.solved) made(); return r; });
  };
  return {
    key: SUMMER_KEY,
    // under ?debug only once a pass set the season (`seasonAsked`, src/game/CLAUDE.md «Просьба сезона»)
    on: () => season.now === 'summer' && seasonsHere() && seasonAsked(),
    task: { skill: 'pattern', inWorld: () => true, run },
    top: KITE_TOP_LEVEL,
    ask: 'lazur_kite_ask',
    thanks: 'lazur_kite_thanks',
  };
}
