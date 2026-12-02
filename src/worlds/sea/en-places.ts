/**
 * Pip in the sea (Season 2, step 3, part B: WORLD-27; plan §2) and the places of his command here: he stands on a stone
 * between where she comes in (SPAWN) and the arch of the square, out of the ways to the residents; his command "Find a
 * big shell!" sends her to one of three big shells of mother-of-pearl round the square, 15-25 m from him, off the ways,
 * none toward the ship of Pantsyr (./en-places.test.ts holds them to the rule and to the sea's ground).
 */
import * as THREE from 'three';
import { mat } from '../../core/style';
import type { EnPlace } from '../../game/worldtasks/en-go';
import type { ReadPlace } from '../../game/worldtasks/signpost';
import { shellGeometry } from './life';
import { SPAWN } from './layout';

/** Where Pip gives his commands here: his stone by the way in. */
export const EN_GIVEN = { x: 35.2, z: -3 } as const;
/** Pip on his stone, facing where she comes in. */
export const PIP_PLACE = { x: EN_GIVEN.x, z: EN_GIVEN.z, heading: Math.atan2(SPAWN.x - EN_GIVEN.x, SPAWN.z - EN_GIVEN.z) } as const;

/** The big shells: where each lies and how it is turned (no two look the same from the square). */
export const BIG_SHELLS: readonly { readonly x: number; readonly z: number; readonly rot: number; readonly colour: `#${string}` }[] = [
  { x: 16.2, z: -5, rot: 0.6, colour: '#f7b3cf' }, { x: 27.2, z: -18, rot: 2.4, colour: '#f4f2f8' }, { x: 26.2, z: 17, rot: 4.1, colour: '#f2cf6a' },
];
/** A big shell: its scale over the garden's little scallop, so it is over 2 m long - seen from the square. */
export const BIG_SHELL_SCALE = 6;

export const EN_PLACES: readonly EnPlace[] = BIG_SHELLS.map((p): EnPlace => ({ x: p.x, z: p.z, kind: 'shell', word: 'shell' }));

/**
 * The places of reading in the sea (LEARN-40, PLAY-42): the three big shells by their colours - pink, white, gold: names
 * alike to read (a signpost of level 5), each its own to find.
 */
export const READ_PLACES: readonly ReadPlace[] = [
  { id: 'pink_shell', x: BIG_SHELLS[0].x, z: BIG_SHELLS[0].z, kind: 'shell', near: { uk: 'біля рожевої мушлі', ru: 'у розовой ракушки' }, to: { uk: 'до рожевої мушлі', ru: 'к розовой ракушке' } },
  { id: 'white_shell', x: BIG_SHELLS[1].x, z: BIG_SHELLS[1].z, kind: 'shell', near: { uk: 'біля білої мушлі', ru: 'у белой ракушки' }, to: { uk: 'до білої мушлі', ru: 'к белой ракушке' } },
  { id: 'gold_shell', x: BIG_SHELLS[2].x, z: BIG_SHELLS[2].z, kind: 'shell', near: { uk: 'біля золотої мушлі', ru: 'у золотой ракушки' }, to: { uk: 'до золотої мушлі', ru: 'к золотой ракушке' } },
];

/** The big shells on the ground `groundY`: one geometry, a mesh each in its colour of mother-of-pearl (the style's glow). */
export function buildBigShells(groundY: (x: number, z: number) => number): THREE.Mesh[] {
  const geo = shellGeometry('fan').scale(BIG_SHELL_SCALE, BIG_SHELL_SCALE, BIG_SHELL_SCALE);
  geo.computeBoundingSphere();
  return BIG_SHELLS.map((p, i) => {
    const mesh = new THREE.Mesh(geo, mat.glow(p.colour, 0.12, { flatShading: true }));
    mesh.name = `big-shell-${i}`;
    mesh.position.set(p.x, groundY(p.x, p.z), p.z); mesh.rotation.y = p.rot;
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  });
}
