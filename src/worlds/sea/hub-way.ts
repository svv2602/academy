import * as THREE from 'three';
import type { Game } from '../../game/context';
import type { Spot } from '../../game/player';
import { travel } from '../../game/travel';
import type { Arrival } from '../../game/world';
import { HUB } from '../fairy/tree-way';
import { archStoneMaterial, breathe, buildArch, crestTree } from '../hub/arch-look';
import { SPAWN, TREE_ARCH } from './layout';

/**
 * The way back to the Great Tree (the customer's word of 2026-12-18: the sea had no way out): the hub's
 * stone arch on the floor east of the spawn (./layout.ts TREE_ARCH). She comes out of it from
 * the hub by the spawn, facing it and the world beyond it, and walks into it to go back - the same arch, the same green-gold
 * light of the Great Tree and the same button as the Sweet Land's arch (src/worlds/sweet/hub-way.ts); she swims through it.
 */

/** The arch's turn: its passage toward the spawn (she comes out facing it; toward the square she would come out at Pip). */
export const FACING = Math.atan2(SPAWN.x - TREE_ARCH.x, SPAWN.z - TREE_ARCH.z);
/** m in front of the arch, toward the spawn, where she comes out of it: the camera behind her before the arch. */
export const OUT = 7;
/** The green-gold of the Great Tree's light: the veil and the runes of its arch (as the forest's arch to the tree). */
const TREE_LIGHT = '#b6e88a';
/** m: how near the arch the action button takes her through it. */
const SPOT_R = 2;

/** Where she comes out of the arch from the hub: in front of it, facing the spawn (WorldDef.arrive). */
export const FROM_HUB: Arrival = {
  x: TREE_ARCH.x + Math.sin(FACING) * OUT, z: TREE_ARCH.z + Math.cos(FACING) * OUT, facing: FACING,
};

/** The sea's `WorldDef.arrive`: out of this arch coming from the hub; from anywhere else at the spawn (null). */
export const arriveFrom = (from: string): Arrival | null => (from === HUB ? FROM_HUB : null);

export interface HubWay { spot: Spot; arch: THREE.Group; update(time: number): void }

export function createHubWay(g: Game): HubWay {
  const { x, z } = TREE_ARCH;
  const y = g.groundY(x, z);
  // turned so that its veil faces the spawn she comes out toward
  const { group: arch, glow } = buildArch(g.scene, {
    x, z, facing: FACING + Math.PI, colour: TREE_LIGHT, icon: '🌳', crest: crestTree(), open: true, seed: 3061, phase: 0,
  }, archStoneMaterial(), (bx, bz, r) => g.ground.block(bx, bz, r));
  arch.position.y = y - 0.1;   // a little into the ground: the sea floor is not flat
  arch.name = 'tree-arch';
  const glows = glow ? [{ mat: glow, phase: 0 }] : [];
  return {
    arch,
    spot: { pos: new THREE.Vector3(x, y, z), r: SPOT_R, label: 'sea_to_tree', on: () => true, run: () => { void travel(HUB); } },
    update(time) { breathe(time, glows); },
  };
}
