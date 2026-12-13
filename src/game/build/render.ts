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
 * The pieces of the model of the yard (./yard.ts: the yard's eight and the worlds' five of the stash of decor, the customer
 * 2026-12-11) are a `BatchedMesh` of their own, `build-yard` - their atlas on a smooth material, as the model gives them:
 * one draw call and its shadow while one of them stands on the plot (hidden while none), a plot at most 23 and 30.
 *
 * The group is the world's: the place (WORLD-29) makes it as it builds itself (`buildView`), so it leaves and comes back
 * with the world; the building mode (./mode.ts) only redraws it - it adds nothing to the scene.
 */
import * as THREE from 'three';
import { propMaterial } from '../../core/materials';
import { mat } from '../../core/style';
import { pieces, type Grid } from './grid';
import { BATCH_SHAPES, GATE_HINGE, SHAPES, fenceHalfGeometry, gateLeafGeometry, roleOf, shapeGeometry, shapeOf, shellfenceHalfGeometry, tintOf, type BaseShape, type BatchShape, type Shape } from './pieces';
import { pendingRoofsOf, roofEdges, roofGeometry, roofsOf, tallOf, type Roof } from './roof';
import { edgePieces, edgePlace, type Axis, type Edges } from './edges';
import { PLANT_SHAPES, WORLD_PLANTS, isWorldPlant, leafOf, plantGeometry, plantShape, type Plant, type PlantShape, type Stage, type WorldPlant } from './plants';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lamp } from '../daytime';
import { MODEL_SHAPES, isModelShape, modelGeometry, modelTexture, type ModelShape } from './yard';
import { SEASON_LIT } from './season-gifts';
import { DOMINO_COLOURS, isDomino, leanMatrix, orderOf } from './domino';

/** The shapes that cast a shadow. */
export const SHADOWED: readonly BaseShape[] = ['wall', 'window', 'door', 'lamp'];
/** The world shapes whose light is the lantern's. */
const LIT: readonly BatchShape[] = ['belllamp', 'candylamp'];

export interface BuildView {
  /** The plot's group: its middle at the plot's middle, turned with it (the world places it). */
  readonly group: THREE.Group;
  /** Draws the plot as it is now, and the walls on its edges (./edges.ts), if any. */
  update(g: Grid, edges?: Edges | null): void;
  /** What grows in the beds, as the place keeps it (PLAY-68): a plant a bed cell, at its step. */
  plants(list: readonly { x: number; z: number; plant: Plant; stage: Stage }[]): void;
  /** The gates' leaves turned open by `angle` rad (`"x,z"` of the cell: 0 shut); the others shut. */
  swing(open: Readonly<Record<string, number>>): void;
  /**
   * The dominoes leaning by `angle` rad (`"x,z"` of the cell: 0 standing; ./domino.ts): only their copies' matrices are
   * set, nothing else is drawn anew - a chain falls every frame.
   */
  tilt(angles: Readonly<Record<string, number>>): void;
  /** She is inside a house: its roof hidden, so that she is seen. */
  inside(v: boolean): void;
  /**
   * She builds (./mode.ts, on the way in and out): the roofs hidden, and in their place an outline of each roof - warm
   * and whole over a room shut in (the roof it has), faint and dashed over walls that shut none in yet (the roof they will
   * get). One draw call, while she builds only.
   */
  building(on: boolean): void;
  /** The meshes, for the walkthrough's measure: the copies drawn of each. */
  counts(): Record<string, number>;
  dispose(): void;
}

/** The outline of a room's roof while she builds: warm gold; of the walls that shut in nothing yet: faint white, dashed every `DASH` m. */
const OUTLINE_ROOM = new THREE.Color('#ffc94d'), OUTLINE_OPEN = new THREE.Color('#ffffff');
const DASH = 0.3;

/** A wall or a window on an edge: its shape squeezed across to this share of its depth (≈ 0.13 m); a door is thin already. */
export const EDGE_THIN = 0.14;

/**
 * Where a piece on an edge stands, as the matrix of its copy in the plot's own space (./render.ts draws by it, the ghost of
 * ./mode.ts puts itself by it): the middle of the edge's line, `f` metres up (every kind of an edge is a metre tall),
 * turned along the line; a wall or a window squeezed across to EDGE_THIN, a door as it is.
 */
export function edgeMatrix(e: Pick<Edges, 'w' | 'd'>, axis: Axis, i: number, j: number, f: number, out = new THREE.Matrix4(), kind = 'wall'): THREE.Matrix4 {
  const m = edgePlace(e, axis, i, j);
  const thin = roleOf(kind) === 'door' ? 1 : EDGE_THIN;
  return out.compose(new THREE.Vector3(m.x, f, m.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), m.yaw), new THREE.Vector3(1, 1, thin));
}

/** The ways a quarter turn of a piece points along +x: 0 +x, 1 -z, 2 -x, 3 +z (a turn about y by a quarter, counted as a piece's `rot`). */
const WAYS: readonly (readonly [number, number])[] = [[1, 0], [0, -1], [-1, 0], [0, 1]];

/**
 * The half spans of the fence at x, z and floor f, as quarter turns from +x: one towards each fence beside it (any fence:
 * its colour, the sea's shells) and each gate whose posts stand across that way; a fence with none or one such
 * neighbour runs straight - along its own turn, or through to the far side of the one. Not to a wall (the lead's choice of
 * 2026-12-09, reversible).
 */
export function fenceSpans(g: Grid, x: number, z: number, f: number, rot: number): number[] {
  const joins = (turn: number) => {
    const [dx, dz] = WAYS[turn], nx = x + dx, nz = z + dz;
    if (nx < 0 || nz < 0 || nx >= g.w || nz >= g.d) return false;
    const p = g.cols[nx + nz * g.w][f];
    if (!p) return false;
    if (roleOf(p.kind) === 'fence') return true;
    // a gate's posts stand along its own x: it joins a fence beside it that way only
    return roleOf(p.kind) === 'gate' && p.rot % 2 === turn % 2;
  };
  const ways = [0, 1, 2, 3].filter(joins);
  if (ways.length >= 2) return ways;
  if (ways.length === 1) return [ways[0], (ways[0] + 2) % 4];
  return [rot % 4, (rot + 2) % 4];
}

export function createBuildView(size: { w: number; d: number; h: number }): BuildView {
  const group = new THREE.Group();
  group.name = 'build';
  const cap = size.w * size.d * size.h;
  // the walls, windows and doors on the edges are drawn in the same meshes: room for every edge of every floor too
  const edgeCap = ((size.w + 1) * size.d + size.w * (size.d + 1)) * size.h;
  const body = propMaterial(0, { roughness: 0.9, flatShading: true });
  const meshes = new Map<BaseShape, { body: THREE.InstancedMesh; glow?: THREE.InstancedMesh }>();
  // the glass of the windows and the lamps' light, one for all of them: a lamp - it shines up at night (../daytime.ts)
  const lit = lamp(mat.own('glow', 'goldGlow', 0.8));
  for (const s of SHAPES) {
    const geo = shapeGeometry(s);
    // a fence is drawn by half spans, one towards each neighbour it joins (up to four a piece): `fenceSpans`
    const room = cap + (s === 'wall' || s === 'window' || s === 'door' ? edgeCap : 0);
    const m = s === 'fence' ? new THREE.InstancedMesh(fenceHalfGeometry(), body, cap * 4) : new THREE.InstancedMesh(geo.body, body, room);
    m.count = 0; m.castShadow = SHADOWED.includes(s); m.receiveShadow = true; m.frustumCulled = false; m.name = `build-${s}`;
    group.add(m);
    let glow: THREE.InstancedMesh | undefined;
    if (geo.glow) {
      glow = new THREE.InstancedMesh(geo.glow, lit, room);
      glow.count = 0; glow.frustumCulled = false; glow.name = `build-${s}-glow`;
      group.add(glow);
    }
    meshes.set(s, { body: m, glow });
  }
  // the gifts of the seasons that light with a glow of their own (./season-gifts.ts SEASON_LIT): a glowing mesh each, in
  // the lamps' light; none stands - none drawn (no call), so the plot without one costs what it did
  const ownGlow = new Map<string, THREE.InstancedMesh>(SEASON_LIT.map((s) => {
    const m = new THREE.InstancedMesh(shapeGeometry(s).glow!, lit, cap);
    m.count = 0; m.visible = false; m.frustumCulled = false; m.name = `build-${s}-glow`;
    group.add(m);
    return [s, m];
  }));
  // what grows in the beds: one mesh a shape (the sprout and the bush tinted by the plant's leaves), no shadows
  const plantMeshes = new Map<PlantShape, THREE.InstancedMesh>();
  for (const s of PLANT_SHAPES) {
    const m = new THREE.InstancedMesh(plantGeometry(s), body, size.w * size.d);
    m.count = 0; m.frustumCulled = false; m.name = `build-plant-${s}`;
    group.add(m); plantMeshes.set(s, m);
  }
  // the worlds' own shapes and ripe plants: one batch, its geometries added once, its copies laid anew on every redraw
  const batchGeo = new Map<BatchShape | WorldPlant | 'gateleaf' | 'shellhalf', THREE.BufferGeometry>([
    ...BATCH_SHAPES.map((s) => [s, shapeGeometry(s).body] as const), ...WORLD_PLANTS.map((p) => [p, plantGeometry(p)] as const), ['gateleaf', gateLeafGeometry()], ['shellhalf', shellfenceHalfGeometry()]]);
  const verts = [...batchGeo.values()].reduce((n, g) => n + g.getAttribute('position').count, 0);
  const batchBody = propMaterial(0, { roughness: 0.9, flatShading: true });
  // a fence of shells is drawn by half spans (up to four a piece, `fenceSpans`), as the fence is
  const batch = new THREE.BatchedMesh(cap * 4 + edgeCap + size.w * size.d, verts, verts * 2, batchBody);
  batch.castShadow = true; batch.receiveShadow = true; batch.frustumCulled = false; batch.perObjectFrustumCulled = false; batch.sortObjects = false;
  batch.name = 'build-world';
  const batchId = new Map([...batchGeo].map(([k, g]) => [k, batch.addGeometry(g)]));
  for (const g of batchGeo.values()) g.dispose();
  batch.visible = false;
  group.add(batch);
  // the pieces of the model of the yard: one batch of their own, textured, smooth (./yard.ts; boxes before the model loads)
  const yardGeo = new Map<ModelShape, THREE.BufferGeometry>(MODEL_SHAPES.map((s) => [s, modelGeometry(s)]));
  const yardVerts = [...yardGeo.values()].reduce((n, g) => n + g.getAttribute('position').count, 0);
  const yardIndex = [...yardGeo.values()].reduce((n, g) => n + (g.index?.count ?? 0), 0);
  const yardBody = new THREE.MeshStandardMaterial({ map: modelTexture(), roughness: 0.9, metalness: 0 });
  const yard = new THREE.BatchedMesh(cap, yardVerts, yardIndex, yardBody);
  yard.castShadow = true; yard.receiveShadow = true; yard.frustumCulled = false; yard.perObjectFrustumCulled = false; yard.sortObjects = false;
  yard.name = 'build-yard';
  const yardId = new Map([...yardGeo].map(([k, g]) => [k, yard.addGeometry(g)]));
  for (const g of yardGeo.values()) g.dispose();
  yard.visible = false;
  group.add(yard);
  let yardCopies: number[] = [];
  let formCopies: number[] = [], plantCopies: number[] = [];
  let last: Grid | null = null, lastEdges: Edges | null = null, swung: Readonly<Record<string, number>> = {};
  // the dominoes' copies in the batch, by cell: their id and the matrix of standing; how each leans now
  let dominoCopies = new Map<string, { id: number; base: THREE.Matrix4 }>(), leaned: Readonly<Record<string, number>> = {};
  const lay = (old: number[], list: readonly { key: BatchShape | WorldPlant | 'gateleaf' | 'shellhalf'; m: THREE.Matrix4; tint: THREE.Color }[]) => {
    for (const id of old) batch.deleteInstance(id);
    return list.map(({ key, m, tint }) => { const id = batch.addInstance(batchId.get(key)!); batch.setMatrixAt(id, m); batch.setColorAt(id, tint); return id; });
  };
  const roof = new THREE.Mesh(new THREE.BufferGeometry(), mat.stone('#c9746b'));
  roof.castShadow = true; roof.receiveShadow = true; roof.name = 'build-roof';
  group.add(roof);
  // the outline of the roofs while she builds: lines, coloured by vertex, no shadow, drawn over nothing else
  const outline = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 }));
  outline.name = 'build-roof-outline'; outline.visible = false; outline.frustumCulled = false;
  group.add(outline);
  let isInside = false, isBuilding = false;
  const showRoof = () => { roof.visible = !isInside && !isBuilding; outline.visible = isBuilding; };
  /** The outline of the roofs of `g`: whole and warm over the rooms, dashed and faint over the walls still open. */
  const drawOutline = (g: Grid, roofs: readonly Roof[]) => {
    const pos: number[] = [], col: number[] = [];
    const line = (a: number[], b: number[], c: THREE.Color) => { pos.push(...a, ...b); col.push(c.r, c.g, c.b, c.r, c.g, c.b); };
    for (const r of roofs) for (const [a, b] of roofEdges(r, g)) line(a, b, OUTLINE_ROOM);
    for (const r of pendingRoofsOf(g, roofs, lastEdges)) {
      for (const [a, b] of roofEdges(r, g)) {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(len / DASH));
        for (let k = 0; k < n; k++) {
          const t0 = k / n, t1 = (k + 0.6) / n, at = (t: number) => a.map((v, i) => v + (b[i] - v) * t);
          line(at(t0), at(t1), OUTLINE_OPEN);
        }
      }
    }
    outline.geometry.dispose();
    outline.geometry = new THREE.BufferGeometry();
    outline.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    outline.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    drawn.outline = roofs.length + pendingRoofsOf(g, roofs, lastEdges).length;
  };

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  const drawn: Record<string, number> = {};
  return {
    group,
    update(g, edges = null) {
      const n = new Map<Shape, number>([...SHAPES, ...BATCH_SHAPES].map((s) => [s, 0]));
      const glowN = new Map<BaseShape, number>(SHAPES.map((s) => [s, 0]));
      const ownN = new Map<string, number>(SEASON_LIT.map((s) => [s, 0]));
      const forms: { key: BatchShape | 'gateleaf' | 'shellhalf'; m: THREE.Matrix4; tint: THREE.Color; cell?: string }[] = [];
      // a domino's colour: its place in its chain (./domino.ts)
      const order = orderOf(g);
      const yardForms: { key: ModelShape; m: THREE.Matrix4 }[] = [];
      last = g; lastEdges = edges;
      const below = new Map<number, number>();      // the height reached in each cell so far
      let fences = 0;                                // the pieces of fence (drawn by their half spans)
      for (const { x, z, f, piece } of pieces(g)) {
        const s = shapeOf(piece.kind);
        const cell = x + z * g.w, y = below.get(cell) ?? 0;
        below.set(cell, y + tallOf(piece.kind));
        if (!s) continue;
        at.set(x - g.w / 2 + 0.5, y, z - g.d / 2 + 0.5);
        if (isModelShape(s)) {
          if (yardForms.length < cap) yardForms.push({ key: s, m: new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromAxisAngle(up, (piece.rot * Math.PI) / 2), one) });
          continue;
        }
        const i = n.get(s)!;
        if (s === 'fence') {
          // its half spans, each turned from +x to its way (a quarter turn a step, as a piece's own turn)
          const b = meshes.get('fence')!.body;
          let k = i;
          for (const turn of fenceSpans(g, x, z, f, piece.rot)) {
            if (k >= cap * 4) break;
            b.setMatrixAt(k, m4.compose(at, q.setFromAxisAngle(up, (turn * Math.PI) / 2), one)); b.setColorAt(k, tintOf(piece.kind)); k++;
          }
          n.set(s, k); fences++;
          continue;
        }
        if (i >= cap) continue;
        m4.compose(at, q.setFromAxisAngle(up, (piece.rot * Math.PI) / 2), one);
        n.set(s, i + 1);
        const lit: BaseShape | null = (SHAPES as readonly string[]).includes(s) ? s as BaseShape : LIT.includes(s as BatchShape) ? 'lamp' : null;
        if ((SHAPES as readonly string[]).includes(s)) { const b = meshes.get(s as BaseShape)!.body; b.setMatrixAt(i, m4); b.setColorAt(i, tintOf(piece.kind)); }
        else if (s === 'shellfence') {
          // the sea's fence by half spans too, joined to its neighbours as a fence
          for (const turn of fenceSpans(g, x, z, f, piece.rot)) {
            if (forms.length >= cap * 4) break;
            forms.push({ key: 'shellhalf', m: new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromAxisAngle(up, (turn * Math.PI) / 2), one), tint: tintOf(piece.kind) });
          }
        } else if (isDomino(piece.kind)) {
          const cell = `${x},${z}`;
          if (forms.length < cap * 4) forms.push({ key: s as BatchShape, m: m4.clone(), tint: new THREE.Color(DOMINO_COLOURS[(order.get(cell) ?? 0) % DOMINO_COLOURS.length]), cell });
        } else if (forms.length < cap * 4) {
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
        const own = ownGlow.get(s);
        if (own) { const k = ownN.get(s)!; if (k < cap) { own.setMatrixAt(k, m4); ownN.set(s, k + 1); } }
      }
      // the walls, windows and doors on the edges (./edges.ts): the same meshes, squeezed across (`edgeMatrix`); the worlds'
      // walls in their batch - no draw call more
      let onEdges = 0;
      if (edges) for (const { axis, i, j, f, piece } of edgePieces(edges)) {
        const s = shapeOf(piece.kind);
        if (!s) continue;
        edgeMatrix(edges, axis, i, j, f, m4, piece.kind);
        if ((SHAPES as readonly string[]).includes(s)) {
          const mesh = meshes.get(s as BaseShape)!, k = n.get(s)!;
          if (k >= mesh.body.instanceMatrix.count) continue;
          mesh.body.setMatrixAt(k, m4); mesh.body.setColorAt(k, tintOf(piece.kind)); n.set(s, k + 1);
          if (mesh.glow) { const gk = glowN.get(s as BaseShape)!; mesh.glow.setMatrixAt(gk, m4); glowN.set(s as BaseShape, gk + 1); }
        } else {
          forms.push({ key: s as BatchShape, m: m4.clone(), tint: tintOf(piece.kind) }); n.set(s, n.get(s)! + 1);
        }
        onEdges++;
      }
      drawn.edges = onEdges;
      for (const [s, { body: b, glow }] of meshes) {
        b.count = n.get(s)!; b.instanceMatrix.needsUpdate = true;
        if (b.instanceColor) b.instanceColor.needsUpdate = true;
        if (glow) { glow.count = Math.min(glow.instanceMatrix.count, glowN.get(s)!); glow.instanceMatrix.needsUpdate = true; }
        drawn[s] = s === 'fence' ? fences : b.count;
      }
      for (const [s, m] of ownGlow) { m.count = ownN.get(s)!; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
      formCopies = lay(formCopies, forms);
      dominoCopies = new Map(forms.flatMap((f, i) => (f.cell ? [[f.cell, { id: formCopies[i], base: f.m }] as const] : [])));
      for (const [cell, c] of dominoCopies) if (leaned[cell]) batch.setMatrixAt(c.id, leanMatrix(c.base, leaned[cell], m4));
      batch.visible = formCopies.length + plantCopies.length > 0;
      for (const s of BATCH_SHAPES) drawn[s] = n.get(s)!;
      for (const id of yardCopies) yard.deleteInstance(id);
      yardCopies = yardForms.map(({ key, m }) => { const id = yard.addInstance(yardId.get(key)!); yard.setMatrixAt(id, m); return id; });
      yard.visible = yardCopies.length > 0;
      for (const s of MODEL_SHAPES) drawn[s] = yardForms.filter((f) => f.key === s).length;
      const rooms = roofsOf(g, edges), roofs = rooms.map((r) => roofGeometry(r, g));
      roof.geometry.dispose();
      roof.geometry = roofs.length ? mergeGeometries(roofs, false)! : new THREE.BufferGeometry();
      drawn.roof = roofs.length;
      if (isBuilding) drawOutline(g, rooms);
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
    swing(open) { swung = { ...open }; if (last) this.update(last, lastEdges); },
    tilt(angles) {
      leaned = { ...angles };
      for (const [cell, c] of dominoCopies) batch.setMatrixAt(c.id, leanMatrix(c.base, leaned[cell] ?? 0, m4));
    },
    inside(v) { isInside = v; showRoof(); },
    building(on) { isBuilding = on; if (on && last) drawOutline(last, roofsOf(last, lastEdges)); showRoof(); },
    counts: () => ({ ...drawn }),
    dispose() {
      for (const { body: b, glow } of meshes.values()) { b.geometry.dispose(); b.dispose(); if (glow) { glow.geometry.dispose(); glow.dispose(); } }
      for (const m of plantMeshes.values()) { m.geometry.dispose(); m.dispose(); }
      batch.dispose(); batchBody.dispose();
      yard.dispose(); yardBody.dispose();
      roof.geometry.dispose(); body.dispose();
      outline.geometry.dispose(); (outline.material as THREE.Material).dispose();
      group.removeFromParent();
    },
  };
}
