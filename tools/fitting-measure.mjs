// What the fitting room measures of a thing on her head (tools/fitting.mjs, the `shop` piece of tools/shot.mjs): evaluated
// IN the page of the game, so it is self-contained (no imports, the helpers inside). The caller has dressed her.
//   gap   - m, the best-seated quarter of the band's (its lowest third's) height over the hair's top under each point: a crown
//           that floats over a hairdo has a gap, one that sank has none or less;
//   sides - the same gap on the left, right, front and back of the band alone; `lean` is how far apart the left and the right
//           are (and the front and the back, for a thing that goes all round): a ring crooked on the head sinks on one side
//           and floats on the other while the middle gap passes (the lead 2026-12-15); beyond FIT_LIMITS.side it is crooked;
//   shown - the share of the band that no hair stands over (a hair vertex within 1.2 cm of the band point's way out, 6 cm
//           far): a band in the hair shows nothing.
// A thing is fitted when gap <= FIT_LIMITS.gap and shown >= FIT_LIMITS.shown.
export const FIT_LIMITS = { gap: 0.04, shown: 0.6, side: 0.013 };

export function measureHeadFit(id) {
  const G = __game, T = G.THREE;
  const model = G.hero.model;
  model.updateMatrixWorld(true);
  let body = null, item = null;
  model.traverse((o) => {
    if (o.isSkinnedMesh && o.geometry.getAttribute('_part') && !body) body = o;
    if (o.name === id && !item) item = o;
  });
  if (!body || !item) return { error: `no ${!body ? 'body' : id}` };
  // the hair drawn: the vertices of the hair parts the index uses
  const part = body.geometry.getAttribute('_part'), idx = body.geometry.index.array, seen = new Set(), hair = [], v = new T.Vector3();
  for (let i = 0; i < idx.length; i++) {
    const k = idx[i];
    if (seen.has(k)) continue;
    seen.add(k);
    const p = Math.round(part.getX(k));
    if (p === 1 || (p >= 30 && p < 50)) hair.push(body.getVertexPosition(k, v.clone()).applyMatrix4(body.matrixWorld));
  }
  // the item's points: its vertices in the world, the lowest third by height is the band
  // (its height for the band is its own, in the item's frame: a ring tilted to the hair is not cut by the world's height)
  const pts = [], own = [], toItem = item.matrixWorld.clone().invert();
  item.traverse((m) => {
    if (!m.isMesh) return;
    const pos = m.geometry.getAttribute('position'), step = Math.max(1, Math.floor(pos.count / 600));
    for (let i = 0; i < pos.count; i += step) {
      const w = new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      pts.push(w); own.push(w.clone().applyMatrix4(toItem).y);
    }
  });
  if (!pts.length || !hair.length) return { error: 'empty' };
  const lo = Math.min(...own), hi = Math.max(...own);
  const band = pts.filter((p, i) => own[i] <= lo + (hi - lo) * 0.35);
  const mid = hair.reduce((s, p) => s.add(p), new T.Vector3()).divideScalar(hair.length);
  const CELL = 0.012, key = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;
  const grid = new Set(hair.map((p) => key(p.x, p.y, p.z)));
  const gaps = band.map((p) => { let d = Infinity; for (const h of hair) { const e = h.distanceToSquared(p); if (e < d) d = e; } return Math.sqrt(d); }).sort((a, b) => a - b);
  let free = 0;
  for (const p of band) {
    const out = new T.Vector3(p.x - mid.x, 0.3, p.z - mid.z).normalize();
    let covered = false;
    for (let s = 1; s <= 5 && !covered; s++) covered = grid.has(key(p.x + out.x * s * CELL, p.y + out.y * s * CELL, p.z + out.z * s * CELL));
    if (!covered) free++;
  }
  // in her own frame: x her left-right, z front-back (she faces +z)
  const root = G.hero.root, local = (p) => root.worldToLocal(p.clone());
  const bandL = band.map(local), hairL = hair.map(local);
  const cx = bandL.reduce((s2, p) => s2 + p.x, 0) / bandL.length, cz = bandL.reduce((s2, p) => s2 + p.z, 0) / bandL.length;
  const ringY = bandL.reduce((s2, p) => s2 + p.y, 0) / bandL.length;
  // the gap of a band point is its height over the hair's top under it (within 2 cm sideways), not the nearest distance: a steep
  // hair makes the distance the same over a tilted ring and a level one
  const cells = new Map(), K = 0.02;
  for (const h of hairL) { const k = `${Math.round(h.x / K)},${Math.round(h.z / K)}`; (cells.get(k) ?? cells.set(k, []).get(k)).push(h.y); }
  // the hair the ring rests on: its top under the point that is not above the ring (a tail or a bun standing higher is not it)
  const gaps2 = bandL.map((p) => {
    let top = -Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const y of cells.get(`${Math.round(p.x / K) + a},${Math.round(p.z / K) + b}`) ?? []) if (y <= p.y + 0.012 && y > top) top = y;
    return top === -Infinity ? NaN : p.y - top;
  });
  const gapOf = (pick) => {
    const g = bandL.map((p, i) => [p, i]).filter(([p, i]) => pick(p) && !Number.isNaN(gaps2[i])).map(([, i]) => gaps2[i]).sort((u, v) => u - v);
    return g.length ? g[Math.floor(g.length * 0.75)] : 0;   // the best-seated quarter, as the fit reads it: a bun or a tail through the band is not the seat
  };
  const sides = { left: gapOf((p) => p.x - cx > 0.02), right: gapOf((p) => p.x - cx < -0.02), front: gapOf((p) => p.z - cz > 0.02), back: gapOf((p) => p.z - cz < -0.02) };
  const lean = Math.max(Math.abs(sides.left - sides.right), ['wreath', 'sugar_wreath', 'crown', 'feather_crown'].includes(id) ? Math.abs(sides.front - sides.back) : 0);
  const ok = gaps2.filter((g) => !Number.isNaN(g)).sort((u, v) => u - v);
  return { gap: ok.length ? ok[Math.floor(ok.length * 0.75)] : 0, shown: free / band.length, n: band.length, sides, lean };
}
