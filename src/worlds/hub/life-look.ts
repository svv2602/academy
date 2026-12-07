import * as THREE from 'three';
import type { Game } from '../../game/context';
import { createCreatures, type Creatures } from '../../game/meadow/creatures';
import { TREE } from './layout';
import { RING_ROWS, RING_TREES, type RingItem } from './ring-look';

/**
 * The life of the hub (the customer's word of 2026-12-07, «да, 1-4 делаем после публикации», the fourth): birds on the
 * crowns of the ring of the forest, flying from one to another and answering a tap, as the first world's
 * (../../game/meadow/creatures.ts: the bird and its wings, no fairies and no fish, no shadow - two calls), and
 * butterflies over the glade in the game's own swarm (`g.flies`, one call: the hub had none). The
 * motes of the light the hub has had since its look (./glade-look.ts).
 */

/** How many birds, and how many crowns of the ring's near row they sit on. */
export const BIRDS = 4, PERCHES = 7;
/** The butterflies over the glade: how many, their colours (the first world's with its magic back), their height (m). */
export const BUTTERFLIES = { n: 10, colours: ['#ffd1ec', '#fff2a8', '#bfe8ff', '#e2ccff', '#ffffff'], y: 2.5 } as const;

/** The crowns the birds sit on: trees of the ring's near row, spread round it; just under the top of each. Pure. */
export function perchesOf(ring: readonly RingItem[]): THREE.Vector3[] {
  const near = ring.filter((i) => !i.rock && Math.hypot(i.x, i.z) < RING_ROWS[0][0] + 3);
  const step = near.length / PERCHES;
  return Array.from({ length: PERCHES }, (_, k) => near[Math.floor(k * step)])
    .map((i) => new THREE.Vector3(i.x, RING_TREES[i.kind][1] * i.s * 0.92, i.z));
}

/** Where the butterflies start: round the glade between the Tree and the ring, never in the trunk. Pure. */
export function butterflySpots(): { x: number; z: number }[] {
  return Array.from({ length: BUTTERFLIES.n }, (_, i) => {
    const a = i * 2.1 + 0.7, r = TREE.r + 6 + ((i * 23) % 9);
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  });
}

/** The birds and the butterflies into the hub. */
export function buildLife(g: Game, bird: THREE.BufferGeometry, ring: readonly RingItem[]): Creatures {
  butterflySpots().forEach((p, i) => g.flies.add(p.x, p.z, BUTTERFLIES.y, BUTTERFLIES.colours[i % BUTTERFLIES.colours.length]));
  return createCreatures(g, { bird }, { ground: () => 0, flowers: [], perches: perchesOf(ring) }, { counts: { fairy: 0, bird: BIRDS, fish: 0 }, seed: 91, birdShadow: false });
}
