/**
 * The building drawn (PLAY-64): one `InstancedMesh` a shape for the whole plot (./pieces.ts) - the colour of a kind is its
 * copy's tint - one for each glowing part, one for the roofs, six for what grows in the beds. 11 shapes (the bench and
 * the guest's house of the rewards among them, PLAY-65) + 2 glows + the roof + 6 plants = 20 meshes; the walls, windows,
 * doors, the lantern and the roof cast shadows (the floor, the path, the bed, the fence, the bench and the guest's house do
 * not), so a plot costs at most 19 draw calls with shadows on, 26 with beds of every plant at every step (the lead's word
 * of 2026-12-06, raised from 24 for the two rewards: the glade's frame on q0 has 50 calls of the S22's 80; docs/perf.md:
 * in a world the calls are what is short, not the triangles), whatever is built on it.
 *
 * The worlds' own shapes and the home's (./pieces.ts BATCH_SHAPES) and the worlds' own ripe plants (./plants.ts WORLD_PLANTS) are one
 * `BatchedMesh` (its own copy of the body's material: one material shared by batched and instanced meshes would switch
 * programs every frame): one draw call and one of its shadow for all fifteen, however many she puts - a plot costs at
 * most 21 draw calls with shadows on, 28 with beds of every plant. Their lanterns light in the lantern's glowing mesh
 * (their light is the lantern's, ./pieces.ts `lampGlow`).
 *
 * The group is the world's: the place (WORLD-29) makes it as it builds itself (`buildView`), so it leaves and comes back
 * with the world; the building mode (./mode.ts) only redraws it - it adds nothing to the scene.
 */
import * as THREE from 'three';
import { propMaterial } from '../../core/materials';
import { mat } from '../../core/style';
import { pieces, type Grid } from './grid';
import { BATCH_SHAPES, GATE_HINGE, SHAPES, gateLeafGeometry, shapeGeometry, shapeOf, tintOf, type BaseShape, type BatchShape, type Shape } from './pieces';
import { roofGeometry, roofsOf, tallOf } from './roof';
import { PLANT_SHAPES, WORLD_PLANTS, isWorldPlant, leafOf, plantGeometry, plantShape, type Plant, type PlantShape, type Stage, type WorldPlant } from './plants';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lamp } from '../daytime';

/** The shapes that cast a shadow. */
export const SHADOWED: readonly BaseShape[] = ['wall', 'window', 'door', 'lamp'];
/** The world shapes whose light is the lantern's. */
const LIT: readonly BatchShape[] = ['belllamp', 'candylamp'];

export interface BuildView {
  /** The plot's group: its middle at the plot's middle, turned with it (the world places it). */
  readonly group: THREE.Group;
  /** Draws the plot as it is now. */
  update(g: Grid): void;
  /** What grows in the beds, as the place keeps it (PLAY-68): a plant a bed cell, at its step. */
  plants(list: readonly { x: number; z: number; plant: Plant; stage: Stage }[]): void;
  /** The gates' leaves turned open by `angle` rad (`"x,z"` of the cell: 0 shut); the others shut. */
  swing(open: Readonly<Record<string, number>>): void;
  /** She is inside a house: its roof hidden, so that she is seen. */
  inside(v: boolean): void;
  /** The meshes, for the walkthrough's measure: the copies drawn of each. */
  counts(): Record<string, number>;
  dispose(): void;
}

export function createBuildView(size: { w: number; d: number; h: number }): BuildView {
  const group = new THREE.Group();
  group.name = 'build';
  const cap = size.w * size.d * size.h;
  const body = propMaterial(0, { roughness: 0.9, flatShading: true });
  const meshes = new Map<BaseShape, { body: THREE.InstancedMesh; glow?: THREE.InstancedMesh }>();
  // the glass of the windows and the lamps' light, one for all of them: a lamp - it shines up at night (../daytime.ts)
  const lit = lamp(mat.own('glow', 'goldGlow', 0.8));
  for (const s of SHAPES) {
    const geo = shapeGeometry(s);
    const m = new THREE.InstancedMesh(geo.body, body, cap);
    m.count = 0; m.castShadow = SHADOWED.includes(s); m.receiveShadow = true; m.frustumCulled = false; m.name = `build-${s}`;
    group.add(m);
    let glow: THREE.InstancedMesh | undefined;
    if (geo.glow) {
      glow = new THREE.InstancedMesh(geo.glow, lit, cap);
      glow.count = 0; glow.frustumCulled = false; glow.name = `build-${s}-glow`;
      group.add(glow);
    }
    meshes.set(s, { body: m, glow });
  }
  // what grows in the beds: one mesh a shape (the sprout and the bush tinted by the plant's leaves), no shadows
  const plantMeshes = new Map<PlantShape, THREE.InstancedMesh>();
  for (const s of PLANT_SHAPES) {
    const m = new THREE.InstancedMesh(plantGeometry(s), body, size.w * size.d);
    m.count = 0; m.frustumCulled = false; m.name = `build-plant-${s}`;
    group.add(m); plantMeshes.set(s, m);
  }
  // the worlds' own shapes and ripe plants: one batch, its geometries added once, its copies laid anew on every redraw
  const batchGeo = new Map<BatchShape | WorldPlant | 'gateleaf', THREE.BufferGeometry>([
    ...BATCH_SHAPES.map((s) => [s, shapeGeometry(s).body] as const), ...WORLD_PLANTS.map((p) => [p, plantGeometry(p)] as const), ['gateleaf', gateLeafGeometry()]]);
  const verts = [...batchGeo.values()].reduce((n, g) => n + g.getAttribute('position').count, 0);
  const batchBody = propMaterial(0, { roughness: 0.9, flatShading: true });
  const batch = new THREE.BatchedMesh(cap + size.w * size.d, verts, verts * 2, batchBody);
  batch.castShadow = true; batch.receiveShadow = true; batch.frustumCulled = false; batch.perObjectFrustumCulled = false; batch.sortObjects = false;
  batch.name = 'build-world';
  const batchId = new Map([...batchGeo].map(([k, g]) => [k, batch.addGeometry(g)]));
  for (const g of batchGeo.values()) g.dispose();
  batch.visible = false;
  group.add(batch);
  let formCopies: number[] = [], plantCopies: number[] = [];
  let last: Grid | null = null, swung: Readonly<Record<string, number>> = {};
  const lay = (old: number[], list: readonly { key: BatchShape | WorldPlant | 'gateleaf'; m: THREE.Matrix4; tint: THREE.Color }[]) => {
    for (const id of old) batch.deleteInstance(id);
    return list.map(({ key, m, tint }) => { const id = batch.addInstance(batchId.get(key)!); batch.setMatrixAt(id, m); batch.setColorAt(id, tint); return id; });
  };
  const roof = new THREE.Mesh(new THREE.BufferGeometry(), mat.stone('#c9746b'));
  roof.castShadow = true; roof.receiveShadow = true; roof.name = 'build-roof';
  group.add(roof);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  const drawn: Record<string, number> = {};
  return {
    group,
    update(g) {
      const n = new Map<Shape, number>([...SHAPES, ...BATCH_SHAPES].map((s) => [s, 0]));
      const glowN = new Map<BaseShape, number>(SHAPES.map((s) => [s, 0]));
      const forms: { key: BatchShape | 'gateleaf'; m: THREE.Matrix4; tint: THREE.Color }[] = [];
      last = g;
      const below = new Map<number, number>();      // the height reached in each cell so far
      for (const { x, z, piece } of pieces(g)) {
        const s = shapeOf(piece.kind);
        const cell = x + z * g.w, y = below.get(cell) ?? 0;
        below.set(cell, y + tallOf(piece.kind));
        if (!s) continue;
        const i = n.get(s)!;
        if (i >= cap) continue;
        at.set(x - g.w / 2 + 0.5, y, z - g.d / 2 + 0.5);
        m4.compose(at, q.setFromAxisAngle(up, (piece.rot * Math.PI) / 2), one);
        n.set(s, i + 1);
        const lit: BaseShape | null = (SHAPES as readonly string[]).includes(s) ? s as BaseShape : LIT.includes(s as BatchShape) ? 'lamp' : null;
        if ((SHAPES as readonly string[]).includes(s)) { const b = meshes.get(s as BaseShape)!.body; b.setMatrixAt(i, m4); b.setColorAt(i, tintOf(piece.kind)); }
        else if (forms.length < cap) {
          forms.push({ key: s as BatchShape, m: m4.clone(), tint: tintOf(piece.kind) });
          // a gate's leaf, turned about its hinge by how far it is open
          if (s === 'gate') {
            const a = swung[`${x},${z}`] ?? 0;
            const leaf = m4.clone().multiply(new THREE.Matrix4().makeTranslation(GATE_HINGE, 0, 0)).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeTranslation(-GATE_HINGE, 0, 0));
            forms.push({ key: 'gateleaf', m: leaf, tint: tintOf(piece.kind) });
          }
        }
        const glow = lit ? meshes.get(lit)!.glow : undefined;
        if (lit && glow) { const k = glowN.get(lit)!; glow.setMatrixAt(k, m4); glowN.set(lit, k + 1); }
      }
      for (const [s, { body: b, glow }] of meshes) {
        b.count = n.get(s)!; b.instanceMatrix.needsUpdate = true;
        if (b.instanceColor) b.instanceColor.needsUpdate = true;
        if (glow) { glow.count = Math.min(cap, glowN.get(s)!); glow.instanceMatrix.needsUpdate = true; }
        drawn[s] = b.count;
      }
      formCopies = lay(formCopies, forms);
      batch.visible = formCopies.length + plantCopies.length > 0;
      for (const s of BATCH_SHAPES) drawn[s] = n.get(s)!;
      const roofs = roofsOf(g).map((r) => roofGeometry(r, g));
      roof.geometry.dispose();
      roof.geometry = roofs.length ? mergeGeometries(roofs, false)! : new THREE.BufferGeometry();
      drawn.roof = roofs.length;
    },
    plants(list) {
      const n = new Map<PlantShape, number>([...PLANT_SHAPES, ...WORLD_PLANTS].map((s) => [s, 0]));
      const ripe: { key: WorldPlant; m: THREE.Matrix4; tint: THREE.Color }[] = [];
      for (const p of list) {
        const s = plantShape(p.plant, p.stage), i = n.get(s)!;
        if (i >= size.w * size.d) continue;
        at.set(p.x - size.w / 2 + 0.5, 0, p.z - size.d / 2 + 0.5);
        m4.compose(at, q.identity(), one);
        n.set(s, i + 1);
        if (isWorldPlant(s)) { ripe.push({ key: s, m: m4.clone(), tint: new THREE.Color('#ffffff') }); continue; }
        plantMeshes.get(s)!.setMatrixAt(i, m4); plantMeshes.get(s)!.setColorAt(i, p.stage < 2 ? leafOf(p.plant) : new THREE.Color('#ffffff'));
      }
      plantCopies = lay(plantCopies, ripe);
      batch.visible = formCopies.length + plantCopies.length > 0;
      for (const s of WORLD_PLANTS) drawn[`plant-${s}`] = n.get(s)!;
      for (const [s, m] of plantMeshes) {
        m.count = n.get(s)!; m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        drawn[`plant-${s}`] = m.count;
      }
    },
    swing(open) { swung = { ...open }; if (last) this.update(last); },
    inside(v) { roof.visible = !v; },
    counts: () => ({ ...drawn }),
    dispose() {
      for (const { body: b, glow } of meshes.values()) { b.geometry.dispose(); b.dispose(); if (glow) { glow.geometry.dispose(); glow.dispose(); } }
      for (const m of plantMeshes.values()) { m.geometry.dispose(); m.dispose(); }
      batch.dispose(); batchBody.dispose();
      roof.geometry.dispose(); body.dispose();
      group.removeFromParent();
    },
  };
}
