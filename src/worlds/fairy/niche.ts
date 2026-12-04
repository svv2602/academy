/**
 * The niche of the two halves of a little key (PLAY-56; the deferred episodes, the customer's «Всё сразу» of 2026-12-04
 * and «Заколка-ключик (Recommended)» for what lies inside; the lead's «да» the same day). A half of a little golden
 * key lies by the crack of the drawing on the glade behind the waterfall once the drawing is found (the mark `drawing`,
 * ./drawing.ts), the other in the roots of the tree of the drawing once that tree is found. Each half is half of the
 * round sign on the door of a niche in the right pillar of the glade's way in, outside: its two sockets show the same
 * round sign, dark. Picked up by the action button («Підняти»): the cat, at the first half, «Половинка ключика! А де
 * друга?» (`niche_half`). Both in hand, the action button at the niche («Вставити»): the halves sit in the sockets, the
 * two halves of the door turn open, «Ключик цілий — ніша відчинилась!» (`niche_open`), and what lies inside is hers:
 * the key clip (src/game/gear-shapes.ts), put on at once and kept for the fitting room of the shop; worn, it shines
 * as she comes near the niche (the lead's word of 2026-12-04: «сияет, когда героиня у ниши»).
 *
 * The word is «ключик», and the sign is drawn on the halves: never to be taken for the Explorer's Key (src/game/explore.ts).
 * Not a secret of the world (the gifts of the Tree and the Explorer's Key count those). The world's mark `niche`
 * (src/game/marks.ts): `half1`, `half2`, `both`, `open`. Free play: no stars, no skill, nothing wrong.
 *
 * Two meshes of their own place each, so each adds one draw call only where it stands (the lead's limit, 2026-12-04):
 * by the waterfall the first half and the door's two halves, by the tree the second half.
 */
import * as THREE from 'three';
import { sfx, willSay } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import type { Gear } from '../../game/gear';
import { KEY_CLIP, KEY_CLIP_GLOW, KEY_CLIP_MESH } from '../../game/gear-shapes';
import { equip } from '../../game/shop';
import { markOf, setMark } from '../../game/marks';
import type { Spot } from '../../game/player';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import { CRACK, DRAWING_TREE, treeView } from './drawing-place';
import { DRAWING_MARK } from './drawing';
import { GLADE_FACE, GLADE_RING_R } from './hiding';
import { GLADE } from './layout';

export const NICHE_MARK = 'niche';
export type NicheMark = 'half1' | 'half2' | 'both' | 'open';
/** m: how near she stands for the action button of a half or of the niche. */
export const TAKE_R = 1.6, NICHE_R = 2.2;
/** s the door's halves take to turn open. */
export const OPEN_S = 0.8;
/** m: worn, the key clip shines while she is this near the door of the niche. */
export const SHINE_R = 6;
/** m: the radius of the round sign (a half is half of it). */
export const SIGN_R = 0.22;

/** Where the things stand (pure: the test checks them against the path, the rocks and the drawing). */
export function nichePlaces() {
  // the first half: on the ground before the crack of the drawing, toward the glade's middle
  const f = { x: Math.sin(CRACK.facing), z: Math.cos(CRACK.facing) };
  const half1 = { x: CRACK.x + f.x * 0.75, z: CRACK.z + f.z * 0.75 };
  // the second half: in the roots before the two trunks, on the side of the path, off the hollow of the fox's ribbon
  const { dir, right } = treeView();
  const half2 = { x: DRAWING_TREE.x - dir.x * 0.75 - right.x * 0.3, z: DRAWING_TREE.z - dir.z * 0.75 - right.z * 0.3 };
  // the niche: the right pillar of the way in (./hiding.ts gladeRocks), its face toward the valley
  const a = GLADE_FACE + (0.42 + 0.08);
  const out = { x: Math.sin(a), z: Math.cos(a) };
  const pillar = { x: GLADE.x + out.x * GLADE_RING_R, z: GLADE.z + out.z * GLADE_RING_R };
  const door = { x: pillar.x + out.x * 1.12, z: pillar.z + out.z * 1.12, facing: a };
  const stand = { x: pillar.x + out.x * 2.6, z: pillar.z + out.z * 2.6 };
  return { half1, half2, door, stand, pillar };
}

/** `gear`: the heroine's items in this world (the key clip is put on and shines there); none in a test of the niche alone. */
export interface NicheHost { readonly g: Game; readonly ws: WorldState; readonly gear?: Gear }

export interface Niche {
  readonly spots: readonly Spot[];
  update(dt: number): void;
  readonly debug: {
    state(): { mark: NicheMark | null; halves: number; opened: number; shown: { half1: boolean; half2: boolean }; shine: boolean };
    places(): ReturnType<typeof nichePlaces>;
  };
}

/** The halves in hand by the mark. */
export const halvesOf = (m: string | null | undefined): number => (m === 'half1' || m === 'half2' ? 1 : m === 'both' || m === 'open' ? 2 : 0);

/** What lies in the niche given: the key clip hers for good and on her head (a save that has it keeps it). The caller stores the save. */
export function giveKeyClip(save: Game['save']): void {
  if (!save.owned.includes(KEY_CLIP)) save.owned = [...save.owned, KEY_CLIP];
  equip(save, 'head', KEY_CLIP);
}

/** `inside` - called once as the niche opens, after the key clip is given (the walkthrough's and the test's hook). */
export function createNiche(host: NicheHost, scope: WorldScope, inside: () => void = () => {}): Niche {
  const { g, ws } = host;
  // the key clip's glow: its own material (./gear-shapes.ts), set back as it was when the world goes
  const clipMat = () => (host.gear?.parts.key_clip?.object.getObjectByName(KEY_CLIP_MESH) as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined;
  let shine = false, shineT = 0, sparkT = 0;
  const clipPos = new THREE.Vector3();
  scope.own(() => { const m = clipMat(); if (m) m.emissiveIntensity = KEY_CLIP_GLOW; });
  const P = nichePlaces();
  const mark = () => (markOf(ws, NICHE_MARK)?.v ?? null) as NicheMark | null;
  const drawing = () => markOf(ws, DRAWING_MARK)?.v ?? null;
  const has = (k: 'half1' | 'half2') => { const m = mark(); return m === k || m === 'both' || m === 'open'; };

  // ---- the meshes: a half of the round sign (half a flat disc), gold or dark; one mesh by the waterfall, one by the tree ----
  const half = new THREE.CylinderGeometry(SIGN_R, SIGN_R, 0.05, 16, 1, false, 0, Math.PI);
  half.rotateX(Math.PI / 2);             // flat to the face of the pillar; turned to lie on the ground where it is picked up
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0.6, emissive: '#3a2a00', emissiveIntensity: 0.6 });
  const fall = new THREE.InstancedMesh(half, mat, 3);       // 0: the first half; 1, 2: the door's halves
  const tree = new THREE.InstancedMesh(half, mat, 1);       // the second half
  fall.name = 'niche-fall'; tree.name = 'niche-tree';
  for (const m of [fall, tree]) { m.castShadow = false; m.receiveShadow = false; g.scene.add(m); }
  scope.own(() => { g.scene.remove(fall, tree); half.dispose(); mat.dispose(); });
  const gold = new THREE.Color('#ffcf4a'), dark = new THREE.Color('#3b2b1e');
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3(0, 0, 0);
  const lying = (p: { x: number; z: number }, spin: number, shown: boolean) =>
    m4.compose(v.set(p.x, g.groundY(p.x, p.z) + 0.04, p.z), q.setFromEuler(e.set(-Math.PI / 2, 0, spin)), shown ? one : none);
  const doorY = g.groundY(P.door.x, P.door.z) + 1.25;
  // a door's half `s` (-1 left, 1 right as she looks at the door from the valley), slid apart by `k` (0 shut, 1 open):
  // shut, the two halves are the round sign whole; the left one is the right one turned about the vertical
  const right = { x: Math.cos(P.door.facing), z: -Math.sin(P.door.facing) };
  const doorHalf = (s: number, k: number) => m4.compose(
    v.set(P.door.x + right.x * s * k * SIGN_R * 1.6, doorY, P.door.z + right.z * s * k * SIGN_R * 1.6),
    q.setFromEuler(e.set(0, P.door.facing + (s < 0 ? Math.PI : 0), 0)), one);
  let opened = 0, opening = false;
  const draw = () => {
    const m = mark();
    fall.setMatrixAt(0, lying(P.half1, 0.4, !!drawing() && !has('half1')));
    fall.setMatrixAt(1, doorHalf(-1, opened)); fall.setMatrixAt(2, doorHalf(1, opened));
    const lit = m === 'open' || opening;
    fall.setColorAt(0, gold); fall.setColorAt(1, lit ? gold : dark); fall.setColorAt(2, lit ? gold : dark);
    const second = drawing() === 'tree' && !has('half2');
    tree.setMatrixAt(0, lying(P.half2, -0.9, second));
    tree.setColorAt(0, gold);
    tree.visible = second;             // nothing to show by the tree - no draw call there at all
    for (const x of [fall, tree]) { x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; }
    fall.computeBoundingSphere(); tree.computeBoundingSphere();
  };
  if (mark() === 'open') opened = 1;
  draw();

  const keep = (v2: NicheMark) => { if (setMark(ws, NICHE_MARK, v2, dayKey(new Date()))) g.persist(); };
  const sayCat = (key: 'niche_half' | 'niche_open') => { if (willSay('hint')) void g.speech.line(key, 'hint', 6000); };
  const take = (k: 'half1' | 'half2') => {
    const first = halvesOf(mark()) === 0;
    keep(first ? k : 'both');
    const p = P[k];
    g.sparks.burst(new THREE.Vector3(p.x, g.groundY(p.x, p.z) + 0.3, p.z), '#ffe27a', 22, 1.6);
    sfx('good');
    if (first) sayCat('niche_half');
    draw();
  };
  const at = (p: { x: number; z: number }, y = 0) => new THREE.Vector3(p.x, g.groundY(p.x, p.z) + y, p.z);
  const spots: Spot[] = [
    { pos: at(P.half1), r: TAKE_R, label: 'niche_take', on: () => !!drawing() && !has('half1'), run: () => take('half1') },
    { pos: at(P.half2), r: TAKE_R, label: 'niche_take', on: () => drawing() === 'tree' && !has('half2'), run: () => take('half2') },
    { pos: at(P.stand), r: NICHE_R, label: 'niche_put', on: () => mark() === 'both' && !opening, run: () => {
      opening = true; sfx('chime'); sayCat('niche_open');
      g.sparks.burst(at(P.door, 1.25), '#fff6c8', 30, 2);
    } },
  ];

  // worn, the key clip shines near the niche: its glow pulses, a few sparkles from the shared pool at her hair
  function glow(dt: number) {
    const m = clipMat(), hp = g.hero?.root.position;
    const now = !!m && !!hp && host.gear!.get('head') === KEY_CLIP && Math.hypot(hp.x - P.door.x, hp.z - P.door.z) < SHINE_R;
    if (!now) { if (shine && m) m.emissiveIntensity = KEY_CLIP_GLOW; shine = false; return; }
    shine = true; shineT += dt;
    m!.emissiveIntensity = 1 + 0.6 * Math.sin(shineT * 5);
    if ((sparkT += dt) < 0.7) return;
    sparkT = 0;
    // the middle of the clip itself (its group stands at the model's origin, not at the clip)
    const mesh = host.gear!.parts.key_clip.object.getObjectByName(KEY_CLIP_MESH) as THREE.Mesh;
    clipPos.copy(mesh.geometry.boundingSphere!.center).applyMatrix4(mesh.matrixWorld);
    g.sparks.burst(clipPos, '#ffe27a', 3, 0.5);
  }

  return {
    spots,
    update(dt) {
      glow(dt);
      if (!opening || opened >= 1) return;
      opened = Math.min(1, opened + dt / OPEN_S);
      draw();
      if (opened >= 1) {
        keep('open'); opening = false; draw();
        giveKeyClip(g.save); host.gear?.set('head', KEY_CLIP); g.persist();
        inside();
      }
    },
    debug: {
      state: () => ({ mark: mark(), halves: halvesOf(mark()), opened, shown: { half1: !!drawing() && !has('half1'), half2: drawing() === 'tree' && !has('half2') }, shine }),
      places: () => P,
    },
  };
}
