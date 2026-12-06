/**
 * The building drawn (PLAY-64): one `InstancedMesh` a shape for the whole plot (./pieces.ts) - the colour of a kind is its
 * copy's tint - one for each glowing part, one for the roofs. At most 8 shapes + 2 glows + the roof = 11 meshes; the
 * walls, windows, doors, the lantern and the roof cast shadows (the floor, the path, the bed and the fence do not), so a
 * plot costs at most 17 draw calls with shadows on (docs/perf.md: in a world the calls are what is short, not the
 * triangles), whatever is built on it.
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
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The shapes that cast a shadow. */
export const SHADOWED: readonly Shape[] = ['wall', 'window', 'door', 'lamp'];

export interface BuildView {
  /** The plot's group: its middle at the plot's middle, turned with it (the world places it). */
  readonly group: THREE.Group;
  /** Draws the plot as it is now. */
  update(g: Grid): void;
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
    inside(v) { roof.visible = !v; },
    counts: () => ({ ...drawn }),
    dispose() {
      for (const { body: b, glow } of meshes.values()) { b.geometry.dispose(); b.dispose(); if (glow) { glow.geometry.dispose(); glow.dispose(); } }
      roof.geometry.dispose(); body.dispose();
      group.removeFromParent();
    },
  };
}
