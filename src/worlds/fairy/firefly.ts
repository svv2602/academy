/**
 * The wand of the fireflies (PLAY-57; the deferred episodes, the customer's «Всё сразу» and «Только в мире (Recommended)» of
 * 2026-12-04; how to shine - the action button - the lead's word the same day, to be shown to the customer). Once the tree
 * of the drawing is found (the mark `drawing` = `tree`, ./drawing.ts), she comes near it on a calm screen (as for a card
 * the game shows by itself: not over a task or the book) and the fireflies of the tree swirl round her: the cat
 * «Світлячки дарують тобі паличку!» (`firefly_gift`), then «Посвіти, де темно.» (`firefly_hint`). The wand is hers for good
 * and in her hand at once; the wand she had stays in the fitting room to choose again.
 *
 * With it in her hand - in this world only - three hidden signs answer it: on the bark of the tree of the drawing, round
 * the door of the niche by the waterfall (./niche.ts) and on the rock under the crack of the drawing. Near one the action
 * button says «Посвітити»: the sign glows out of the dark for LIT_S s of game time and fades. A sign is a mesh of its
 * own place, drawn only while it is lit: no draw call at all otherwise. Near a sign not lit the firefly at the wand's tip
 * pulses brighter. The world's mark `firefly` (src/game/marks.ts): `got`, then `all` once each sign was shown once (its
 * flags `firefly_<sign>`). Free play: no stars, no skill, nothing wrong.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx, willSay } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import type { Gear } from '../../game/gear';
import { WAND_FIREFLY, WAND_FIREFLY_GLOW, WAND_FIREFLY_LIGHT } from '../../game/gear-shapes';
import { markOf, setMark } from '../../game/marks';
import type { Spot } from '../../game/player';
import { dayKey } from '../../game/playtime';
import { calmScreen } from '../../game/say-later';
import type { WorldScope } from '../../game/scope';
import { equip } from '../../game/shop';
import { CRACK, DRAWING_TREE, treeTrunks, treeView } from './drawing-place';
import { DRAWING_MARK } from './drawing';
import { nichePlaces } from './niche';

export const FIREFLY_MARK = 'firefly';
export type FireflyMark = 'got' | 'all';
export const SIGNS = ['bark', 'door', 'crack'] as const;
export type Sign = (typeof SIGNS)[number];
/** m: how near the tree of the drawing she is given the wand. */
export const GIVE_R = 6;
/** s of a calm screen near the tree before the fireflies come. */
export const GIVE_WAIT = 1;
/** s of game time a sign glows once lit (it fades in its last FADE_S). */
export const LIT_S = 8, FADE_S = 1;
/** m: how near a sign the action button «Посвітити» shows. */
export const SHINE_R = 2.2;
/** m: the radius of a sign's ring. */
export const SIGN_RING = 0.2;

const flagOf = (s: Sign) => `firefly_${s}`;

/**
 * The walkthrough's lever (?debug only): held, the fireflies give nothing. Under ?debug it is held from the start, so
 * that the blocks that walk her by the tree of the drawing found (the fox's hiding place, the niche's second half) are not
 * met by the gift and its words; the block «firefly» lets it go (`__game.firefly.release()`) and holds it again. Never
 * held in the game.
 */
export const fireflyHold = { held: typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug') };

/** Where the signs are and where she stands to light each (pure: the test checks them against the trunks, the rocks and the niche). */
export function fireflyPlaces() {
  const { dir, right } = treeView();
  // the bark: on the trunk to the right as seen from the path, its face to the path, at the height of her eyes
  const trunk = treeTrunks()[1];
  const bark = { x: trunk.x - dir.x * 0.32, z: trunk.z - dir.z * 0.32, y: 1.3, facing: Math.atan2(-dir.x, -dir.z) };
  const barkStand = { x: trunk.x - dir.x * 1.5 + right.x * 0.3, z: trunk.z - dir.z * 1.5 + right.z * 0.3 };
  // the door of the niche: a ring round its round sign, a little out from the rock's face
  const N = nichePlaces();
  const out = { x: Math.sin(N.door.facing), z: Math.cos(N.door.facing) };
  const door = { x: N.door.x + out.x * 0.04, z: N.door.z + out.z * 0.04, y: 1.25, facing: N.door.facing };
  // the crack: on the rock under the drawing, facing the glade's middle; she stands farther out than the first half lies
  const f = { x: Math.sin(CRACK.facing), z: Math.cos(CRACK.facing) };
  const crack = { x: CRACK.x + f.x * 0.12, z: CRACK.z + f.z * 0.12, y: 0.45, facing: CRACK.facing };
  const crackStand = { x: CRACK.x + f.x * 1.5, z: CRACK.z + f.z * 1.5 };
  return {
    tree: DRAWING_TREE,
    signs: { bark, door, crack } as Record<Sign, { x: number; z: number; y: number; facing: number }>,
    stands: { bark: barkStand, door: N.stand, crack: crackStand } as Record<Sign, { x: number; z: number }>,
  };
}

/** The wand given: hers for good and in her hand (the save that has it keeps it). The caller stores the save. */
export function giveWand(save: Game['save']): void {
  if (!save.owned.includes(WAND_FIREFLY)) save.owned = [...save.owned, WAND_FIREFLY];
  equip(save, 'wand', WAND_FIREFLY);
}

/** A sign's shape: a ring, a four-pointed star in it and a dot - flat, facing +z before it is turned to its place. */
function signGeometry(): THREE.BufferGeometry {
  const parts = [
    new THREE.TorusGeometry(SIGN_RING, 0.018, 4, 20),
    new THREE.BoxGeometry(SIGN_RING * 1.5, 0.03, 0.01),
    new THREE.BoxGeometry(SIGN_RING * 1.5, 0.03, 0.01).rotateZ(Math.PI / 2),
    new THREE.CircleGeometry(0.04, 10),
  ].map((p) => p.toNonIndexed());
  const geo = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  geo.computeVertexNormals();
  return geo;
}

export interface FireflyHost { readonly g: Game; readonly ws: WorldState; readonly gear?: Gear }

export interface Firefly {
  readonly spots: readonly Spot[];
  update(dt: number, canMove: boolean): void;
  readonly debug: {
    state(): { mark: FireflyMark | null; owned: boolean; worn: boolean; held: boolean; calm: number; lit: Record<Sign, number>; shown: Record<Sign, boolean>; ever: Record<Sign, boolean>; tip: number };
    hold(): void;
    release(): void;
    places(): ReturnType<typeof fireflyPlaces>;
  };
}

export function createFirefly(host: FireflyHost, scope: WorldScope): Firefly {
  const { g, ws } = host;
  const P = fireflyPlaces();
  const mark = () => (markOf(ws, FIREFLY_MARK)?.v ?? null) as FireflyMark | null;
  const owned = () => g.save.owned.includes(WAND_FIREFLY);
  const worn = () => owned() && host.gear?.get('wand') === WAND_FIREFLY;
  const keep = (v: FireflyMark) => { if (setMark(ws, FIREFLY_MARK, v, dayKey(new Date()))) g.persist(); };

  // ---- the signs: one mesh each at its place, its own material to fade; drawn only while lit ----
  const geo = signGeometry();
  const lit: Record<Sign, number> = { bark: 0, door: 0, crack: 0 };
  const meshes = {} as Record<Sign, THREE.Mesh>;
  for (const s of SIGNS) {
    const p = P.signs[s];
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#fff3b0', emissive: '#ffd84a', emissiveIntensity: 1.4, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.name = `firefly-${s}`;
    m.position.set(p.x, g.groundY(p.x, p.z) + p.y, p.z);
    m.rotation.y = p.facing;
    m.castShadow = false; m.receiveShadow = false; m.visible = false;
    g.scene.add(m);
    meshes[s] = m;
  }
  // the wand's firefly: its glow, set back as it was when the world goes
  const tipMat = () => (host.gear?.parts.wand_firefly?.object.getObjectByName(WAND_FIREFLY_LIGHT) as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined;
  scope.own(() => {
    for (const s of SIGNS) { g.scene.remove(meshes[s]); (meshes[s].material as THREE.Material).dispose(); }
    geo.dispose();
    const m = tipMat(); if (m) m.emissiveIntensity = WAND_FIREFLY_GLOW;
  });

  // ---- the gift ----
  let calm = 0, swirl = 0, t = 0;
  const hp = () => g.hero?.root.position;
  const give = () => {
    giveWand(g.save);
    host.gear?.set('wand', WAND_FIREFLY);
    keep('got');
    g.persist();
    sfx('chime');
    swirl = 1.6;
    if (willSay('hint')) void g.speech.line('firefly_gift', 'hint', 6000).then(() => { if (willSay('hint')) void g.speech.line('firefly_hint', 'hint', 6000); });
  };

  const shine = (s: Sign) => {
    lit[s] = LIT_S;
    sfx('good');
    const p = P.signs[s];
    g.sparks.burst(new THREE.Vector3(p.x, g.groundY(p.x, p.z) + p.y, p.z), '#ffe680', 24, 1.4);
    ws.flags[flagOf(s)] = true;
    if (SIGNS.every((x) => ws.flags[flagOf(x)]) && mark() !== 'all') keep('all');
    else g.persist();
  };
  const at = (p: { x: number; z: number }) => new THREE.Vector3(p.x, g.groundY(p.x, p.z), p.z);
  const spots: Spot[] = SIGNS.map((s) => ({ pos: at(P.stands[s]), r: SHINE_R, label: 'firefly_shine', on: () => worn() && lit[s] <= 0, run: () => shine(s) }));
  const near = () => { const h = hp(); return !!h && SIGNS.some((s) => lit[s] <= 0 && Math.hypot(h.x - P.stands[s].x, h.z - P.stands[s].z) < SHINE_R); };

  let tip = WAND_FIREFLY_GLOW;
  return {
    spots,
    update(dt, canMove) {
      t += dt;
      // the gift: near the tree found, a calm screen for GIVE_WAIT s
      const h = hp();
      if (!owned() && !fireflyHold.held && h && markOf(ws, DRAWING_MARK)?.v === 'tree' && Math.hypot(h.x - P.tree.x, h.z - P.tree.z) < GIVE_R && calmScreen(g, canMove)) {
        if ((calm += dt) >= GIVE_WAIT) { calm = 0; give(); }
      } else calm = 0;
      // the fireflies swirl round her as they give it: a few shared sparkles, no mesh of their own
      if (swirl > 0 && h) {
        swirl -= dt;
        const a = t * 6;
        g.sparks.burst(new THREE.Vector3(h.x + Math.sin(a) * 0.7, h.y + 1 + Math.sin(t * 3) * 0.3, h.z + Math.cos(a) * 0.7), '#ffe680', 3, 0.6);
      }
      // the signs glow, then fade
      for (const s of SIGNS) {
        const m = meshes[s];
        if (lit[s] <= 0) { m.visible = false; continue; }
        lit[s] = Math.max(0, lit[s] - dt);
        m.visible = lit[s] > 0;
        (m.material as THREE.MeshStandardMaterial).opacity = Math.min(1, lit[s] / FADE_S, (LIT_S - lit[s]) / 0.3 + 0.2);
      }
      // the wand's firefly pulses near a sign not lit
      const m = tipMat();
      if (m) {
        tip = worn() && near() ? 1.2 + 0.6 * Math.sin(t * 5) : WAND_FIREFLY_GLOW;
        m.emissiveIntensity = tip;
      }
    },
    debug: {
      state: () => ({
        mark: mark(), owned: owned(), worn: worn(), held: fireflyHold.held, calm, lit: { ...lit }, tip,
        shown: { bark: meshes.bark.visible, door: meshes.door.visible, crack: meshes.crack.visible },
        ever: { bark: !!ws.flags[flagOf('bark')], door: !!ws.flags[flagOf('door')], crack: !!ws.flags[flagOf('crack')] },
      }),
      places: () => P,
      hold: () => { fireflyHold.held = true; },
      release: () => { fireflyHold.held = false; },
    },
  };
}
