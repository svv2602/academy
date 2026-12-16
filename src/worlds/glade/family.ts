/**
 * Mum and dad at home (the parents' plan of 2026-12-14; the customer: «разделить работу»): they turn to her as she
 * comes and speak - a tap on one of them is all she does, no task. In the yard of their house (./family-house.ts) each
 * is at something of the day; in the room (./family-room.ts) they meet the morning of a new day and give supper after
 * it (the plan «день начинается дома», the customer: «ок - делаем»). A journey begun and not finished has a button at
 * the room's door. What is said is chosen in ./family-rules.ts, the figures are ./parents.ts.
 */
import * as THREE from 'three';
import { speaking, waitingLines, willSay } from '../../core/audio';
import { mat, PALETTE } from '../../core/style';
import { deedsOf, markFamilyDay, noteGreat, notePraised } from '../../game/family-day';
import { homeworkDone } from '../../game/homework';
import type { JourneyWorld } from '../../game/home-day';
import { dayKey } from '../../game/playtime';
import { trainSkills } from '../../game/trainer';
import type { Game } from '../../game/context';
import type { WorldScope } from '../../game/scope';
import { t, type Key, type SpokenKey } from '../../ui/strings';
import { el } from '../../ui/ui';
import { HOUSE_SPOTS, FENCE, houseAt } from './family-house';
import { ARMCHAIR_STEP, PARENT_PLACES, atRoomDoor, inFamilyRoom, type FamilyRoom } from './family-room';
import { BYE, HELLO, boardLine, doingOf, goLine, greatLines, lifeLine, morningLines, praiseOf, praiser, whoOf, type Doing, type FamilyKey, type Who } from './family-rules';
import { FAMILY_HOUSE } from './layout';
import type { Parent, ParentClip } from './parents';
import { voices } from './voices';

/** m: from the house's middle she is at home, and past it she has left. */
export const HOME_NEAR = 5.5, HOME_LEFT = 9;
/** In the yard: m from a parent she is beside them, and s she stands there to be praised (on her way to the door she does not). */
export const PARENT_NEAR = 1.4, STAND_S = 1.5;

export interface Family {
  update(dt: number): void;
  /** Settles once what they had to say as she is in the room is said (or she has gone out). */
  met(): Promise<void>;
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  /** The walkthrough's levers (`__game.family`, ?debug only). */
  readonly levers: { state(): { doing: Doing; mode: Mode; near: boolean; waiting: string[]; said: string[]; at: Record<Who, [number, number]> }; talk(who: Who): string | null };
}

/** Where they are: by their house, or in the room - for the morning, for supper, or about their own things. */
export type Mode = 'yard' | 'morning' | 'supper' | 'rest';

/** A small thing in a parent's hand, by what they do. */
function prop(kind: 'cup' | 'can' | 'hammer'): THREE.Object3D {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.rotation.z = rz; g.add(mesh);
  };
  if (kind === 'cup') {
    add(new THREE.CylinderGeometry(0.055, 0.045, 0.09, 10), mat.cloth('white'));
    add(new THREE.TorusGeometry(0.03, 0.008, 5, 10), mat.cloth('white'), 0.065, 0, 0);
  } else if (kind === 'can') {
    add(new THREE.CylinderGeometry(0.09, 0.1, 0.16, 12), mat.cloth('sky'));
    add(new THREE.CylinderGeometry(0.012, 0.02, 0.18, 6), mat.cloth('sky'), 0, 0.02, 0.15);
    g.children[1].rotation.x = 1.1;
    add(new THREE.TorusGeometry(0.07, 0.01, 5, 12, Math.PI), mat.wood(), 0, 0.08, 0);
  } else {
    add(new THREE.CylinderGeometry(0.015, 0.018, 0.26, 6), mat.wood(), 0, 0.05, 0);
    add(new THREE.BoxGeometry(0.11, 0.05, 0.05), mat.stone(PALETTE.ink), 0, 0.18, 0);
  }
  return g;
}

/** Where each of them is by what they do: a point of the house's frame and the way they look, relative to its door. */
const PLACE: Record<string, { x: number; z: number; turn: number; clip: ParentClip }> = {
  sit: { x: HOUSE_SPOTS.bench.x, z: HOUSE_SPOTS.bench.z, turn: 0, clip: 'sit' },
  tea: { x: HOUSE_SPOTS.bench.x - 0.55, z: HOUSE_SPOTS.bench.z + 0.75, turn: 0.2, clip: 'tea' },
  water: { x: HOUSE_SPOTS.bed.x, z: HOUSE_SPOTS.bed.z + 0.75, turn: Math.PI, clip: 'water' },
  fix: { x: FENCE.x, z: FENCE.z + 1.15, turn: Math.PI, clip: 'fix' },
};

export interface FamilyWorld {
  scope: WorldScope;
  room: FamilyRoom;
  height: (x: number, z: number) => number;
  /** Goes on to a world from the room's door. */
  go: (world: JourneyWorld) => void;
}

export function createFamily(g: Game, parents: { mom: Parent; dad: Parent }, o: FamilyWorld): Family {
  const today = () => dayKey(new Date());
  const emoji = (who: Who) => voices.cast[who].emoji;
  // the day may have turned since "Play": its mark is made here then, from now on
  const marked = markFamilyDay(g.save, today());
  if (noteGreat(g.save) || marked) g.persist();
  const doing = doingOf(new Date().getDate());
  const who: Who[] = ['mom', 'dad'];
  const held = {} as Record<Who, THREE.Object3D>;
  for (const w of who) {
    held[w] = prop(doing[w] === 'water' ? 'can' : doing[w] === 'fix' ? 'hammer' : 'cup');
    parents[w].hand.add(held[w]);
    parents[w].object.name = `parent-${w}`;
    g.scene.add(parents[w].object);
  }

  let mode: Mode = 'yard';
  const clipOf: Record<Who, ParentClip> = { mom: 'idle', dad: 'idle' };
  const put = (w: Who, x: number, y: number, z: number, facing: number, clip: ParentClip) => {
    parents[w].object.position.set(x, y, z);
    parents[w].object.rotation.y = facing;
    clipOf[w] = clip;
    void parents[w].play(clip);
  };
  /** Where a parent sits in the armchair (the supper's chairs are no seat to step out of): he stands up in front of it to speak. */
  const seat: Partial<Record<Who, { x: number; z: number; facing: number }>> = {};
  const arrange = (next: Mode) => {
    mode = next;
    seat.mom = seat.dad = undefined;
    o.room.supper(next === 'supper');
    for (const w of who) held[w].visible = next === 'yard';
    if (next === 'yard') {
      for (const w of who) {
        const at = PLACE[doing[w]], here = houseAt(at.x, at.z);
        put(w, here.x, o.height(here.x, here.z), here.z, FAMILY_HOUSE.facing + at.turn, at.clip);
      }
      return;
    }
    const places = next === 'supper' ? { mom: PARENT_PLACES.tableMom, dad: PARENT_PLACES.tableDad }
      : next === 'morning' ? { mom: PARENT_PLACES.mom, dad: PARENT_PLACES.armchair }
        : { mom: PARENT_PLACES.kitchen, dad: PARENT_PLACES.armchair };
    // dad in his armchair by the morning: on the right the door's «Продовжити» would cover him
    const clips: Record<Who, ParentClip> = next === 'supper' ? { mom: 'sit', dad: 'sit' } : { mom: 'idle', dad: 'sit' };
    for (const w of who) { put(w, places[w].x, 0, places[w].z, places[w].facing, clips[w]); if (next !== 'supper' && clips[w] === 'sit') seat[w] = places[w]; }
  };
  arrange('yard');

  const said: string[] = [];
  /** Says `key` in the voice of its speaker, if nothing more important sounds; true - said. */
  const tell = (key: FamilyKey): boolean => {
    if (!willSay('hint')) return false;
    const w = whoOf(key);
    said.push(key);
    void g.speech.line(key as SpokenKey, 'hint', 0, emoji(w));
    // sitting in the armchair he does not stand up in it: he steps forward, says it there and sits down again
    const sat = seat[w], o2 = parents[w].object;
    if (sat) o2.position.set(sat.x + ARMCHAIR_STEP.x, 0, sat.z + ARMCHAIR_STEP.z);
    void parents[w].play(/_(praise|great)_/.test(key) ? 'yes' : 'talk', { once: true }).then(() => {
      if (sat && seat[w] === sat) o2.position.set(sat.x, 0, sat.z);
      return parents[w].play(clipOf[w]);
    });
    return true;
  };

  let turn = new Date().getDate(), near = false, met = false, wait = 0;
  /** The lines of a scene (in the room, or a praise in the yard), said one after another. */
  const queue: FamilyKey[] = [];
  /** Who waits for them to have had their say (`met`). */
  let waiters: (() => void)[] = [];
  const release = () => { const now = waiters; waiters = []; for (const done of now) done(); };
  o.scope.own(release);
  /** Something new to praise: one line for it, or null. */
  const praiseNow = () => (g.save.family ? praiseOf(deedsOf(g.save, today()), praiser(g.save.familyLog?.last), !g.save.family.praised) : null);
  /** No supper yet today and there is a deed, named already (in the yard) or not: supper is due. */
  const owed = () => !!g.save.family && !g.save.family.supper && (!!g.save.family.praised || !!g.save.familyLog?.due || !!praiseNow());
  // the first day of the game: the board is not spoken of - she has not seen it yet (the audit of 2026-12-15)
  const firstDay = () => !!g.save.home?.first && g.save.home.day === today();
  const boardWaits = () => !firstDay() && !!trainSkills(g.save).length && !homeworkDone(g.save, today());
  const board = (): boolean => {
    const mark = g.save.family;
    if (!mark || mark.board || firstDay()) return false;
    const key = boardLine(!trainSkills(g.save).length ? 'none' : homeworkDone(g.save, today()) ? 'done' : 'waits', turn);
    if (!key || !tell(key)) return false;
    mark.board = true; g.persist();
    return true;
  };

  /**
   * Beside a parent in the yard (the lead's decision of 2026-12-16: an evening spent outside hears the praise too): the
   * one at her side praises; a great deed is spoken of by both - both are there. False: nothing new.
   */
  const praiseInYard = (w: Who): boolean => {
    noteGreat(g.save);
    const great = g.save.familyLog?.due;
    const praise = great || !g.save.family ? null : praiseOf(deedsOf(g.save, today()), w, !g.save.family.praised);
    if (!great && !praise) return false;
    queue.push(...(great ? greatLines(great) : [praise!]));
    notePraised(g.save, today());
    if (praise && g.save.familyLog) g.save.familyLog.last = w;
    g.persist();
    wait = 0; met = true;
    return true;
  };
  let stood = 0;
  /** The parent at her side in the yard, the nearer of the two; none - null. */
  const beside = (h: THREE.Vector3): Who | null => {
    const at = (w: Who) => Math.hypot(h.x - parents[w].object.position.x, h.z - parents[w].object.position.z);
    const w = at('mom') <= at('dad') ? 'mom' : 'dad';
    return at(w) < PARENT_NEAR ? w : null;
  };

  /** She has come into the room: what this is, and what will be said. Nothing here holds her: she may walk on. */
  const comeIn = () => {
    noteGreat(g.save);
    const home = g.save.home, great = g.save.familyLog?.due, morning = home?.day === today() && !home.greeted;
    const praise = great ? null : praiseNow(), supper = owed();
    queue.length = 0;
    const sits = () => { if (supper && g.save.family) g.save.family.supper = true; };
    if (morning && !praise) {
      arrange('morning');
      const waits = boardWaits();
      queue.push(...morningLines(new Date().getDate(), home.onward, waits));
      home.greeted = true;
      if (waits && g.save.family) g.save.family.board = true;
      // (a great deed waits for no other day: after the greeting)
      if (great) queue.push(...greatLines(great));
      g.persist();
    } else if (great) {
      arrange(supper ? 'supper' : 'rest');
      queue.push(...greatLines(great));
      notePraised(g.save, today()); sits(); g.persist();
    } else if (praise) {
      arrange(supper ? 'supper' : 'rest');
      if (supper) queue.push('dad_supper_how');
      queue.push(praise);
      notePraised(g.save, today());
      if (g.save.familyLog) g.save.familyLog.last = whoOf(praise);
      sits(); g.persist();
    } else if (supper) {
      // the deed was named in the yard: the supper is had all the same, without a second praise
      arrange('supper');
      queue.push('dad_supper_how');
      sits(); g.persist();
    } else arrange('rest');
    // a beat for the room to be seen; walking away afterwards is a goodbye
    wait = 0.8; near = true; met = true;
  };

  /** A line of the queue is said. A great deed is praised once both have had their say. */
  const saidOfQueue = (key: FamilyKey) => {
    const log = g.save.familyLog;
    if (!log || !key.startsWith('dad_great_')) return;
    delete log.due; log.last = 'dad'; g.persist();
  };

  /** A tap: the board once a day, then in turns where to go, what they do (by the house), a greeting. */
  const talk = (w: Who) => {
    if (queue.length) return null;
    if (mode === 'yard' && praiseInYard(w)) { turn++; return queue[0]; }
    const before = said.length;
    if (!(mode === 'yard' && owed() && tell('mom_supper_sit')) && !board()) {
      const hello = HELLO.filter((k) => whoOf(k) === w);
      const turns: FamilyKey[] = [goLine(g.save.worlds, turn), ...(mode === 'yard' ? [lifeLine(w, doing)] : []), hello[turn % hello.length]];
      tell(turns[turn % turns.length]);
    }
    if (said.length === before) return null;
    turn++; met = true;
    return said[said.length - 1];
  };

  // «Продовжити: <world>» at the room's door, on the morning's day, while that journey is not finished
  const onward = document.createElement('button');
  onward.id = 'btnOnward';
  onward.className = 'round hidden';
  el.btnAct.after(onward);
  o.scope.own(() => { onward.remove(); });
  const onwardNow = (): JourneyWorld | null => {
    const home = g.save.home, h = g.hero.root.position;
    if (!home?.onward || home.day !== today() || g.busy || g.paused || !g.started() || !atRoomDoor(h.x, h.z)) return null;
    return g.save.worlds[home.onward]?.final ? null : (home.onward as JourneyWorld);
  };
  o.scope.on(onward, 'click', () => { const w = onwardNow(); if (w) o.go(w); });

  const top = new THREE.Vector3();
  return {
    update(dt) {
      for (const w of who) parents[w].update(dt);
      const way = onwardNow();
      if (way) onward.textContent = t(`glade_onward_${way}` as Key);
      onward.classList.toggle('hidden', !way);
      if (!g.started()) return;
      const h = g.hero.root.position, inside = inFamilyRoom(h.x, h.z);
      if (inside !== (mode !== 'yard')) {
        if (inside) comeIn(); else { queue.length = 0; arrange('yard'); }
      }
      if (g.busy || g.paused) return;
      if (waiters.length && !queue.length && !speaking()) release();
      if (inside) {
        wait -= dt;
        if (queue.length && wait <= 0 && !speaking() && tell(queue[0])) { saidOfQueue(queue.shift()!); wait = 0.6; }
        return;
      }
      const d = Math.hypot(h.x - FAMILY_HOUSE.x, h.z - FAMILY_HOUSE.z);
      if (!near && d < HOME_NEAR) {
        // she comes to the house: called in while supper is due, else greeted - in quiet only: a greeting over the words
        // that wait would hold back them and what waits behind them (a gift's card after the building by the house)
        if (speaking() || waitingLines().length) { if (!owed()) near = true; return; }
        if (!tell(owed() ? 'mom_supper_sit' : HELLO[turn % HELLO.length])) return;
        near = true; met = true; turn++;
      } else if (near && d > HOME_LEFT) {
        near = false;
        // (what was not said as she left stays due)
        queue.length = 0;
        if (met) { tell(BYE[turn % BYE.length]); met = false; }
      }
      wait -= dt;
      const at = beside(h);
      stood = at ? stood + dt : 0;
      if (at && stood >= STAND_S && !queue.length && !speaking() && !waitingLines().length) praiseInYard(at);
      if (queue.length && wait <= 0 && !speaking() && tell(queue[0])) { saidOfQueue(queue.shift()!); wait = 0.6; }
    },
    met: () => new Promise<void>((done) => { waiters.push(done); }),
    tap(screenDist) {
      if (g.busy || !g.started()) return false;
      let best: Who | null = null, bd = g.touch ? 70 : 46;
      for (const w of who) {
        const p = parents[w];
        const dist = screenDist(top.copy(p.object.position).setY(p.object.position.y + p.height * 0.6));
        if (dist < bd) { bd = dist; best = w; }
      }
      if (!best) return false;
      talk(best);
      return true;
    },
    levers: {
      state: () => ({ doing, mode, near, waiting: [...queue], said: [...said], at: { mom: [parents.mom.object.position.x, parents.mom.object.position.z], dad: [parents.dad.object.position.x, parents.dad.object.position.z] } }),
      talk,
    },
  };
}
