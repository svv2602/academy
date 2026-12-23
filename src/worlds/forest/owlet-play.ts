/**
 * Hide-and-seek with the owlet in the squirrel grove (PLAY-60; the places and the course of a game: ./owlet-hide.ts).
 * Mudrena's chain done and the owlet walking after her as her pet, she comes near its old heap on a calm screen and the
 * cat asks for a game (`forest_owlet_ask`, once a visit): the card of a choice (src/ui/choice-card.ts), «🙈 Грати» or ✕.
 * ✕ puts it off until she comes into the world again; a game over, the card comes again once she has walked away from
 * the heap and come back. While it hides, the action button says «📣 Подай знак!» anywhere in the grove - any other
 * place's button before it (the first spot of the world's list).
 *
 * The owlet is the pet (src/game/pets.ts): while it hides the world leads it (`steerPet`) to its place and hides its
 * figure there (the sign shows it: the stirring heap, the tip of a wing over the root, a fluff and, asked, a feather out
 * of the hollow); found, it shows itself there and flies back to her side. The world's shapes here - the root and the
 * hollow, one mesh; the wing and the feather, a mesh each while they show - are drawn only near the grove.
 *
 * Found: the world's mark `owlet_hide` (src/game/marks.ts); the book's page of what changed in the worlds reads it. No
 * timer, no score, no stars, no skill.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx, willSay } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf, setMark } from '../../game/marks';
import { steerPet } from '../../game/pets';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import { offers } from '../../game/offers';
import { calmScreen } from '../../game/say-later';
import type { WorldScope } from '../../game/scope';
import { blink, blinkState, releaseBlink } from '../../ui/blink';
import { actionShown, actionsNow, cardsBusy, cardsHeld, chooseOne, holdCards, withdrawCard } from '../../ui/choice-card';
import { t } from '../../ui/strings';
import { ZONES } from './layout';
import { AWAY_R, FOUND_R, OFFER_R, OWLET_HEAP, createHide, hidePlaces, type HideEnd, type HidePhase, type HidePlace } from './owlet-hide';
import { dueHere, seenNothing } from '../../game/next-coming';

/** The world's mark of the game (src/game/marks.ts) and its value: played and found once at least. */
export const OWLET_MARK = 'owlet_hide';
export const OWLET_PLAYED = 'played';
/** s of a calm screen before the card comes (again, after it was taken away). */
const WAIT_S = 1.5;
/** m: farther than this from the heap she has walked away: a game over, the card may come again as she comes back. */
const AWAY_FROM_HEAP = OFFER_R + 2;
/** m from the grove's middle: nearer, the world's shapes of the game are drawn (the views over the village never). */
export const SHOW_R = 30;
const CARD = { id: 'owletChoice', who: '🦉', cls: 'hide-card', closeId: 'owletClose' } as const;
/** Where she stands for the card: 3 m south of the heap, out of Shustrik's talk and the great tree's door. */
export const MEET = { x: OWLET_HEAP.x, z: OWLET_HEAP.z + 3 };
/** s between two stirs of the heap, two fluffs out of the hollow while it hides there. */
const STIR_S = 2.2, FLUFF_S = 3.2;
/** The colours of the game's shapes: bark, earth, the hollow's dark, the owlet's wing and its white tip, a feather. */
const BARK = '#6b4a2b', EARTH = '#4e3a24', DARK = '#1c120b', WING = '#c98d52', TIP = '#fff6e4', FEATHER = '#efe6d4';

/** One geometry of `parts`, each painted its colour (vertex colours: one material, one draw call). */
function painted(parts: [THREE.BufferGeometry, string][]): THREE.BufferGeometry {
  const out = parts.map(([geo, c]) => {
    const g = geo.index ? geo.toNonIndexed() : geo, col = new THREE.Color(c), n = g.getAttribute('position').count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [col.r, col.g, col.b][i % 3]), 3));
    g.deleteAttribute('uv');
    return g;
  });
  return mergeGeometries(out, false)!;
}

/** The root at `p` (its arch across the way to the grove's middle) and the hollow at `h` on the great tree, in the world. */
function buildPlaces(root: HidePlace, hollow: HidePlace, groundY: (x: number, z: number) => number): THREE.BufferGeometry {
  const rm = root.mark, ry = groundY(rm.x, rm.z);
  // the root: a thick bent root out of a mound of earth, across the look from the glade - most of the owlet behind it
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.9, -0.05, 0), new THREE.Vector3(-0.45, 0.5, 0), new THREE.Vector3(0.1, 0.62, 0), new THREE.Vector3(0.6, 0.45, 0), new THREE.Vector3(0.95, -0.05, 0)]);
  const rootGeo = new THREE.TubeGeometry(curve, 12, 0.17, 6, false);
  const mound = new THREE.SphereGeometry(0.75, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.15, 0.62, 0.7);
  const at = (geo: THREE.BufferGeometry, x: number, y: number, z: number, yaw: number) => geo.rotateY(yaw).translate(x, y, z);
  const hm = hollow.mark, hy = groundY(hm.x, hm.z) + hm.up;
  // the hollow: a dark oval in a rim of bark on the trunk, turned out of it
  const hole = new THREE.CircleGeometry(0.26, 14).scale(1, 1.35, 1).translate(0, 0, 0.03);
  const rim = new THREE.TorusGeometry(0.28, 0.07, 5, 14).scale(1, 1.35, 0.6);
  return painted([
    [at(rootGeo, rm.x, ry, rm.z, root.face), BARK],
    [at(mound, rm.x, ry, rm.z, root.face), EARTH],
    [at(hole, hm.x, hy, hm.z, hollow.face), DARK],
    [at(rim, hm.x, hy, hm.z, hollow.face), BARK],
  ]);
}

export interface OwletPlayHost {
  readonly g: Game;
  readonly ws: WorldState;
  /** Mudrena's chain is done (the owlet is hers). */
  readonly chainDone: () => boolean;
  /** The heap of leaves (./index.ts): shown again while a game is on, wherever the owlet hides. */
  readonly heap: THREE.Object3D;
}

export interface OwletPlay {
  /** «📣 Подай знак!» while it hides, anywhere in the grove. */
  readonly spot: Spot;
  /** A game is on (the heap stands again for it). */
  readonly on: () => boolean;
  update(dt: number, time: number, canMove: boolean): void;
  /** For the walkthrough (?debug): the episode as a contract of tools/world-pass.mjs (`__game.episodes`). */
  readonly debug: {
    state(): { due: boolean; open: boolean; mark: string | null; phase: HidePhase; at: HidePlace | null; who: { x: number; z: number } | null;
      shown: boolean; blink: boolean; signs: number; end: HideEnd | null; asked: boolean; declined: boolean };
    /** The places to hide (their marks, where it flies out to), and a game begun at the place `id` with no card (the pictures of each place). */
    readonly places: readonly HidePlace[];
    hideAt(id: HidePlace['id']): void;
  };
}

export function createOwletPlay(host: OwletPlayHost, scope: WorldScope): OwletPlay {
  const { g, ws, heap } = host;
  const places = hidePlaces(), byId = Object.fromEntries(places.map((p) => [p.id, p])) as Record<HidePlace['id'], HidePlace>;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const still = new THREE.Mesh(buildPlaces(byId.root, byId.hollow, g.groundY), mat);
  still.name = 'owlet-places';
  still.castShadow = false; still.receiveShadow = true;
  // the tip of a wing over the root: brown, its tip white
  // (light against the dark root and the grass, a hand's width out over the root on a phone: 2026-12-04, the first pictures)
  const wing = new THREE.Mesh(painted([[new THREE.ConeGeometry(0.15, 0.5, 6).scale(1, 1, 0.4).translate(0, 0.25, 0), WING], [new THREE.ConeGeometry(0.08, 0.18, 6).scale(1, 1, 0.4).translate(0, 0.56, 0), TIP]]), mat);
  wing.name = 'owlet-wing'; wing.visible = false;
  const rm = byId.root.mark, wingAt = new THREE.Vector3(rm.x + Math.sin(byId.root.face) * -0.25, g.groundY(rm.x, rm.z) + 0.6, rm.z + Math.cos(byId.root.face) * -0.25);
  wing.position.copy(wingAt); wing.rotation.y = byId.root.face;
  // a feather out of the hollow at «Подай знак!»: it drifts down, swinging
  const feather = new THREE.Mesh(painted([[new THREE.SphereGeometry(0.06, 6, 4).scale(0.7, 3, 0.25), FEATHER]]), mat);
  feather.name = 'owlet-feather'; feather.visible = false;
  const hm = byId.hollow.mark, hollowAt = new THREE.Vector3(hm.x, g.groundY(hm.x, hm.z) + hm.up, hm.z);
  for (const m of [still, wing, feather]) g.scene.add(m);
  g.ground.block(rm.x, rm.z, 0.75);
  let gone = false;
  // the world left: over, quietly - nothing more is drawn or said in a world taken down
  scope.own(() => {
    gone = true; hide.stop('left'); holdCards(CARD.id, false); withdrawCard(CARD.id);
    for (const m of [still, wing, feather]) { g.scene.remove(m); m.geometry.dispose(); }
    mat.dispose();
  });

  const pet = () => g.pets.follower;
  const owletWalks = () => pet()?.root.name === 'pet:owlet';
  const above = (p: { x: number; z: number }, up: number) => new THREE.Vector3(p.x, g.groundY(p.x, p.z) + up, p.z);
  // the stronger signs: the heap jumps, the wing flaps up, a feather flies out of the hollow (each with a burst of the
  // shared sparks: no draw call of their own)
  let jump = 0, flap = 0, flight = -1, stir = 0, fluff = 0;
  const said = {
    forest_owlet_go: () => { if (willSay('story')) void g.speech.line('forest_owlet_go', 'story'); },
    forest_owlet_here: () => { if (willSay('story')) void g.speech.line('forest_owlet_here', 'story'); },
    forest_owlet_found: () => { if (willSay('story')) void g.speech.line('forest_owlet_found', 'story'); },
  };
  const hide = createHide({
    move: (at) => {
      const a = pet();
      if (gone || !a) return;
      if (at) {
        // she has her eyes closed: it is at its place at once, its figure hidden (the sign shows it)
        a.root.position.set(at.x, g.groundY(at.x, at.z), at.z);
        a.root.visible = false;
      } else a.root.visible = true;
    },
    show: (at, why) => {
      if (gone) return;
      if (why === 'found') {
        const a = pet();
        if (a) { a.root.visible = true; a.root.position.set(at.x, g.groundY(at.x, at.z), at.z); }
        outOf = at;
        g.sparks.burst(above(at, 0.8), '#ffd1f0', 30, 3);
        sfx('good');
        return;
      }
      sfx('pop');
      if (at.id === 'heap') { jump = 0.6; g.sparks.burst(above(at.mark, 0.8), '#e08a3a', 24, 2); }
      else if (at.id === 'root') { flap = 1.2; g.sparks.burst(above(at.mark, 0.9), '#f4ead8', 16, 2); }
      else { flight = 0; g.sparks.burst(hollowAt, '#f4ead8', 18, 2); }
    },
    say: (key) => { if (!gone) said[key](); },
    blink: (ms) => { if (!gone) blink(ms); },
    found: () => { if (setMark(ws, OWLET_MARK, OWLET_PLAYED, dayKey(new Date()))) g.persist(); },
  }, places);
  // while a game is on, the world leads the owlet to its place; else it walks by her side
  // (found, it flies out of its place toward the glade, in sight of her)
  let outOf: HidePlace | null = null;
  scope.own(steerPet(() => {
    const at = hide.at();
    if (at && hide.phase() === 'hidden') return { x: at.x, z: at.z };
    return outOf && hide.phase() === 'found' ? { ...outOf.out } : null;
  }));

  const due = () => host.chainDone() && owletWalks();
  const fromHeap = () => { const hp = g.hero.root.position; return Math.hypot(hp.x - OWLET_HEAP.x, hp.z - OWLET_HEAP.z); };
  // this visit: asked once (the card may come again silently), ✕ puts it off till the next visit; a game over, the card
  // comes again only once she has walked away from the heap and come back (`armed`)
  let open = false, asked = false, declined = false, armed = true, calm = 0, actionsAt = '';
  const seen = seenNothing();
  const offer = () => {
    open = true; actionsAt = actionsNow();
    if (!asked) { asked = true; void g.speech.line('forest_owlet_ask', 'hint', 6000); }
    void chooseOne(CARD, [{ id: 'owlet_play', icon: '🙈', text: t('forest_owlet_play') }]).then((i) => {
      open = false;
      if (i === -2) { calm = 0; return; }        // taken away: again at the next calm moment
      if (i < 0) { declined = true; return; }    // ✕: the game waits for the next visit
      armed = false;
      hide.start(Math.random());
    });
  };
  const spot: Spot = {
    pos: new THREE.Vector3(ZONES.grove.x, g.groundY(ZONES.grove.x, ZONES.grove.z), ZONES.grove.z), r: AWAY_R, label: 'forest_owlet_sign',
    on: () => hide.phase() === 'hidden',
    run: () => hide.sign(),
  };
  return {
    spot,
    on: () => hide.phase() !== 'home',
    update(dt, time, canMove) {
      const hp = g.hero.root.position;
      // the shapes only near the grove (the views over the village never draw them)
      const near = Math.hypot(hp.x - ZONES.grove.x, hp.z - ZONES.grove.z) < SHOW_R;
      still.visible = near;
      // a game on: over when something else begins - a scene, a task, a conversation, a card of another - or the pet is gone
      hide.update(dt, { x: hp.x, z: hp.z }, g.busy || !canMove || cardsBusy() || !owletWalks());
      const at = hide.phase() === 'hidden' ? hide.at() : null;
      // the passive signs: the heap stirs, the tip of the wing twitches over the root, a fluff out of the hollow
      heap.scale.set(1, 1, 1);
      // (with a few leaves flying off it: the stir seen in a still picture too)
      if (at?.id === 'heap' && (stir += dt) >= STIR_S) { stir = 0; jump = Math.max(jump, 0.35); g.sparks.burst(above(OWLET_HEAP, 0.6), '#e08a3a', 8, 1.2); }
      if (jump > 0) { jump = Math.max(0, jump - dt); const k = Math.sin(jump * 18) * Math.min(1, jump * 3) * 0.12; heap.scale.set(1 - k * 0.5, 1 + k, 1 - k * 0.5); }
      wing.visible = near && at?.id === 'root';
      if (wing.visible) {
        if (flap > 0) flap = Math.max(0, flap - dt);
        wing.position.copy(wingAt).setY(wingAt.y + (flap > 0 ? Math.sin((1.2 - flap) * Math.PI / 1.2) * 0.35 : 0));
        wing.rotation.z = Math.sin(time * (flap > 0 ? 16 : 3)) * (flap > 0 ? 0.5 : 0.12);
      } else flap = 0;
      if (at?.id === 'hollow' && (fluff += dt) >= FLUFF_S) { fluff = 0; g.sparks.burst(hollowAt, '#f4ead8', 6, 1); }
      if (flight >= 0) {
        flight += dt;
        const k = Math.min(1, flight / 2.6), out = 0.4 + k * 1.2;
        feather.visible = near;
        feather.position.set(hollowAt.x + Math.sin(byId.hollow.face) * out + Math.sin(flight * 4) * 0.2, hollowAt.y + 0.1 - k * (hm.up - 0.05) + Math.sin(flight * 3) * 0.05, hollowAt.z + Math.cos(byId.hollow.face) * out);
        feather.rotation.z = Math.sin(flight * 4) * 0.8;
        if (flight > 4) { flight = -1; feather.visible = false; }
      }
      const offerNear = fromHeap() < OFFER_R;
      // its chain ended by the heap: the card not at once but at her next coming (the customer's word of 2026-12-15 on the queen)
      if (dueHere(seen, due(), fromHeap() <= AWAY_FROM_HEAP)) armed = false;
      if (fromHeap() > AWAY_FROM_HEAP && hide.phase() === 'home') armed = true;
      const offerDue = due() && hide.phase() === 'home' && armed && !declined && offers.may('ask');
      // the cat's card of goals gives way while the game is offered and she is near the heap
      holdCards(CARD.id, offerDue && offerNear);
      const quiet = calmScreen(g, canMove);
      if (open) {
        // the card goes with nothing picked once the screen is busy, what she may press changes, or she walks away
        if (!quiet || actionsNow() !== actionsAt || fromHeap() > OFFER_R + 1) withdrawCard(CARD.id);
        return;
      }
      if (!offerDue || !offerNear || !quiet || cardsBusy() || cardsHeld(CARD.id) || actionShown()) { calm = 0; return; }
      if ((calm += dt) >= WAIT_S) offer();
    },
    debug: {
      state: () => {
        const a = pet(), last = hide.last();
        return { due: due(), open, mark: markOf(ws, OWLET_MARK)?.v ?? null, phase: hide.phase(), at: hide.at(), who: a ? { x: a.root.position.x, z: a.root.position.z } : null,
          shown: a?.root.visible ?? false, blink: blinkState.on, signs: last.signs, end: last.end, asked, declined };
      },
      places,
      hideAt: (id) => { armed = false; hide.start(0, id); },
    },
  };
}

/**
 * The game as an episode of the world for the walkthrough (?debug, `__game.episodes`; the contract of the kind "seek" is
 * told in tools/world-pass.mjs, step 4e): where she meets the owlet for the card, its card and choice, the mark it
 * leaves, the cat's lines, how near she finds it, a point out of the grove where a game ends. `home: null` - the one who
 * hides is her pet: its home is by her side.
 */
export function owletEpisode(play: OwletPlay) {
  return {
    id: OWLET_MARK,
    kind: 'seek',
    due: () => play.debug.state().due,
    meet: { ...MEET },
    home: null,
    card: `#${CARD.id}`, close: `#${CARD.closeId}`, choices: ['#owlet_play'], values: [OWLET_PLAYED],
    // the words of the action button while it hides, in the language of the page now
    get signLabel() { return t('forest_owlet_sign'); },
    lines: { ask: 'forest_owlet_ask', go: 'forest_owlet_go', here: 'forest_owlet_here', found: 'forest_owlet_found' },
    found: FOUND_R,
    away: { x: ZONES.maze.x, z: ZONES.maze.z },
    state: () => play.debug.state(),
    // the places to hide and a game begun at one with no card: the pictures of each place (the claim's, PLAY-60)
    places: play.debug.places, hideAt: (id: HidePlace['id']) => play.debug.hideAt(id),
    // the dim of the next game held at its middle for a picture (true), let go (false)
    holdBlink: (on: boolean) => { if (on) blinkState.hold = true; else releaseBlink(); },
  };
}
