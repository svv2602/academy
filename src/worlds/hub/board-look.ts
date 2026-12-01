import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STROKES, type Picture } from '../../game/board-finds';

/**
 * The magic board by the Great Tree (src/game/trainer.ts): where it stands - by the roots, off the passages, the spots
 * she arrives at, the tips of the roots and the tour (./board-look.test.ts), as the cauldron (./cauldron-look.ts) - and
 * its shape: a slate in a wooden frame on an easel of three legs, a chalk picture on it and a star over it. Vertex-coloured,
 * drawn in the nests' call (./arch-look.ts): no draw call of its own. `face`: the angle it turns to, its slate away
 * from the trunk, to the glade she comes from.
 */
export const BOARD = { x: 3.6, z: 7.6, r: 0.75, face: Math.atan2(3.6, 7.6) } as const;

const paint = (g: THREE.BufferGeometry, hex: string) => {
  const s = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = s.getAttribute('position').count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  s.setAttribute('color', new THREE.BufferAttribute(col, 3));
  s.deleteAttribute('uv');
  if (s !== g) g.dispose();
  return s;
};

/**
 * The chalk pictures of the slate (LEARN-32, src/game/board-finds.ts): STROKES strokes each, in the order they are
 * drawn - `[x, y, width, height, turn]` on the slate (its middle x 0, y 1.18; it is 0.98 by 0.7). Every picture has the
 * same strokes, boxes alike, so the board keeps its number of vertices and is written again in place (`paintBoard`).
 */
export const PICTURE_STROKES: Record<Picture, readonly (readonly [number, number, number, number, number])[]> = {
  // the cat: its head (two sides, the top, the chin), the ears, the eyes, the whiskers
  cat: [[-0.15, 1.15, 0.03, 0.22, 0], [0.15, 1.15, 0.03, 0.22, 0], [0, 1.26, 0.3, 0.03, 0], [0, 1.04, 0.3, 0.03, 0],
    [-0.1, 1.33, 0.03, 0.14, 0.5], [0.1, 1.33, 0.03, 0.14, -0.5], [-0.06, 1.17, 0.045, 0.045, 0], [0.06, 1.17, 0.045, 0.045, 0],
    [-0.23, 1.11, 0.14, 0.02, 0.2], [0.23, 1.11, 0.14, 0.02, -0.2]],
  // the Great Tree: the ground, the trunk, its two branches, the crown, the crystal over it
  tree: [[0, 0.89, 0.5, 0.03, 0], [-0.04, 1.0, 0.03, 0.22, 0], [0.04, 1.0, 0.03, 0.22, 0], [-0.08, 1.17, 0.03, 0.12, 0.6],
    [0.08, 1.17, 0.03, 0.12, -0.6], [0, 1.12, 0.4, 0.03, 0], [-0.2, 1.23, 0.03, 0.22, 0], [0.2, 1.23, 0.03, 0.22, 0],
    [0, 1.34, 0.4, 0.03, 0], [0, 1.42, 0.06, 0.06, Math.PI / 4]],
  // the cauldron: its rim, sides, bottom, legs, the fire under it, three bubbles
  cauldron: [[0, 1.22, 0.4, 0.03, 0], [-0.18, 1.12, 0.03, 0.2, -0.2], [0.18, 1.12, 0.03, 0.2, 0.2], [0, 1.02, 0.3, 0.03, 0],
    [-0.1, 0.96, 0.03, 0.1, 0.3], [0.1, 0.96, 0.03, 0.1, -0.3], [0, 0.9, 0.42, 0.03, 0],
    [-0.08, 1.29, 0.05, 0.05, Math.PI / 4], [0.03, 1.34, 0.05, 0.05, Math.PI / 4], [0.1, 1.41, 0.05, 0.05, Math.PI / 4]],
  // the rainbow: three arches, each its two sides and its top, and a cloud at its foot
  rainbow: [[-0.32, 1.06, 0.03, 0.22, -0.35], [0, 1.27, 0.46, 0.03, 0], [0.32, 1.06, 0.03, 0.22, 0.35],
    [-0.24, 1.04, 0.03, 0.18, -0.35], [0, 1.2, 0.32, 0.03, 0], [0.24, 1.04, 0.03, 0.18, 0.35],
    [-0.16, 1.02, 0.03, 0.14, -0.35], [0, 1.13, 0.18, 0.03, 0], [0.16, 1.02, 0.03, 0.14, 0.35], [-0.32, 0.93, 0.16, 0.06, 0]],
};
/** The chalk; a stroke not drawn yet is a faint trace of it on the slate - what the next sessions will draw. */
export const CHALK = '#f4f1e6', TRACE = '#3d5a4a';

/**
 * The board's geometry, in the map's metres, standing on y = 0: `picture` with `strokes` of its strokes drawn, the next
 * one `fade` of the way from its trace to the chalk (it shows as a session ends).
 */
export function boardGeometry(picture: Picture = 'cat', strokes = 0, fade = 0): THREE.BufferGeometry {
  const wood = '#a8743e', tilt = -0.18;
  // the easel: two legs in front, leaning back, and one behind
  const legs = [-0.42, 0.42].map((x) => paint(new THREE.BoxGeometry(0.08, 1.7, 0.08).rotateX(tilt).translate(x, 0.84, 0.05), wood));
  const back = paint(new THREE.BoxGeometry(0.07, 1.6, 0.07).rotateX(0.42).translate(0, 0.78, -0.38), wood);
  // the slate in its frame, leaning on the legs, and the ledge under it for the chalk
  const frame = paint(new THREE.BoxGeometry(1.12, 0.84, 0.06).rotateX(tilt).translate(0, 1.18, 0.1), wood);
  const slate = paint(new THREE.BoxGeometry(0.98, 0.7, 0.02).rotateX(tilt).translate(0, 1.18, 0.14), '#2f4a3c');
  const ledge = paint(new THREE.BoxGeometry(1.0, 0.05, 0.12).translate(0, 0.72, 0.2), wood);
  // the picture: its strokes drawn in chalk, the next one coming, the rest traces; a stick of chalk on the ledge
  const trace = new THREE.Color(TRACE), next = `#${trace.clone().lerp(new THREE.Color(CHALK), Math.min(1, Math.max(0, fade))).getHexString()}`;
  const marks = PICTURE_STROKES[picture].slice(0, STROKES).map(([x, y, w, h, turn], i) =>
    paint(new THREE.BoxGeometry(w, h, 0.01).rotateZ(turn).translate(x, y - 1.18, 0).rotateX(tilt).translate(0, 1.18, 0.16), i < strokes ? CHALK : i === strokes ? next : TRACE));
  const stick = paint(new THREE.BoxGeometry(0.14, 0.04, 0.04).translate(0.25, 0.77, 0.22), CHALK);
  // a little gold star on the top of the frame
  const star = paint(new THREE.OctahedronGeometry(0.13, 0).scale(1, 1, 0.45).translate(0, 1.7, 0.02), '#ffd447');
  const parts = [...legs, back, frame, slate, ledge, ...marks, stick, star];
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  g.rotateY(BOARD.face);
  g.translate(BOARD.x, 0, BOARD.z);
  g.computeVertexNormals();
  return g;
}

/** Writes the board (`boardGeometry` of the same arguments) into `into` from vertex `start`, where it was merged. */
export function paintBoard(into: THREE.BufferGeometry, start: number, picture: Picture, strokes: number, fade = 0): void {
  const g = boardGeometry(picture, strokes, fade);
  for (const name of ['position', 'normal', 'color']) {
    const from = g.getAttribute(name), to = into.getAttribute(name) as THREE.BufferAttribute | undefined;
    if (!to) continue;
    (to.array as Float32Array).set(from.array as Float32Array, start * from.itemSize);
    to.needsUpdate = true;
  }
  g.dispose();
}
