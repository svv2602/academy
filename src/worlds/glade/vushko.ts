import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { paint } from '../../game/regalia';
import { guestsOf } from './visitor-rules';
import type { Visitors } from './visitors';
import type { GladeWord } from './words';
import { BURDOCK_AT, TRACKS_FROM, TRACKS_TO, VUSHKO_AT, giftWaits, takeGift, vushkoOf, vushkoVisit, type VushkoStep } from './vushko-rules';

/**
 * Вушко at «Моя галявина» (the rules - ./vushko-rules.ts): where the rabbit sits at his step, the burdock he hides behind,
 * the glowing tracks and his gift of the third step, his burrow with clover of the fourth. The burdocks, the burrow, the
 * clover and the gift - one mesh of vertex colours (one draw call); the tracks - one more, only while the gift waits.
 * The cat says one short word as each step is first seen (`glade_vushko_<step>`, once in the game, ./words.ts). The story
 * begins on a visit that starts with the rabbit already among the guests - not in the visit he first comes, so the
 * carrot's rabbit first goes to his place by the plot, and the next time he is shy at the wicket.
 */
/** m: «Взяти» at his gift with her this near. */
export const GIFT_R = 1.4;

const LEAF = '#4f9a45', LEAF_DARK = '#3c7f38', STEM = '#7fae4f', EARTH = '#8a6243', HOLE = '#3a2a22', CLOVER = '#5fae4c', CLOVER_FLOWER = '#f4f1ea';
const CARROT = '#f08a2c', CARROT_TOP = '#5cae43';

/** A burdock at (x, z): five broad leaves round a short stem, about 0.45 m high and 1.1 m across. */
function burdock(x: number, z: number, parts: THREE.BufferGeometry[]) {
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.3, lean = 0.55 + (i % 2) * 0.2;
    const leaf = new THREE.SphereGeometry(0.34, 8, 5).scale(1, 0.18, 1.35);
    leaf.rotateX(-lean).rotateY(a).translate(x + Math.sin(a) * 0.28, 0.2 + (i % 2) * 0.08, z + Math.cos(a) * 0.28);
    parts.push(paint(leaf, i % 2 ? LEAF : LEAF_DARK));
  }
  parts.push(paint(new THREE.CylinderGeometry(0.04, 0.05, 0.3, 6).translate(x, 0.15, z), STEM));
}
/** His burrow by the burdock: a mound of earth with a dark hole facing the plot, clover at its door. */
function burrow(x: number, z: number, parts: THREE.BufferGeometry[]) {
  const face = Math.atan2(-x, -z);   // towards the middle of the place
  parts.push(paint(new THREE.SphereGeometry(0.42, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(x, 0, z), EARTH));
  const hole = new THREE.CircleGeometry(0.15, 10).scale(1, 0.85, 1).translate(0, 0.12, 0.36).rotateY(face).translate(x, 0, z);
  parts.push(paint(hole, HOLE));
  for (let i = 0; i < 7; i++) {
    const a = face + (i - 3) * 0.32, d = 0.62 + (i % 3) * 0.1, cx = x + Math.sin(a) * d, cz = z + Math.cos(a) * d;
    for (let k = 0; k < 3; k++) {
      const b = k * 2.09 + i;
      parts.push(paint(new THREE.CircleGeometry(0.05, 6).rotateX(-Math.PI / 2).translate(cx + Math.sin(b) * 0.045, 0.07, cz + Math.cos(b) * 0.045), CLOVER));
    }
    parts.push(paint(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 3).translate(cx, 0.035, cz), STEM));
    if (i % 2 === 0) parts.push(paint(new THREE.IcosahedronGeometry(0.035, 0).translate(cx, 0.11, cz), CLOVER_FLOWER));
  }
}
/** His gift: three carrots lying together. */
function carrots(x: number, z: number, parts: THREE.BufferGeometry[]) {
  for (let i = 0; i < 3; i++) {
    const a = i * 0.5 - 0.5, cx = x + i * 0.09 - 0.09;
    parts.push(paint(new THREE.ConeGeometry(0.045, 0.26, 7).rotateZ(Math.PI / 2).rotateY(a).translate(cx, 0.05, z + i * 0.04), CARROT));
    parts.push(paint(new THREE.ConeGeometry(0.05, 0.1, 5).rotateZ(-Math.PI / 2).rotateY(a).translate(cx - Math.cos(a) * 0.16, 0.06, z + i * 0.04 + Math.sin(a) * 0.16), CARROT_TOP));
  }
}
/** The gift's place: at the burdock's foot, on the side towards the tracks. */
export const giftAt = (b: { x: number; z: number }) => ({ x: b.x - 0.55, z: b.z + 0.35 });

/** The tracks: pairs of little paw prints from TRACKS_FROM to TRACKS_TO, flat on the ground. */
function tracksGeometry(): THREE.BufferGeometry {
  const dx = TRACKS_TO.x - TRACKS_FROM.x, dz = TRACKS_TO.z - TRACKS_FROM.z, len = Math.hypot(dx, dz), n = Math.floor(len / 0.55);
  const a = Math.atan2(dx, dz), sx = Math.cos(a), sz = -Math.sin(a), parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, x = TRACKS_FROM.x + dx * k, z = TRACKS_FROM.z + dz * k, side = i % 2 ? 0.07 : -0.07;
    for (const [f, w, l] of [[0, 0.05, 0.08], [0.13, 0.035, 0.04]] as const) {
      const p = new THREE.CircleGeometry(1, 8).scale(w, l, 1).rotateX(-Math.PI / 2).rotateY(a)
        .translate(x + sx * side + Math.sin(a) * f, 0.025, z + sz * side + Math.cos(a) * f);
      parts.push(p);
    }
  }
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return g;
}

export interface Vushko {
  readonly spots: Spot[];
  update(dt: number): void;
  /** For the walkthrough: his step now and what shows. */
  readonly levers: {
    state(): { step: VushkoStep | null; day: string | null; gift: boolean; tracks: boolean; burrow: boolean; burdock: [number, number] | null; giftAt: [number, number] | null };
    /** The next day as if it came now (the walkthrough): one visit of a later day. */
    nextDay(): void;
    take(): boolean;
  };
}

export function createVushko(g: Game, scope: WorldScope, visitors: Visitors, say: (key: GladeWord) => void, ground: (x: number, z: number) => number): Vushko {
  const ws = g.ws as unknown as Record<string, unknown>;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const things = new THREE.Mesh(new THREE.BufferGeometry(), material);
  things.name = 'vushko'; things.castShadow = false; things.receiveShadow = true;
  const trackMat = new THREE.MeshBasicMaterial({ color: '#fff1a6', transparent: true, opacity: 0.8, depthWrite: false });
  const tracks = new THREE.Mesh(tracksGeometry(), trackMat);
  tracks.name = 'vushko-tracks'; tracks.visible = false; tracks.renderOrder = 1;
  g.scene.add(things, tracks);
  scope.own(() => { things.removeFromParent(); tracks.removeFromParent(); things.geometry.dispose(); tracks.geometry.dispose(); material.dispose(); trackMat.dispose(); });

  let step: VushkoStep | null = null, time = 0;
  const lay = () => {
    const parts: THREE.BufferGeometry[] = [], b = step ? BURDOCK_AT[step] : null;
    if (b) burdock(b.x, b.z, parts);
    if (step === 4 && b) burrow(b.x + 0.05, b.z - 1.0, parts);
    if (b && giftWaits(ws)) { const at = giftAt(b); carrots(at.x, at.z, parts); }
    things.geometry.dispose();
    if (parts.length) {
      const geo = mergeGeometries(parts, false)!;
      parts.forEach((p) => p.dispose());
      // each piece stands on the ground where it is (the place is flat; a bump of the meadow lifts the lot together)
      if (b) things.position.y = ground(b.x, b.z);
      things.geometry = geo;
    } else things.geometry = new THREE.BufferGeometry();
    things.visible = parts.length > 0;
    tracks.visible = step === 3 && giftWaits(ws);
    if (tracks.visible) tracks.position.y = ground(TRACKS_FROM.x, TRACKS_FROM.z);
  };
  /** He sits at his step's place; the cat's word of the step, once in the game. */
  const show = (now: boolean) => {
    if (!step) return;
    const b = BURDOCK_AT[step];
    visitors.rehome('rabbit', VUSHKO_AT[step], { now, potter: step < 3 ? 0.4 : 0.6, shy: step === 1, hide: step === 1 && b ? b : null });
    lay();
    say(`glade_vushko_${step}` as GladeWord);
  };
  const visit = (now: boolean) => {
    const v = vushkoVisit(ws, guestsOf(ws).includes('rabbit'), dayKey(new Date()));
    step = v?.step ?? null;
    if (v?.moved) g.persist();
    show(now);
  };
  visit(true);

  const giftPos = new THREE.Vector3();
  const spots: Spot[] = [{
    pos: giftPos, r: GIFT_R, label: 'take',
    on: () => { if (step !== 3 || !giftWaits(ws)) return false; const at = giftAt(BURDOCK_AT[3]!); giftPos.set(at.x, 0, at.z); return true; },
    run: () => {
      if (!takeGift(ws)) return;
      g.persist();
      sfx('good');
      g.sparks.burst(giftPos.clone().setY(giftPos.y + 0.3), '#ffd28a', 18, 1.4);
      lay();
    },
  }];

  return {
    spots,
    update(dt) {
      time += dt;
      if (tracks.visible) trackMat.opacity = 0.55 + 0.35 * Math.sin(time * 2.6);
    },
    levers: {
      state: () => {
        const v = vushkoOf(ws), b = step ? BURDOCK_AT[step] : null, gw = giftWaits(ws);
        return { step, day: v?.day ?? null, gift: gw, tracks: tracks.visible, burrow: step === 4, burdock: b ? [b.x, b.z] : null, giftAt: gw && b ? [giftAt(b).x, giftAt(b).z] : null };
      },
      nextDay: () => {
        const v = vushkoOf(ws);
        if (v) { const d = new Date(`${v.day}T12:00:00`); d.setDate(d.getDate() - 1); v.day = dayKey(d); }
        visit(true);
      },
      take: () => { const ok = spots[0].on(); if (ok) spots[0].run(); return ok; },
    },
  };
}
