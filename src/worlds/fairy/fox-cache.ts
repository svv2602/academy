/**
 * The fox's hiding place at the tree of the drawing (PLAY-55; the deferred episodes, the customer's «Всё сразу» of
 * 2026-12-04; the lead's «да» the same day). Once the fox's chain is done and the tree of the drawing found (the mark
 * `drawing` = `tree`, ./drawing.ts), she comes near the tree on a calm screen and the fox is there in a puff: «Hide my
 * ribbon, and I'll look for it!» (`fox_cache_ask`, once a visit). The card of a choice (src/ui/choice-card.ts): between the
 * two mushrooms at the roots, or in the hollow of the right trunk - the ribbon lies there. Then the card of a hint, the
 * same two pictures: the fox runs to the place named, sniffs, and brings the ribbon (`fox_cache_found`) or says it is
 * empty there (`fox_cache_empty`) and the hint card comes again. Nothing is wrong, no timer, no stars, no skill.
 *
 * Found: the world's mark `ribbon` (src/game/marks.ts) - where the ribbon was found; the book's page of what changed
 * reads it. Then the fairies' wonder: the fox parts the branches of the bush by the tree; today's find of the world, if
 * it is still to be taken, lies behind them (src/game/daily-find.ts `dailyShift`: the same find of the day, moved there
 * for the day - no find over the day's), else only sparkles. ✕ on the first card puts it off until she comes into the
 * world again; a game over, the card comes again once she has walked away from the tree and come back. Walked away
 * (or a scene, a task, a card of another), the fox goes home in a puff and her talk is there again.
 *
 * Two draw calls in the view of the tree (the lead's limit, 2026-12-04): the bush's two halves and the hollow are one
 * instanced mesh, the ribbon another.
 */
import * as THREE from 'three';
import { sfx, willSay } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { dailyDay, dailyOf, dailyShift } from '../../game/daily-find';
import { markOf, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import { calmScreen } from '../../game/say-later';
import type { WorldScope } from '../../game/scope';
import type { Npc } from '../../game/world';
import { actionShown, actionsNow, cardsBusy, cardsHeld, chooseOne, holdCards, withdrawCard } from '../../ui/choice-card';
import { t, type Key } from '../../ui/strings';
import { DRAWING_TREE, treeMushrooms, treeTrunks, treeView } from './drawing-place';
import { DRAWING_MARK } from './drawing';
import { dueHere, seenNothing } from '../../game/next-coming';

/** The world's mark of the game and the places it may name (the mark is where the ribbon was found last). */
export const FOX_CACHE_MARK = 'ribbon';
export const CACHE_PLACES = ['mushrooms', 'hollow'] as const;
export type CachePlace = typeof CACHE_PLACES[number];
/** m from the tree: the fox comes as she is this near; farther than AWAY she has walked away - over, the fox home. */
export const OFFER_R = 8, AWAY_R = 14;
/** m/s the fox runs at (game time); s it sniffs at a place; s she does not look while the ribbon is hidden. */
export const RUN = 3.2, SNIFF_S = 1.2, LOOK_AWAY_S = 1.2;
/** s the branches take to part. */
export const PART_S = 0.7;
/** s of a calm screen before the card comes. */
const WAIT_S = 1.5;
const CARD = { id: 'foxCacheChoice', who: '🦊', cls: 'fox-cache-card', closeId: 'foxCacheClose' } as const;
const HINT = { id: 'foxCacheHint', who: '🦊', cls: 'fox-cache-card', closeId: 'foxCacheHintClose' } as const;
const ICON: Record<CachePlace, string> = { mushrooms: '🍄', hollow: '🕳️' };

/** Where things stand by the tree (pure: the test checks them against the path, the trunks and the mushrooms). */
export function cachePlaces() {
  const { right, dir } = treeView();
  const [m1, m2] = treeMushrooms(), [, trunk] = treeTrunks();
  const along = (p: { x: number; z: number }, side: number, fore: number) => ({ x: p.x + right.x * side - dir.x * fore, z: p.z + right.z * side - dir.z * fore });
  return {
    /** Where the fox stands to ask: before the tree, toward the path. */
    fox: along(DRAWING_TREE, 0.2, 2.4),
    /** The ribbon's places, and where the fox stands to look into each. */
    places: {
      mushrooms: { at: { x: (m1.x + m2.x) / 2, z: (m1.z + m2.z) / 2 }, y: 0.08, stand: along({ x: (m1.x + m2.x) / 2, z: (m1.z + m2.z) / 2 }, 0, 0.9) },
      hollow: { at: along(trunk, -0.05, 0.28), y: 1.05, stand: along(trunk, 0, 1.1) },
    } satisfies Record<CachePlace, { at: { x: number; z: number }; y: number; stand: { x: number; z: number } }>,
    /** The bush of the wonder, right of the tree and a little behind it; the find lies behind its middle. */
    bush: along(DRAWING_TREE, 2.6, -0.6),
    find: along(DRAWING_TREE, 2.6, -1.5),
    /** The way she looks from the path. */
    dir, right,
  };
}

export type CachePhase = 'home' | 'ask' | 'hide' | 'hint' | 'run' | 'found' | 'done';

export interface FoxCacheHost {
  readonly g: Game;
  readonly ws: WorldState;
  readonly fox: Npc;
  /** The fox's chain is done. */
  readonly chainDone: () => boolean;
}

export interface FoxCache {
  /** The fox is home: her talk is on there. */
  readonly home: () => boolean;
  update(dt: number, canMove: boolean): void;
  /** For the walkthrough (?debug). */
  readonly debug: {
    state(): { due: boolean; phase: CachePhase; open: string | null; hidden: CachePlace | null; asked: boolean; declined: boolean; armed: boolean; withdrawn: { n: number; why: string | null };
      mark: string | null; tries: CachePlace[]; fox: { x: number; z: number }; parted: number; find: { x: number; z: number } | null };
    places(): ReturnType<typeof cachePlaces>;
  };
}

export function createFoxCache(host: FoxCacheHost, scope: WorldScope): FoxCache {
  const { g, ws, fox } = host;
  const actor = fox.actor;
  const P = cachePlaces();
  let gone = false;

  // ---- the meshes: the bush's halves and the hollow in one instanced mesh, the ribbon in another ----
  const leaf = new THREE.IcosahedronGeometry(0.62, 1);
  const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true });
  const bush = new THREE.InstancedMesh(leaf, leafMat, 3);
  bush.name = 'fox-cache-bush'; bush.castShadow = false; bush.receiveShadow = true;
  const green = new THREE.Color('#5f9e46'), dark = new THREE.Color('#2a1d12');
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
  const halfAt = (side: number, k: number) => {
    // a half of the bush; parted (k = 1) it leans out to its side
    const lean = side * k * 0.55, out = side * (0.42 + k * 0.38);
    v.set(P.bush.x + P.right.x * out, g.groundY(P.bush.x, P.bush.z) + 0.45, P.bush.z + P.right.z * out);
    q.setFromAxisAngle(new THREE.Vector3(P.dir.x, 0, P.dir.z), -lean);
    s.set(0.85, 0.8, 0.9);
    return m.compose(v, q, s);
  };
  const [, trunk] = treeTrunks(), hollow = P.places.hollow;
  bush.setMatrixAt(0, halfAt(-1, 0)); bush.setMatrixAt(1, halfAt(1, 0));
  bush.setMatrixAt(2, m.compose(v.set(hollow.at.x, g.groundY(trunk.x, trunk.z) + hollow.y, hollow.at.z),
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-P.dir.x, 0, -P.dir.z)), s.set(0.26, 0.34, 0.08)));
  bush.setColorAt(0, green); bush.setColorAt(1, green); bush.setColorAt(2, dark);
  g.scene.add(bush);
  const ribbonGeo = new THREE.TorusGeometry(0.11, 0.035, 6, 12);
  const ribbonMat = new THREE.MeshStandardMaterial({ color: '#ff5fa2', roughness: 0.6 });
  const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbon.name = 'fox-cache-ribbon'; ribbon.castShadow = false; ribbon.visible = false;
  g.scene.add(ribbon);
  scope.own(() => { g.scene.remove(bush, ribbon); leaf.dispose(); leafMat.dispose(); ribbonGeo.dispose(); ribbonMat.dispose(); });

  const groundAt = (p: { x: number; z: number }) => new THREE.Vector3(p.x, g.groundY(p.x, p.z), p.z);
  const puff = (p: { x: number; z: number }) => { if (!gone) { g.sparks.burst(groundAt(p).setY(g.groundY(p.x, p.z) + 0.5), '#ffe7a8', 26, 1.8); sfx('pop'); } };
  const say = (key: 'fox_cache_ask' | 'fox_cache_found' | 'fox_cache_empty', kind: 'hint' | 'story') => {
    if (!gone && willSay(kind)) void g.speech.line(key, kind, kind === 'hint' ? 6000 : 0, '🦊');
  };

  // ---- the course of a game ----
  let phase: CachePhase = 'home', hidden: CachePlace | null = null, open: string | null = null;
  let asked = false, declined = false, armed = true, calm = 0, timer = 0, actionsAt = '', parted = 0, parting = false;
  const seen = seenNothing();
  /** Why the card went last with nothing picked (the walkthrough reads it): the screen not calm, the buttons changed. */
  let withdrawn: { n: number; why: string | null } = { n: 0, why: null };
  let goal: { x: number; z: number } | null = null, looking: CachePlace | null = null;
  /** Where the fox looks while away from home: kept every frame over the turn of src/worlds/fairy/characters.ts. */
  let facing = 0;
  const tries: CachePlace[] = [];
  const due = () => host.chainDone() && markOf(ws, DRAWING_MARK)?.v === 'tree';
  const fromTree = () => { const hp = g.hero.root.position; return Math.hypot(hp.x - DRAWING_TREE.x, hp.z - DRAWING_TREE.z); };
  const place = (p: { x: number; z: number }, face?: number) => {
    actor.root.position.copy(groundAt(p));
    if (face !== undefined) facing = actor.heading = actor.root.rotation.y = face;
  };
  const faceTo = (p: { x: number; z: number }) => Math.atan2(p.x - actor.root.position.x, p.z - actor.root.position.z);
  const toTree = () => { puff(fox.pos); place(P.fox, Math.atan2(-P.dir.x, -P.dir.z)); puff(P.fox); };
  const goHome = () => {
    if (phase === 'home') return;
    withdrawCard(CARD.id); withdrawCard(HINT.id);
    ribbon.visible = false; hidden = null; goal = null; looking = null;
    if (!gone) { puff(actor.root.position); place(fox.pos, fox.def.heading); puff(fox.pos); actor.play(fox.idle || 'Idle', 0.3); }
    phase = 'home';
  };
  scope.own(() => { gone = true; holdCards(CARD.id, false); goHome(); dailyShift.at = null; });

  const card = (c: typeof CARD | typeof HINT, ids: string) => chooseOne(c, CACHE_PLACES.map((p) => ({ id: `${ids}_${p}`, icon: ICON[p], text: t(`fox_cache_${p}` as Key) })));
  const offer = () => {
    phase = 'ask'; open = CARD.id; actionsAt = actionsNow();
    toTree();
    if (!asked) { asked = true; say('fox_cache_ask', 'hint'); }
    void card(CARD, 'fox_hide').then((i) => {
      open = null;
      if (gone || phase !== 'ask') return;
      if (i === -2) { goHome(); calm = 0; return; }           // taken away: again at the next calm moment (still armed)
      armed = false;                                          // a choice made: the card again once she has walked away
      if (i < 0) { declined = true; goHome(); return; }       // ✕: till the next visit
      hidden = CACHE_PLACES[i]; tries.length = 0;
      const h = P.places[hidden];
      ribbon.position.set(h.at.x, g.groundY(h.at.x, h.at.z) + h.y, h.at.z);
      ribbon.visible = true;
      sfx('soft');
      // the fox does not look while it is hidden
      facing = faceTo({ x: P.fox.x - P.dir.x * 3, z: P.fox.z - P.dir.z * 3 });
      phase = 'hide'; timer = LOOK_AWAY_S;
    });
  };
  const hint = () => {
    phase = 'hint'; open = HINT.id; actionsAt = actionsNow();
    facing = faceTo(DRAWING_TREE);
    void card(HINT, 'fox_hint').then((i) => {
      open = null;
      if (gone || phase !== 'hint') return;
      if (i < 0) { goHome(); return; }                         // ✕ or taken away: the game is over
      looking = CACHE_PLACES[i]; tries.push(looking);
      goal = P.places[looking].stand; phase = 'run';
      if (actor.has('Gallop')) actor.play('Gallop', 0.2);
    });
  };
  const found = () => {
    ribbon.visible = false;
    if (setMark(ws, FOX_CACHE_MARK, hidden!, dayKey(new Date()))) g.persist();
    say('fox_cache_found', 'story');
    if (actor.has('Idle_2')) actor.play('Idle_2', 0.3);
    phase = 'found'; timer = 1.6; goal = { x: P.bush.x - P.dir.x * 1.1, z: P.bush.z - P.dir.z * 1.1 };
  };

  return {
    home: () => phase === 'home',
    update(dt, canMove) {
      const hp = g.hero.root.position;
      if (phase !== 'home') actor.heading = actor.root.rotation.y = facing;
      const busy = g.busy || !canMove || (cardsBusy() && open === null);
      // due only now (its chain, or the drawing's tree, found by the tree): the card not at once but at her next coming
      if (dueHere(seen, due(), fromTree() <= AWAY_R)) armed = false;
      if (fromTree() > AWAY_R && phase === 'home') armed = true;
      // over when she walks away or something else begins (a scene, a task, a conversation, a card of another)
      if (phase !== 'home' && (fromTree() > AWAY_R || (busy && open === null && phase !== 'done'))) goHome();
      // the branches part, and the find of the day, if any is still to be taken, lies behind them
      if (parting && parted < 1) {
        parted = Math.min(1, parted + dt / PART_S);
        bush.setMatrixAt(0, halfAt(-1, parted)); bush.setMatrixAt(1, halfAt(1, parted)); bush.instanceMatrix.needsUpdate = true;
      }
      if (phase === 'home') {
        const offerDue = due() && armed && !declined;
        const near = fromTree() < OFFER_R;
        holdCards(CARD.id, offerDue && near);
        if (!offerDue || !near || !calmScreen(g, canMove) || cardsBusy() || cardsHeld(CARD.id) || actionShown()) { calm = 0; return; }
        if ((calm += dt) >= WAIT_S) offer();
        return;
      }
      holdCards(CARD.id, false);
      if (open) {
        const why = !calmScreen(g, canMove) ? `the screen is not calm (busy ${g.busy}, paused ${!!g.paused}, can move ${canMove}, the fanfare ${!document.getElementById('fanfare')?.classList.contains('hidden')})` : actionsNow() !== actionsAt ? `the buttons changed: ${actionsAt} -> ${actionsNow()}` : null;
        if (why) { withdrawn = { n: withdrawn.n + 1, why }; withdrawCard(open); return; }
      }
      if (phase === 'hide' && (timer -= dt) <= 0) { hint(); return; }
      if ((phase === 'run' || phase === 'found') && goal) {
        const p = actor.root.position, dx = goal.x - p.x, dz = goal.z - p.z, l = Math.hypot(dx, dz), st = Math.min(l, RUN * dt);
        if (l > 0.05) {
          p.x += (dx / l) * st; p.z += (dz / l) * st; p.y = g.groundY(p.x, p.z);
          facing = Math.atan2(dx, dz);
          return;
        }
        goal = null;
        if (phase === 'run') { timer = SNIFF_S; if (actor.has('Eating')) actor.play('Eating', 0.2); }
        else {
          // by the bush: the branches part
          facing = faceTo(P.bush);
          parting = true; sfx('chime');
          const today = dailyOf(g.world, ws, dailyDay());
          if (today) dailyShift.at = { world: g.world.id ?? '', day: dailyDay(), x: P.find.x, z: P.find.z };
          g.sparks.burst(groundAt(P.find).setY(g.groundY(P.find.x, P.find.z) + 0.5), '#fff6c8', 30, 2);
          phase = 'done'; if (actor.has('Idle')) actor.play('Idle', 0.3);
        }
        return;
      }
      if (phase === 'run' && goal === null && (timer -= dt) <= 0) {
        if (looking === hidden) found();
        else { say('fox_cache_empty', 'story'); actor.play(fox.idle || 'Idle', 0.3); goal = null; place(actor.root.position); phase = 'hide'; timer = 0.6; looking = null; }
        return;
      }
      if (phase === 'done') facing = faceTo({ x: hp.x, z: hp.z });
    },
    debug: {
      state: () => ({ due: due(), phase, open, hidden, asked, declined, armed, withdrawn: { ...withdrawn }, mark: markOf(ws, FOX_CACHE_MARK)?.v ?? null, tries: [...tries],
        fox: { x: actor.root.position.x, z: actor.root.position.z }, parted, find: dailyShift.at && { x: dailyShift.at.x, z: dailyShift.at.z } }),
      places: () => P,
    },
  };
}
