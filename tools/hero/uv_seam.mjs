// Her season things (models-src/hero-season/season.glb), after season.py: a triangle of the boots or the wellies that
// reaches across its whole cell of the atlas (the decimation joined the two sides of a seam of the texture) draws the
// cell squeezed into a few pixels - a little square "label" on the cuff (2026-12-16). Its far corner gets a vertex of its
// own with the texture point of the other two; nothing else changes. Free, no Blender; a second run finds nothing.
//   node tools/hero/uv_seam.mjs && npm run assets
import { fileURLToPath } from 'node:url';
import { createIO } from '../assets.mjs';

/** The parts mended (tools/hero/season.json: the boots, the wellies) and how far, in the atlas's 0..1, a triangle of theirs may reach (their cells are 0.25 wide). */
export const SEAM_PARTS = [53, 56], MAX_REACH = 0.075;

const reach = (uv) => Math.max(...[0, 1].map((k) => Math.max(...uv.map((q) => q[k])) - Math.min(...uv.map((q) => q[k]))));
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Mends `doc` in place; returns how many triangles. */
export function mendSeams(doc, parts = SEAM_PARTS, max = MAX_REACH) {
  let mended = 0;
  for (const prim of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
    const uv = prim.getAttribute('TEXCOORD_0'), part = prim.getAttribute('_PART'), indices = prim.getIndices();
    const index = Array.from(indices.getArray()), made = new Map(), added = [];   // added: [vertex copied, its new uv]
    const count = uv.getCount();
    for (let t = 0; t < index.length; t += 3) {
      const v = [index[t], index[t + 1], index[t + 2]];
      if (!parts.includes(Math.round(part.getScalar(v[0])))) continue;
      const at = v.map((i) => uv.getElement(i, []));
      if (reach(at) <= max) continue;
      // the corner farthest from the other two; they give the point it takes
      const c = [0, 1, 2].reduce((best, k) => (far(at[k], at[(k + 1) % 3]) + far(at[k], at[(k + 2) % 3]) > far(at[best], at[(best + 1) % 3]) + far(at[best], at[(best + 2) % 3]) ? k : best), 0);
      const a = at[(c + 1) % 3], b = at[(c + 2) % 3];
      const to = far(a, b) <= max ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : a;
      const corners = far(a, b) <= max ? [c] : [c, (c + 2) % 3];
      for (const k of corners) {
        const key = `${v[k]}:${to}`;
        let n = made.get(key);
        if (n === undefined) { n = count + added.length; added.push([v[k], to]); made.set(key, n); }
        index[t + k] = n;
      }
      mended++;
    }
    if (!added.length) continue;
    for (const name of prim.listSemantics()) {
      const acc = prim.getAttribute(name), was = acc.getArray(), size = acc.getElementSize();
      const out = new was.constructor(was.length + added.length * size);
      out.set(was);
      added.forEach(([from], i) => out.set(was.subarray(from * size, (from + 1) * size), was.length + i * size));
      acc.setArray(out);
    }
    added.forEach(([, to], i) => uv.setElement(count + i, to));
    const Index = count + added.length > 65535 ? Uint32Array : indices.getArray().constructor;
    indices.setArray(new Index(index));
  }
  return mended;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = 'models-src/hero-season/season.glb', io = await createIO(), doc = await io.read(file);
  const n = mendSeams(doc);
  if (n) await io.write(file, doc);
  console.log(`${file}: ${n} triangles mended`);
}
