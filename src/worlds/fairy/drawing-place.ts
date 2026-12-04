/**
 * Where the things of the drawing of the fairies stand (PLAY-50, ./drawing.ts): its tree in the valley - two trunks of one
 * foot and two mushrooms at its roots on the left, as the drawing shows it seen from the path - and, on the glade behind
 * the waterfall, the mushroom that answers a tap and the crack in the rocks where the drawing lies. Pure: the scenery
 * (./scenery.ts) places the tree by it, and the test checks the places against the path and the other things of the world.
 */
import { GLADE } from './layout';
import { GLADE_FACE, GLADE_RING_R } from './hiding';
import { nearestOnPath } from './terrain';

/**
 * The tree of the drawing: by the path from the pond to the castle, seen from it, 5 m aside (the lead's conditions of
 * 2026-12-04: in sight of the path; not by the pond's place of reading nor the collection's feathers; not on the
 * stream with the stones; more than 25 m from the glade).
 */
export const DRAWING_TREE = { x: -11.5, z: -33 } as const;
/** m: the two trunks stand this far apart across the view from the path, as one tree forked low. */
export const TREE_FORK = 0.9;
/** The model of the near trees the tree is made of (./scenery.ts NEAR_TREES): a twisted trunk, so the two lean apart. */
export const TREE_KIND = 'TwistedTree2';

/** The way from the nearest point of the path to the tree (unit), and its right and left as she looks at it from there. */
export function treeView(): { from: { x: number; z: number }; dir: { x: number; z: number }; right: { x: number; z: number } } {
  const from = nearestOnPath(DRAWING_TREE.x, DRAWING_TREE.z);
  const dx = DRAWING_TREE.x - from.x, dz = DRAWING_TREE.z - from.z, d = Math.hypot(dx, dz);
  const dir = { x: dx / d, z: dz / d };
  return { from, dir, right: { x: -dir.z, z: dir.x } };
}

/** The two trunks: either side of the tree's place across the view, each its own turn so the crowns differ. */
export function treeTrunks(): { x: number; z: number; rot: number }[] {
  const { right } = treeView(), h = TREE_FORK / 2;
  return [
    { x: DRAWING_TREE.x - right.x * h, z: DRAWING_TREE.z - right.z * h, rot: 0.7 },
    { x: DRAWING_TREE.x + right.x * h, z: DRAWING_TREE.z + right.z * h, rot: 3.6 },
  ];
}

/** The two mushrooms at the roots, both on the left as seen from the path, a little before the trunks. */
export function treeMushrooms(): { x: number; z: number; s: number }[] {
  const { right, dir } = treeView();
  const at = (side: number, fore: number, s: number) => ({ x: DRAWING_TREE.x - right.x * side - dir.x * fore, z: DRAWING_TREE.z - right.z * side - dir.z * fore, s });
  return [at(1.25, 0.55, 1.15), at(1.8, 0.2, 0.9)];
}

/** The tree of the glade (./secret-look.ts dresses it): 2.7 m behind its middle, away from the way out. */
const BACK = GLADE_FACE + Math.PI;
export const GLADE_TREE = { x: GLADE.x + Math.sin(BACK) * 2.7, z: GLADE.z + Math.cos(BACK) * 2.7 } as const;

/** The mushroom that answers a tap: before the glade's tree toward its middle, outside the tree's ring of mushrooms. */
export const ANSWER_MUSHROOM = { x: GLADE.x + Math.sin(BACK) * 0.9, z: GLADE.z + Math.cos(BACK) * 0.9 } as const;

/**
 * The crack where the drawing lies: in the ring of rocks, between two of them, on the left of the tree as she looks at
 * it from the way in; `facing` - toward the glade's middle; the drawing's middle `y` m over the ground.
 */
export const CRACK = (() => {
  // the middle between the 12th and the 13th rock of the ring (./hiding.ts: from the way out + 0.42 rad, 17 steps round)
  const a = GLADE_FACE + 0.42 + 11.5 * ((Math.PI * 2 - 0.84) / 17), r = GLADE_RING_R - 1.55;
  const x = GLADE.x + Math.sin(a) * r, z = GLADE.z + Math.cos(a) * r;
  return { x, z, facing: Math.atan2(GLADE.x - x, GLADE.z - z), y: 1.05 } as const;
})();
