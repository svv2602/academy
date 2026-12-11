/**
 * Imbir's sign (PLAY-46; the episodes of the worlds, the customer's word of 2026-12-03 «по рекомендации»): once his
 * chain is done - the house assembled, the ruby taken at its door, his thanks said (the chain itself is not touched,
 * the customer's B7) - and she comes near him or his house on a calm screen, Imbir asks her to pick a sign for his
 * house (`imbir_sign_ask`) and the card of a choice comes (src/ui/choice-card.ts): a star or a heart. The one picked
 * stands on the gable of the house, facing the caramel path, seen from it; a button by the house («Вивіска») opens the
 * card again to change it. On a later visit (the world built anew with a sign picked before) Imbir remarks it once
 * (`imbir_sign_seen`); a sign changed is remarked again on the next visit.
 *
 * A free play: no skill, no stars, nothing wrong. ✕ puts the question off until she comes into the world again. The
 * choice is the world's mark `sign` (src/game/marks.ts): the book's page of what changed in the worlds reads it.
 *
 * A little change for the next visits (PLAY-62, the Sweet Land's part): the world built with a sign picked before has a
 * pot with a flower by the door, the flower in the sign's colour - part of the sign's own mesh, no draw call of its own.
 *
 * The card's place is shared: the cat's card of two goals after the final (src/game/explore-lead.ts) waits while the
 * sign's question is due and she is near Imbir (`holdCards`) - the sign first -, and neither covers another card (a
 * trade: «Обмін»).
 */
import * as THREE from 'three';
import { sfx, speaking } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf, markTold, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import { calmScreen } from '../../game/say-later';
import type { WorldScope } from '../../game/scope';
import { facets } from '../../core/style';
import { SHAPES } from '../../game/worldtasks/house';
import { actionShown, actionsNow, cardsBusy, chooseOne, holdCards, withdrawCard } from '../../ui/choice-card';
import { t, type SpokenKey } from '../../ui/strings';
import { HOUSE, HOUSE_FACADE, ZONES } from './layout';
import { colliders } from './terrain';
import { signHtml } from '../../ui/icons';

/** The signs she may pick, in the order of the card. */
export const SIGNS = ['star', 'heart'] as const;
export type SignKind = (typeof SIGNS)[number];
/** The world's mark of the sign (src/game/marks.ts). */
export const SIGN_MARK = 'sign';
/** m: near Imbir or the front of his house, the question is asked. */
export const ASK_R = 8;
/** m: near Imbir, on a later visit, he remarks the sign. */
export const SEEN_R = 4;
/** s of a calm screen before the card comes (again, after it was taken away). */
const WAIT_S = 1.5;
const CARD = { id: 'signChoice', who: '🍪', cls: 'sign-card', closeId: 'signClose' } as const;
const ICON: Record<SignKind, string> = { star: '⭐', heart: signHtml('heart', '❤️') };   // the heart drawn (src/ui/icons.ts)

/** The sign on the gable: its middle, over the middle of the front, between the top of the wall and the roof's ridge. */
export const SIGN_AT = { x: HOUSE_FACADE.x + 0.1, z: HOUSE.z, up: SHAPES.wall.h + 0.36 };
/** m: the size of the sign across. */
export const SIGN_SIZE = 0.95;
/**
 * The button to change it: before the front, by the corner at the window's side - out of the reach of the door's
 * buttons (the room's, 2.2 m round HOUSE_DOOR, and the ruby's), whose button would else be the one shown.
 */
export const CHANGE_AT = { x: HOUSE_FACADE.x + 1.5, z: HOUSE.z + 3.2, r: 1.0 };
/**
 * The pot with a flower (PLAY-62): before the front, past the door's edge at the child's right (the front runs from her
 * left at +z to her right at -z; the door's arch to 1.5 m, the wall to 1.7 m) - away from the button «Вивіска» at the
 * window's side. `r`: its obstacle, so that she walks round it.
 */
export const POT_AT = { x: HOUSE_FACADE.x + 0.45, z: HOUSE.z - 2.0, r: 0.35 };
/** The flower's colours by the sign: its petals and its middle. */
export const POT_FLOWER: Record<SignKind, { petals: string; middle: string }> = {
  star: { petals: '#ffd23f', middle: '#f08a24' },
  heart: { petals: '#e8364f', middle: '#ffe680' },
};
/** The pot's size against its drawing below: a metre tall with its flower, seen from the street (pictures of 2026-12-04). */
const POT_K = 1.3;
/** The sign's turn about y: its face toward +x, the front of the house, the caramel path. */
const SIGN_TURN = Math.PI / 2;

/** Whether the question is due: Imbir's chain done (`steps` - its length), no sign picked yet. */
export const signDue = (ws: Pick<WorldState, 'quests' | 'marks'>, steps: number): boolean =>
  (ws.quests.imbir ?? 0) >= steps && !SIGNS.includes(markOf(ws, SIGN_MARK)?.v as SignKind);
/** Whether, built anew, the world has a sign picked before and not remarked yet (this visit he remarks it). */
export const seenDue = (ws: Pick<WorldState, 'marks'>): boolean => {
  const m = markOf(ws, SIGN_MARK);
  return !!m && SIGNS.includes(m.v as SignKind) && m.told !== true;
};

/** The shape of a sign, flat, its middle at the origin, SIGN_SIZE across. */
function outline(kind: SignKind, grow = 0): THREE.Shape {
  const r = SIGN_SIZE / 2 + grow, s = new THREE.Shape();
  if (kind === 'star') {
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.45 : r;
      if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k); else s.moveTo(Math.cos(a) * k, Math.sin(a) * k);
    }
  } else {
    // a heart: two lobes and the point below
    s.moveTo(0, -r * 0.9);
    s.bezierCurveTo(-r * 1.25, -r * 0.05, -r * 0.65, r * 0.95, 0, r * 0.4);
    s.bezierCurveTo(r * 0.65, r * 0.95, r * 1.25, -r * 0.05, 0, -r * 0.9);
  }
  s.closePath();
  return s;
}

/** A part of a mesh coloured by vertex: unindexed, one colour, no uv (its normals kept). */
function paint(geo: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.getAttribute('position').count;
  if (g !== geo) geo.dispose();
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
  g.deleteAttribute('uv');
  return g;
}

/** The parts as one geometry (positions, normals, colours); the parts are disposed. */
function merge(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const a of ['position', 'normal', 'color'] as const) {
    out.setAttribute(a, new THREE.Float32BufferAttribute(parts.flatMap((g) => [...(g.getAttribute(a).array as Float32Array)]), 3));
  }
  for (const g of parts) g.dispose();
  return out;
}

/**
 * The pot with its flower (PLAY-62), its foot at the origin, up +y: the clay pot with its rim and soil, a stem with two
 * leaves, five petals round the middle, the flower's head turned toward +x (the street before the house) and up.
 */
export function potGeometry(kind: SignKind): THREE.BufferGeometry {
  const f = POT_FLOWER[kind], R = 0.2, H = 0.3, round = facets(2 * R);
  const head = [
    paint(new THREE.SphereGeometry(0.055, 10, 8), f.middle),
    ...Array.from({ length: 5 }, (_, i) => {
      const a = (i * 2 * Math.PI) / 5;
      return paint(new THREE.SphereGeometry(0.065, 10, 6).scale(1, 0.4, 1).translate(Math.cos(a) * 0.09, -0.01, Math.sin(a) * 0.09), f.petals);
    }),
  ].map((g) => g.rotateZ(-0.6).translate(0, H + 0.38, 0));
  return merge([
    paint(new THREE.CylinderGeometry(R, R * 0.75, H, round).translate(0, H / 2, 0), '#c8643c'),
    paint(new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.06, round).translate(0, H - 0.03, 0), '#a94f2c'),
    paint(new THREE.CylinderGeometry(R - 0.02, R - 0.02, 0.02, round).translate(0, H + 0.005, 0), '#5a3a22'),
    paint(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6).translate(0, H + 0.18, 0), '#4f9a3a'),
    ...[1, -1].map((s) => paint(new THREE.SphereGeometry(0.08, 10, 6).scale(1, 0.25, 0.45).rotateZ(s * 0.4).translate(s * 0.08, H + 0.15, 0), '#5cb04a')),
    ...head,
  ]).scale(POT_K, POT_K, POT_K);
}

/**
 * One mesh: the gingerbread shape, its icing round the edge behind it; coloured by vertex (one draw call). `pot` - the
 * foot of the pot with a flower from the sign's middle, in the world's axes (the mesh turned SIGN_TURN), or none.
 */
export function signGeometry(kind: SignKind, pot: { x: number; y: number; z: number } | null = null): THREE.BufferGeometry {
  const icing = paint(new THREE.ExtrudeGeometry(outline(kind, 0.05), { depth: 0.04, bevelEnabled: false, curveSegments: 10 }), '#fffaf2');
  const ginger = paint(new THREE.ExtrudeGeometry(outline(kind), { depth: 0.08, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, 0.01),
    kind === 'star' ? '#f0b43c' : '#e8364f');
  const parts = [icing, ginger];
  if (pot) parts.push(potGeometry(kind).translate(pot.x, pot.y, pot.z).applyMatrix4(new THREE.Matrix4().makeRotationY(-SIGN_TURN)));
  return merge(parts);
}

export interface SignHost {
  readonly g: Game;
  readonly ws: WorldState;
  /** The number of steps of Imbir's chain, and where he stands. */
  readonly steps: number;
  readonly imbir: { readonly pos: THREE.Vector3 };
}

export interface ImbirSign {
  /** The button by the house that opens the card again (on once a sign stands). */
  readonly spot: Spot;
  update(dt: number, canMove: boolean): void;
  /** For the walkthrough (?debug): the episode as a contract of tools/world-pass.mjs (`__game.episodes`). */
  readonly debug: {
    /** `pot`: the pot with a flower stands by the door this visit (a sign picked on an earlier one). */
    state(): { due: boolean; open: boolean; sign: SignKind | null; seenDue: boolean; asked: boolean; declined: boolean; pot: boolean };
    readonly at: { x: number; y: number; z: number };
  };
}

export function createSign(host: SignHost, scope: WorldScope): ImbirSign {
  const { g, ws } = host;
  const at = new THREE.Vector3(SIGN_AT.x, g.groundY(SIGN_AT.x, SIGN_AT.z) + SIGN_AT.up, SIGN_AT.z);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const picked = (): SignKind | null => { const v = markOf(ws, SIGN_MARK)?.v; return SIGNS.includes(v as SignKind) ? v as SignKind : null; };
  // a sign picked on an earlier visit: the pot with a flower stands by the door this visit (in the sign's mesh, its
  // flower the colour of the sign shown), and she walks round it
  const pot = picked() ? { x: POT_AT.x - at.x, y: g.groundY(POT_AT.x, POT_AT.z) - at.y, z: POT_AT.z - at.z } : null;
  if (pot) colliders.push({ x: POT_AT.x, z: POT_AT.z, r: POT_AT.r });
  let mesh: THREE.Mesh | null = null, shown: SignKind | null = null;
  const show = (kind: SignKind | null) => {
    if (kind === shown) return;
    if (mesh) { g.scene.remove(mesh); mesh.geometry.dispose(); mesh = null; }
    shown = kind;
    if (!kind) return;
    mesh = new THREE.Mesh(signGeometry(kind, pot), mat);
    mesh.name = `imbir-sign-${kind}`;
    mesh.position.copy(at);
    mesh.rotation.y = SIGN_TURN;             // its face toward +x: the front of the house, the caramel path
    mesh.castShadow = false;
    g.scene.add(mesh);
  };
  show(picked());
  scope.own(() => { show(null); mat.dispose(); holdCards(CARD.id, false); withdrawCard(CARD.id); });

  // this visit: the question asked once (the card may come again silently), ✕ puts it off till the next visit;
  // a sign picked before and not remarked - he remarks it this visit
  let open = false, byButton = false, asked = false, declined = false, calm = 0, actionsAt = '';
  const remark = seenDue(ws);
  let remarked = false;
  const near = (r: number) => {
    const hp = g.hero.root.position;
    return Math.hypot(hp.x - host.imbir.pos.x, hp.z - host.imbir.pos.z) < r || Math.hypot(hp.x - HOUSE_FACADE.x, hp.z - HOUSE_FACADE.z) < r;
  };
  const ask = (again: boolean) => {
    open = true; byButton = again; actionsAt = actionsNow();
    if (!asked) { asked = true; void g.speech.line('imbir_sign_ask' as SpokenKey, 'hint', 6000, '🍪'); }
    const now = picked();
    void chooseOne(CARD, SIGNS.map((k) => ({ id: `sign_${k}`, icon: ICON[k], text: t(`sweet_sign_${k}` as never), on: k === now, data: { kind: k } }))).then((i) => {
      open = false;
      if (i === -2) { calm = 0; return; }                   // taken away: again at the next calm moment
      if (i < 0) { if (!again) declined = true; return; }    // ✕: nothing changes; the question waits for the next visit
      const kind = SIGNS[i];
      if (setMark(ws, SIGN_MARK, kind, dayKey(new Date()))) { g.persist(); show(kind); sfx('chime'); g.sparks.burst(at.clone(), '#ffd0dc', 30, 2.5); }
    });
  };
  const spot: Spot = {
    pos: new THREE.Vector3(CHANGE_AT.x, g.groundY(CHANGE_AT.x, CHANGE_AT.z), CHANGE_AT.z), r: CHANGE_AT.r, label: 'sweet_sign' as never,
    on: () => picked() !== null && !open && !cardsBusy(),
    run: () => ask(true),
  };
  return {
    spot,
    update(dt, canMove) {
      const quiet = calmScreen(g, canMove);
      // the question waits for nobody but the sign: the cat's card of goals gives way while it is due and she is near
      holdCards(CARD.id, signDue(ws, host.steps) && !declined && near(ASK_R));
      if (open) {
        // the question's card goes with nothing picked once the screen is busy or what she may press changes (it covers
        // the action button and the potions); one opened by the button «Вивіска» goes only with a busy screen
        if (!quiet || (!byButton && actionsNow() !== actionsAt)) withdrawCard(CARD.id);
        return;
      }
      // a sign picked on an earlier visit: Imbir remarks it once, as she comes near him
      if (remark && !remarked && picked() && quiet && !speaking() && near(SEEN_R)
        && Math.hypot(g.hero.root.position.x - host.imbir.pos.x, g.hero.root.position.z - host.imbir.pos.z) < SEEN_R) {
        remarked = true; markTold(ws, SIGN_MARK); g.persist();
        void g.speech.line('imbir_sign_seen' as SpokenKey, 'hint', 6000, '🍪');
        return;
      }
      if (!signDue(ws, host.steps) || declined || !near(ASK_R) || !quiet || cardsBusy() || actionShown()) { calm = 0; return; }
      if ((calm += dt) >= WAIT_S) ask(false);
    },
    debug: {
      state: () => ({ due: signDue(ws, host.steps), open, sign: picked(), seenDue: remark && !remarked, asked, declined, pot: !!pot }),
      at: { x: at.x, y: at.y, z: at.z },
    },
  };
}

/**
 * The sign as an episode of the world for the walkthrough (?debug, `__game.episodes`; the contract is told in
 * tools/world-pass.mjs, step 4e): where she meets it, its card and choices, the mark each leaves, a point of the caramel
 * path it is seen from, the button to change it, and Imbir's remark on the next visit.
 */
export function signEpisode(sign: ImbirSign, imbir: { readonly pos: THREE.Vector3 }) {
  // before Imbir, out of his talk's reach (its button would hold the card back), between him and his house
  const meet = { x: (imbir.pos.x + HOUSE_FACADE.x) / 2 + 2.5, z: (imbir.pos.z + HOUSE.z) / 2 + 2.5 };
  return {
    id: SIGN_MARK,
    due: () => sign.debug.state().due,
    meet,
    card: `#${CARD.id}`, close: `#${CARD.closeId}`,
    choices: SIGNS.map((k) => `#sign_${k}`), values: [...SIGNS],
    state: () => { const s = sign.debug.state(); return { open: s.open, mark: s.sign, remarkDue: s.seenDue }; },
    // from the caramel path where it leaves the town's square, the sign seen face on; at least this tall on the
    // screen, and nothing of the world before it
    view: { from: { x: ZONES.town.x + 4, z: ZONES.town.z }, at: sign.debug.at, size: SIGN_SIZE, minPx: 24, name: 'imbir-sign' },
    change: { x: CHANGE_AT.x, z: CHANGE_AT.z },
    remark: { line: 'imbir_sign_seen', at: { x: imbir.pos.x + 1.6, z: imbir.pos.z + 1.6 } },
  };
}
