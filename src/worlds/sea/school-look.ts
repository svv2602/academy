/**
 * The look of the school of the sea (./school-play.ts; the customer's «школу пробуем на море» of 2026-12-11): our own
 * shapes on the frame of the style (src/core/style.ts, the skill `shapes`), three calls and no shadow -
 * - the slate: a dark stone board on two stone legs, one mesh, its face drawn in chalk (a ruler, a jug, a weight - the
 *   three measures of the lesson);
 * - the desks: flat stones in two rows before it, one InstancedMesh;
 * - the bell: a golden bell under a little arch, one mesh, lit a little from inside - its button starts a lesson.
 * The whole is shown only within SHOWN_R of it: from further away the hull of the ship and the kelp hide it anyway.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { facets, mat } from '../../core/style';
import { canvasFont, labelTexture } from '../../core/canvas-text';

/** m: the distance from the school within which it is drawn. */
export const SHOWN_R = 26;
/** The board's size, m, and where the bell stands from the school's middle (in its own frame: +z its front). */
export const BOARD = { w: 2.6, h: 1.5, legs: 0.9 } as const;
export const BELL_AT = { x: 2.4, z: 1.6 } as const;
/** The desks: two rows of three flat stones before the board (its own frame). */
export const DESKS: readonly { x: number; z: number }[] = [-1.2, 0, 1.2].flatMap((x) => [{ x, z: 2.2 }, { x, z: 3.5 }]);

/** The chalk of the board: a ruler with its metres, a jug, a weight with its 1 (only digits on a canvas: canvas-text.ts). */
function chalk(): THREE.Texture | null {
  return labelTexture(256, 148, canvasFont(800, 34), '1', (x) => {
    x.fillStyle = '#34444c'; x.fillRect(0, 0, 256, 148);
    x.strokeStyle = '#f4f1e8'; x.fillStyle = '#f4f1e8'; x.lineWidth = 4; x.lineCap = 'round';
    // the ruler: a bar with five metres
    x.strokeRect(18, 22, 220, 22);
    for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(18 + i * 44, 22); x.lineTo(18 + i * 44, 36); x.stroke(); }
    // the jug
    x.beginPath(); x.moveTo(40, 76); x.lineTo(34, 132); x.lineTo(86, 132); x.lineTo(80, 76); x.closePath(); x.stroke();
    x.beginPath(); x.arc(90, 100, 12, -Math.PI / 2, Math.PI / 2); x.stroke();
    // the weight with its 1
    x.beginPath(); x.moveTo(160, 132); x.lineTo(170, 84); x.lineTo(210, 84); x.lineTo(220, 132); x.closePath(); x.stroke();
    x.beginPath(); x.arc(190, 78, 8, 0, Math.PI * 2); x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('1', 190, 112);
  });
}

/** The school's three meshes in one group at its middle, facing +z; `show` keeps it drawn only near her. */
export function buildSchool(): { root: THREE.Group; bellAt: THREE.Vector3; show(heroX: number, heroZ: number): void } {
  const root = new THREE.Group();
  root.name = 'sea-school';
  // the slate: the face (its chalk) and its legs in one geometry; the legs take the slate's dark corner of the canvas
  const face = new THREE.PlaneGeometry(BOARD.w, BOARD.h).translate(0, BOARD.legs + BOARD.h / 2, 0.08);
  const back = new THREE.BoxGeometry(BOARD.w + 0.2, BOARD.h + 0.2, 0.14).translate(0, BOARD.legs + BOARD.h / 2, 0);
  const legs = [-1, 1].map((s) => new THREE.BoxGeometry(0.22, BOARD.legs + 0.2, 0.22).translate(s * (BOARD.w / 2 - 0.25), (BOARD.legs + 0.2) / 2 - 0.1, 0));
  for (const g of [back, ...legs]) { const uv = g.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.02, 0.02); }
  const tex = chalk();
  const boardMat = tex ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, flatShading: true }) : mat.stone('#34444c');
  const board = new THREE.Mesh(mergeGeometries([face, back, ...legs].map((g) => g.toNonIndexed()))!, boardMat);
  board.name = 'school-board';
  // the desks: flat faceted stones
  const desk = new THREE.CylinderGeometry(0.45, 0.55, 0.32, facets(1));
  const desks = new THREE.InstancedMesh(desk, mat.stone('stone'), DESKS.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  DESKS.forEach((d, i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.7); desks.setMatrixAt(i, m.compose(new THREE.Vector3(d.x, 0.14, d.z), q, new THREE.Vector3(1, 1, 1))); });
  desks.name = 'school-desks';
  // the bell: a golden bell hung under a little arch of two posts and a beam, all one mesh
  const n = facets(0.6);
  const profile = [[0.02, 0], [0.3, 0], [0.27, 0.06], [0.2, 0.22], [0.15, 0.4], [0.13, 0.5], [0.06, 0.56], [0.02, 0.58]].map(([r, y]) => new THREE.Vector2(r, y));
  const cup = new THREE.LatheGeometry(profile, n).translate(0, 0.78, 0);
  const tongue = new THREE.SphereGeometry(0.07, 8, 4).translate(0, 0.76, 0);
  const posts = [-1, 1].map((s) => new THREE.CylinderGeometry(0.05, 0.07, 1.6, 6).translate(s * 0.48, 0.8, 0));
  const beam = new THREE.CylinderGeometry(0.05, 0.05, 1.06, 6).rotateZ(Math.PI / 2).translate(0, 1.58, 0);
  const rope = new THREE.CylinderGeometry(0.02, 0.02, 0.24, 5).translate(0, 1.46, 0);
  const bell = new THREE.Mesh(mergeGeometries([cup, tongue, ...posts, beam, rope].map((g) => g.toNonIndexed()))!, mat.glow('gold', 0.35, { emissive: 'goldGlow' }));
  bell.position.set(BELL_AT.x, 0, BELL_AT.z);
  bell.name = 'school-bell';
  for (const o of [board, desks, bell]) { o.castShadow = false; o.receiveShadow = false; }
  root.add(board, desks, bell);
  const bellAt = new THREE.Vector3();
  return {
    root, bellAt,
    show(x, z) {
      root.visible = Math.hypot(x - root.position.x, z - root.position.z) < SHOWN_R;
      bell.getWorldPosition(bellAt);
    },
  };
}
