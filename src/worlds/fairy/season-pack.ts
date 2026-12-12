/**
 * The things of the spring and the autumn of the kingdom (WORLD-31 part b; the winter's are ./winter-pack.ts): one pack a
 * season, one draw call, no shadow (src/game/season-things.ts). They stand where the winter's drifts and sled stand -
 * places kept clear of the paths, the tasks and the finds.
 * - the spring: a basket of painted eggs on the spawn meadow (where the sled is in the winter), bunches of pussy willow
 *   in the places of the drifts (`SPOTS`);
 * - the autumn: three pumpkins and a sheaf of wheat in the basket's place, heaps of fallen leaves in the drifts' places;
 * - the summer (the customer 2026-12-12 «можно менять лето»): sunflowers and a basket of bilberries in the basket's
 *   place, bilberry bushes and wild strawberries in flower (white, no berry: Pip's flowers are the only red of the
 *   meadow) in the drifts' places.
 */
import * as THREE from 'three';
import { buildSeasonPack, placeAt as m4, seasonPart as part } from '../../game/season-things';
import { DRIFTS, SLED } from './winter-pack';
import { reserved } from './scenery';
import { daisyParts } from './summer-flowers';

/**
 * The places of the willow and of the heaps of leaves: those of the winter's drifts clear of the tasks, the finds and the
 * path by their whole reach (a drift is flat snow and may lie by a task's place; a bush of twigs may not).
 */
export const SPOTS = DRIFTS.filter(([x, z, r]) => !reserved(x, z, r));

/** The colours of the painted eggs (pysanky), round the basket. */
export const EGGS = ['#e2364b', '#f6b81c', '#3f8fdd', '#5fbf58', '#a65ad6', '#ff7aa8'] as const;
const WICKER = '#c98d4a', WICKER_DARK = '#9b6532', TWIG = '#7a4a2e', CATKIN = '#eef0f2', JAR = '#bfe3ea';
const PUMPKIN = '#f08a24', PUMPKIN_DARK = '#d86a18', STEM = '#6b8a2e', STRAW = '#e7c45a', STRAW_DARK = '#c9a03a', BAND = '#b2452f';
/** The heaps of leaves: the colours of the autumn's leaves (src/game/snow.ts LEAVES: yellow, orange, red). */
const HEAP = ['#e4a52a', '#e06a1e', '#b8361e'] as const, HEAP_CORE = '#9a4a1c';
/** A fallen leaf: a flat pointed diamond, 18 cm long, lying flat. */
const leafGeo = () => new THREE.OctahedronGeometry(0.09, 0).scale(0.7, 0.16, 1.3);


type Y = (x: number, z: number) => number;

const SUN_PETAL = '#f7c21a', SUN_PETAL_DARK = '#e9a514', SUN_DISK = '#6a4220', SUN_STEM = '#5a9a36', SUN_LEAF = '#4f8f32';
/** The bilberries (blue-black with a bloom) and their bushes; the wild strawberry's leaves and white flowers. */
export const BILBERRY = '#3a3f8a';
const BILBERRY_LEAF = '#4c9a3e', BILBERRY_LEAF_DARK = '#3b7f33', STRAW_LEAF = '#5aa646', BLOSSOM = '#e8e6dc', BLOSSOM_HEART = '#f2c22a';
/**
 * The clumps of daisies and clover of the summer (x, z): one by the path in her first view from the spawn, the others where
 * the purple plant's blots were by the spawn meadow and the mushroom king's; those on a task, a find or the path are not
 * laid (`reserved`, the test holds them clear).
 */
export const CLOVER_AT: readonly (readonly [number, number])[] = [[-2.3, 8.4], [-6.4, 12.8], [-2.6, -40.2], [0.2, -6.5]];
const CLOVER = CLOVER_AT.filter(([x, z]) => !reserved(x, z, 0.9));
const CLOVER_LEAF = '#4f9f3e', CLOVER_LEAF_DARK = '#3f8a37', CLOVER_HEAD = '#e9d6e2';
/** m: how tall the sunflowers stand by the basket (lower than her eyes over the spawn meadow: no wall before the camera). */
export const SUNFLOWER_H = [1.25, 1.1, 0.95] as const;

/** A sunflower `h` tall at x, z: a stem, two broad leaves, a brown disk ringed by twelve yellow petals, its face to `facing`. */
function sunflowerParts(out: THREE.BufferGeometry[], x: number, y: number, z: number, h: number, facing: number) {
  out.push(part(new THREE.CylinderGeometry(0.022, 0.032, h, 6), SUN_STEM, m4(x, y + h / 2, z)));
  for (const [s, t] of [[-1, 0.4], [1, 0.62]] as const) {
    out.push(part(new THREE.SphereGeometry(0.1, 6, 4).scale(1, 0.18, 1.6), SUN_LEAF, m4(x + Math.cos(facing + s) * 0.12, y + h * t, z - Math.sin(facing + s) * 0.12, facing + s + Math.PI / 2, 1, 1, 1, 0.3)));
  }
  // the head: its face to `facing`, tipped a little up to the sun (and to the camera over her)
  const head = new THREE.Group();
  head.position.set(x, y + h, z);
  head.rotation.set(0, facing, 0);
  head.updateMatrixWorld();
  const face = new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.35);
  const at = (local: THREE.Matrix4) => new THREE.Matrix4().multiplyMatrices(head.matrixWorld, face).multiply(local);
  out.push(part(new THREE.CylinderGeometry(0.14, 0.15, 0.06, 12), SUN_DISK, at(new THREE.Matrix4())));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, r = 0.2;
    const local = new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0)), new THREE.Vector3(1, 1, 1));
    out.push(part(new THREE.OctahedronGeometry(0.075, 0).scale(1, 0.15, 0.4), i % 2 ? SUN_PETAL : SUN_PETAL_DARK, at(local)));
  }
}

function summerParts(groundY: Y): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  {
    const { x, z, facing } = SLED, y = groundY(x, z);
    // the basket of the spring's place, full of bilberries
    out.push(part(new THREE.CylinderGeometry(0.34, 0.26, 0.24, 14, 1, true), WICKER, m4(x, y + 0.12, z, facing)));
    out.push(part(new THREE.CircleGeometry(0.33, 14).rotateX(-Math.PI / 2), BILBERRY, m4(x, y + 0.2, z, facing)));
    out.push(part(new THREE.TorusGeometry(0.33, 0.025, 4, 12, Math.PI), WICKER_DARK, m4(x, y + 0.22, z, facing)));
    out.push(part(new THREE.TorusGeometry(0.34, 0.03, 4, 14), WICKER_DARK, m4(x, y + 0.24, z, 0, 1, 1, 1, Math.PI / 2)));
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39996, r = 0.27 * Math.sqrt((i + 0.5) / 16);
      out.push(part(new THREE.OctahedronGeometry(0.045, 0), BILBERRY, m4(x + Math.cos(a) * r, y + 0.23 + (1 - r / 0.27) * 0.04, z + Math.sin(a) * r)));
    }
    // three sunflowers in a row by its side (the rock of the meadow stands behind it), their faces to the meadow
    const back = Math.atan2(x, z), fx = Math.sin(back), fz = Math.cos(back), sx = Math.cos(back), sz = -Math.sin(back);
    SUNFLOWER_H.forEach((h, i) => {
      const side = -(0.85 + i * 0.38), off = i % 2 ? 0.22 : -0.08, px = x + sx * side + fx * off, pz = z + sz * side + fz * off;
      sunflowerParts(out, px, groundY(px, pz), pz, h, back + Math.PI + (i - 1) * 0.25);
    });
  }
  // the drifts' places: bilberry bushes and wild strawberries in flower, by turns
  SPOTS.forEach(([x, z, r], k) => {
    const y = groundY(x, z), R = r * 0.45;
    if (k % 2 === 0) {
      // a bilberry bush: low mounds of small leaves, the berries dotted over them
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + k, d = i === 0 ? 0 : R * 0.6;
        out.push(part(new THREE.IcosahedronGeometry(0.28, 0), i % 2 ? BILBERRY_LEAF_DARK : BILBERRY_LEAF, m4(x + Math.cos(a) * d, y + 0.14, z + Math.sin(a) * d, a, 1.2, 0.7, 1.1)));
      }
      for (let i = 0; i < 22; i++) {
        const a = i * 2.39996 + k, t = Math.sqrt((i + 0.5) / 22), d = t * R * 1.05;
        out.push(part(new THREE.OctahedronGeometry(0.035, 0), BILBERRY, m4(x + Math.cos(a) * d, y + 0.08 + 0.26 * Math.sqrt(Math.max(0, 1 - t * t * 0.8)), z + Math.sin(a) * d)));
      }
    } else {
      // wild strawberries: three-leaved tufts low on the ground, small white flowers with a yellow heart over them
      for (let i = 0; i < 6; i++) {
        const a = i * 2.39996 + k, d = Math.sqrt((i + 0.5) / 6) * R * 1.1, lx = x + Math.cos(a) * d, lz = z + Math.sin(a) * d, ly = groundY(lx, lz);
        for (let j = 0; j < 3; j++) {
          const b = a + (j / 3) * Math.PI * 2;
          out.push(part(new THREE.OctahedronGeometry(0.07, 0).scale(0.7, 0.18, 1), STRAW_LEAF, m4(lx + Math.cos(b) * 0.06, ly + 0.07, lz + Math.sin(b) * 0.06, -b + Math.PI / 2, 1, 1, 1, 0.25)));
        }
      }
      for (let i = 0; i < 4; i++) {
        const a = i * 2.1 + k * 0.7, d = R * (0.2 + (i % 3) * 0.3), fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d, fy = groundY(fx, fz) + 0.14;
        for (let j = 0; j < 5; j++) {
          const b = (j / 5) * Math.PI * 2;
          out.push(part(new THREE.OctahedronGeometry(0.022, 0).scale(1, 0.25, 1), BLOSSOM, m4(fx + Math.cos(b) * 0.022, fy, fz + Math.sin(b) * 0.022)));
        }
        out.push(part(new THREE.OctahedronGeometry(0.012, 0), BLOSSOM_HEART, m4(fx, fy + 0.006, fz)));
      }
    }
  });
  // clumps of daisies on a carpet of clover where the purple plant of the meadow stood (hidden since the summer has its
  // pack; the lead 2026-12-12: «кустики ромашек и клевера на 3–4 места клякс», one by the path in her first view)
  for (const [x, z] of CLOVER) {
    const y = groundY(x, z);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.39996, d = 0.5 * Math.sqrt((i + 0.5) / 5), lx = x + Math.cos(a) * d, lz = z + Math.sin(a) * d, ly = groundY(lx, lz);
      for (let j = 0; j < 3; j++) {
        const b = a * 1.7 + (j / 3) * Math.PI * 2;
        out.push(part(new THREE.OctahedronGeometry(0.045, 0).scale(1, 0.2, 1), j % 2 ? CLOVER_LEAF : CLOVER_LEAF_DARK, m4(lx + Math.cos(b) * 0.04, ly + 0.06, lz + Math.sin(b) * 0.04, b)));
      }
      if (i % 3 === 1) out.push(part(new THREE.OctahedronGeometry(0.04, 0).scale(1, 1.2, 1), CLOVER_HEAD, m4(lx, ly + 0.13, lz)));
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 2.39996 + x, d = i === 0 ? 0 : 0.3, h = 0.42 + (i % 3) * 0.07;
      daisyParts(out, x + Math.cos(a) * d, y, z + Math.sin(a) * d, h, a, 8);
    }
  }
  return out;
}

function springParts(groundY: Y): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  // the basket: a low wicker bowl, a handle over it, six eggs on top
  {
    const { x, z, facing } = SLED, y = groundY(x, z);
    out.push(part(new THREE.CylinderGeometry(0.34, 0.26, 0.24, 14, 1, true), WICKER, m4(x, y + 0.12, z, facing)));
    out.push(part(new THREE.CircleGeometry(0.33, 14).rotateX(-Math.PI / 2), WICKER_DARK, m4(x, y + 0.19, z, facing)));
    out.push(part(new THREE.TorusGeometry(0.33, 0.025, 5, 16, Math.PI), WICKER_DARK, m4(x, y + 0.22, z, facing)));
    out.push(part(new THREE.TorusGeometry(0.34, 0.03, 5, 18), WICKER_DARK, m4(x, y + 0.24, z, 0, 1, 1, 1, Math.PI / 2)));
    EGGS.forEach((c, i) => {
      const a = (i / EGGS.length) * Math.PI * 2 + facing, r = i === EGGS.length - 1 ? 0 : 0.17;
      out.push(part(new THREE.SphereGeometry(0.075, 8, 6), c, m4(x + Math.cos(a) * r, y + 0.26, z + Math.sin(a) * r, a, 1, 1.3, 1, 0.5)));
    });
  }
  // the pussy willow: in the first two drifts' places a jar of twigs, in the others a low bush of twigs; white catkins along each twig
  SPOTS.forEach(([x, z, r], k) => {
    const y = groundY(x, z), jar = k < 2, n = jar ? 5 : 7;
    if (jar) out.push(part(new THREE.CylinderGeometry(0.16, 0.13, 0.32, 10), JAR, m4(x, y + 0.16, z)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + x, lean = 0.18 + (i % 3) * 0.08, h = (jar ? 0.9 : 1.1) + (i % 2) * 0.25;
      const bx = x + (jar ? 0 : Math.cos(a) * r * 0.25), bz = z + (jar ? 0 : Math.sin(a) * r * 0.25), by = y + (jar ? 0.2 : 0);
      const dx = Math.cos(a) * Math.sin(lean), dz = Math.sin(a) * Math.sin(lean), up = Math.cos(lean);
      const twig = new THREE.CylinderGeometry(0.012, 0.02, h, 4).translate(0, h / 2, 0);
      out.push(part(twig, TWIG, new THREE.Matrix4().compose(new THREE.Vector3(bx, by, bz), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, up, dz)), new THREE.Vector3(1, 1, 1))));
      for (let j = 1; j <= 4; j++) {
        const t = (j / 5) * h;
        out.push(part(new THREE.SphereGeometry(0.035, 4, 3), CATKIN, m4(bx + dx * t, by + up * t, bz + dz * t, 0, 1, 1.5, 1)));
      }
    }
  });
  return out;
}

function autumnParts(groundY: Y): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  // three pumpkins where the basket of the spring stands, a sheaf of wheat behind them
  {
    const { x, z, facing } = SLED;
    const at = (ox: number, oz: number) => [x + Math.cos(facing) * ox + Math.sin(facing) * oz, z - Math.sin(facing) * ox + Math.cos(facing) * oz] as const;
    // a pumpkin: a squashed ball ribbed by a squashed ring of eight smaller balls round its middle, a green stem
    ([[0, 0, 0.3], [0.5, 0.15, 0.22], [-0.2, 0.45, 0.18]] as const).forEach(([ox, oz, r], i) => {
      const [px, pz] = at(ox, oz), y = groundY(px, pz) + r * 0.6, tone = i === 1 ? PUMPKIN_DARK : PUMPKIN;
      out.push(part(new THREE.SphereGeometry(r, 12, 8), tone, m4(px, y, pz, i, 1, 0.68, 1)));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + i;
        out.push(part(new THREE.SphereGeometry(r * 0.42, 6, 5), k % 2 ? tone : PUMPKIN_DARK, m4(px + Math.cos(a) * r * 0.66, y, pz + Math.sin(a) * r * 0.66, -a, 0.75, 1.45, 1)));
      }
      out.push(part(new THREE.CylinderGeometry(0.028, 0.04, r * 0.5, 5), STEM, m4(px, y + r * 0.72, pz, 0, 1, 1, 1, 0.25)));
    });
    // the sheaf: the stalks narrowed to a red band at the waist, the ears flared over it under a rounded top
    const [sx, sz] = at(-0.15, -0.75), y = groundY(sx, sz);
    out.push(part(new THREE.CylinderGeometry(0.13, 0.22, 0.5, 10), STRAW, m4(sx, y + 0.25, sz)));
    out.push(part(new THREE.CylinderGeometry(0.145, 0.145, 0.07, 10), BAND, m4(sx, y + 0.52, sz)));
    out.push(part(new THREE.CylinderGeometry(0.3, 0.13, 0.36, 10), STRAW_DARK, m4(sx, y + 0.72, sz)));
    out.push(part(new THREE.SphereGeometry(0.3, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), STRAW_DARK, m4(sx, y + 0.9, sz, 0, 1, 0.45, 1)));
  }
  // heaps of fallen leaves in the drifts' places: a low dark core under a mound of flat leaves of the three colours,
  // turned every way, and a few blown off round it - a heap reads as leaves by its ragged edge, not as a stone
  SPOTS.forEach(([x, z, r], k) => {
    const y = groundY(x, z), R = r * 0.5, H = 0.4;
    out.push(part(new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), HEAP_CORE, m4(x, y - 0.05, z, 0, R * 0.85, H * 0.8, R * 0.8)));
    for (let i = 0; i < 46; i++) {
      const a = i * 2.39996 + k, t = Math.sqrt(((i * 37) % 46) / 46), d = t * R;
      const lx = x + Math.cos(a) * d, lz = z + Math.sin(a) * d * 0.85, ly = y - 0.04 + H * Math.sqrt(Math.max(0, 1 - t * t));
      out.push(part(leafGeo(), HEAP[(i + k) % 3], m4(lx, ly, lz, a * 1.7, 1, 1, 1, 0.5 - ((i * 13) % 10) / 10)));
    }
    for (let i = 0; i < 12; i++) {
      const a = i * 0.97 + k * 2, d = R * (1.05 + ((i * 7) % 10) / 12), lx = x + Math.cos(a) * d, lz = z + Math.sin(a) * d;
      out.push(part(leafGeo(), HEAP[(i + k + 1) % 3], m4(lx, groundY(lx, lz) + 0.02, lz, a * 2.3)));
    }
  });
  return out;
}

/** The pack of the spring, the summer or the autumn of the kingdom, or null in the winter (its own pack: ./winter-pack.ts). */
export function buildSeasonThings(scene: THREE.Scene, season: string, groundY: Y): THREE.Mesh | null {
  if (season === 'summer') return buildSeasonPack(scene, summerParts(groundY), 'summer-pack');
  if (season === 'spring') return buildSeasonPack(scene, springParts(groundY), 'spring-pack');
  if (season === 'autumn') return buildSeasonPack(scene, autumnParts(groundY), 'autumn-pack');
  return null;
}
