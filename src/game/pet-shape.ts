import * as THREE from 'three';
import type { Rig } from '../core/assets';

/**
 * The pets that are figures of our own (PetSpecies.shape, ./pets.ts): no model file - shapes merged with a colour a
 * vertex (docs/worlds/style.md), a unit tall then scaled to the species' height, standing on y 0 facing +z. Their rig
 * has no clips: an Actor plays none (./actor.ts), the follower glides. The same figure in a world, in the hub and on
 * «Моя галявина» (src/worlds/glade/pets-here.ts). Under 800 triangles each (docs/worlds/world-6.md «Модели»).
 */
type Part = [THREE.BufferGeometry, string];
// a small part is a plain icosahedron (20 triangles), a large one once divided (80)
const ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, r < 0.1 ? 0 : 1).scale(sx, sy, sz).translate(x, y, z);
const eyes = (y: number, z: number, gap: number, r: number): Part[] => [-1, 1].flatMap((s) => [[ball(r, s * gap, y, z), '#ffffff'], [ball(r * 0.55, s * gap, y, z + r * 0.6), '#2b2233']] as Part[]);

export const SHAPES: Readonly<Record<string, () => Part[]>> = {
  // the little ground squirrel of the steppe (world 6): sitting up, sandy, a pale belly, round ears, a short tail
  khovrashok: () => [
    [ball(0.3, 0, 0.34, 0, 0.95, 1.15, 0.9), '#c9a26a'], [ball(0.2, 0, 0.32, 0.14, 1, 1.2, 0.6), '#f2e2c2'],
    [ball(0.2, 0, 0.78, 0.04, 1, 0.95, 1), '#c9a26a'], [ball(0.07, 0, 0.74, 0.22, 1.1, 0.8, 0.9), '#f2e2c2'], [ball(0.03, 0, 0.77, 0.29), '#5a3a2a'],
    [ball(0.06, -0.14, 0.94, 0, 1, 1, 0.5), '#b08a58'], [ball(0.06, 0.14, 0.94, 0, 1, 1, 0.5), '#b08a58'],
    [ball(0.06, -0.1, 0.48, 0.24, 0.8, 1.2, 0.8), '#b08a58'], [ball(0.06, 0.1, 0.48, 0.24, 0.8, 1.2, 0.8), '#b08a58'],
    [ball(0.08, 0, 0.12, -0.3, 0.8, 0.7, 1.6), '#a9824f'],
    ...eyes(0.84, 0.18, 0.08, 0.04),
  ],
  // the babies saved in the reserve (src/game/rescued.ts), living on «Моя галявина»: each sitting, its land's colours
  leveret: () => [
    [ball(0.3, 0, 0.3, 0, 1, 0.95, 1.2), '#c7b199'], [ball(0.2, 0, 0.58, 0.22), '#c7b199'], [ball(0.08, 0, 0.53, 0.38, 1, 0.8, 0.7), '#f3ebe0'],
    [ball(0.06, -0.07, 0.86, 0.16, 0.7, 2.6, 0.5), '#b39a80'], [ball(0.06, 0.07, 0.86, 0.16, 0.7, 2.6, 0.5), '#b39a80'], [ball(0.09, 0, 0.3, -0.35), '#ffffff'],
    ...eyes(0.62, 0.38, 0.08, 0.035),
  ],
  marmot: () => [
    [ball(0.3, 0, 0.32, 0, 1.05, 1.05, 1), '#b88a55'], [ball(0.19, 0, 0.6, 0.12), '#b88a55'], [ball(0.08, 0, 0.55, 0.28, 1.1, 0.8, 0.8), '#e8cfa5'],
    [ball(0.05, -0.13, 0.74, 0.08), '#8f6a40'], [ball(0.05, 0.13, 0.74, 0.08), '#8f6a40'], [ball(0.07, 0, 0.12, -0.32, 0.8, 0.6, 1.3), '#7a5a35'],
    ...eyes(0.66, 0.27, 0.08, 0.035),
  ],
  gull: () => [
    [ball(0.28, 0, 0.3, 0, 1, 0.95, 1.2), '#f2f2ee'], [ball(0.17, 0, 0.6, 0.16), '#f2f2ee'], [ball(0.05, 0, 0.58, 0.34, 0.8, 0.6, 1.6), '#f2b441'],
    [ball(0.12, -0.27, 0.34, -0.05, 0.4, 0.8, 1.4), '#a9b3bd'], [ball(0.12, 0.27, 0.34, -0.05, 0.4, 0.8, 1.4), '#a9b3bd'], [ball(0.07, 0, 0.32, -0.36, 1, 0.5, 1.3), '#8a949e'],
    ...eyes(0.64, 0.3, 0.08, 0.03),
  ],
  fennec: () => [
    [ball(0.27, 0, 0.3, 0, 0.95, 1.05, 1.15), '#eccb92'], [ball(0.18, 0, 0.6, 0.14), '#eccb92'], [ball(0.07, 0, 0.55, 0.32, 0.8, 0.7, 1.3), '#fbeedd'], [ball(0.03, 0, 0.56, 0.41), '#3a2a22'],
    [ball(0.09, -0.15, 0.84, 0.1, 0.8, 2, 0.35), '#e2b878'], [ball(0.09, 0.15, 0.84, 0.1, 0.8, 2, 0.35), '#e2b878'], [ball(0.1, 0, 0.18, -0.36, 0.9, 0.8, 1.6), '#e2b878'],
    ...eyes(0.64, 0.28, 0.08, 0.035),
  ],
  seal: () => [
    [ball(0.3, 0, 0.24, 0, 1, 0.8, 1.45), '#f4f6fa'], [ball(0.2, 0, 0.46, 0.3), '#f4f6fa'], [ball(0.05, 0, 0.42, 0.48), '#3a3540'],
    [ball(0.1, -0.24, 0.1, 0.12, 1.2, 0.35, 0.7), '#dfe4ec'], [ball(0.1, 0.24, 0.1, 0.12, 1.2, 0.35, 0.7), '#dfe4ec'], [ball(0.1, 0, 0.12, -0.45, 1.5, 0.35, 0.8), '#dfe4ec'],
    ...eyes(0.52, 0.44, 0.09, 0.045),
  ],
};

/** The figure of a species of SHAPES: its shapes merged, scaled to `height`; null - none. */
export function shapeGeometry(id: string, height: number): THREE.BufferGeometry | null {
  const make = SHAPES[id];
  if (!make) return null;
  const pos: number[] = [], col: number[] = [], c = new THREE.Color();
  for (const [geo, colour] of make()) {
    const p = (geo.index ? geo.toNonIndexed() : geo).getAttribute('position');
    c.set(colour);
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingBox();
  const bb = out.boundingBox!, s = height / (bb.max.y - Math.min(0, bb.min.y));
  out.scale(s, s, s);
  out.computeVertexNormals();
  return out;
}

/** The rig of a figure: its mesh in a model in a root, no clips; null - no such figure. */
export function shapeRig(id: string, height: number): Rig | null {
  const geo = shapeGeometry(id, height);
  if (!geo) return null;
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  mesh.castShadow = true;
  const root = new THREE.Group(), model = new THREE.Group();
  model.add(mesh); root.add(model);
  return { root, model, clips: new Map() };
}
