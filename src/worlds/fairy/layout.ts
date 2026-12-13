/**
 * Layout of the Fairy Kingdom slice, in metres (ARCH-06/10). +Z is "towards the camera" at spawn. The world's files
 * take their places from here; ./terrain.ts builds the relief around them and re-exports them for now.
 */
export const WORLD_R = 74;
export const SPAWN = { x: 0, z: 14 };
/**
 * The easel (PLAY-29, src/game/easel.ts): on the meadow west of the gazebo (22.5, -8), 6 m from it, clear of the trees
 * and the finds (./collect.test.ts); its picture turned to the way in from the spawn.
 */
export const EASEL = { x: 17, z: -10, facing: Math.atan2(SPAWN.x - 17, SPAWN.z + 10) };
export const POND = { x: 15, z: -19, r: 9.5 };
export const CASTLE = { x: -8, z: -60 };
/**
 * The round door in the castle's wall (./castle-door.ts): `x` left of the gate, the wall's face there at z -57 (its
 * plinth -56.7); `back` of the niche, `front` of its ring, where she `stand`s for its button, the `garland`'s line.
 */
export const CASTLE_DOOR = { x: -13, back: -56.95, front: -56.45, stand: -54, garland: -56.15 };
/** The castle's footprint (the model's own, measured), and how far off its walls she is held. */
export const CASTLE_BOX = { x0: -16.35, x1: 0.35, z0: -71.7, z1: -56.5 };
export const CASTLE_KEEP = 2;
/**
 * The castle's walls (./scenery.ts): a circle in the middle and rows of circles round its footprint, so that she walks
 * up to every wall at CASTLE_KEEP (one circle round all of it held her 5 m from the front); nearer than that the camera
 * has no room between her and the wall (./castle-door.ts castleCamDist).
 */
export const CASTLE_WALLS: readonly { x: number; z: number; r: number }[] = (() => {
  const R = 1.6, her = 0.45, B = CASTLE_BOX;
  const off = CASTLE_KEEP - her - R;   // a row's circles stand so far outside the wall
  const row = (from: number, to: number): number[] => {
    const n = Math.ceil((to - from) / 1.4);
    return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
  };
  return [
    { x: CASTLE.x, z: CASTLE.z - 4.2, r: 7.4 },
    ...row(B.x0 - off, B.x1 + off).flatMap((x) => [{ x, z: B.z1 + off, r: R }, { x, z: B.z0 - off, r: R }]),
    ...row(B.z0 - off, B.z1 + off).slice(1, -1).flatMap((z) => [{ x: B.x0 - off, z, r: R }, { x: B.x1 + off, z, r: R }]),
  ];
})();
export const UNICORN = { x: 5.2, z: -11.5 };
export const PATCH = { x: -1.5, z: -15.5 };   // flower patch where the task butterflies fly
export const CRYSTAL = { x: 2.2, z: -9.2 };
export const CHEST = { x: -31, z: 6 };        // optional secret behind the birches
export const SHOP_SIGN = { x: 4, z: 9.6 };   // the shop's signboard at the spawn meadow, right of the path (R10, R19)
/** The arch to the Great Tree (./tree-way.ts): at the end of the path behind the spawn, facing the valley (-z). */
export const TREE_WAY = { x: 0, z: 21.5, facing: Math.PI };
/**
 * The wicket to «Моя галявина» (WORLD-29, src/worlds/glade/): on the spawn meadow left of the path, on the way to the
 * arch (the customer's answer 9: she goes back to the first world by herself - its way to her place starts here too).
 * One walks through it westward; back from the glade she stands on the path side of it, facing the valley.
 */
export const GLADE_WICKET = { x: -4.5, z: 16, facing: -Math.PI / 2, world: 'glade' } as const;
export const FROM_GLADE = { x: GLADE_WICKET.x + 1.8, z: GLADE_WICKET.z, facing: Math.PI };
// The two secrets besides the chest (PLAY-10): a glade hidden behind a waterfall at the valley's south-east rim - its
// curtain faces the valley, the rocks around close it - and the fairy house by the well, whose door leads into a room.
export const GLADE = { x: 44, z: -40, r: 4.2 };
export const HOUSE = { x: -9.5, z: 2.5, rot: 1.2 };
/**
 * The places of the mysterious stars (PLAY-24, src/game/mystery.ts, ten of them a day), off the path, the pond and the
 * characters' places (./mystery.test.ts). Half of them are hidden: from the nearest point of the path the star is behind
 * the fairy house, the rocks of the glade or a boulder (./hiding.ts) - seen only on coming near. The other
 * half stand in sight but aside: by the trees of the forest ring, where she has to walk.
 */
export const MYSTERY_HIDDEN: readonly { x: number; z: number }[] = [
  { x: -14.3, z: 1.0 }, { x: 31.5, z: 22.5 }, { x: 51.1, z: -37.1 }, { x: -24, z: -60 }, { x: -48, z: -28.5 }, { x: -37.5, z: 24 },
  { x: 33, z: -55.5 }, { x: -22.5, z: -27 }, { x: 0, z: -43.5 }, { x: 51, z: -10.5 }, { x: -18, z: 21 }, { x: 28.5, z: -21 },
];
export const MYSTERY_OPEN: readonly { x: number; z: number }[] = [
  { x: 43.5, z: 43.5 }, { x: -28.5, z: 54 }, { x: -64.5, z: 7.5 }, { x: 64.5, z: 4.5 }, { x: 9, z: 61.5 }, { x: 19.5, z: -1.5 },
  { x: 1.5, z: 30 }, { x: 7.5, z: -64.5 }, { x: -37.5, z: 3 }, { x: -39, z: -46.5 }, { x: 28.5, z: 55.5 }, { x: 61.5, z: 21 },
];
export const MYSTERY_SPOTS: readonly { x: number; z: number }[] = [...MYSTERY_HIDDEN, ...MYSTERY_OPEN];
/** The room of the house: a closed floor far beyond the valley (no ground there), walked like the meadow. */
export const ROOM = { x: 0, z: 215, half: 4.2, y: 0 };
