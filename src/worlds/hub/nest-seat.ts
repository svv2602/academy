import { NESTS, trunkR } from './layout';

/**
 * The place to sit on the Great Tree (src/game/perch.ts; the customer's «1,2,3,4 - да» of 2026-12-09): the crystal's nest
 * (NESTS[0], 4.2 m up; its bowl ./arch-look.ts buildNestLook). Its top a disc shifted toward the trunk, so that from the
 * bowl the nearest edge is outward (she sits facing out of the tree, her legs over the rim); reached in wings.
 */
export const NEST_SEAT = (() => {
  const n = NESTS[0], r = trunkR(n.y) + 0.35, out = { x: Math.sin(n.a), z: Math.cos(n.a) };
  return { x: (r - 0.3) * out.x, z: (r - 0.3) * out.z, r: 0.85, top: n.y + 0.05, bowl: { x: r * out.x, z: r * out.z } };
})();
