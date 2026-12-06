import * as THREE from 'three';
import { PALETTE } from '../../core/style';
import { pieces, type Grid } from '../../game/build/grid';
import { tallOf } from '../../game/build/roof';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import { FLOWER_STEPS, flowerKey, growFlowers, nextFlowerDay, readFlowers, syncFlowers, type FlowerCell, type FlowerState } from './flower-rules';

export { FLOWER_STEPS } from './flower-rules';

/**
 * The flowerbeds of «Моя галявина» growing by the days of her visits (PLAY-66; the rules - ./flower-rules.ts). A
 * flowerbed of the building (src/game/build/pieces.ts) has its five flowers as it is put; each step grows more flowers
 * over its earth: the first step four more, the second four more, taller. They are drawn here, over the building's
 * own piece, as one instanced mesh of stems and one of heads (each head its colour), with no shadow: two draw calls for
 * the whole plot.
 *
 * The plot (./plot.ts) tells where its flowerbeds are each time it is drawn again (`sync`); the growth of the day is
 * read once as the place is built, after the plot's first drawing.
 */

/** Where the flowers a step adds stand on a bed (m from its middle, before its turn) and how tall they are. */
export const STEP_FLOWERS: readonly (readonly { x: number; z: number; tall: number }[])[] = [
  [],
  [{ x: 0, z: -0.3, tall: 0.24 }, { x: 0, z: 0.3, tall: 0.24 }, { x: -0.3, z: 0, tall: 0.24 }, { x: 0.3, z: 0, tall: 0.24 }],
  [{ x: -0.13, z: -0.1, tall: 0.36 }, { x: 0.13, z: 0.11, tall: 0.36 }, { x: -0.11, z: 0.13, tall: 0.36 }, { x: 0.12, z: -0.13, tall: 0.36 }],
];
/** The colours of the heads, in turn round a bed: the palette's flowers. */
export const HEADS = [PALETTE.rose, PALETTE.lilac, PALETTE.gold, PALETTE.petal, '#ffffff'] as const;
/** m: the top of a flowerbed's earth over its foot (its frame 0.18 and its earth 0.04, pieces.ts). */
const EARTH = 0.22;
/** The most flowers drawn: every cell of the plot a flowerbed on each floor, at its last step. */
const flowersAt = (steps: number) => STEP_FLOWERS.slice(1, steps + 1).flat();

export interface Flowerbeds {
  /** The plot drawn anew (`grid` as it stands, its middle at `origin`): beds put are noted, ones taken away forgotten. */
  sync(grid: Grid): void;
  /** Her first visit of a new day: a step on each bed (the place calls it once, after the plot's first drawing). */
  visit(): boolean;
  /** The walkthrough's levers (`__game.flowers`, ?debug only). */
  readonly levers: { nextDay(): void; state(): Record<string, FlowerState>; drawn(): number };
}

/** `save`: writes the place's part of the save (the game's persist). */
export function createFlowerbeds(scene: THREE.Scene, scope: WorldScope, ws: Record<string, unknown>, origin: { x: number; y: number; z: number }, size: { w: number; d: number; h: number }, save: () => void): Flowerbeds {
  const cap = size.w * size.d * size.h * flowersAt(FLOWER_STEPS).length;
  const stems = new THREE.InstancedMesh(stemGeometry(), new THREE.MeshStandardMaterial({ color: PALETTE.leaf, roughness: 0.9 }), cap);
  const heads = new THREE.InstancedMesh(headGeometry(), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 }), cap);
  stems.name = 'glade-flowerbeds-stems'; heads.name = 'glade-flowerbeds-heads';
  for (const m of [stems, heads]) { m.count = 0; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; m.position.set(origin.x, origin.y, origin.z); scene.add(m); }
  scope.own(() => { for (const m of [stems, heads]) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });

  let grid: Grid | null = null;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const today = () => dayKey(new Date());

  /** Where the flowerbeds of the grid stand, and the height of each one's foot. */
  const bedsOf = (g: Grid): (FlowerCell & { y: number; rot: number })[] => {
    const below = new Map<number, number>(), out: (FlowerCell & { y: number; rot: number })[] = [];
    for (const { x, z, f, piece } of pieces(g)) {
      const cell = x + z * g.w, y = below.get(cell) ?? 0;
      below.set(cell, y + tallOf(piece.kind));
      if (piece.kind === 'flowerbed' || piece.kind.startsWith('flowerbed_')) out.push({ x, z, f, y, rot: piece.rot });
    }
    return out;
  };

  const draw = () => {
    const flowers = readFlowers(ws);
    let n = 0;
    for (const b of grid ? bedsOf(grid) : []) {
      const steps = flowers[flowerKey(b)]?.steps ?? 0, turn = (b.rot * Math.PI) / 2, c = Math.cos(turn), s = Math.sin(turn);
      flowersAt(steps).forEach((p, i) => {
        if (n >= cap) return;
        const lx = p.x * c + p.z * s, lz = -p.x * s + p.z * c;
        at.set(b.x - size.w / 2 + 0.5 + lx, b.y + EARTH, b.z - size.d / 2 + 0.5 + lz);
        m4.compose(at, q.setFromAxisAngle(up, i * 1.3 + b.x), sc.set(1, p.tall, 1));
        stems.setMatrixAt(n, m4);
        at.y += p.tall;
        m4.compose(at, q.setFromAxisAngle(up, i * 0.7), sc.setScalar(1));
        heads.setMatrixAt(n, m4);
        heads.setColorAt(n, col.set(HEADS[(i + b.x + b.z) % HEADS.length]));
        n++;
      });
    }
    stems.count = heads.count = n;
    stems.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
  };

  return {
    sync(g) {
      grid = g;
      if (syncFlowers(readFlowers(ws), bedsOf(g), today())) save();
      draw();
    },
    visit() {
      const grew = growFlowers(readFlowers(ws), today());
      if (grew) { save(); draw(); }
      return grew;
    },
    levers: {
      nextDay: () => { nextFlowerDay(readFlowers(ws), today()); save(); draw(); },
      state: () => JSON.parse(JSON.stringify(readFlowers(ws))) as Record<string, FlowerState>,
      drawn: () => heads.count,
    },
  };
}

/** A stem a metre tall at scale 1 (the copy is scaled to its flower's height), its foot at 0, with a leaf. */
function stemGeometry(): THREE.BufferGeometry {
  const stem = new THREE.CylinderGeometry(0.012, 0.016, 1, 4, 1, true).translate(0, 0.5, 0);
  const leaf = new THREE.BoxGeometry(0.09, 0.02, 0.04).translate(0.04, 0.3, 0);
  const merged = new THREE.BufferGeometry();
  const parts = [stem.toNonIndexed(), leaf.toNonIndexed()];
  const pos = parts.flatMap((p) => [...(p.getAttribute('position').array as Float32Array)]);
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.computeVertexNormals();
  return merged;
}
/** A flower's head, its middle at 0: a faceted bloom (as the building's flowerbed has, src/game/build/pieces.ts `gem`). */
function headGeometry(): THREE.BufferGeometry {
  return new THREE.IcosahedronGeometry(0.075, 0).scale(1, 0.75, 1);
}
