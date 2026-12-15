#!/usr/bin/env node
// The residents' new looks (the customer's words of 2026-12-10: «если это улучшает восприятие ребенком игры - однозначно
// да, и не только для королевы, но и для других персонажей»; «принимай решение по моделям самостоятельно - у нас уже
// согласован основной стиль»; the lead's list of the same day): cheap changes to the models' own sources in models-src/,
// no new model. Three kinds of change, all written into the .glb, so the world and the hub's final chapter, which loads
// the same file, show the same look:
//  - little things of our own shapes on bones (a dragon's cheeks, a crab's cook's cap and ladle): all of a resident's merged
//    into one skinned mesh with the colour in its vertices, each shape bound to its bone - one draw call more a resident;
//  - a texture recoloured (the crab's shell): the texels of a rule's colour - and, if it says so, of a rule's place on the
//    figure - turned to the rule's colour, their light kept; or painted out with the colour of the place (glasses drawn
//    on a face);
//  - faces pressed back onto the figure (the star-gazer's glasses, which stand off his face): no face removed.
// Everything else of the file - its skeleton, its clips, its other meshes - stays as it was.
//
//   node tools/looks/residents.mjs [<id>...]     # all of LOOKS when none named; then `npm run assets`
//
// Run on the files of models-src as they are: a thing is rebuilt (its node is named `look_<name>` and replaced), a texel
// turned is no longer of its rule's colour, a vertex pressed lies on the face. The files settle in a few runs - the files
// in models-src are settled: a run over them changes nothing. tools/looks/residents.test.mjs holds the looks in the files.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import sharp from 'sharp';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
/** The prefix of the name of every node and material this tool adds. */
export const LOOK = 'look_';

// ---------- reading a model in its bind pose (glTF: +y up, the face to +z) ----------

/**
 * The frame of the figure: the bind pose (a skinned mesh's own positions, where its inverse bind matrices start) as the
 * figure stands, in metres, +y up and its face to +z - the root joint's world matrix times its inverse bind matrix
 * (a model of a pack keeps its bind pose z-up in centimetres under an armature scaled 100). Identity for a mesh with no skin.
 */
function frameOf(doc) {
  const skin = doc.getRoot().listSkins()[0];
  if (!skin) return new THREE.Matrix4();
  const j = skin.listJoints()[0];
  return new THREE.Matrix4().fromArray(j.getWorldMatrix()).multiply(new THREE.Matrix4().fromArray(skin.getInverseBindMatrices().getArray().slice(0, 16)));
}

/** The vertices of a primitive in the frame of the figure (see frameOf; a mesh with no skin - its node's world space): [x, y, z, ...]. */
export function bindPositions(node, prim, frame = new THREE.Matrix4()) {
  const pos = prim.getAttribute('POSITION'), n = pos.getCount(), out = new Float32Array(n * 3);
  const m = node.getSkin() ? frame : new THREE.Matrix4().fromArray(node.getWorldMatrix()), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) v.fromArray(pos.getElement(i, [])).applyMatrix4(m).toArray(out, i * 3);
  return out;
}

/** The matrix that takes a point of the frame of the figure into the frame of the joint `joint`: its inverse bind matrix after the frame undone. */
function intoJoint(doc, joint) {
  for (const skin of doc.getRoot().listSkins()) {
    const i = skin.listJoints().indexOf(joint);
    if (i >= 0) return new THREE.Matrix4().fromArray(skin.getInverseBindMatrices().getArray().slice(i * 16, i * 16 + 16)).multiply(frameOf(doc).invert());
  }
  return new THREE.Matrix4().fromArray(joint.getWorldMatrix()).invert();
}

/** Where the joint `name` stands in the frame of the figure (bind pose). */
export function jointAt(doc, name) {
  const joint = doc.getRoot().listNodes().find((n) => n.getName() === name);
  if (!joint) throw new Error(`no bone "${name}"`);
  return new THREE.Vector3().applyMatrix4(intoJoint(doc, joint).invert());
}

/** The meshes of the model: each node with a mesh, its primitives and their bind positions. */
export function bodyOf(doc) {
  const frame = frameOf(doc);
  return doc.getRoot().listNodes().filter((n) => n.getMesh() && !n.getName().startsWith(LOOK))
    .flatMap((node) => node.getMesh().listPrimitives().map((prim) => ({ node, prim, at: bindPositions(node, prim, frame) })));
}

/**
 * A point on the figure's surface: of the vertices within `r` of the line through (x, y) along z (or of the material
 * `material` only), the frontmost (largest z) - or, with `side`, the outermost along x in the sign of `side`.
 */
export function surface(body, { x, y, z = null, r = 0.08, material = null, side = 0 }) {
  let best = null, bestKey = -Infinity;
  for (const { prim, at } of body) {
    if (material && prim.getMaterial()?.getName() !== material) continue;
    for (let i = 0; i < at.length; i += 3) {
      const dx = at[i] - x, dy = at[i + 1] - y;
      if (side) { const dz = at[i + 2] - (z ?? 0); if (Math.hypot(dy, dz) > r) continue; const key = at[i] * Math.sign(side); if (key > bestKey) { bestKey = key; best = [at[i], at[i + 1], at[i + 2]]; } continue; }
      if (Math.hypot(dx, dy) > r) continue;
      if (at[i + 2] > bestKey) { bestKey = at[i + 2]; best = [at[i], at[i + 1], at[i + 2]]; }
    }
  }
  if (!best) throw new Error(`no surface near (${x}, ${y}${z === null ? '' : `, ${z}`})`);
  return new THREE.Vector3(...best);
}

/** The box of the vertices of one material in the bind pose. */
export function boxOf(body, material) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const { prim, at } of body) if (prim.getMaterial()?.getName() === material) for (let i = 0; i < at.length; i += 3) box.expandByPoint(v.fromArray(at, i));
  return box;
}

/** The vertices the joint `bone` carries most (weight over `min`): their bind positions. */
export function carried(body, bone, min = 0.5) {
  const out = [];
  for (const { node, prim, at } of body) {
    const joints = node.getSkin()?.listJoints().map((j) => j.getName()), j = joints?.indexOf(bone) ?? -1;
    if (j < 0) continue;
    const J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
    for (let i = 0; i < J.getCount(); i++) {
      const js = J.getElement(i, []), ws = W.getElement(i, []);
      if (js.some((x, k) => x === j && ws[k] > min)) out.push(new THREE.Vector3(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]));
    }
  }
  if (!out.length) throw new Error(`no vertex carried by "${bone}"`);
  return out;
}

/** The end of a limb: of the vertices its joint `bone` carries, the farthest from the joint (a hand, a paw). */
export function tipOf(doc, body, bone) {
  const from = jointAt(doc, bone);
  return carried(body, bone).reduce((a, b) => (b.distanceTo(from) > a.distanceTo(from) ? b : a));
}

/** The top of the figure over (x, z): the highest vertex within `r` of that upright line. */
export function topOf(body, x, z, r = 0.06) {
  let best = null;
  for (const { at } of body) for (let i = 0; i < at.length; i += 3) {
    if (Math.hypot(at[i] - x, at[i + 2] - z) > r) continue;
    if (!best || at[i + 1] > best.y) best = new THREE.Vector3(at[i], at[i + 1], at[i + 2]);
  }
  if (!best) throw new Error(`no top over (${x}, ${z})`);
  return best;
}

/**
 * The girth round the point `at` across the axis `axis`: the median distance from that axis of the `points` (a limb's own
 * vertices, see carried) within `slab` of the plane through `at` (a neck's radius).
 */
export function girthAt(points, at, axis, slab = 0.02) {
  const d = [], v = new THREE.Vector3(), n = axis.clone().normalize();
  for (const p of points) {
    v.copy(p).sub(at);
    const along = v.dot(n);
    if (Math.abs(along) > slab) continue;
    d.push(v.addScaledVector(n, -along).length());
  }
  if (!d.length) throw new Error('no girth there');
  d.sort((a, b) => a - b);
  return d[Math.floor(d.length / 2)];
}

/** Lets the material `material` glow a little from inside in its own colours: its texture also its emissive map. */
export function glowFromInside(doc, material, strength) {
  const m = doc.getRoot().listMaterials().find((x) => x.getName() === material);
  if (!m) throw new Error(`no material "${material}"`);
  m.setEmissiveTexture(m.getBaseColorTexture()).setEmissiveFactor([strength, strength, strength]);
}

// ---------- a thing of our own shapes on a bone ----------

/** sRGB hex to the linear colour glTF keeps in COLOR_0. */
const linear = (hex) => new THREE.Color(hex);   // three keeps colours linear: Color(hex) converts from sRGB

/** A shape in the bind pose's world space, painted one colour: non-indexed, position, normal and colour. */
export function shape(geometry, colour, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const g = (geometry.index ? geometry.toNonIndexed() : geometry.clone());
  g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
  g.computeVertexNormals();
  const c = linear(colour), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/**
 * Puts the shapes of `pieces` ({ <bone>: shapes in the bind pose's world space }) on the figure as one skinned mesh
 * `look_<name>`: each shape bound wholly to its bone, which carries it as it moves; its colour in its vertices, one
 * material of its own - one draw call for all of a resident's things, however many bones carry them (the sky's heaviest
 * point, with Pip and his airship, stands near its limit of 140). A node of that name already there is replaced.
 */
export function putOn(doc, name, pieces, { roughness = 0.75 } = {}) {
  const root = doc.getRoot();
  const body = root.listNodes().find((n) => n.getSkin() && n.getMesh() && !n.getName().startsWith(LOOK));
  if (!body) throw new Error('no skinned body to dress');
  const skin = body.getSkin(), joints = skin.listJoints();
  for (const old of root.listNodes().filter((n) => n.getName() === LOOK + name)) {
    for (const p of old.getMesh()?.listPrimitives() ?? []) { p.listAttributes().forEach((a) => a.dispose()); p.getIndices()?.dispose(); p.dispose(); }
    old.getMesh()?.dispose();
    old.dispose();
  }
  for (const m of root.listMaterials().filter((x) => x.getName() === LOOK + name)) m.dispose();
  const geos = [], bones = [];
  for (const [bone, parts] of Object.entries(pieces)) {
    const j = joints.findIndex((n) => n.getName() === bone);
    if (j < 0) throw new Error(`no bone "${bone}"`);
    const g = mergeGeometries(parts, false);
    geos.push(g); bones.push([j, g.getAttribute('position').count]);
  }
  const g = mergeGeometries(geos, false);
  g.applyMatrix4(frameOf(doc).invert());   // the frame of the figure -> the skin's own space, where its bind matrices start
  g.computeVertexNormals();
  const n = g.getAttribute('position').count, J = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  let at = 0;
  for (const [j, count] of bones) for (let i = 0; i < count; i++, at++) { J[at * 4] = j; W[at * 4] = 1; }
  const buffer = root.listBuffers()[0];
  const acc = (arr, type) => doc.createAccessor().setArray(arr).setType(type).setBuffer(buffer);
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', acc(new Float32Array(g.getAttribute('position').array), 'VEC3'))
    .setAttribute('NORMAL', acc(new Float32Array(g.getAttribute('normal').array), 'VEC3'))
    .setAttribute('COLOR_0', acc(new Float32Array(g.getAttribute('color').array), 'VEC3'))
    .setAttribute('JOINTS_0', acc(J, 'VEC4'))
    .setAttribute('WEIGHTS_0', acc(W, 'VEC4'))
    .setMaterial(doc.createMaterial(LOOK + name).setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(roughness).setMetallicFactor(0));
  const node = doc.createNode(LOOK + name).setMesh(doc.createMesh(LOOK + name).addPrimitive(prim)).setSkin(skin)
    .setTranslation(body.getTranslation()).setRotation(body.getRotation()).setScale(body.getScale());
  const parent = body.getParentNode();
  if (parent) parent.addChild(node); else for (const scene of root.listScenes()) if (scene.listChildren().includes(body)) scene.addChild(node);
  return node;
}

// ---------- a texture recoloured ----------

/** Texels of the gutter round the islands of a recoloured texture padded again from their edges. */
const PAD = 8;
/** The blur (sigma, px) of the edges of a recoloured texture's turned texels: those more than EDGE (|dR|+|dG|+|dB|) off a neighbour. */
const SOFTEN = 0.7, EDGE = 60;
/** The mark in a material's extras that its texture is recoloured already. */
const RECOLOURED = 'lookRecoloured';
/** How many times one texel may be turned in a run, rule after rule. */
const CHAIN = 8;
const hsl = (r, g, b) => { const c = new THREE.Color(r / 255, g / 255, b / 255); return c.getHSL({}); };   // on sRGB bytes as they are

/**
 * Recolours the texture of `material`: each texel whose colour `rule.when({ h, s, l })` takes (h in 0..1) - and, with
 * `rule.where(p)`, only on the faces whose centre `p` (bind pose, world; `p.bone` - the joint that carries the face most) it takes - turned by `rule.to({ h, s, l })`;
 * a rule with `fill: true` instead paints the texel out: it takes the colour of the texels round it that no rule paints out
 * (a pair of glasses drawn on a face gives way to the face); with `fill: { when }` - the mean colour of the texels of the
 * same place that `fill.when` takes. `spare: { when, px }` keeps from it every texel within `px`
 * of a texel `spare.when` takes (the eyes behind the glasses). A rule with `faces: { seed, share, through, min }` turns
 * whole faces, when the rules before it are done: a face of its place with at least `share` of its texels of a colour
 * `seed` takes, and each face of its place touching one of them with at least `min` of its texels of a colour `through`
 * takes, and so on - on those faces every texel `when` takes (the specks a recolour by threshold leaves on a lock of her
 * hair, and the lock beside it that had no colour of a rule at all); the rules after it see what it turned.
 * Returns how many texels were turned.
 */
export async function recolour(doc, body, material, rules) {
  const parts = body.filter(({ prim }) => prim.getMaterial()?.getName() === material);
  const tex = parts[0]?.prim.getMaterial().getBaseColorTexture();
  if (!tex) throw new Error(`no texture of the material "${material}"`);
  // a texture recoloured once is not recoloured again: its softened edges would fall under the rules (a run is idempotent;
  // to change a rule, run it on the model's source as the pack gave it)
  const mat = parts[0].prim.getMaterial();
  if (mat.getExtras()?.[RECOLOURED]) return 0;
  const { data, info } = await sharp(Buffer.from(tex.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const before = Buffer.from(data);
  // the texels each face covers, with the face's centre: only for the rules with a place
  const placed = rules.some((r) => r.where || r.faces);
  const near = (when, px) => {   // texels within px of a texel `when` takes
    const hit = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (!when(hsl(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]))) continue;
      const x = i % W, y = (i / W) | 0;
      for (let dy = -px; dy <= px; dy++) for (let dx = -px; dx <= px; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) hit[Y * W + X] = 1; }
    }
    return hit;
  };
  const where = placed ? new Int32Array(W * H).fill(-1) : null, centres = [], corners = [];
  if (placed) for (const { node, prim, at } of parts) {
    const uv = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices();
    const joints = node.getSkin()?.listJoints().map((j) => j.getName()) ?? [], J = prim.getAttribute('JOINTS_0'), Wt = prim.getAttribute('WEIGHTS_0');
    const boneOf = (ids, c) => {   // the joint that carries the face most, and each joint's mean weight on it
      c.weights = {};
      if (!J) return null;
      const sum = {};
      for (const i of ids) { const js = J.getElement(i, []), ws = Wt.getElement(i, []); for (let k = 0; k < 4; k++) sum[js[k]] = (sum[js[k]] ?? 0) + ws[k]; }
      for (const [j, w] of Object.entries(sum)) c.weights[joints[j]] = w / 3;
      return joints[Object.entries(sum).sort((a, b) => b[1] - a[1])[0][0]];
    };
    const n = idx ? idx.getCount() : at.length / 3;
    for (let f = 0; f < n; f += 3) {
      const ids = [0, 1, 2].map((k) => (idx ? idx.getScalar(f + k) : f + k));
      const c = ids.reduce((s, i) => s.add(new THREE.Vector3().fromArray(at, i * 3)), new THREE.Vector3()).divideScalar(3);
      c.bone = boneOf(ids, c);
      const face = centres.push(c) - 1;
      corners.push(ids.map((i) => `${at[i * 3].toFixed(5)},${at[i * 3 + 1].toFixed(5)},${at[i * 3 + 2].toFixed(5)}`));   // for the faces it touches
      const t = ids.map((i) => { const [u, v] = uv.getElement(i, []); return [u * W, v * H]; });
      const x0 = Math.max(0, Math.floor(Math.min(...t.map((p) => p[0])))), x1 = Math.min(W - 1, Math.ceil(Math.max(...t.map((p) => p[0]))));
      const y0 = Math.max(0, Math.floor(Math.min(...t.map((p) => p[1])))), y1 = Math.min(H - 1, Math.ceil(Math.max(...t.map((p) => p[1]))));
      const area = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1]);
      if (Math.abs(area) < 1e-9) continue;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((t[1][0] - px) * (t[2][1] - py) - (t[2][0] - px) * (t[1][1] - py)) / area;
        const w1 = ((t[2][0] - px) * (t[0][1] - py) - (t[0][0] - px) * (t[2][1] - py)) / area;
        if (w0 >= -0.02 && w1 >= -0.02 && 1 - w0 - w1 >= -0.02) where[y * W + x] = face;
      }
    }
  }
  const out = new THREE.Color(), spared = new Map(rules.filter((r) => r.spare).map((r) => [r, near(r.spare.when, r.spare.px)]));
  const hole = new Uint8Array(W * H), took = new Uint8Array(W * H);
  const paint = (i, rule, c) => {
    const to = rule.to(c, where?.[i] >= 0 ? centres[where[i]] : null);   // the face's centre too, for a rule painting by place (stripes)
    out.setHSL(((to.h % 1) + 1) % 1, Math.min(1, Math.max(0, to.s)), Math.min(1, Math.max(0, to.l)));
    data[i * 4] = Math.round(out.r * 255); data[i * 4 + 1] = Math.round(out.g * 255); data[i * 4 + 2] = Math.round(out.b * 255);
    took[i] = 1;
  };
  const colourAt = (i) => hsl(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  // a texel turned is looked at again until no rule takes it (up to CHAIN times): a run gives at once what runs over its own
  // output would (her dress's blue by her hair on her shoulders turns golden like it)
  const byTexel = (list) => {
    for (let i = 0; i < W * H; i++) {
      for (let step = 0; step < CHAIN; step++) {
        const c = colourAt(i);
        const rule = list.find((r) => r.when(c) && !(r.where && (where[i] < 0 || !r.where(centres[where[i]]))) && !spared.get(r)?.[i]);
        if (!rule) break;
        took[i] = 1;
        if (rule.fill === true) { hole[i] = 1; break; }
        if (rule.fill) { (rule.texels ??= []).push(i); break; }
        paint(i, rule, c);
        if (rule.final) break;   // a rule that says so: its colour is not looked at again
      }
    }
  };
  const byFace = (rule) => {
    const { seed, share, through, min } = rule.faces, n = centres.length;
    const all = new Uint32Array(n), seeded = new Uint32Array(n), passing = new Uint32Array(n);
    for (let i = 0; i < W * H; i++) {
      const f = where[i];
      if (f < 0) continue;
      const c = colourAt(i);
      all[f]++; if (seed(c)) seeded[f]++; if (through(c)) passing[f]++;
    }
    const at = new Map();   // a corner's place -> the faces on it
    corners.forEach((ks, f) => ks.forEach((k) => (at.get(k) ?? at.set(k, []).get(k)).push(f)));
    const mine = new Uint8Array(n), queue = [];
    for (let f = 0; f < n; f++) if (all[f] && rule.where(centres[f]) && seeded[f] >= share * all[f]) { mine[f] = 1; queue.push(f); }
    while (queue.length) {
      for (const k of corners[queue.pop()]) for (const g of at.get(k)) {
        if (mine[g] || !all[g] || !rule.where(centres[g]) || passing[g] < min * all[g]) continue;
        mine[g] = 1; queue.push(g);
      }
    }
    for (let i = 0; i < W * H; i++) {
      if (where[i] < 0 || !mine[where[i]]) continue;
      const c = colourAt(i);
      if (rule.when(c)) paint(i, rule, c);
    }
  };
  for (let from = 0; from < rules.length;) {
    const next = rules.findIndex((r, k) => k >= from && r.faces), to = next < 0 ? rules.length : next;
    if (to > from) byTexel(rules.slice(from, to));
    if (next >= 0) byFace(rules[next]);
    from = to + 1;
  }
  const turned = took.reduce((a, b) => a + b, 0);
  // a fill of a colour of the place: the mean of the place's texels `fill.when` takes (the skin round a pair of glasses)
  for (const rule of rules.filter((r) => r.fill && r.fill !== true && r.texels)) {
    const sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < W * H; i++) {
      if (where[i] < 0 || !rule.where(centres[where[i]]) || !rule.fill.when(hsl(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]))) continue;
      for (let k = 0; k < 3; k++) sum[k] += data[i * 4 + k];
      n++;
    }
    if (!n) throw new Error('no texel of the fill\'s colour in its place');
    // `fill.grow` px round them too (the edges a texture's filtering blends in), but no texel `fill.keep` takes
    const grown = new Set(rule.texels), sp = spared.get(rule);
    for (const i of rule.fill.grow ? rule.texels : []) {
      const x = i % W, y = (i / W) | 0;
      for (let dy = -rule.fill.grow; dy <= rule.fill.grow; dy++) for (let dx = -rule.fill.grow; dx <= rule.fill.grow; dx++) {
        const X = x + dx, Y = y + dy, j = Y * W + X;
        if (X < 0 || Y < 0 || X >= W || Y >= H || grown.has(j) || sp?.[j] || where[j] < 0 || !rule.where(centres[where[j]])) continue;
        if (rule.fill.keep?.(hsl(data[j * 4], data[j * 4 + 1], data[j * 4 + 2]))) continue;
        grown.add(j);
      }
    }
    rule.texels = [...grown];
    for (const i of rule.texels) data.set(sum.map((v) => Math.round(v / n)), i * 4);
    delete rule.texels;
  }
  // the holes filled from their edges inwards: each texel the mean of its neighbours already known
  for (let left = turned, pass = 0; left > 0 && pass < 256; pass++) {
    const now = [];
    for (let i = 0; i < W * H; i++) {
      if (!hole[i]) continue;
      const x = i % W, y = (i / W) | 0, sum = [0, 0, 0];
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, j = Y * W + X;
        if ((dx || dy) && X >= 0 && Y >= 0 && X < W && Y < H && !hole[j]) { for (let k = 0; k < 3; k++) sum[k] += data[j * 4 + k]; n++; }
      }
      if (n) now.push([i, sum.map((v) => Math.round(v / n))]);
    }
    for (const [i, rgb] of now) { data.set(rgb, i * 4); hole[i] = 0; }
    left -= now.length;
    if (!now.length) break;
  }
  if (process.env.LOOKS_DEBUG) console.log('recolour', material, 'turned', turned);
  if (!turned) return 0;   // nothing of a rule's colour left: the texture as it was, byte for byte
  // the gutter round the islands padded again from their edges, PAD px out: a turned island against the old colour of its
  // gutter is a hard seam - the filtering blends the old colour in at its edges, and WebP compression loses it
  // (sky/lazur 44.6 -> 33.8 dB under tools/assets.test.mjs before the padding)
  if (where) {
    const known = Uint8Array.from(where, (f) => (f >= 0 ? 1 : 0));
    for (let pass = 0; pass < PAD; pass++) {
      const now = [];
      for (let i = 0; i < W * H; i++) {
        if (known[i]) continue;
        const x = i % W, y = (i / W) | 0, sum = [0, 0, 0];
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx, Y = y + dy, j = Y * W + X;
          if ((dx || dy) && X >= 0 && Y >= 0 && X < W && Y < H && known[j]) { for (let k = 0; k < 3; k++) sum[k] += data[j * 4 + k]; n++; }
        }
        if (n) now.push([i, sum.map((v) => Math.round(v / n))]);
      }
      for (const [i, rgb] of now) { data.set(rgb, i * 4); known[i] = 1; }
    }
  }
  // the edges of what was turned softened (SOFTEN px of blur): a recolour by threshold leaves jagged texels, and two
  // islands turned far apart in colour lie edge to edge in the atlas - a hard chroma edge that WebP's halved colour
  // resolution cannot keep at any quality (sky/lazur 35.2 dB at quality 90, 35.9 at 100; 39.6 softened)
  const blurred = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).blur(SOFTEN).raw().toBuffer();
  const changed = (i) => data[i * 4] !== before[i * 4] || data[i * 4 + 1] !== before[i * 4 + 1] || data[i * 4 + 2] !== before[i * 4 + 2];
  const soft = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const j = Y * W + X;
      if (!changed(i) && !changed(j)) continue;
      if (Math.abs(data[i * 4] - data[j * 4]) + Math.abs(data[i * 4 + 1] - data[j * 4 + 1]) + Math.abs(data[i * 4 + 2] - data[j * 4 + 2]) > EDGE) { soft.push(i); break; }
    }
  }
  for (const i of soft) for (let k = 0; k < 3; k++) data[i * 4 + k] = blurred[i * 4 + k];
  mat.setExtras({ ...mat.getExtras(), [RECOLOURED]: true });
  const mime = tex.getMimeType();
  const img = sharp(data, { raw: { width: W, height: H, channels: 4 } }).removeAlpha();
  tex.setImage(new Uint8Array(mime === 'image/webp' ? await img.webp({ lossless: true }).toBuffer() : await img.png().toBuffer()));
  return turned;
}

/**
 * Presses back onto the figure the faces of `material` drawn in a colour `when({ h, s, l })` takes - at `min` of the four
 * points sampled (its centre and its corners, a little in) - whose centre `where(p)` takes, but none within `spare.px`
 * texels of a texel `spare.when` takes: each of their vertices goes back along -z onto the first other face behind it (a
 * pair of glasses that stands off a face lies down on it; the eyes behind them stay). No face is removed - a face cut
 * would leave a hole through the figure. Returns how many vertices moved.
 */
export async function pressBack(doc, body, material, { when, where, spare = null, min = 2 }) {
  let moved = 0, offFaces = 0, offCount = 0;
  const back = frameOf(doc).invert();
  for (const { prim, at } of body.filter(({ prim }) => prim.getMaterial()?.getName() === material)) {
    const { data, info } = await sharp(Buffer.from(prim.getMaterial().getBaseColorTexture().getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const W = info.width, H = info.height, uv = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices();
    const texel = (u, v) => Math.min(H - 1, Math.max(0, Math.floor(v * H))) * W + Math.min(W - 1, Math.max(0, Math.floor(u * W)));
    const colour = (i) => hsl(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]);
    const spared = (i) => {
      if (!spare) return false;
      const x = i % W, y = (i / W) | 0;
      for (let dy = -spare.px; dy <= spare.px; dy++) for (let dx = -spare.px; dx <= spare.px; dx++) {
        const X = x + dx, Y = y + dy;
        if (X >= 0 && Y >= 0 && X < W && Y < H && spare.when(colour(Y * W + X))) return true;
      }
      return false;
    };
    const off = new Set(), rest = [];
    for (let f = 0; f < idx.getCount(); f += 3) {
      const ids = [0, 1, 2].map((k) => idx.getScalar(f + k));
      const c = ids.reduce((acc, i) => acc.add(new THREE.Vector3().fromArray(at, i * 3)), new THREE.Vector3()).divideScalar(3);
      let standsOff = false;
      if (where(c)) {
        const t = ids.map((i) => uv.getElement(i, [])), mid = [0, 1].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3);
        const points = [mid, ...t.map((p) => [0, 1].map((k) => p[k] * 0.8 + mid[k] * 0.2))].map(([u, v]) => texel(u, v));
        standsOff = points.filter((i) => when(colour(i))).length >= min && !points.some(spared);
      }
      if (standsOff) { ids.forEach((i) => off.add(i)); offFaces++; } else rest.push(...ids);
    }
    // the figure without them, to cast the rays on
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)).setIndex(rest.filter((_, k) => ![0, 1, 2].every((j) => off.has(rest[k - (k % 3) + j]))));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
    const pos = prim.getAttribute('POSITION'), v = new THREE.Vector3();
    // the vertices are moved by their place: a vertex the texture's seams split is one place, moved whole
    const key = (i) => `${Math.round(at[i * 3] * 1e5)},${Math.round(at[i * 3 + 1] * 1e5)},${Math.round(at[i * 3 + 2] * 1e5)}`;
    const places = new Map();
    for (let i = 0; i < at.length / 3; i++) { const k = key(i); if (!places.has(k)) places.set(k, []); places.get(k).push(i); }
    const todo = new Map([...off].map((i) => [key(i), places.get(key(i))]));
    offCount += todo.size;
    const to = new Map();
    for (const [k, ids] of todo) {
      v.fromArray(at, ids[0] * 3);
      ray.set(v.clone().add(new THREE.Vector3(0, 0, 0.001)), new THREE.Vector3(0, 0, -1));
      ray.far = 0.1;
      // the deepest surface within reach: the face under the rim, not the rim's own back
      const hits = ray.intersectObject(mesh, false);
      // one pressed already lies 2 mm off the face: a second run leaves it
      if (hits.length && v.z - hits[hits.length - 1].point.z > 0.006) to.set(k, hits[hits.length - 1].point.clone().add(new THREE.Vector3(0, 0, 0.002)));
    }
    for (const [k, p] of to) for (const i of todo.get(k)) {
      p.toArray(at, i * 3);
      pos.setElement(i, p.clone().applyMatrix4(back).toArray());
      moved++;
    }
  }
  if (process.env.LOOKS_DEBUG) console.log('pressBack: faces off', offFaces, 'vertices', offCount, 'moved', moved);
  return moved;
}

/**
 * Takes out of the figure the faces of `material` whose centre `where(p)` takes (`p.bone` - the joint that carries the
 * face most, `p.weights` - each joint's mean weight on it): a part the look replaces (a fairy's clear wings). Returns how many were taken; none left - the file as it was.
 */
export function cut(body, material, where) {
  let cutFaces = 0;
  for (const { node, prim, at } of body.filter(({ prim }) => prim.getMaterial()?.getName() === material)) {
    const idx = prim.getIndices(), joints = node.getSkin()?.listJoints().map((j) => j.getName()) ?? [];
    const J = prim.getAttribute('JOINTS_0'), Wt = prim.getAttribute('WEIGHTS_0'), keep = [];
    for (let f = 0; f < idx.getCount(); f += 3) {
      const ids = [0, 1, 2].map((k) => idx.getScalar(f + k)), sum = {};
      if (J) for (const i of ids) { const js = J.getElement(i, []), ws = Wt.getElement(i, []); for (let k = 0; k < 4; k++) sum[js[k]] = (sum[js[k]] ?? 0) + ws[k]; }
      const p = ids.reduce((acc, i) => acc.add(new THREE.Vector3().fromArray(at, i * 3)), new THREE.Vector3()).divideScalar(3);
      p.bone = J ? joints[Object.entries(sum).sort((a, b) => b[1] - a[1])[0][0]] : null;
      p.weights = Object.fromEntries(Object.entries(sum).map(([j, w]) => [joints[j], w / 3]));   // each joint's mean weight over its corners
      if (where(p)) cutFaces++; else keep.push(...ids);
    }
    if (keep.length * 1 !== idx.getCount()) idx.setArray(new (idx.getArray().constructor)(keep));
  }
  if (process.env.LOOKS_DEBUG) console.log('cut: faces', cutFaces);
  return cutFaces;
}

// ---------- the looks ----------

const BALL = (r, d = 12) => new THREE.SphereGeometry(r, d, Math.max(6, d * 0.75));
const CYL = (r1, r2, h, d = 12) => new THREE.CylinderGeometry(r1, r2, h, d);
/** Her hair: on her head, at her nape, and its locks down her back and beside her shoulders (her dress has bare shoulders). */
const HAIR = (p) => p.bone === 'Head' || (p.bone === 'Spine' && ((p.y > 1.3 && p.z < 0.02) || (p.y > 1.05 && p.z < -0.08))) ||
  (['Spine', 'ArmL', 'ArmR'].includes(p.bone) && p.y > 1.05 && Math.abs(p.x) > 0.14);
/** Her hair's chestnut as her look paints it, and her skin as the model's texture has it. */
const CHESTNUT = ({ h, s, l }) => h > 0.02 && h < 0.1 && s > 0.3 && l < 0.47;
const SKIN = ({ h, s, l }) => h < 0.11 && s > 0.15 && l > 0.5;
/** Her face, from her chin to her brow. */
const FACE = (p) => p.z > 0.04 && Math.abs(p.x) < 0.16 && p.y > 1.4 && p.y < 1.76;
/** A five-pointed star facing +z: outer and inner radius, thickness. */
const STAR = (R, r, depth) => {
  const s = new THREE.Shape();
  for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r : R; s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
};

/** Each resident's look: its source file and what is done to it. */
export const LOOKS = {
  // the good dragon (the review: his grey horns and fangs read «a goblin»): cheeks of a kind child's drawing; his horns
  // and fangs cream are the tint of the material Dragon_Horn (src/worlds/residents.ts GROMYKHALO_COLOURS), not here
  gromykhalo: {
    file: 'models-src/sky/gromykhalo.glb',
    async apply(doc, body) {
      const eyes = boxOf(body, 'Eye_White');
      const parts = [-1, 1].map((s) => {
        // under each eye and out to the side of the snout, on its skin
        const p = surface(body, { x: s * 0.42, y: eyes.min.y - 0.03, r: 0.07, material: 'Dragon_Main' });
        return shape(BALL(0.15, 14), '#ff8fa8', { at: [p.x, p.y, p.z - 0.02], scale: [1, 0.62, 0.38], rot: [0, s * 0.45, 0] });
      });
      putOn(doc, 'things', { Head: parts }, { roughness: 0.9 });
    },
  },
  // the crab cook (the review: a red crab by a mermaid is the film's crab; his white blob does not read a cook's cap):
  // the shell blue-violet, a cook's cap over the blob, a ladle in his right pincer
  kleshnya: {
    file: 'models-src/sea/kleshnya.glb',
    async apply(doc, body) {
      // the reds and oranges of the shell, legs and claws -> a blue-violet, their light kept (the belly's cream stays)
      await recolour(doc, body, 'Material_0', [{ when: ({ h, s }) => (h < 0.11 || h > 0.93) && s > 0.28, to: ({ s, l }) => ({ h: 0.73, s: Math.min(0.5, s * 0.65), l: l * 0.6 + 0.36 }) }]);
      const top = surface(body, { x: 0, y: 1.5, r: 0.25 });
      // the cap: a tall band, and the puffs of its top - a cook's toque, not a cloud
      const cx = top.x, cz = top.z - 0.1, base = top.y - 0.14;   // the band's foot stands on the shell between the stalks of the eyes, not over them
      const band = shape(CYL(0.12, 0.11, 0.2, 18), '#fbfbf7', { at: [cx, base + 0.1, cz] });
      const puffs = [[0, 0.27, 0, 0.12], [-0.09, 0.22, 0.03, 0.09], [0.09, 0.22, 0.03, 0.09], [0, 0.22, -0.09, 0.09], [0, 0.22, 0.09, 0.09]]
        .map(([x, y, z, r]) => shape(BALL(r, 12), '#ffffff', { at: [cx + x, base + y, cz + z] }));
            // the ladle in his right pincer: a long handle up out of it, its bowl at the top, of tin
      const tip = surface(body, { x: 0.62, y: 1.45, r: 0.12 });
      const handle = shape(CYL(0.022, 0.022, 0.6, 8), '#b98a52', { at: [tip.x, tip.y + 0.12, tip.z + 0.02], rot: [0.15, 0, -0.12] });
      const bowl = shape(new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#c8ced8', { at: [tip.x + 0.05, tip.y + 0.43, tip.z + 0.07] });
      putOn(doc, 'things', { Body: [band, ...puffs], PinchR: [handle, bowl] }, { roughness: 0.8 });
    },
  },
  // the star-gazer (the review: hat, glasses and beard read a famous wizard): no glasses, his purple a night blue,
  // a moon on his hat, a telescope in his hand
  mertsal: {
    file: 'models-src/sky/mertsal.glb',
    async apply(doc, body) {
      // the glasses' rims and arms (near-black, standing off the face) pressed back onto it; the eyes behind them spared
      await pressBack(doc, body, 'Material_0', { min: 1, when: ({ s, l }) => l < 0.45 && s < 0.5, where: (p) => p.y > 1.2 && p.y < 1.48 && p.z > 0,
        spare: { when: ({ h, s, l }) => h > 0.02 && h < 0.12 && s > 0.45 && l > 0.12 && l < 0.45, px: 3 } });
      await recolour(doc, body, 'Material_0', [
        // what is left of them, on the face, the face's own skin
        { when: ({ h, s, l }) => l < 0.6 && s < 0.55 && !(h > 0.7 && h < 0.96 && s > 0.15), where: (p) => p.y > 1.2 && p.y < 1.44 && p.z > 0, fill: { when: ({ h, s, l }) => h > 0.02 && h < 0.1 && s > 0.45 && l > 0.5 && l < 0.8, grow: 3, keep: ({ l }) => l > 0.78 },
          spare: { when: ({ h, s, l }) => h > 0.02 && h < 0.12 && s > 0.45 && l > 0.12 && l < 0.45, px: 2 } },
        // his mantle and hat: not a famous wizard's blue (the lead's review of 2026-12-10) - a deep sea-green
        { when: ({ h, s }) => h > 0.74 && h < 0.96 && s > 0.22, to: ({ s, l }) => ({ h: 0.47, s: Math.min(0.62, s * 0.95), l: l * 0.95 + 0.03 }) },
      ]);
      // a big gold star on the front of his hat (a crescent there read as the letter «C»); the gold clasp on his beard
      // is gone: it was no thing of his story and read as a reel of gold thread hanging off it (the lead's review, 2026-12-15)
      const hat = surface(body, { x: 0, y: 1.6, r: 0.06 });
      // sunk a little into the cloth and leaning back with the cone, so it lies on the hat and does not stand off it
      const star = shape(STAR(0.075, 0.032, 0.022), '#ffd75a', { at: [hat.x, hat.y, hat.z - 0.012], rot: [-0.22, 0, 0] });
            // the telescope in his right hand (-x): three tubes, wide to narrow, pointing up and out
      const hand = surface(body, { x: -0.33, y: 0.68, r: 0.05 }).add(new THREE.Vector3(0, 0, 0.02));   // his hand on his hip
      const dir = new THREE.Vector3(-0.35, 1, 0.25).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const rot = new THREE.Euler().setFromQuaternion(q).toArray().slice(0, 3);
      const tubes = [[0.045, 0.2, -0.02, '#7a4a26'], [0.035, 0.16, 0.15, '#d9a640'], [0.026, 0.12, 0.28, '#7a4a26']]
        .map(([r, h, off, col]) => shape(CYL(r, r, h, 12), col, { at: hand.clone().addScaledVector(dir, off).toArray(), rot }));
      const rim = shape(CYL(0.052, 0.052, 0.025, 12), '#d9a640', { at: hand.clone().addScaledVector(dir, -0.12).toArray(), rot });
      putOn(doc, 'things', { Head: [star], ForeR: [...tubes, rim] }, { roughness: 0.45 });
    },
  },
  // the fairy of the clouds (the review: pale blue hair and a white dress read a famous ice queen; the lead's of 2026-12-10:
  // golden hair, an icy dress and clear wings still do): chestnut hair, a sky-blue dress with a gold hem,
  // round wings of cloud in place of her clear ones, a wreath of little clouds with a star
  lazur: {
    file: 'models-src/sky/lazur.glb',
    async apply(doc, body) {
      await recolour(doc, body, 'Material_0', [
        // her hair, chestnut: its blues (saturated - the bluish shadows of her face are not), and its bluish whites at her
        // nape and in her locks (not by her eyes; her brow is skin)
        { when: ({ h, s, l }) => h > 0.5 && h < 0.7 && s > 0.45 && l > 0.3, where: HAIR, final: true,
          to: ({ l }) => ({ h: 0.055, s: 0.45, l: Math.min(0.4, l * 0.43) }) },
        { when: ({ h, s, l }) => h > 0.45 && h < 0.72 && l > 0.7 && s < 0.5, where: (p) => HAIR(p) && (p.z < -0.02 || p.y < 1.4), final: true,
          to: ({ l }) => ({ h: 0.055, s: 0.42, l: Math.min(0.44, l * 0.46) }) },
        // its cream locks (a light, saturated cream, as the lights of her face are: not on her face)
        { when: ({ h, s, l }) => h > 0.09 && h < 0.18 && s > 0.35 && l > 0.8, where: (p) => HAIR(p) && !FACE(p), final: true,
          to: ({ l }) => ({ h: 0.055, s: 0.42, l: Math.min(0.44, l * 0.46) }) },
        // and its pure whites behind, at her nape
        { when: ({ s, l }) => s < 0.15 && l > 0.7, where: (p) => HAIR(p) && p.z < -0.05, final: true,
          to: ({ l }) => ({ h: 0.055, s: 0.42, l: Math.min(0.44, l * 0.46) }) },
        // her brow over her eyes, lighter than her cheeks (it read white under the light from above), in the tone of her cheeks
        { when: ({ h, s, l }) => h < 0.14 && s > 0.15 && l > 0.85, where: (p) => FACE(p) && p.y > 1.66, final: true,
          to: ({ l }) => ({ h: 0.062, s: 0.45, l: 0.79 + (l - 0.85) * 0.5 }) },
        // the grey-blue shades at the edges of her face (at her temples, under her jaw: a blue spot by her hair), warm
        { when: ({ h, s }) => h > 0.42 && h < 0.75 && s > 0.05, where: (p) => FACE(p) && p.z < 0.1, final: true,
          to: ({ s, l }) => ({ h: 0.05, s: Math.max(0.3, s), l }) },
        // the rest of its locks: the specks of white, cream and blue the thresholds left on a lock already chestnut, and the
        // locks beside them that had no colour of a rule (her skin stops it: her neck, her bare shoulders)
        { faces: { seed: CHESTNUT, share: 0.15, through: (c) => !SKIN(c), min: 0.5 }, when: (c) => !CHESTNUT(c),
          where: (p) => HAIR(p) && !FACE(p), final: true, to: ({ l }) => ({ h: 0.055, s: 0.42, l: Math.min(0.44, l * 0.46) }) },
        // her dress: the whites of her body, over the hem, sky blue
        { when: ({ s, l }) => l > 0.6 && (s < 0.3 || l > 0.86), where: (p) => (p.bone === 'Spine' || p.bone === 'Root') && p.y > 0.42 && p.y < 1.3, final: true,
          to: ({ l }) => ({ h: 0.57, s: 0.62, l: l * 0.78 }) },
        // its hem gold
        { when: ({ s, l }) => l > 0.6 && (s < 0.3 || l > 0.86), where: (p) => (p.bone === 'Spine' || p.bone === 'Root') && p.y <= 0.42, final: true,
          to: ({ l }) => ({ h: 0.12, s: 0.7, l: Math.min(0.72, l * 0.75) }) },
      ]);
      // her clear wings gone; in their place round wings of cloud, on her back
      cut(body, 'Material_0', (p) => (p.weights.WingL ?? 0) + (p.weights.WingR ?? 0) > 0.05);   // their roots too, which her head and back carry most
      const puffs = [];
      for (const [bone, side] of [['WingL', 1], ['WingR', -1]]) {
        const c = jointAt(doc, bone).add(new THREE.Vector3(side * 0.3, -0.15, -0.06));   // out beside her shoulders
        puffs.push(...[[0, 0, 0.15], ...[0, 1, 2, 3, 4, 5].map((k) => { const a = (k / 6) * Math.PI * 2; return [Math.cos(a) * 0.17, Math.sin(a) * 0.15, 0.1]; })]
          .map(([dx, dy, r], k) => shape(BALL(r, 10), k % 2 ? '#dcebff' : '#ffffff', { at: [c.x + dx, c.y + dy, c.z], scale: [1, 1, 0.55] })));
      }
      // the wreath: five little clouds round the top of her head, a gold star at the front
      const top = boxOf(body, 'Material_0').max.y;   // the top of her hair
      const crown = new THREE.Vector3(0, top - 0.06, -0.04);
      const clouds = [0, 1, 2, 3, 4].map((k) => {
        const a = (k / 5) * Math.PI * 2 + Math.PI / 2;
        return shape(BALL(0.07, 10), '#ffffff', { at: [crown.x + Math.cos(a) * 0.16, crown.y, crown.z + Math.sin(a) * 0.14], scale: [1.2, 0.85, 1] });
      });
      const star = shape(new THREE.OctahedronGeometry(0.05, 0), '#ffd75a', { at: [crown.x, crown.y + 0.06, crown.z + 0.17], scale: [1, 1, 0.45] });
      putOn(doc, 'things', { Spine: puffs, Head: [...clouds, star] }, { roughness: 0.9 });
    },
  },
  // the gingerbread man (the review: three sweets of red, green and yellow down his front are the film's gingerbread man):
  // his buttons white icing like his zigzags, a bow at his neck
  imbir: {
    file: 'models-src/sweet/imbir.glb',
    async apply(doc, body) {
      await recolour(doc, body, 'Material_0', [
        // the buttons: the bright reds, greens and yellows down his front
        { when: ({ h, s, l }) => s > 0.55 && l > 0.25 && (h < 0.04 || h > 0.94 || (h > 0.13 && h < 0.45)), where: (p) => Math.abs(p.x) < 0.14 && p.z > 0.12 && p.y > 0.7 && p.y < 1.25,
          to: ({ l }) => ({ h: 0.1, s: 0.25, l: Math.min(0.97, 0.72 + l * 0.35) }) },
      ]);
      // the bow: two wings and a knot under his chin
      const neck = surface(body, { x: 0, y: 1.29, r: 0.03 });
      const at = [neck.x, neck.y, neck.z + 0.02];
      const wing = (side) => shape(new THREE.ConeGeometry(0.075, 0.15, 10), '#e8476a', { at: [at[0] + side * 0.075, at[1], at[2]], rot: [0, 0, side * Math.PI / 2], scale: [1, 1, 0.55] });
      const knot = shape(BALL(0.035, 10), '#d63a5e', { at: [at[0], at[1], at[2] + 0.015] });
      putOn(doc, 'things', { Spine: [wing(-1), wing(1), knot] }, { roughness: 0.6 });
    },
  },
  // the sea dragon (the review of 2026-12-10: his dark webbed wings and big black eyes read a famous film's dragon): his
  // wings a sea creature's fins, light turquoise with white rays; the crest down his back lighter
  bulk: {
    file: 'models-src/sea/bulk.glb',
    async apply(doc, body) {
      const WING = (p) => (p.weights.WingL ?? 0) + (p.weights.WingR ?? 0) > 0.3;
      await recolour(doc, body, 'Material_0', [
        // the dark membranes, light turquoise
        { when: ({ l }) => l < 0.42, where: WING, final: true, to: ({ l }) => ({ h: 0.48, s: 0.55, l: 0.62 + l * 0.3 }) },
        // their bright blue ribs, white rays
        { when: ({ s, l }) => s > 0.5 && l >= 0.42, where: WING, final: true, to: ({ l }) => ({ h: 0.5, s: 0.3, l: Math.min(0.95, 0.8 + l * 0.15) }) },
        // the dark teeth of his crest, down his back and tail, a lighter teal
        { when: ({ l }) => l < 0.42, where: (p) => !WING(p) && p.z < -0.1, final: true, to: ({ l }) => ({ h: 0.49, s: 0.5, l: 0.5 + l * 0.3 }) },
      ]);
    },
  },
  // the turtle (the review: an old green turtle with a white beard is a famous film's wise master): a keeper of the ship -
  // a sailor's cap with its two ribbons, a blue-and-white striped kerchief round his neck
  pantsyr: {
    file: 'models-src/sea/pantsyr.glb',
    async apply(doc, body) {
      // his head as its vertices stand (the joint is at its root): their middle, and their top over it
      const verts = carried(body, 'Head', 0.6), head = verts.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(verts.length);
      const neck = jointAt(doc, 'Neck'), top = topOf(body, head.x, head.z, 0.05);
      const c = [top.x, top.y - 0.015, top.z];
      // big enough to read at the distance of play (the lead's look at the game's frames: ×1.5-2)
      const cap = [
        shape(CYL(0.22, 0.2, 0.05, 28), '#fbfbf7', { at: [c[0], c[1] + 0.06, c[2]] }),     // its white crown
        shape(CYL(0.165, 0.175, 0.07, 28), '#1d3b7a', { at: [c[0], c[1], c[2]] }),         // its dark blue band
        ...[-1, 1].map((sx) => shape(new THREE.BoxGeometry(0.04, 0.26, 0.008), '#1d3b7a', // the ribbons down the back
          { at: [c[0] + sx * 0.05, c[1] - 0.11, c[2] - 0.18], rot: [0.45, 0, sx * 0.18] })),
      ];
      // the kerchief: a ring of stripes round the middle of his neck, its knot's ends down at his throat
      const axis = head.clone().sub(neck).normalize(), mid = neck.clone().lerp(head, 0.35), r = girthAt([...carried(body, 'Neck', 0.4), ...verts], mid, axis, 0.03) * 1.05;
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis), rot = new THREE.Euler().setFromQuaternion(q).toArray().slice(0, 3);
      const ring = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => shape(new THREE.TorusGeometry(r, 0.022, 8, 6, Math.PI / 4).rotateZ((k * Math.PI) / 4), k % 2 ? '#ffffff' : '#2f6fd0', { at: mid.toArray(), rot }));
      const under = mid.clone().add(new THREE.Vector3(0, -r - 0.02, 0.02));
      const knot = shape(new THREE.ConeGeometry(0.06, 0.12, 4), '#2f6fd0', { at: [under.x, under.y - 0.03, under.z], rot: [Math.PI, 0, 0], scale: [1, 1, 0.4] });
      putOn(doc, 'things', { Head: cap, Neck: [...ring, knot] }, { roughness: 0.85 });
    },
  },
  // the marmalade strongman (the review: a green bear with a light belly is a famous cartoon bear; matt as plush): his
  // belly the colour of his body, a jelly's glow from inside, a strongman's striped belt, a kettlebell in his right paw
  tyanuchka: {
    file: 'models-src/sweet/tyanuchka.glb',
    async apply(doc, body) {
      await recolour(doc, body, 'Material_0', [
        // the belt (its yellows round his waist): red and white stripes by height
        { when: ({ h, s }) => h > 0.08 && h < 0.2 && s > 0.6, where: (p) => p.y > 0.66 && p.y < 0.9, final: true,
          to: ({ l }, p) => (Math.floor(p.x * 18 + 100) % 2 ? { h: 0.98, s: 0.75, l: 0.5 } : { h: 0.1, s: 0.3, l: 0.92 }) },
        // the belly's pale yellow-green, his body's green
        { when: ({ h, s }) => h > 0.15 && h < 0.29 && s > 0.3, where: (p) => p.z > -0.02 && p.y > 0.4 && p.y < 1.35, final: true,
          to: ({ l }) => ({ h: 0.35, s: 0.6, l: Math.min(0.5, l * 0.95) }) },
        // and under the belt, its yellows too
        { when: ({ h, s }) => h > 0.06 && h < 0.3 && s > 0.3, where: (p) => p.z > -0.05 && p.y > 0.2 && p.y <= 0.66, final: true,
          to: ({ l }) => ({ h: 0.35, s: 0.6, l: Math.min(0.5, l * 0.95) }) },
      ]);
      glowFromInside(doc, 'Material_0', 0.12);
      // the kettlebell, hanging from his right paw: a ball and its handle
      const paw = tipOf(doc, body, 'ForeR');
      const at = paw.clone().add(new THREE.Vector3(-0.08, -0.16, 0.02));
      const bell = [shape(BALL(0.11, 14), '#3b3445', { at: at.toArray() }),
        shape(new THREE.TorusGeometry(0.06, 0.018, 8, 14, Math.PI), '#3b3445', { at: [at.x, at.y + 0.09, at.z] })];
      putOn(doc, 'things', { ForeR: bell }, { roughness: 0.5 });
    },
  },
  // the old miller (the review: a barista or a baker; the lead's of 2026-12-11: a chocolatier, not flour): his hat
  // brown, his waistcoat and apron chocolate with a chocolate bar sewn on, a big cup of cocoa steaming in his right hand
  kakao: {
    file: 'models-src/sweet/kakao.glb',
    async apply(doc, body) {
      await recolour(doc, body, 'Material_0', [
        // the hat: its whites and creams above his brow, a cocoa brown
        { when: ({ l }) => l > 0.6, where: (p) => p.y > 1.74 || (p.y > 1.66 && (Math.abs(p.x) > 0.13 || p.z < 0.02)), final: true,
          to: ({ l }) => ({ h: 0.07, s: 0.45, l: 0.18 + l * 0.2 }) },
        // the front of its brim, over his brow, and its sides and back, which droop to his ears: only its whites (his skin is darker)
        { when: ({ h, l }) => l > 0.8 || (l > 0.74 && h > 0.075), where: (p) => p.y > 1.63 || (p.y > 1.45 && (Math.abs(p.x) > 0.13 || p.z < 0)), final: true, to: ({ l }) => ({ h: 0.07, s: 0.45, l: 0.18 + l * 0.2 }) },
        // the apron: the greys and beiges of his front below the waistcoat, milk chocolate
        { when: ({ s, l }) => s < 0.3 && l > 0.2 && l < 0.85, where: (p) => p.z > 0.05 && p.y > 0.55 && p.y < 1.12, final: true,
          to: ({ l }) => ({ h: 0.06, s: 0.5, l: 0.2 + l * 0.25 }) },
      ]);
      const hips = surface(body, { x: 0, y: 0.85, r: 0.05 });
      // a chocolate bar on the apron: its squares
      const bar = [];
      for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) bar.push(shape(new THREE.BoxGeometry(0.045, 0.04, 0.012), '#4a2412', { at: [hips.x - 0.025 + i * 0.05, hips.y + 0.045 - k * 0.045, hips.z + 0.012] }));
      bar.push(shape(new THREE.BoxGeometry(0.11, 0.14, 0.008), '#2e140a', { at: [hips.x, hips.y, hips.z + 0.004] }));
      // the cup in his right hand: a wide cup, its cocoa, its handle, and the steam over it
      const hand = tipOf(doc, body, 'ForeR');
      // big enough to read at the distance of play (the lead's look at the game's frames: ×1.5, the steam plainer)
      const cup = hand.clone().add(new THREE.Vector3(-0.03, 0.1, 0.08));
      const things = [shape(CYL(0.11, 0.08, 0.16, 20), '#fbf3e6', { at: cup.toArray() }),
        shape(CYL(0.1, 0.1, 0.015, 20), '#5a2a12', { at: [cup.x, cup.y + 0.075, cup.z] }),
        shape(new THREE.TorusGeometry(0.045, 0.015, 6, 12), '#fbf3e6', { at: [cup.x - 0.125, cup.y, cup.z] }),
        ...[[0, 0.15, 0.05], [0.035, 0.25, 0.045], [-0.02, 0.34, 0.04], [0.02, 0.42, 0.032]].map(([dx, dy, r]) => shape(BALL(r, 10), '#ffffff', { at: [cup.x + dx, cup.y + dy, cup.z] }))];
      putOn(doc, 'things', { ForeR: things, Spine: bar }, { roughness: 0.6 });
    },
  },
  // the candy-cane watchman (the review: a boy in striped pyjamas): a watchman's candy-cane staff in his right hand and a
  // gold star badge on his chest
  polosatik: {
    file: 'models-src/sweet/polosatik.glb',
    async apply(doc, body) {
      // The model's own cap is a candy-cane swirl standing off his head (a plank leaning over it, its hook behind): its
      // faces are taken off - every one with a vertex of the head's bone over the skull's ring (r > HEAD_R) or over its
      // crown (y > CROWN_Y) - and a striped cap of our own is put on in its place, its foot on his brow.
      const HEAD_R = 0.165, CROWN_Y = 0.8, HEAD = jointAt(doc, 'Head');
      for (const { node, prim, at } of body) {
        const joints = node.getSkin()?.listJoints().map((j) => j.getName()), j = joints?.indexOf('Head') ?? -1;
        if (j < 0) continue;
        const J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0'), idx = prim.getIndices(), cut = new Set();
        for (let i = 0; i < J.getCount(); i++) {
          const js = J.getElement(i, []), ws = W.getElement(i, []);
          if (!js.some((x, k) => x === j && ws[k] > 0.5)) continue;
          if (Math.hypot(at[i * 3], at[i * 3 + 2]) > HEAD_R && at[i * 3 + 1] > 0.64 || at[i * 3 + 1] > CROWN_Y) cut.add(i);
        }
        if (!idx || !cut.size) continue;
        const keep = [], a = idx.getArray();
        for (let t = 0; t < a.length; t += 3) if (!cut.has(a[t]) && !cut.has(a[t + 1]) && !cut.has(a[t + 2])) keep.push(a[t], a[t + 1], a[t + 2]);
        // what is left of the swirl behind his neck, in pieces of their own (a white plank, a red triangle hanging by itself):
        // the pieces of 12 faces or fewer that lie wholly behind his back plane - the face's own bits (eyes, cheeks, mouth) are in front
        const P = prim.getAttribute('POSITION').getArray(), n = P.length / 3, par = Array.from({ length: n }, (_, i) => i);
        const find = (v) => { while (par[v] !== v) v = par[v] = par[par[v]]; return v; };
        const seen = new Map();
        for (let i = 0; i < n; i++) { const key = `${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`; if (seen.has(key)) par[find(i)] = find(seen.get(key)); else seen.set(key, i); }
        for (let t = 0; t < keep.length; t += 3) { par[find(keep[t + 1])] = find(keep[t]); par[find(keep[t + 2])] = find(keep[t]); }
        const size = new Map(), front = new Map();
        for (let t = 0; t < keep.length; t += 3) {
          const r = find(keep[t]);
          size.set(r, (size.get(r) ?? 0) + 1);
          for (let k = 0; k < 3; k++) front.set(r, Math.max(front.get(r) ?? -9, P[keep[t + k] * 3 + 2]));
        }
        const kept = [];
        for (let t = 0; t < keep.length; t += 3) { const r = find(keep[t]); if (size.get(r) <= 12 && front.get(r) < 0.05) continue; kept.push(keep[t], keep[t + 1], keep[t + 2]); }
        idx.setArray(a instanceof Uint32Array ? new Uint32Array(kept) : new Uint16Array(kept));
      }
      const hand = tipOf(doc, body, 'ArmR'), chest = surface(body, { x: 0, y: 0.45, r: 0.04 });
      // the staff's shaft goes through his fist (the hand's own place), its hook turned out to his side
      const x = hand.x + 0.01, z = hand.z, H = 0.95, seg = 0.08;
      const staff = [];
      for (let k = 0; k * seg < H; k++) staff.push(shape(CYL(0.018, 0.018, seg, 10), k % 2 ? '#ffffff' : '#e8364f', { at: [x, k * seg + seg / 2, z] }));
      // the hook at its top, out to his side, its stripes the same
      for (let k = 0; k < 6; k++) staff.push(shape(new THREE.TorusGeometry(0.06, 0.018, 8, 4, Math.PI / 6).rotateZ((k * Math.PI) / 6), k % 2 ? '#ffffff' : '#e8364f', { at: [x - 0.06, H, z] }));
      const badge = shape(STAR(0.045, 0.02, 0.012), '#ffcb45', { at: [chest.x, chest.y, chest.z + 0.008] });
      // the cap: four stripes of a cone leaning a little back, a white brim and a ball at its tip, its foot a little
      // below the crown so that it sits on his head and not over it
      const cap = [], foot = HEAD.y + 0.15, lean = -0.16;
      for (let k = 0; k < 4; k++) {
        const r0 = 0.16 - k * 0.035, r1 = 0.16 - (k + 1) * 0.035, h = 0.075;
        cap.push(shape(new THREE.CylinderGeometry(r1, r0, h, 16, 1, true), k % 2 ? '#ffffff' : '#e8364f', { at: [0, foot + 0.03 + k * h + h / 2 - k * 0.012, -0.012 - k * 0.012], rot: [lean * 0.5, 0, 0] }));
      }
      cap.push(shape(new THREE.TorusGeometry(0.158, 0.02, 8, 18), '#ffffff', { at: [0, foot + 0.03, 0], rot: [Math.PI / 2 + lean * 0.5, 0, 0] }));
      cap.push(shape(BALL(0.035, 10), '#ffffff', { at: [0, foot + 0.03 + 4 * 0.075 - 0.04, -0.06] }));
      putOn(doc, 'things', { ArmR: staff, Body: [badge], Head: cap }, { roughness: 0.5 });
    },
  },
  // the cloud lamb (the review: a dark face and dark legs under white wool are a famous lamb of clay): wool pure white with
  // a soft glow, his face a light cream-pink, his legs light sky blue - no thing on him (the sky stands at 138 of 140)
  pushok: {
    file: 'models-src/sky/pushok.glb',
    async apply(doc, body) {
      await recolour(doc, body, 'pushok', [
        // the wool's creams, white
        { when: ({ h, s, l }) => l > 0.85 && h > 0.08 && h < 0.17, final: true, to: () => ({ h: 0.6, s: 0.3, l: 0.985 }) },
        // his face's blue-greys, a light cream-pink
        { when: ({ h, s, l }) => h > 0.55 && h < 0.7 && l > 0.45 && l < 0.8, final: true, to: ({ l }) => ({ h: 0.03, s: 0.55, l: 0.8 + (l - 0.45) * 0.3 }) },
        // his legs' dark slate, light sky blue
        { when: ({ h, s, l }) => h > 0.55 && h < 0.75 && l > 0.2 && l <= 0.45, final: true, to: ({ l }) => ({ h: 0.56, s: 0.6, l: 0.72 + l * 0.1 }) },
      ]);
      glowFromInside(doc, 'pushok', 0.15);
    },
  },
};

/** Applies the looks `ids` to their files. */
export async function applyLooks(ids = Object.keys(LOOKS)) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  for (const id of ids) {
    const look = LOOKS[id];
    if (!look) throw new Error(`no look "${id}" (${Object.keys(LOOKS).join(', ')})`);
    const path = join(ROOT, look.file), doc = await io.read(path);
    await look.apply(doc, bodyOf(doc));
    await io.write(path, doc);
    console.log(`${id}: ${look.file} written`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await applyLooks(process.argv.slice(2).length ? process.argv.slice(2) : undefined);
