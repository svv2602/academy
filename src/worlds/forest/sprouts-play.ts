/**
 * Shustrik's accidental forest in the world (the places and the days: ./sprouts.ts). Once his chain is done, a green tail
 * sticks out of each of his three caches by his tracks; as she comes near him he tells of it (`shustrik_sprout_hi`, once
 * a visit), by the one on the path - of that one (`shustrik_sprout_path`). By it the action button «🌱 Пересадити»: the
 * sprout with its lump of earth in her hands, before her (`shustrik_sprout_where`); the three places glow, and by any
 * the button «🌱 Посади тут» plants it there (the mark `sprouts: <place>:moved`). Walked too far with it, it goes back to
 * the path. On a later day all three are saplings (`<place>:saplings`, his word of it); on a day after that, as she comes
 * to him, the hedgehog comes in from the way of the maze and the squirrel walks him by the saplings to the path, free
 * now (the controls held, the camera on them; `shustrik_tour`, `kolyuchka_tour`; `<place>:toured`); both go home, the
 * trees stay - as tall as she is. No timer, no score, no stars, nothing wrong.
 *
 * Our own figures (src/core/style.ts colours baked into the vertices), no shadow, drawn only near: the three sprouts or
 * the three trees (one instanced mesh each, one is drawn), the one in her hands, the three places' glow while she carries it.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx, speaking } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { carry } from '../../game/hero-acts';
import { markOf, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import type { Npc } from '../../game/world';
import { t, type SpokenKey } from '../../ui/strings';
import { ZONES, type Place } from './layout';
import {
  CARRY_MAX, HEDGEHOG_IN, HI_R, ON_PATH, PLACES, PLANT_AT, PLANT_R, SPROUTS_MARK, SPROUT_R, TOUR_R, dayBefore, dayStep, readState, treesAt, valueOf,
  type PlantPlace, type State,
} from './sprouts';

const EMOJI = { shustrik: '🐿️', kolyuchka: '🦔' } as const;
/** m: the places' glow, her way while she carries it, is drawn within this of her. */
const SHOW_R = 64;
/** m: the sprouts and the trees - within this only (small, and the grove is far from the heaviest looks). */
export const SMALL_R = 24;
/** m/s: the squirrel's and the hedgehog's walk in the scene. */
const WALK = 2.2;
/** m: how far behind the squirrel the hedgehog walks; where they stop by a place. */
const BEHIND = 1.3;
const C = { stem: '#5a9a3c', leaf: '#7fd05a', leaf2: '#5fbf4a', shell: '#a8743a', soil: '#6b4a2e', bark: '#7a5236', crown: '#4fb04a', crown2: '#6cc25a', glow: '#fff3b0' };

/** A part painted one colour (its colours in its vertices), no uv. */
function paint(geo: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(colour), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  return g;
}
const merge = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts, false)!; g.computeBoundingSphere(); return g; };
const material = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o });

/** A sprout out of a cracked nutshell: a green tail about 0.35 m with two leaves; its foot at y = 0. */
function sproutGeometry() {
  return merge([
    paint(new THREE.SphereGeometry(0.09, 7, 5).scale(1, 0.6, 1).translate(0, 0.03, 0), C.shell),
    paint(new THREE.CylinderGeometry(0.014, 0.02, 0.32, 5).translate(0, 0.18, 0), C.stem),
    paint(new THREE.SphereGeometry(0.07, 6, 4).scale(1.5, 0.3, 0.7).translate(0.08, 0.33, 0), C.leaf),
    paint(new THREE.SphereGeometry(0.06, 6, 4).scale(1.5, 0.3, 0.7).translate(-0.07, 0.3, 0.02), C.leaf2),
  ]);
}
/** The lump of earth under the sprout she carries. */
function lumpGeometry() { return merge([paint(new THREE.SphereGeometry(0.13, 7, 5).scale(1, 0.7, 1).translate(0, -0.04, 0), C.soil)]); }
/** A little tree, 1.6 m (a sapling is drawn at half of it): a trunk and three round leaf crowns; its foot at y = 0. */
function treeGeometry() {
  return merge([
    paint(new THREE.CylinderGeometry(0.05, 0.08, 1.0, 6).translate(0, 0.5, 0), C.bark),
    paint(new THREE.IcosahedronGeometry(0.42, 1).translate(0, 1.15, 0), C.crown),
    paint(new THREE.IcosahedronGeometry(0.3, 1).translate(0.25, 0.95, 0.1), C.crown2),
    paint(new THREE.IcosahedronGeometry(0.28, 1).translate(-0.22, 1.0, -0.12), C.crown2),
  ]);
}
/** The glow on a place to plant: a flat ring on the ground. */
function glowGeometry() { return merge([paint(new THREE.RingGeometry(0.45, 0.7, 20).rotateX(-Math.PI / 2).translate(0, 0.04, 0), C.glow)]); }

/**
 * The walkthrough's lever (?debug only): held, the scene neither speaks nor offers its buttons nor starts the walk (the
 * figures still show). Under ?debug it is held from the start, so that the forest's pass (its chains, the owlet's game in
 * the grove) talks to the squirrel without his words of the sprouts meeting theirs; its episode lets it go. Never held in the game.
 */
export const sproutsHold = { held: typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug') };

export interface SproutsHost {
  readonly g: Game;
  readonly ws: WorldState;
  readonly shustrik: Npc;
  readonly kolyuchka: Npc;
  /** The squirrel's chain is done. */
  readonly chainDone: () => boolean;
  /** The words of his meeting again changed (the saplings, his forest). */
  readonly again: (keys: readonly SpokenKey[] | null) => void;
}

export function createSprouts(host: SproutsHost, scope: WorldScope) {
  const { g, ws, shustrik, kolyuchka } = host;
  const sproutGeo = sproutGeometry(), treeGeo = treeGeometry();
  const sprouts = new THREE.InstancedMesh(sproutGeo, material(), 3);
  const trees = new THREE.InstancedMesh(treeGeo, material(), 3);
  const carried = new THREE.Group();
  const carriedSprout = new THREE.Mesh(sproutGeo, material()), lump = new THREE.Mesh(lumpGeometry(), material());
  carried.add(carriedSprout, lump);
  const glows = new THREE.InstancedMesh(glowGeometry(), material({ emissive: C.glow, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 }), PLACES.length);
  const meshes = [sprouts, trees, glows];
  for (const m of meshes) { m.castShadow = false; m.visible = false; m.frustumCulled = false; g.scene.add(m); }
  sprouts.name = 'sprouts'; trees.name = 'sprouts-trees'; glows.name = 'sprouts-glows'; carried.name = 'sprouts-carried';
  carried.visible = false; g.scene.add(carried);
  let gone = false;
  scope.own(() => {
    gone = true;
    carry('sprouts', false);
    for (const m of [...meshes, carriedSprout, lump]) { (m.material as THREE.Material).dispose(); }
    g.scene.remove(...meshes, carried);
    for (const geo of new Set([sproutGeo, treeGeo, lump.geometry, glows.geometry])) geo.dispose();
  });
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const put = (m: THREE.InstancedMesh, i: number, at: Place, scale: number, turn: number) => {
    m.setMatrixAt(i, mtx.compose(p.set(at.x, g.groundY(at.x, at.z), at.z), q.setFromAxisAngle(up, turn), s.setScalar(scale)));
  };
  PLACES.forEach((pl, i) => put(glows, i, PLANT_AT[pl], 1, 0));
  glows.instanceMatrix.needsUpdate = true;

  let st: State | null = readState(markOf(ws, SPROUTS_MARK));
  type Phase = 'wait' | 'carry' | 'come' | 'tell' | 'walk' | 'answer' | 'back' | 'done';
  let phase: Phase = 'wait', tourDue = false, hiSaid = false, pathSaid = false, grownSaid = false, held = false, leg = 0;
  const said: string[] = [];
  const say = (key: SpokenKey, who: keyof typeof EMOJI = 'shustrik') => { said.push(key); return g.speech.line(key, 'story', 0, EMOJI[who]); };
  const today = () => dayKey(new Date());
  const mark = (pl: PlantPlace, stage: State['stage']) => { if (setMark(ws, SPROUTS_MARK, valueOf(pl, stage), today())) g.persist(); st = readState(markOf(ws, SPROUTS_MARK)); placeAll(); };
  let again: readonly SpokenKey[] | null = null;
  const againNow = () => { again = st?.stage === 'saplings' ? ['shustrik_saplings'] : st?.stage === 'toured' ? ['shustrik_again_grove'] : null; host.again(again); };
  /** The figures where they stand now: sprouts before the saplings, trees since (half tall as saplings, whole once toured). */
  const placeAll = () => {
    const at = treesAt(st), grown = st?.stage === 'saplings' || st?.stage === 'toured';
    at.forEach((a, i) => { put(sprouts, i, a, 1, i * 2.1); put(trees, i, a, st?.stage === 'toured' ? 1 : 0.55, i * 1.7); });
    sprouts.count = phase === 'carry' && !st ? 2 : 3;
    sprouts.instanceMatrix.needsUpdate = true; trees.instanceMatrix.needsUpdate = true;
    trees.userData.grown = grown;
  };
  /** The step of a day, as she comes (and at the walkthrough's lever). */
  const check = () => {
    const step = dayStep(st, today());
    if (step === 'saplings' && st) { mark(st.place, 'saplings'); grownSaid = false; }
    if (step === 'tour') tourDue = true;
    againNow();
  };
  placeAll();
  check();

  // the squirrel's and the hedgehog's homes: where they stand when the scene does not move them
  const homeOf = (n: Npc) => ({ x: n.def.x, z: n.def.z });
  const place = (n: Npc, x: number, z: number) => { n.actor.root.position.set(x, g.groundY(x, z), z); n.pos.copy(n.actor.root.position); };
  const walkClip = (n: Npc, on: boolean) => { const c = on ? (n.actor.has('Walk') ? 'Walk' : n.actor.has('Run') ? 'Run' : null) : 'Idle'; if (c && n.actor.has(c)) n.actor.play(c); };
  /** `n` goes toward `to` at a walk; true once there (facing `look` then). */
  const goTo = (n: Npc, to: Place, dt: number, look?: Place) => {
    const at = n.actor.root.position, dx = to.x - at.x, dz = to.z - at.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { if (look) n.actor.face(Math.atan2(look.x - at.x, look.z - at.z), dt, 6); return true; }
    const step = Math.min(d, WALK * dt);
    place(n, at.x + (dx / d) * step, at.z + (dz / d) * step);
    n.actor.heading = Math.atan2(dx, dz); n.actor.root.rotation.y = n.actor.heading;
    return false;
  };
  /** A point `back` m before `to` on the way from `from` (the hedgehog a step behind the squirrel). */
  const before = (from: Place, to: Place, back: number): Place => { const d = Math.hypot(to.x - from.x, to.z - from.z) || 1; return { x: to.x - ((to.x - from.x) / d) * back, z: to.z - ((to.z - from.z) / d) * back }; };
  const focus = new THREE.Vector3();
  const startTour = () => {
    phase = 'come'; tourDue = false; leg = 0;
    held = true; g.busy = true; g.auto = null;
    place(kolyuchka, HEDGEHOG_IN.x, HEDGEHOG_IN.z);
    walkClip(kolyuchka, true);
    g.cam.focus = focus;
  };
  const endHeld = () => { if (held && !gone) { held = false; g.busy = false; g.cam.focus = null; } };

  const pathSpot: Spot = { pos: new THREE.Vector3(ON_PATH.x, g.groundY(ON_PATH.x, ON_PATH.z), ON_PATH.z), r: SPROUT_R, label: 'forest_sprout_move', on: () => !sproutsHold.held && host.chainDone() && st === null && phase === 'wait' && !g.busy, run: () => {
    phase = 'carry'; sfx('pop'); placeAll();
    void say('shustrik_sprout_where');
  } };
  const plantSpots: Spot[] = PLACES.map((pl) => ({ pos: new THREE.Vector3(PLANT_AT[pl].x, g.groundY(PLANT_AT[pl].x, PLANT_AT[pl].z), PLANT_AT[pl].z), r: PLANT_R, label: 'forest_sprout_plant', on: () => phase === 'carry' && !g.busy, run: () => {
    phase = 'wait'; sfx('chime');
    mark(pl, 'moved');
    g.sparks.burst(new THREE.Vector3(PLANT_AT[pl].x, g.groundY(PLANT_AT[pl].x, PLANT_AT[pl].z) + 0.3, PLANT_AT[pl].z), '#9be86a', 18, 0.8);
    againNow();
  } }));

  return {
    spots: [pathSpot, ...plantSpots],
    /** The scene moves `id` (its talk is off, the world does not turn it to her). */
    moves: (id: string) => (id === 'shustrik' || id === 'kolyuchka') && (phase === 'come' || phase === 'tell' || phase === 'walk' || phase === 'answer' || phase === 'back'),
    update(dt: number, time: number) {
      if (gone) return;
      carry('sprouts', phase === 'carry');   // the thing in her hands: she holds it out as she walks (the carrying clips)
      const done = host.chainDone(), hp = g.hero.root.position;
      const near = (a: Place, r = SMALL_R) => Math.hypot(hp.x - a.x, hp.z - a.z) < r;
      const atShustrik = Math.hypot(hp.x - shustrik.pos.x, hp.z - shustrik.pos.z);
      const free = !sproutsHold.held && !g.busy && !speaking();
      // his words, once a visit each, as she comes near (not while anything else is said)
      if (free && done && st === null && phase === 'wait') {
        if (!hiSaid && atShustrik < HI_R) { hiSaid = true; void say('shustrik_sprout_hi'); }
        else if (!pathSaid && near(ON_PATH, 5)) { pathSaid = true; void say('shustrik_sprout_path'); }
      }
      if (free && st?.stage === 'saplings' && !tourDue && !grownSaid && atShustrik < HI_R) { grownSaid = true; void say('shustrik_saplings'); }
      // the walk with the hedgehog: as she comes to the squirrel on its day
      if (free && tourDue && phase === 'wait' && atShustrik < TOUR_R) startTour();
      // the figures: sprouts before the saplings, trees since; the one in her hands
      const grown = st?.stage === 'saplings' || st?.stage === 'toured';
      const shown = done && treesAt(st).some((a) => near(a));
      sprouts.visible = shown && !grown; trees.visible = shown && grown;
      carried.visible = phase === 'carry';
      glows.visible = phase === 'carry' && PLACES.some((pl) => near(PLANT_AT[pl], SHOW_R));
      if (glows.visible) (glows.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.45 + Math.sin(time * 3) * 0.25;
      if (phase === 'carry') {
        if (Math.hypot(hp.x - ON_PATH.x, hp.z - ON_PATH.z) > CARRY_MAX) { phase = 'wait'; sfx('pop'); placeAll(); }
        carried.position.set(hp.x + Math.sin(g.hero.heading) * 0.42, hp.y + 0.8, hp.z + Math.cos(g.hero.heading) * 0.42);
        carried.rotation.y = g.hero.heading;
      }
      // the scene: the hedgehog comes in to the squirrel; his words; they walk by the saplings to the path; the hedgehog's words
      const sh = homeOf(shustrik), path = before(sh, ON_PATH, 0.9);
      if (phase !== 'wait' && phase !== 'carry' && phase !== 'done') {
        focus.set((shustrik.pos.x + kolyuchka.pos.x) / 2, shustrik.pos.y + 0.6, (shustrik.pos.z + kolyuchka.pos.z) / 2);
      }
      if (phase === 'come') {
        if (goTo(kolyuchka, before(HEDGEHOG_IN, sh, BEHIND), dt, sh)) {
          walkClip(kolyuchka, false); phase = 'tell';
          void say('shustrik_tour').then(() => { if (!gone && phase === 'tell') { phase = 'walk'; walkClip(shustrik, true); walkClip(kolyuchka, true); } });
        }
      } else if (phase === 'walk') {
        const route = [before(sh, treesAt(st)[0], 0.8), path];
        const there = goTo(shustrik, route[leg], dt);
        goTo(kolyuchka, before(kolyuchka.actor.root.position, shustrik.actor.root.position, BEHIND), dt);
        if (there) {
          if (leg < route.length - 1) leg++;
          else {
            walkClip(shustrik, false); walkClip(kolyuchka, false); phase = 'answer';
            void say('kolyuchka_tour', 'kolyuchka').then(() => {
              if (gone) return;
              if (st) mark(st.place, 'toured');
              g.sparks.burst(new THREE.Vector3(ON_PATH.x, g.groundY(ON_PATH.x, ON_PATH.z) + 1, ON_PATH.z), '#9be86a', 24, 1.6);
              endHeld(); againNow();
              phase = 'back'; walkClip(shustrik, true); walkClip(kolyuchka, true);
            });
          }
        }
      } else if (phase === 'back') {
        // both go home: the squirrel to his place, the hedgehog out the way he came, then to his own (out of sight)
        const a = goTo(shustrik, sh, dt), b = goTo(kolyuchka, HEDGEHOG_IN, dt);
        if (a) { walkClip(shustrik, false); shustrik.actor.heading = shustrik.def.heading; }
        if (b) { const h = homeOf(kolyuchka); place(kolyuchka, h.x, h.z); kolyuchka.actor.heading = kolyuchka.def.heading; kolyuchka.actor.root.rotation.y = kolyuchka.def.heading; walkClip(kolyuchka, false); }
        if (a && b) phase = 'done';
      }
    },
    /** For the walkthrough (?debug, `__game.sprouts`; the episode "sprouts" of tools/world-pass.mjs). */
    debug: {
      state: () => ({ done: host.chainDone(), phase, mark: markOf(ws, SPROUTS_MARK)?.v ?? null, day: markOf(ws, SPROUTS_MARK)?.day ?? null, tourDue, said: [...said], again, busy: g.busy, held: sproutsHold.held,
        sprouts: sprouts.visible ? sprouts.count : 0, trees: trees.visible ? trees.count : 0, carried: carried.visible, glows: glows.visible,
        shustrik: { x: +shustrik.pos.x.toFixed(2), z: +shustrik.pos.z.toFixed(2) }, kolyuchka: { x: +kolyuchka.pos.x.toFixed(2), z: +kolyuchka.pos.z.toFixed(2) } }),
      /** The step's day moved back by one (the next visit is on a later day), and the day's step taken now. Written as is: setMark keeps a mark of the same value. */
      nextDay: () => { const m = markOf(ws, SPROUTS_MARK); if (m) { ws.marks = { ...ws.marks, [SPROUTS_MARK]: { ...m, day: dayBefore(m.day) } }; g.persist(); st = readState(markOf(ws, SPROUTS_MARK)); } check(); },
      hold: () => { sproutsHold.held = true; },
      release: () => { sproutsHold.held = false; },
      labels: () => ({ move: t('forest_sprout_move'), plant: t('forest_sprout_plant') }),
    },
  };
}
export type SproutsPlay = ReturnType<typeof createSprouts>;

/**
 * The accidental forest as an episode of the world for the walkthrough (?debug, `__game.episodes`; the contract of the
 * kind "sprouts" is told in tools/world-pass.mjs, step 4e). Its levers: `release` lets the held scene go, `nextDay`.
 */
export function sproutsEpisode(play: SproutsPlay, shustrik: Place) {
  return {
    id: SPROUTS_MARK,
    kind: 'sprouts',
    due: () => { const s = play.debug.state(); return s.done && s.mark === null; },
    meet: { ...ON_PATH },
    near: { ...shustrik },
    places: PLACES.map((pl) => ({ id: pl, ...PLANT_AT[pl] })),
    values: PLACES.map((pl) => valueOf(pl, 'toured')),
    away: { ...ZONES.center },
    get helpLabel() { return play.debug.labels().move; },
    get cheerLabel() { return play.debug.labels().plant; },
    lines: { hi: 'shustrik_sprout_hi', path: 'shustrik_sprout_path', where: 'shustrik_sprout_where', saplings: 'shustrik_saplings', tour: 'shustrik_tour', answer: 'kolyuchka_tour', again: 'shustrik_again_grove' },
    state: () => play.debug.state(),
    release: () => play.debug.release(),
    hold: () => play.debug.hold(),
    nextDay: () => play.debug.nextDay(),
  };
}
