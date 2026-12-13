/**
 * What stands between the camera and an open task in the world (the debug door `__game.worldTask.blockers()`): the
 * hull of the sunken ship stood in the frame of Pantsyr's halves (2026-11-27), half of the shell hidden. A straight line
 * from the camera to each thing to tap and to the task's middle; whatever visible solid thing of the scene it crosses
 * is named by its topmost named parent (`landmark-ship`), with how many of the lines it crosses.
 *
 * Not counted: the task's own things (those it names, WorldTaskShow.own, and whatever lies inside its footprint, `extent` around `center`, up to TASK_TOP over
 * it - a thing of the world lying right on the task is not caught here), the things the caller skips (the heroine and
 * the cat), what is hidden, points and lines (bubbles, sparkles), what is all but transparent, and a light that adds
 * itself to what is behind (additive blending: a beacon, a glow).
 */
import * as THREE from 'three';
import type { WorldTaskShow } from './core';
import { LOOK_PREFIX } from '../../core/assets';

/** m around the footprint and over it still taken as the task's own. */
export const TASK_MARGIN = 0.3;
export const TASK_TOP = 3;
/** Below this opacity a thing does not hide what is behind it. */
const SEE_THROUGH = 0.2;

export interface Blocker { name: string; lines: number }

function shown(o: THREE.Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}

function solid(o: THREE.Object3D): boolean {
  const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
  if (!(o as THREE.Mesh).isMesh || !m) return false;
  // a light that adds itself to what is behind it (the cat's beacon over a goal, a glow) hides nothing: the colours behind
  // stay seen through it (the gate of 2026-12-07: the beacon over the friend of a task of the first world stood "between the camera and" it)
  return (Array.isArray(m) ? m : [m]).some((x) => x.visible && x.colorWrite !== false && x.blending !== THREE.AdditiveBlending
    && !(x.transparent && x.opacity < SEE_THROUGH));
}

function nameOf(o: THREE.Object3D, root: THREE.Object3D): string {
  let named = '';
  for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (p.name) named = p.name;
  return named || `${o.type}#${o.id}`;
}

/** The task's own place: its footprint across and along `facing`, a little around it, and up to TASK_TOP over it. */
export function inTask(show: Pick<WorldTaskShow, 'center' | 'facing' | 'extent'>, p: THREE.Vector3): boolean {
  const dx = p.x - show.center.x, dz = p.z - show.center.z, dy = p.y - show.center.y;
  const along = dx * Math.sin(show.facing) + dz * Math.cos(show.facing);
  const across = dx * Math.cos(show.facing) - dz * Math.sin(show.facing);
  return Math.abs(across) <= show.extent.side + TASK_MARGIN && Math.abs(along) <= show.extent.depth + TASK_MARGIN
    && dy >= -1 && dy <= TASK_TOP;
}

/**
 * The shortest way off the task's place for a point on it (`inTask`): across or along `facing`, to `gap` beyond its edge;
 * `out` is set to that shift (y kept), or to nothing when the point is not on the place. Something that moves about of
 * itself - a school of fish - is drawn there while a task is open (src/worlds/sea/creatures.ts).
 */
export function offTask(show: Pick<WorldTaskShow, 'center' | 'facing' | 'extent'>, p: THREE.Vector3, out: THREE.Vector3, gap = 0.3): THREE.Vector3 {
  out.set(0, 0, 0);
  if (!inTask(show, p)) return out;
  const dx = p.x - show.center.x, dz = p.z - show.center.z, s = Math.sin(show.facing), c = Math.cos(show.facing);
  const along = dx * s + dz * c, across = dx * c - dz * s;
  const byAcross = show.extent.side + TASK_MARGIN + gap - Math.abs(across);
  const byAlong = show.extent.depth + TASK_MARGIN + gap - Math.abs(along);
  if (byAcross <= byAlong) { const k = (across < 0 ? -1 : 1) * byAcross; out.set(k * c, 0, -k * s); }
  else { const k = (along < 0 ? -1 : 1) * byAlong; out.set(k * s, 0, k * c); }
  return out;
}

/**
 * Whether a thing's `box` (in the world) stands on the task's place: the middle of the box, or that middle at the height
 * of the task's middle when the box reaches it (a tall thing standing there); a box wholly under the place or over it
 * does not (the puffs of the sea of clouds far below the cloud bridge).
 */
function onPlace(show: Pick<WorldTaskShow, 'center' | 'facing' | 'extent'>, box: THREE.Box3): boolean {
  if (box.isEmpty()) return false;
  const c = box.getCenter(new THREE.Vector3());
  return inTask(show, c) || inTask(show, c.setY(Math.min(Math.max(box.min.y, show.center.y), box.max.y)));
}

/**
 * The name of a thing on the task's place: its named parent; a model's generic root (`Root_Scene`) with the model's file -
 * the `model` its loaded scene carries (src/core/assets.ts), or the `<path>:<material>` name of a kit's geometry.
 */
function labelOf(o: THREE.Object3D, root: THREE.Object3D): string {
  const n = nameOf(o, root);
  if (!/^(Root_Scene|Scene|RootNode)$/.test(n)) return n;
  for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (typeof p.userData.model === 'string') return `${n} (${p.userData.model})`;
  const geo = (o as THREE.Mesh).geometry?.name ?? '';
  return geo.includes(':') ? `${n} (${geo.split(':')[0]})` : n;
}

/**
 * The solid things standing on the task's own place (`inTask`: its footprint and up to TASK_TOP over it), by their names
 * with how many meshes: a thing of the world there (a tree on the map of the winds, 2026-12-04) is not caught by
 * `blockersOf`, which takes all there as the task's own. The task's own things are among them - the caller tells them apart.
 */
export function insideOf(root: THREE.Object3D, show: Pick<WorldTaskShow, 'center' | 'facing' | 'extent' | 'own'>, skip: readonly THREE.Object3D[] = []): Blocker[] {
  const away = [...skip, ...(show.own ?? [])];
  const skipped = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (away.includes(p)) return true; return false; };
  const found = new Map<string, number>(), box = new THREE.Box3(), m4 = new THREE.Matrix4();
  root.traverse((o) => {
    if (!solid(o) || !shown(o) || skipped(o)) return;
    // a resident's little things (a cap, a cup; tools/looks/residents.mjs) stand where the resident stands: judged with its
    // body, not by their own box, which lies by its head or hand - over the place of a task it stands beside (the turtle's
    // cap by the shells' lock, 2026-12-11). On the way to a task they still hide it (blockersOf)
    if (o.name.startsWith(LOOK_PREFIX)) return;
    // many copies in one mesh (the trees of a world): each copy where it stands, its box would hold the whole forest
    const inst = o as THREE.InstancedMesh;
    if (inst.isInstancedMesh) {
      let n = 0;
      if (!inst.geometry.boundingBox) inst.geometry.computeBoundingBox();
      for (let i = 0; i < inst.count; i++) {
        inst.getMatrixAt(i, m4);
        if (onPlace(show, box.copy(inst.geometry.boundingBox!).applyMatrix4(m4.premultiply(inst.matrixWorld)))) n++;
      }
      if (n) { const name = `${labelOf(o, root)} (copies)`; found.set(name, (found.get(name) ?? 0) + n); }
      return;
    }
    // many shapes merged into one mesh (a land's things): shape by shape for the same reason - `userData.parts`, the box
    // of each in the mesh's own frame, set by whoever merged them
    const parts = o.userData.parts as readonly THREE.Box3[] | undefined;
    if (parts) {
      const n = parts.filter((p) => onPlace(show, box.copy(p).applyMatrix4(o.matrixWorld))).length;
      if (n) { const name = `${labelOf(o, root)} (parts)`; found.set(name, (found.get(name) ?? 0) + n); }
      return;
    }
    if (!onPlace(show, box.setFromObject(o))) return;
    const n = labelOf(o, root);
    found.set(n, (found.get(n) ?? 0) + 1);
  });
  return [...found].map(([name, n]) => ({ name, lines: n })).sort((a, b) => b.lines - a.lines || a.name.localeCompare(b.name));
}

/** The things standing between `eye` and the task `show`, the most crossing first; empty - the task is seen whole. */
export function blockersOf(root: THREE.Object3D, eye: THREE.Vector3, show: Pick<WorldTaskShow, 'center' | 'facing' | 'extent' | 'targets' | 'own'>,
  skip: readonly THREE.Object3D[] = []): Blocker[] {
  const away = [...skip, ...(show.own ?? [])];
  const skipped = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (away.includes(p)) return true; return false; };
  const ray = new THREE.Raycaster(), dir = new THREE.Vector3();
  const lines = new Map<string, number>();
  // the solid things shown, once; one by one - a skinned body whose bones are not bound yet throws on a ray, and stands
  // in no way then
  const things: THREE.Object3D[] = [];
  root.traverse((o) => { if (solid(o) && shown(o) && !skipped(o)) things.push(o); });
  const hits = (): THREE.Intersection[] => things.flatMap((o) => { try { return ray.intersectObject(o, false); } catch { return []; } });
  for (const p of [show.center, ...show.targets().map((t) => t.pos)]) {
    const len = dir.subVectors(p, eye).length();
    if (len < 1e-3) continue;
    ray.set(eye, dir.normalize()); ray.near = 0; ray.far = len;
    const crossed = new Set<string>();
    for (const h of hits()) {
      if (inTask(show, h.point)) continue;
      crossed.add(nameOf(h.object, root));
    }
    for (const n of crossed) lines.set(n, (lines.get(n) ?? 0) + 1);
  }
  return [...lines].map(([name, n]) => ({ name, lines: n })).sort((a, b) => b.lines - a.lines || a.name.localeCompare(b.name));
}
