/**
 * The unicorn and the fifth butterfly in the world (the places and the days: ./caterpillar.ts). Once his chain is done,
 * five flowers stand by the unicorn, four butterflies over four of them (the game's swarm), and on the fifth a
 * caterpillar chews a petal; as she comes near he tells of it (`unicorn_cat_hi`, once a visit). By the fifth flower the
 * action button «🍃 Підстав листочок»: a leaf, the caterpillar crawls onto it, and she carries it before her in her
 * hands (`unicorn_cat_where`); the two branches - by the pond and by the gazebo - glow, and by either the button «🌿
 * Посади тут» puts it there (`unicorn_cat_branch`; the mark `caterpillar: <branch>:leaf`). Walked too far with it, the
 * leaf goes back to its flower. On a later day a chrysalis hangs on that branch (`<branch>:cocoon`; the unicorn's word
 * of a meeting again tells of it); on a day after that, as she comes to the unicorn, a motley butterfly flies out of it to
 * him and sits on his nose (`unicorn_butterfly`, the controls held and the camera on him; `<branch>:flown`) - and it
 * lives by him since. No timer, no score, no stars, nothing wrong.
 *
 * Our own figures (src/core/style.ts colours baked into the vertices), each one mesh, no shadow, drawn only near: the
 * flowers and the caterpillar by the unicorn, a branch near itself, the butterfly by the unicorn.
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
import {
  BRANCHES, BRANCH_AT, BRANCH_R, CARRY_MAX, CATERPILLAR_MARK, FIFTH, FLOWERS, FLOWER_R, HATCH_R, dayBefore, dayStep, readState, valueOf,
  type Branch, type State,
} from './caterpillar';

const EMOJI = '🦄';
/** m: the glowing branches, her way while she carries the leaf, are drawn within this of her. */
const SHOW_R = 32;
/** m: the small things (the flowers, the caterpillar, the chrysalis) - within this only: from the mushroom king (25 m off
 * the unicorn, the heaviest point of the S22, docs/perf.md) they would be two calls more and too small to see. */
export const SMALL_R = 16;
/** s of game time: the caterpillar's crawl onto the leaf and onto the branch; the butterfly's flight to the unicorn. */
const CRAWL_S = 1.2, FLY_S = 6;
const C = { stem: '#4f9a3c', petal: ['#ff8fc8', '#ffd25e', '#a98bff', '#7fd0ff', '#ffffff'], heart: '#ffd84a', body: '#8ed14f', body2: '#6fb83c', eye: '#222222', leaf: '#5fbf4a', bark: '#7a5236', twig: '#5a9a44', cocoon: '#c9b27a', wing: '#ff9a3c', wing2: '#6a4cff', dot: '#fff4c2' };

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

/** The five flowers, at their places (world metres; the ground's height at each). */
function flowersGeometry(groundY: (x: number, z: number) => number) {
  const parts: THREE.BufferGeometry[] = [];
  FLOWERS.forEach((f, i) => {
    const y = groundY(f.x, f.z), h = 0.55 + (i % 2) * 0.1;
    parts.push(paint(new THREE.CylinderGeometry(0.025, 0.035, h, 5).translate(f.x, y + h / 2, f.z), C.stem));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      parts.push(paint(new THREE.SphereGeometry(0.09, 6, 4).scale(1.3, 0.35, 0.8).translate(Math.cos(a) * 0.11, 0, Math.sin(a) * 0.11).rotateY(i).translate(f.x, y + h, f.z), C.petal[i]));
    }
    parts.push(paint(new THREE.SphereGeometry(0.06, 6, 4).translate(f.x, y + h + 0.02, f.z), C.heart));
  });
  return merge(parts);
}
/** The caterpillar, about 0.3 m long along +z, its feet at y = 0: six segments and a head with eyes and feelers. */
function caterpillarGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) parts.push(paint(new THREE.SphereGeometry(0.035 + k * 0.002, 7, 5).translate(0, 0.035, -0.14 + k * 0.045), k % 2 ? C.body2 : C.body));
  parts.push(paint(new THREE.SphereGeometry(0.05, 8, 6).translate(0, 0.055, 0.14), C.body));
  for (const s of [-1, 1]) {
    parts.push(paint(new THREE.SphereGeometry(0.012, 5, 4).translate(s * 0.022, 0.07, 0.185), C.eye));
    parts.push(paint(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 3).rotateX(-0.5).rotateZ(s * 0.4).translate(s * 0.02, 0.12, 0.15), C.eye));
  }
  return merge(parts);
}
/** The leaf she holds out: flat, a vein along it, about 0.42 m. */
function leafGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.21); shape.quadraticCurveTo(0.17, -0.05, 0, 0.21); shape.quadraticCurveTo(-0.17, -0.05, 0, -0.21);
  return merge([paint(new THREE.ShapeGeometry(shape, 6).rotateX(-Math.PI / 2), C.leaf), paint(new THREE.BoxGeometry(0.008, 0.006, 0.4).translate(0, 0.004, 0), C.stem)]);
}
/** A low branch out of the ground: a crooked stem, a twig along `+z` with three leaves; the chrysalis hangs at its tip. */
function branchGeometry() {
  const parts = [
    paint(new THREE.CylinderGeometry(0.05, 0.08, 1.2, 6).translate(0, 0.6, 0), C.bark),
    paint(new THREE.CylinderGeometry(0.025, 0.04, 0.8, 5).rotateX(Math.PI / 2 - 0.25).translate(0, 1.25, 0.35), C.bark),
  ];
  for (const [z, y, s] of [[0.2, 1.33, 1], [0.45, 1.4, 0.85], [0.7, 1.47, 0.7]] as const) parts.push(paint(new THREE.SphereGeometry(0.13 * s, 6, 4).scale(1.4, 0.35, 0.8).translate(0.08, y, z), C.twig));
  return merge(parts);
}
/** The tip of a branch (./branchGeometry), where the caterpillar sits and the chrysalis hangs, in its own metres. */
const TIP = new THREE.Vector3(0, 1.38, 0.68);
/** The chrysalis: a drop on a thread, hanging from y = 0 down. */
function cocoonGeometry() {
  return merge([paint(new THREE.CylinderGeometry(0.003, 0.003, 0.08, 3).translate(0, -0.04, 0), C.eye), paint(new THREE.SphereGeometry(0.06, 8, 6).scale(1, 1.8, 1).translate(0, -0.18, 0), C.cocoon)]);
}
/** The motley butterfly: a body and two wings of its colours, spots on them; wings along x, flapped by the scale. */
function butterflyGeometry() {
  const parts = [paint(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 4).rotateX(Math.PI / 2), C.eye)];
  for (const s of [-1, 1]) {
    parts.push(paint(new THREE.CircleGeometry(0.07, 8).scale(1.2, 1, 1).rotateX(-Math.PI / 2).translate(s * 0.075, 0, 0.02), C.wing));
    parts.push(paint(new THREE.CircleGeometry(0.05, 8).rotateX(-Math.PI / 2).translate(s * 0.06, 0.001, -0.06), C.wing2));
    parts.push(paint(new THREE.CircleGeometry(0.018, 6).rotateX(-Math.PI / 2).translate(s * 0.09, 0.002, 0.03), C.dot));
  }
  // half as big again as a real one: it has to be seen on his nose from where she stands
  const geo = merge(parts).scale(1.7, 1.7, 1.7); geo.computeBoundingSphere(); return geo;
}

/**
 * The walkthrough's lever (?debug only): held, the scene neither speaks nor offers its button nor lets the butterfly out
 * (the figures still show). Under ?debug it is held from the start, so the pieces whose save has the unicorn's chain done
 * (collect, wide, world2 and others) talk to him without his word of the caterpillar meeting theirs; the block
 * «butterfly5» lets it go (`__game.caterpillar.release()`) and holds it again. Never held in the game.
 */
export const caterpillarHold = { held: typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug') };

export interface CaterpillarHost {
  readonly g: Game;
  readonly ws: WorldState;
  /** The unicorn as the world drew him. */
  readonly unicorn: Npc;
  /** His chain is done. */
  readonly chainDone: () => boolean;
  /** The words of his meeting again changed (the chrysalis, the butterfly). */
  readonly again: (keys: readonly SpokenKey[] | null) => void;
}

export function createCaterpillar(host: CaterpillarHost, scope: WorldScope) {
  const { g, ws, unicorn } = host;
  const flowers = new THREE.Mesh(flowersGeometry(g.groundY), material());
  const caterpillar = new THREE.Mesh(caterpillarGeometry(), material());
  const leaf = new THREE.Mesh(leafGeometry(), material({ side: THREE.DoubleSide }));
  const branchGeo = branchGeometry();
  const branchOf = (b: Branch) => {
    const m = new THREE.Mesh(branchGeo, material({ emissive: '#fff3b0', emissiveIntensity: 0 }));
    const at = BRANCH_AT[b];
    m.position.set(at.x, g.groundY(at.x, at.z), at.z); m.rotation.y = at.facing;
    return m;
  };
  const branches: Record<Branch, THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>> = { pond: branchOf('pond'), gazebo: branchOf('gazebo') };
  const cocoon = new THREE.Mesh(cocoonGeometry(), material());
  const butterfly = new THREE.Mesh(butterflyGeometry(), material({ side: THREE.DoubleSide, emissive: '#ffb36a', emissiveIntensity: 0.15 }));
  const all = [flowers, caterpillar, leaf, ...Object.values(branches), cocoon, butterfly];
  all.forEach((m, i) => { m.name = `caterpillar-${i}`; m.castShadow = false; m.visible = false; g.scene.add(m); });
  let gone = false;
  scope.own(() => {
    gone = true;
    carry('caterpillar', false);
    for (const m of all) { g.scene.remove(m); (m.material as THREE.Material).dispose(); }
    for (const geo of new Set(all.map((m) => m.geometry))) geo.dispose();
  });
  // the four butterflies over four of the flowers: the game's swarm, roaming a little
  let swarm = false;
  const tip = (b: Branch, out: THREE.Vector3) => { branches[b].updateMatrixWorld(); return out.copy(TIP).applyMatrix4(branches[b].matrixWorld); };

  let st: State | null = readState(markOf(ws, CATERPILLAR_MARK));
  let phase: 'wait' | 'carry' | 'crawl' | 'hatch' | 'fly' | 'home' = 'wait', k = 0, toBranch: Branch | null = null, hatchDue = false, hiSaid = false, held = false;
  const said: string[] = [];
  const say = (key: SpokenKey) => { said.push(key); return g.speech.line(key, 'story', 0, EMOJI); };
  const today = () => dayKey(new Date());
  const mark = (b: Branch, s: State['stage']) => { if (setMark(ws, CATERPILLAR_MARK, valueOf(b, s), today())) g.persist(); st = readState(markOf(ws, CATERPILLAR_MARK)); };
  let again: readonly SpokenKey[] | null = null;
  const againNow = () => { again = st?.stage === 'cocoon' ? ['unicorn_cocoon'] : st?.stage === 'flown' ? ['unicorn_again_butterfly'] : null; host.again(again); };
  /** The step of a day, as she comes (and at the walkthrough's lever). */
  const check = () => {
    const step = dayStep(st, today());
    if (step === 'cocoon' && st) mark(st.branch, 'cocoon');
    if (step === 'hatch') hatchDue = true;
    if (st?.stage === 'flown') phase = 'home';
    againNow();
  };
  check();

  const flowerSpot: Spot = { pos: new THREE.Vector3(FIFTH.x, g.groundY(FIFTH.x, FIFTH.z), FIFTH.z), r: FLOWER_R, label: 'cat_leaf', on: () => !caterpillarHold.held && host.chainDone() && st === null && phase === 'wait' && !g.busy, run: () => {
    phase = 'carry'; k = 0; sfx('pop');
    void say('unicorn_cat_where');
  } };
  const branchSpots: Spot[] = BRANCHES.map((b) => ({ pos: new THREE.Vector3(BRANCH_AT[b].x, g.groundY(BRANCH_AT[b].x, BRANCH_AT[b].z), BRANCH_AT[b].z), r: BRANCH_R, label: 'cat_branch', on: () => phase === 'carry' && !g.busy, run: () => {
    phase = 'crawl'; toBranch = b; k = 0; sfx('chime');
    mark(b, 'leaf');
    void say('unicorn_cat_branch');
  } }));

  const head = unicorn.actor.model.getObjectByName('Head');
  const v = new THREE.Vector3(), w = new THREE.Vector3(), hand = new THREE.Vector3();
  /** Where the butterfly sits: on his nose, before his head (the bone and a step forward along his heading). */
  const nose = (out: THREE.Vector3) => {
    if (head) head.getWorldPosition(out); else out.copy(unicorn.actor.root.position).setY(unicorn.actor.root.position.y + 1.6);
    return out.add(w.set(Math.sin(unicorn.actor.heading) * 0.42, 0.08, Math.cos(unicorn.actor.heading) * 0.42));
  };
  const hatch = async () => {
    phase = 'fly'; k = 0;
    held = true; g.busy = true; g.auto = null;
    g.cam.focus = nose(new THREE.Vector3()).clone();
    sfx('chime');
  };
  const landed = async () => {
    phase = 'home'; hatchDue = false;
    if (st) mark(st.branch, 'flown');
    g.sparks.burst(nose(new THREE.Vector3()), '#ffd36a', 18, 0.8);
    await say('unicorn_butterfly');
    if (held && !gone) { held = false; g.busy = false; g.cam.focus = null; }
    againNow();
  };

  return {
    spots: [flowerSpot, ...branchSpots],
    update(dt: number, time: number) {
      if (gone) return;
      carry('caterpillar', phase === 'carry');   // the thing in her hands: she holds it out as she walks (the carrying clips)
      const done = host.chainDone();
      const hp = g.hero.root.position, near = (p: { x: number; z: number }, r = SMALL_R) => Math.hypot(hp.x - p.x, hp.z - p.z) < r;
      const atUnicorn = Math.hypot(hp.x - unicorn.pos.x, hp.z - unicorn.pos.z);
      flowers.visible = done && near(unicorn.pos);
      if (flowers.visible && !swarm) { swarm = true; FLOWERS.slice(0, 4).forEach((f, i) => g.flies.add(f.x, f.z, 0.6, C.petal[i])); }
      // his word of the caterpillar, once a visit, as she comes near (not while anything else is said)
      if (!caterpillarHold.held && done && st === null && phase === 'wait' && !hiSaid && atUnicorn < 7 && !g.busy && !speaking()) { hiSaid = true; void say('unicorn_cat_hi'); }
      // the caterpillar: chewing on the fifth flower, on the leaf in her hands, crawling to the branch, on it
      leaf.visible = phase === 'carry' || phase === 'crawl';
      if (phase === 'carry') {
        if (atUnicorn > CARRY_MAX) { phase = 'wait'; sfx('pop'); }
        // before her, in her hands
        hand.set(hp.x + Math.sin(g.hero.heading) * 0.42, hp.y + 0.85, hp.z + Math.cos(g.hero.heading) * 0.42);
        leaf.position.copy(hand); leaf.rotation.y = g.hero.heading;
        caterpillar.position.copy(hand).setY(hand.y + 0.01); caterpillar.rotation.y = g.hero.heading + Math.sin(time * 2) * 0.2;
      } else if (phase === 'crawl' && toBranch) {
        k = Math.min(1, k + dt / CRAWL_S);
        tip(toBranch, v);
        caterpillar.position.lerpVectors(hand, v, k); leaf.position.copy(hand);
        if (k >= 1) { phase = 'wait'; toBranch = null; }
      } else if (st?.stage === 'leaf') {
        tip(st.branch, caterpillar.position); caterpillar.rotation.y = BRANCH_AT[st.branch].facing + Math.sin(time) * 0.3;
      } else if (st === null && phase === 'wait') {
        caterpillar.position.set(FIFTH.x, g.groundY(FIFTH.x, FIFTH.z) + 0.62, FIFTH.z); caterpillar.rotation.y = time * 0.3;
      }
      caterpillar.visible = done && (phase === 'carry' || phase === 'crawl' || (st === null && near(FIFTH)) || (st?.stage === 'leaf' && near(BRANCH_AT[st.branch])));
      // the branches: both glow while she carries it; the one picked stays (others hidden once picked)
      for (const b of BRANCHES) {
        const m = branches[b], picked = st?.branch === b;
        m.visible = done && near(BRANCH_AT[b], phase === 'carry' ? SHOW_R : SMALL_R) && (phase === 'carry' || picked);
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = phase === 'carry' ? 0.35 + Math.sin(time * 3) * 0.2 : 0;
      }
      // the chrysalis: on the picked branch from the day after, till the butterfly flies out
      cocoon.visible = !!st && st.stage === 'cocoon' && phase !== 'fly' && near(BRANCH_AT[st.branch]);
      if (cocoon.visible && st) { tip(st.branch, cocoon.position); cocoon.rotation.z = Math.sin(time * 1.4) * 0.12; }
      // the butterfly: out of the chrysalis as she comes to the unicorn, on his nose since
      if (!caterpillarHold.held && hatchDue && phase !== 'fly' && phase !== 'home' && atUnicorn < HATCH_R && !g.busy && !speaking()) void hatch();
      if (phase === 'fly' && st) {
        k = Math.min(1, k + dt / FLY_S);
        tip(st.branch, v);
        const to = nose(new THREE.Vector3());
        butterfly.position.lerpVectors(v, to, k); butterfly.position.y += Math.sin(k * Math.PI) * 2.2 + Math.sin(time * 9) * 0.05;
        butterfly.rotation.y = Math.atan2(to.x - v.x, to.z - v.z);
        if (k >= 1) void landed();
      } else if (phase === 'home') {
        nose(butterfly.position); butterfly.rotation.y = unicorn.actor.heading;
      }
      butterfly.visible = (phase === 'fly' || phase === 'home') && near(unicorn.pos);
      butterfly.scale.x = phase === 'fly' ? 0.35 + Math.abs(Math.sin(time * 14)) * 0.65 : 0.75 + Math.abs(Math.sin(time * 2.2)) * 0.25;
    },
    /** For the walkthrough (?debug, `__game.caterpillar`). */
    debug: {
      state: () => ({ done: host.chainDone(), phase, mark: markOf(ws, CATERPILLAR_MARK)?.v ?? null, day: markOf(ws, CATERPILLAR_MARK)?.day ?? null, hatchDue, said: [...said], again, busy: g.busy, held: caterpillarHold.held,
        caterpillar: caterpillar.visible, leaf: leaf.visible, cocoon: cocoon.visible, butterfly: butterfly.visible, branches: BRANCHES.filter((b) => branches[b].visible),
        nose: (() => { const p = nose(new THREE.Vector3()); return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }; })(),
        onNose: phase === 'home' && butterfly.position.distanceTo(nose(new THREE.Vector3())) < 0.05 }),
      /** The step's day moved back by one (the next visit is on a later day), and the day's step taken now. Written as is: setMark keeps a mark of the same value. */
      nextDay: () => { const m = markOf(ws, CATERPILLAR_MARK); if (m) { ws.marks = { ...ws.marks, [CATERPILLAR_MARK]: { ...m, day: dayBefore(m.day) } }; g.persist(); st = readState(markOf(ws, CATERPILLAR_MARK)); } check(); },
      hold: () => { caterpillarHold.held = true; },
      release: () => { caterpillarHold.held = false; },
      labels: () => ({ leaf: t('cat_leaf'), branch: t('cat_branch') }),
      places: () => ({ fifth: { ...FIFTH }, branches: { ...BRANCH_AT }, unicorn: { x: unicorn.pos.x, z: unicorn.pos.z } }),
    },
  };
}
export type CaterpillarPlay = ReturnType<typeof createCaterpillar>;
