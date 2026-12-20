import * as THREE from 'three';
import { mat } from '../../../core/style';
import { lamp } from '../../../game/daytime';
import { HOUSE, LANDS, LAND_IDS, TREE_WICKET, YARD_R, type LandId } from '../layout';
import { Batch } from './batch';
import { bar, type Block } from './lands';

/**
 * The keeper's yard: his log house with a shingled roof (the fan of the feathers opens over it), the two pens, the
 * journal's stand, the trail camera's table, a low fence round the yard with a gate and a signpost to each land.
 */

/** The house as one geometry's batch: log walls, a gable roof, a chimney, the door and the window frames. */
export function house(): Batch {
  const b = new Batch(), { w, h, d } = HOUSE, half = w / 2, deep = d / 2;
  b.add(new THREE.BoxGeometry(w - 0.2, h, d - 0.2), '#a9764a', 0, h / 2, 0);
  const rows = 9;
  for (let i = 0; i < rows; i++) {
    const y = 0.18 + (i * (h - 0.2)) / rows, c = i % 2 ? '#b98a5a' : '#a47044';
    for (const s of [-1, 1]) {
      b.add(bar([-half - 0.12, 0, 0], [half + 0.12, 0, 0], 0.18, 0.18, 7), c, 0, y, s * (deep - 0.08));
      b.add(bar([0, 0, -deep - 0.12], [0, 0, deep + 0.12], 0.18, 0.18, 7), c, s * (half - 0.08), y + 0.09, 0);
    }
  }
  // the gables and the roof: two slopes of shingle rows
  const rise = 1.75, eave = deep + 0.55;
  const gable = new THREE.Shape([new THREE.Vector2(-deep, 0), new THREE.Vector2(deep, 0), new THREE.Vector2(0, rise - 0.12)]);
  for (const s of [-1, 1]) b.add(new THREE.ExtrudeGeometry(gable, { depth: 0.12, bevelEnabled: false }).rotateY(Math.PI / 2), '#c99a68', s * (half - 0.06) - 0.06, h, 0);
  const slope = Math.atan2(rise, deep), long = Math.hypot(eave, (eave * rise) / deep), N = 7;
  for (const s of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const k = (i + 0.5) / N;     // from the ridge down to the eave
      const z = s * k * eave, y = h + rise - ((k * eave) / deep) * rise;
      b.add(new THREE.BoxGeometry(w + 0.8, 0.1, long / N + 0.1).rotateX(s * (slope + 0.05)), i % 2 ? '#8a4f3c' : '#9c5c44', 0, y + 0.08, z);
    }
  }
  b.add(bar([-half - 0.45, 0, 0], [half + 0.45, 0, 0], 0.11, 0.11, 6), '#6f3f30', 0, h + rise + 0.1, 0);
  b.add(new THREE.BoxGeometry(0.55, 1.5, 0.55), '#a8a29a', half - 1.1, h + 1.35, -0.7);
  b.add(new THREE.BoxGeometry(0.7, 0.16, 0.7), '#8d877f', half - 1.1, h + 2.14, -0.7);
  // the door to the south, its step, the porch's little roof on two posts, the windows' frames
  b.add(new THREE.BoxGeometry(1.15, 2.05, 0.14), '#6f4a30', 0, 1.02, deep + 0.06);
  b.add(new THREE.BoxGeometry(1.35, 0.12, 0.18), '#8a6440', 0, 2.12, deep + 0.08);
  b.add(new THREE.SphereGeometry(0.06, 6, 5), '#ffd166', 0.38, 1.05, deep + 0.16);
  b.add(new THREE.BoxGeometry(1.8, 0.14, 0.7), '#b0a898', 0, 0.07, deep + 0.4);
  b.add(new THREE.BoxGeometry(2.3, 0.1, 1.1).rotateX(0.28), '#9c5c44', 0, 2.55, deep + 0.55);
  for (const s of [-1, 1]) {
    b.add(bar([0, 0, 0], [0, 2.42, 0], 0.08, 0.07), '#8a6440', s * 1.02, 0, deep + 0.95);
    for (const [dx, dy, ww, hh] of [[0, 0.5, 1.15, 0.12], [0, -0.5, 1.15, 0.16], [-0.52, 0, 0.12, 1], [0.52, 0, 0.12, 1], [0, 0, 0.06, 0.9]] as const)
      b.add(new THREE.BoxGeometry(ww, hh, 0.12), '#fff0dc', s * 2 + dx, 1.6 + dy, deep + 0.09);
    b.add(new THREE.BoxGeometry(1.1, 0.18, 0.28), '#8a5a3a', s * 2, 0.94, deep + 0.18);
    for (let i = 0; i < 5; i++) b.add(new THREE.SphereGeometry(0.09, 6, 5), i % 2 ? '#ff9ccf' : '#ffd166', s * 2 - 0.4 + i * 0.2, 1.08, deep + 0.22);
  }
  return b;
}

/** The windows' and the porch lantern's light: its own glow, lit in the evening as every lamp (../../../game/daytime.ts). */
export function houseLights(): THREE.Mesh {
  const b = new Batch(), deep = HOUSE.d / 2;
  for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.95, 0.9, 0.06), '#ffffff', s * 2, 1.6, deep + 0.04);
  b.add(new THREE.CylinderGeometry(0.11, 0.08, 0.24, 6), '#ffffff', 0.85, 1.95, deep + 0.22);
  const glow = lamp(mat.own('glow', '#ffdf9a', 0.25), 1);
  const m = new THREE.Mesh(b.geometry(), glow);
  m.name = 'reserve-house-lights';
  m.position.set(HOUSE.x, 0, HOUSE.z);
  return m;
}

/** A signpost: a post with a board that bears the sign of its land in simple shapes (no letters). */
function sign(b: Batch, x: number, z: number, land: Exclude<LandId, 'yard'>): void {
  const face = Math.atan2(-x, -z);     // the board looks at the yard's middle
  const put = (g: THREE.BufferGeometry, colour: string, dx: number, dy: number, dz = 0.07) =>
    b.add(g.translate(dx, dy, dz), colour, x, 1.25, z, face);
  b.add(bar([0, 0, 0], [0, 1.2, 0], 0.08, 0.07), '#8a6440', x, 0, z);
  put(new THREE.BoxGeometry(0.85, 0.65, 0.08), '#f4e6c4', 0, 0, 0);
  if (land === 'forest') { put(new THREE.ConeGeometry(0.2, 0.42, 3).scale(1, 1, 0.2), '#3f7a4a', 0, 0.04); put(new THREE.BoxGeometry(0.07, 0.12, 0.03), '#7a5534', 0, -0.22); }
  if (land === 'steppe') for (const [dx, a] of [[-0.16, 0.35], [0, 0], [0.16, -0.35]] as const) put(new THREE.ConeGeometry(0.06, 0.4, 3).scale(1, 1, 0.3).rotateZ(a), '#b39a3a', dx, -0.02);
  if (land === 'shore') for (const dy of [0.12, -0.1]) for (const dx of [-0.2, 0, 0.2]) put(new THREE.TorusGeometry(0.1, 0.035, 3, 8, Math.PI), '#3f8fbf', dx, dy - 0.04);
  if (land === 'desert') { put(new THREE.CircleGeometry(0.15, 10), '#f29b38', 0, 0.02); for (let i = 0; i < 8; i++) put(new THREE.BoxGeometry(0.04, 0.1, 0.02).translate(0, 0.23, 0).rotateZ((i / 8) * Math.PI * 2), '#f29b38', 0, 0.02); }
  if (land === 'polar') for (let i = 0; i < 3; i++) put(new THREE.BoxGeometry(0.05, 0.46, 0.02).rotateZ((i / 3) * Math.PI), '#4f9ac8', 0, 0);
}

export function yard(b: Batch, block: Block): void {
  // two pens west and east of the house: rails and posts, straw, a trough and a little roof in a corner
  for (const sx of [-1, 1]) {
    const cx = sx * 7, cz = -2;
    for (const y of [0.42, 0.78]) {
      for (const dz of [-2, 2]) b.add(bar([-2, y, 0], [2, y, 0], 0.05), '#b98a5a', cx, 0, cz + dz);
      b.add(bar([0, y, -2], [0, y, 2], 0.05), '#b98a5a', cx + sx * 2, 0, cz);
    }
    for (const dx of [-2, 0, 2]) for (const dz of [-2, 2]) { b.add(bar([0, 0, 0], [0, 0.95, 0], 0.08, 0.07), '#8a6440', cx + dx, 0, cz + dz); }
    for (const dx of [-2, 2]) for (const dz of [-2, 2]) block(cx + dx, cz + dz, 0.15);
    b.add(new THREE.CylinderGeometry(1.5, 1.6, 0.05, 11), '#e6cf7a', cx, 0.025, cz);
    b.add(new THREE.BoxGeometry(1.1, 0.24, 0.4), '#8a6440', cx, 0.16, cz + 1.4);
    b.add(new THREE.BoxGeometry(0.96, 0.06, 0.28), '#c9a44a', cx, 0.29, cz + 1.4);
    for (const dx of [0.5, 1.8]) b.add(bar([0, 0, 0], [0, dx < 1 ? 1.15 : 0.95, 0], 0.06), '#8a6440', cx + sx * dx, 0, cz - 1.7);
    b.add(new THREE.BoxGeometry(1.7, 0.09, 1.3).rotateZ(-sx * 0.15), '#9c5c44', cx + sx * 1.15, 1.1, cz - 1.45);
  }
  // the journal's stand by the door: a slant board on a post, the open book on it
  const jx = HOUSE.x + 2.2, jz = HOUSE.z + HOUSE.d / 2 + 1.3;
  b.add(bar([0, 0, 0], [0, 0.85, 0], 0.07), '#8a6440', jx, 0, jz);
  b.add(new THREE.BoxGeometry(0.72, 0.07, 0.5).rotateX(0.5), '#8a6440', jx, 0.92, jz);
  for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.3, 0.04, 0.38).rotateZ(s * 0.09).rotateX(0.5), '#fdf6e0', jx + s * 0.155, 0.97, jz + 0.02);
  block(jx, jz, 0.3);
  // the table of the trail camera: a top on four legs, a spare strap and a box of films
  for (const [dx, dz] of [[-0.6, -0.32], [0.6, -0.32], [-0.6, 0.32], [0.6, 0.32]] as const) b.add(bar([0, 0, 0], [0, 0.74, 0], 0.06), '#8a6440', -5 + dx, 0, 5 + dz);
  b.add(new THREE.BoxGeometry(1.5, 0.1, 0.85), '#b98a5a', -5, 0.77, 5);
  b.add(new THREE.BoxGeometry(0.34, 0.22, 0.26), '#4c6b3c', -5.4, 0.93, 5.05, 0.3);
  b.add(new THREE.TorusGeometry(0.14, 0.02, 4, 10).rotateX(Math.PI / 2), '#3a3028', -4.6, 0.84, 4.9);
  block(-5, 5, 0.8);
  // the fence round the yard: low posts and a rail, open where each path goes out, a signpost beside each gate
  const gates = LAND_IDS.filter((id): id is Exclude<LandId, 'yard'> => id !== 'yard').map((id) => ({ id, a: Math.atan2(LANDS[id].z, LANDS[id].x) }));
  const home = Math.PI / 2;     // the wicket «Додому», south
  const tree = Math.atan2(TREE_WICKET.z, TREE_WICKET.x);     // the wicket «До Дерева», west of it
  const open = (a: number) => [...gates.map((g) => g.a), home, tree].some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.2);
  const N = 60, R = YARD_R + 0.6;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, a2 = ((i + 1) / N) * Math.PI * 2;
    if (open(a)) continue;
    b.add(bar([0, 0, 0], [0, 0.45, 0], 0.07, 0.06), '#a07a50', Math.cos(a) * R, 0, Math.sin(a) * R);
    if (!open(a2)) b.add(bar([Math.cos(a) * R, 0.34, Math.sin(a) * R], [Math.cos(a2) * R, 0.34, Math.sin(a2) * R], 0.035), '#b98a5a', 0, 0, 0);
  }
  for (const g of gates) {
    const a = g.a + 0.24, x = Math.cos(a) * R, z = Math.sin(a) * R;
    sign(b, x, z, g.id);
    block(x, z, 0.2);
  }
}
