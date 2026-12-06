/**
 * The building drawn (PLAY-64): one `InstancedMesh` a shape for the whole plot (./pieces.ts) - the colour of a kind is its
 * copy's tint - one for each glowing part, one for the roofs, six for what grows in the beds. 11 shapes (the bench and
 * the guest's house of the rewards among them, PLAY-65) + 2 glows + the roof + 6 plants = 20 meshes; the walls, windows,
 * doors, the lantern and the roof cast shadows (the floor, the path, the bed, the fence, the bench and the guest's house do
 * not), so a plot costs at most 19 draw calls with shadows on, 26 with beds of every plant at every step (the lead's word
 * of 2026-12-06, raised from 24 for the two rewards: the glade's frame on q0 has 50 calls of the S22's 80; docs/perf.md:
 * in a world the calls are what is short, not the triangles), whatever is built on it.
 *
 * The group is the world's: the place (WORLD-29) makes it as it builds itself (`buildView`), so it leaves and comes back
 * with the world; the building mode (./mode.ts) only redraws it - it adds nothing to the scene.
 */
import * as THREE from 'three';
import { propMaterial } from '../../core/materials';
import { mat } from '../../core/style';
import { pieces, type Grid } from './grid';
import { SHAPES, shapeGeometry, shapeOf, tintOf, type Shape } from './pieces';
import { roofGeometry, roofsOf, tallOf } from './roof';
import { PLANT_SHAPES, leafOf, plantGeometry, plantShape, type Plant, type PlantShape, type Stage } from './plants';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The shapes that cast a shadow. */
export const SHADOWED: readonly Shape[] = ['wall', 'window', 'door', 'lamp'];

export interface BuildView {
  /** The plot's group: its middle at the plot's middle, turned with it (the world places it). */
  readonly group: THREE.Group;
  /** Draws the plot as it is now. */
  update(g: Grid): void;
  /** What grows in the beds, as the place keeps it (PLAY-68): a plant a bed cell, at its step. */
  plants(list: readonly { x: number; z: number; plant: Plant; stage: Stage }[]): void;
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
  const meshes = new Map<Shape, { body: THREE.InstancedMesh; glow?: THREE.InstancedMesh }>();
  for (const s of SHAPES) {
    const geo = shapeGeometry(s);
    const m = new THREE.InstancedMesh(geo.body, body, cap);
    m.count = 0; m.castShadow = SHADOWED.includes(s); m.receiveShadow = true; m.frustumCulled = false; m.name = `build-${s}`;
    group.add(m);
    let glow: THREE.InstancedMesh | undefined;
    if (geo.glow) {
      glow = new THREE.InstancedMesh(geo.glow, mat.glow('goldGlow', 0.8), cap);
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
  const roof = new THREE.Mesh(new THREE.BufferGeometry(), mat.stone('#c9746b'));
  roof.castShadow = true; roof.receiveShadow = true; roof.name = 'build-roof';
  group.add(roof);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  const drawn: Record<string, number> = {};
  return {
    group,
    update(g) {
      const n = new Map<Shape, number>(SHAPES.map((s) => [s, 0]));
      const below = new Map<number, number>();      // the height reached in each cell so far
      for (const { x, z, piece } of pieces(g)) {
        const s = shapeOf(piece.kind);
        const cell = x + z * g.w, y = below.get(cell) ?? 0;
        below.set(cell, y + tallOf(piece.kind));
        if (!s) continue;
        const { body: b, glow } = meshes.get(s)!, i = n.get(s)!;
        if (i >= cap) continue;
        at.set(x - g.w / 2 + 0.5, y, z - g.d / 2 + 0.5);
        m4.compose(at, q.setFromAxisAngle(up, (piece.rot * Math.PI) / 2), one);
        b.setMatrixAt(i, m4); b.setColorAt(i, tintOf(piece.kind));
        glow?.setMatrixAt(i, m4);
        n.set(s, i + 1);
      }
      for (const [s, { body: b, glow }] of meshes) {
        b.count = n.get(s)!; b.instanceMatrix.needsUpdate = true;
        if (b.instanceColor) b.instanceColor.needsUpdate = true;
        if (glow) { glow.count = b.count; glow.instanceMatrix.needsUpdate = true; }
        drawn[s] = b.count;
      }
      const roofs = roofsOf(g).map((r) => roofGeometry(r, g));
      roof.geometry.dispose();
      roof.geometry = roofs.length ? mergeGeometries(roofs, false)! : new THREE.BufferGeometry();
      drawn.roof = roofs.length;
    },
    plants(list) {
      const n = new Map<PlantShape, number>(PLANT_SHAPES.map((s) => [s, 0]));
      for (const p of list) {
        const s = plantShape(p.plant, p.stage), m = plantMeshes.get(s)!, i = n.get(s)!;
        if (i >= size.w * size.d) continue;
        at.set(p.x - size.w / 2 + 0.5, 0, p.z - size.d / 2 + 0.5);
        m4.compose(at, q.identity(), one);
        m.setMatrixAt(i, m4); m.setColorAt(i, p.stage < 2 ? leafOf(p.plant) : new THREE.Color('#ffffff'));
        n.set(s, i + 1);
      }
      for (const [s, m] of plantMeshes) {
        m.count = n.get(s)!; m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        drawn[`plant-${s}`] = m.count;
      }
    },
    inside(v) { roof.visible = !v; },
    counts: () => ({ ...drawn }),
    dispose() {
      for (const { body: b, glow } of meshes.values()) { b.geometry.dispose(); b.dispose(); if (glow) { glow.geometry.dispose(); glow.dispose(); } }
      for (const m of plantMeshes.values()) { m.geometry.dispose(); m.dispose(); }
      roof.geometry.dispose(); body.dispose();
      group.removeFromParent();
    },
  };
}
