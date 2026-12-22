import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { paint } from '../../game/regalia';
import { building } from '../../game/build/mode';
import type { AskKind, GladePlace } from '../../game/glade-plot';
import { giveSeed, seedsOf } from '../../game/gifts';
import type { SpokenKey } from '../../ui/strings';
import { createAskPicture } from './ask-picture';
import { askBuilt, askDue, askOn, askPlaces, asksDone, endAsk, lowerBase, noCarrot, settled, takeAsk, type AskPlace } from './ask-rules';
import type { Heart } from './heart';
import type { GladePlot } from './plot';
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
 *
 * Settled, he asks for things of the plot (./ask-rules.ts; the card and the count - src/game/job-offer.ts): the ask that is
 * hers hangs over him as a picture (./ask-picture.ts), a tap on him says it once more. Built and the building closed, he
 * runs to the new piece and is glad, and a thing of his own stays by the burrow for good - in the same mesh.
 */
/** m: his burrow from its burdock. */
const BURROW = { x: 0.05, z: -1 };
/** m: «Взяти» at his gift with her this near. */
export const GIFT_R = 1.4;

const LEAF = '#4f9a45', LEAF_DARK = '#3c7f38', STEM = '#7fae4f', EARTH = '#8a6243', HOLE = '#3a2a22', CLOVER = '#5fae4c', CLOVER_FLOWER = '#f4f1ea';
const CARROT = '#f08a2c', CARROT_TOP = '#5cae43', WOOD = '#b98560', WOOD_DARK = '#8f5f3e';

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
/** s between the looks at what stands on the plots while an ask is hers (each frame while she builds: a piece may come and go). */
const LOOK_S = 0.5;
/** m from the new piece he stops, on the side he comes from. */
const BESIDE = 0.8;

/** His things by the burrow at (x, z), one an ask done, in the order of the asks: greens of a carrot, pebbles, a sprout, flowers, a lantern, a fence, a door. */
function belongings(n: number, x: number, z: number, parts: THREE.BufferGeometry[]) {
  const face = Math.atan2(-x, -z), fx = Math.sin(face), fz = Math.cos(face);
  // `out` m from the mound's middle towards the plot, `side` m to its right, `y` up; the piece's own +z looks out
  const add = (g: THREE.BufferGeometry, colour: string, out: number, side: number, y = 0) =>
    parts.push(paint(g.rotateY(face).translate(x + fx * out + fz * side, y, z + fz * out - fx * side), colour));
  // clear of what hides the mound from the paths she comes by: the burdock before it (its positive side), he himself out of it
  const things: (() => void)[] = [
    () => {
      add(new THREE.ConeGeometry(0.075, 0.14, 7).rotateX(Math.PI), CARROT, 1.0, -0.5, 0.06);
      for (const [a, h] of [[-0.55, 0.24], [0, 0.32], [0.55, 0.24]]) add(new THREE.ConeGeometry(0.045, h, 5).translate(0, h / 2, 0).rotateZ(a), CARROT_TOP, 1.0, -0.5, 0.11);
    },
    () => { for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(0.11, 0.13, 0.05, 7).scale(1, 1, 0.8), i % 2 ? '#a99ab8' : '#c2b4cc', 0.6 + i * 0.27, i % 2 ? 0.08 : -0.08, 0.025); },
    () => {
      add(new THREE.SphereGeometry(0.15, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1), EARTH, 1.4, -0.6);
      add(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 4), STEM, 1.4, -0.6, 0.16);
      for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.09, 7, 4).scale(1, 0.3, 0.55).rotateZ(s * 0.5).translate(s * 0.09, 0, 0), LEAF, 1.4, -0.6, 0.28);
    },
    () => {
      for (const [o, s, h, c] of [[-0.78, 0.62, 0.3, '#ff9ccf'], [-0.95, 0.8, 0.24, '#ffd166'], [-0.98, 0.52, 0.26, '#c79bff'], [-0.72, 0.86, 0.22, '#ff9ccf']] as const) {
        add(new THREE.CylinderGeometry(0.014, 0.014, h, 4), STEM, o, s, h / 2);
        for (let k = 0; k < 5; k++) add(new THREE.SphereGeometry(0.05, 6, 3).translate(Math.cos(k * 1.257) * 0.062, 0, Math.sin(k * 1.257) * 0.062), c, o, s, h);
        add(new THREE.SphereGeometry(0.038, 6, 3), '#c9861a', o, s, h + 0.025);
      }
    },
    () => {
      add(new THREE.CylinderGeometry(0.028, 0.036, 0.8, 6), WOOD, 0.1, -0.55, 0.4);
      add(new THREE.BoxGeometry(0.17, 0.18, 0.17), '#f5b63c', 0.1, -0.55, 0.89);
      add(new THREE.ConeGeometry(0.16, 0.12, 4).rotateY(Math.PI / 4), WOOD_DARK, 0.1, -0.55, 1.04);
    },
    () => {
      for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.035, 0.32, 0.08), WOOD, 0.45 + i * 0.2, -0.98, 0.16);
      for (const y of [0.1, 0.22]) add(new THREE.BoxGeometry(0.022, 0.04, 1.16), WOOD_DARK, 0.95, -0.965, y);
    },
    () => {
      // open on its post at the far side of the hole, turned to who comes
      const leaf = (g: THREE.BufferGeometry) => g.translate(-0.17, 0, 0).rotateY(0.45);
      add(leaf(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 14).rotateX(Math.PI / 2)), '#d9814f', 0.44, -0.16, 0.17);
      add(leaf(new THREE.SphereGeometry(0.026, 6, 4).translate(-0.09, 0, 0.03)), '#f5b63c', 0.44, -0.16, 0.17);
    },
  ];
  for (const lay of things.slice(0, n)) lay();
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
  /** What he asks for on a day (src/game/glade-plot.ts, for the card of src/game/job-offer.ts). */
  readonly asks: GladePlace['rabbit'];
  /** Fed with a crop of hers: true - it was the carrot he asked for, done. */
  fed(): boolean;
  /** Tapped: the cat says his ask once more, while one is hers. */
  tapped(): void;
  /** For the walkthrough: his step now and what shows. */
  readonly levers: {
    state(): { step: VushkoStep | null; day: string | null; gift: boolean; tracks: boolean; burrow: boolean; burdock: [number, number] | null; giftAt: [number, number] | null;
      /** The ask that is hers, else null; how many are done, the day of the last; the picture over him; his things by the burrow, the vertices of their mesh. */
      ask: { kind: AskKind; n: number; base: number | null; have: number } | null; asked: number; askDay: string | null; picture: AskKind | null; things: number; points: number };
    /** The next day as if it came now (the walkthrough): one visit of a later day. */
    nextDay(): void;
    take(): boolean;
  };
}

export function createVushko(g: Game, scope: WorldScope, visitors: Visitors, say: (key: GladeWord) => void, ground: (x: number, z: number) => number, o: { heart: Heart; plots(): readonly GladePlot[] }): Vushko {
  const ws = g.ws as unknown as Record<string, unknown>;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const things = new THREE.Mesh(new THREE.BufferGeometry(), material);
  things.name = 'vushko'; things.castShadow = false; things.receiveShadow = true;
  const trackMat = new THREE.MeshBasicMaterial({ color: '#fff1a6', transparent: true, opacity: 0.8, depthWrite: false });
  const tracks = new THREE.Mesh(tracksGeometry(), trackMat);
  tracks.name = 'vushko-tracks'; tracks.visible = false; tracks.renderOrder = 1;
  g.scene.add(things, tracks);
  scope.own(() => { things.removeFromParent(); tracks.removeFromParent(); things.geometry.dispose(); tracks.geometry.dispose(); material.dispose(); trackMat.dispose(); });

  let step: VushkoStep | null = null, time = 0, laid = 0;
  const lay = () => {
    const parts: THREE.BufferGeometry[] = [], b = step ? BURDOCK_AT[step] : null;
    if (b) burdock(b.x, b.z, parts);
    if (step === 4 && b) { burrow(b.x + BURROW.x, b.z + BURROW.z, parts); belongings(laid = asksDone(ws), b.x + BURROW.x, b.z + BURROW.z, parts); }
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
  // ---- his asks (./ask-rules.ts) ----
  const picture = createAskPicture(g.scene, scope);
  /** The pieces of `kind` standing on both plots, in the world. */
  const places = (kind: AskKind): AskPlace[] => o.plots().flatMap((p, i) => {
    const { grid, edges, at } = p.stands();
    return askPlaces(kind, grid, edges).map((a) => ({ x: at.x - grid.w / 2 + a.x, z: at.z - grid.d / 2 + a.z, key: `${i}:${a.key}` }));
  });
  let look = 0, seen: Set<string> | null = null, seenKind: AskKind | null = null, newest: AskPlace | null = null, goTo: AskPlace | null = null;
  /** The ask done: written at once with his new thing by the burrow; the next on a later day. */
  const done = () => {
    endAsk(ws, dayKey(new Date()));
    g.persist();
    lay();
    seen = null; newest = null;
    const b = BURDOCK_AT[4]!;
    g.sparks.burst(new THREE.Vector3(b.x + BURROW.x, ground(b.x, b.z) + 0.4, b.z + BURROW.z), '#fff2a8', 18, 1.6);
  };
  /** The pieces of the ask that is hers looked at: the newest kept in mind, the mark lowered, the ask built and the building closed - done. */
  const lookAt = (kind: AskKind) => {
    const at = places(kind);
    if (seenKind !== kind || !seen) newest = null; else newest = at.find((p) => !seen!.has(p.key)) ?? at.find((p) => p.key === newest?.key) ?? null;
    seen = new Set(at.map((p) => p.key)); seenKind = kind;
    if (lowerBase(ws, at.length)) g.persist();
    if (building || !askBuilt(ws, at.length)) return;
    const h = VUSHKO_AT[4], far = (p: AskPlace) => Math.hypot(p.x - h.x, p.z - h.z);
    goTo = newest ?? at.reduce((a, p) => (far(p) < far(a) ? p : a));
    done();
  };
  /** He runs to the new piece and is glad beside it: the heart, the cat's word. Busy now - at a later frame. */
  const runTo = (p: AskPlace) => {
    const r = visitors.at('rabbit');
    if (!r) { goTo = null; return; }
    const d = Math.hypot(r.x - p.x, r.z - p.z) || 1, k = Math.min(1, BESIDE / d);
    const beside = { x: p.x + (r.x - p.x) * k, z: p.z + (r.z - p.z) * k };
    if (visitors.visit('rabbit', beside, () => {
      o.heart.show(new THREE.Vector3(r.x, r.y + 0.75, r.z));
      g.speech.later('glade_ask_done', 4000);
      return 'joy';
    }, true)) goTo = null;
  };

  const visit = (now: boolean) => {
    const v = vushkoVisit(ws, guestsOf(ws).includes('rabbit'), dayKey(new Date()));
    step = v?.step ?? null;
    if (v?.moved) g.persist();
    show(now);
    // the carrot he waits for is out of her reach (cooked, the seed gone): the cat gives a seed, as with the ask itself
    if (askOn(ws)?.kind === 'carrot' && noCarrot(ws, seedsOf(g.save))) { giveSeed(g.save, 'carrot'); g.persist(); g.speech.later('glade_garden_seeds', 6000); }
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
      const on = askOn(ws), r = visitors.at('rabbit');
      picture.show(on && r ? on.kind : null);
      if (on && r) picture.over(r);
      look += dt;
      if (on && on.kind !== 'carrot' && (building || look >= LOOK_S)) { look = 0; lookAt(on.kind); }
      if (goTo && !building) runTo(goTo);
    },
    asks: (today) => {
      if (!settled(ws)) return null;
      const due = askDue(ws, today);
      return { due: due && { ...due, begin: () => { const standing = places(due.kind).length; return () => takeAsk(ws, standing); } } };
    },
    fed: () => {
      const r = visitors.at('rabbit');
      if (askOn(ws)?.kind !== 'carrot') return false;
      done();
      if (r) o.heart.show(new THREE.Vector3(r.x, r.y + 0.75, r.z));
      return true;
    },
    tapped: () => { const on = askOn(ws); if (on) void g.speech.line(`glade_ask_${on.kind}` as SpokenKey, 'hint', 6000); },
    levers: {
      state: () => {
        const v = vushkoOf(ws), b = step ? BURDOCK_AT[step] : null, gw = giftWaits(ws), on = askOn(ws);
        return { ask: on && { ...on, base: v?.ask?.base ?? null, have: places(on.kind).length }, asked: asksDone(ws), askDay: v?.ask?.day ?? null, picture: picture.shown, things: laid, points: things.geometry.getAttribute('position')?.count ?? 0,
          step, day: v?.day ?? null, gift: gw, tracks: tracks.visible, burrow: step === 4, burdock: b ? [b.x, b.z] : null, giftAt: gw && b ? [giftAt(b).x, giftAt(b).z] : null };
      },
      nextDay: () => {
        const v = vushkoOf(ws);
        const before = (day: string) => { const d = new Date(`${day}T12:00:00`); d.setDate(d.getDate() - 1); return dayKey(d); };
        if (v) { v.day = before(v.day); if (v.ask) v.ask.day = before(v.ask.day); }
        visit(true);
      },
      take: () => { const ok = spots[0].on(); if (ok) spots[0].run(); return ok; },
    },
  };
}
