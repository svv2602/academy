/**
 * Mum and dad at home (the parents' plan of 2026-12-14; the customer: «разделить работу»): they stand by their house
 * (./family-house.ts) each at something of the day, turn to her as she comes, and speak - a tap on one of them is all
 * she does, no button and no task. The first coming home of a day is met with praise of one deed of hers; a tap gives
 * the board's homework once a day, then where to go, what they are busy with, a greeting; walking away, a goodbye.
 * What is said is chosen in ./family-rules.ts, the figures are ./parents.ts.
 */
import * as THREE from 'three';
import { willSay } from '../../core/audio';
import { mat, PALETTE } from '../../core/style';
import { deedsOf, markFamilyDay } from '../../game/family-day';
import { homeworkDone } from '../../game/homework';
import { dayKey } from '../../game/playtime';
import { trainSkills } from '../../game/trainer';
import type { Game } from '../../game/context';
import type { SpokenKey } from '../../ui/strings';
import { HOUSE_SPOTS, FENCE, houseAt } from './family-house';
import { BYE, HELLO, boardLine, doingOf, goLine, lifeLine, praiseOf, whoOf, type Doing, type FamilyKey, type Who } from './family-rules';
import { FAMILY_HOUSE } from './layout';
import type { Parent, ParentClip } from './parents';
import { voices } from './voices';

/** m: from the house's middle she is at home, and past it she has left. */
export const HOME_NEAR = 5.5, HOME_LEFT = 9;

export interface Family {
  update(dt: number): void;
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  /** The walkthrough's levers (`__game.family`, ?debug only). */
  readonly levers: { state(): { doing: Doing; near: boolean; said: string[]; at: Record<Who, [number, number]> }; talk(who: Who): string | null };
}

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
  fix: { x: FENCE.x - 0.55, z: FENCE.z, turn: Math.PI / 2, clip: 'fix' },
};

export function createFamily(g: Game, parents: { mom: Parent; dad: Parent }, height: (x: number, z: number) => number): Family {
  const today = () => dayKey(new Date());
  const emoji = (who: Who) => voices.cast[who].emoji;
  // the day may have turned since "Play": its mark is made here then, from now on
  if (markFamilyDay(g.save, today())) g.persist();
  const doing = doingOf(new Date().getDate());
  const who: Who[] = ['mom', 'dad'];
  const place = (w: Who) => PLACE[doing[w]];
  for (const w of who) {
    const p = parents[w], at = place(w), here = houseAt(at.x, at.z);
    p.object.position.set(here.x, height(here.x, here.z), here.z);
    p.object.rotation.y = FAMILY_HOUSE.facing + at.turn;
    p.object.name = `parent-${w}`;
    g.scene.add(p.object);
    const held = doing[w] === 'water' ? 'can' : doing[w] === 'fix' ? 'hammer' : 'cup';
    p.hand.add(prop(held));
    void p.play(at.clip);
  }

  const said: string[] = [];
  /** Says `key` in the voice of its speaker, if nothing more important sounds; true - said. */
  const tell = (key: FamilyKey): boolean => {
    if (!willSay('hint')) return false;
    const w = whoOf(key), p = parents[w];
    said.push(key);
    void g.speech.line(key as SpokenKey, 'hint', 0, emoji(w));
    void p.play(key.includes('_praise_') ? 'yes' : 'talk', { once: true }).then(() => p.play(place(w).clip));
    return true;
  };

  let turn = new Date().getDate(), near = false, met = false;
  /** The day's praise, once: true when said now. */
  const praise = (): boolean => {
    const mark = g.save.family;
    if (!mark || mark.praised) return false;
    const key = praiseOf(deedsOf(g.save, today()));
    if (!key || !tell(key)) return false;
    mark.praised = true; g.persist();
    return true;
  };
  const board = (): boolean => {
    const mark = g.save.family;
    if (!mark || mark.board) return false;
    const key = boardLine(!trainSkills(g.save).length ? 'none' : homeworkDone(g.save, today()) ? 'done' : 'waits', turn);
    if (!key || !tell(key)) return false;
    mark.board = true; g.persist();
    return true;
  };
  /** A tap: the praise still owed, the board once a day, then in turns where to go, what they do, a greeting. */
  const talk = (w: Who) => {
    const before = said.length;
    if (!praise() && !board()) {
      const step = turn % 3;
      const hello = HELLO.filter((k) => whoOf(k) === w);
      const key = step === 0 ? goLine(g.save.worlds, turn) : step === 1 ? lifeLine(w, doing) : hello[turn % hello.length];
      // the line is the one tapped's: where to go may be the other's to say
      tell(key);
    }
    if (said.length === before) return null;
    turn++; met = true;
    return said[said.length - 1];
  };

  const top = new THREE.Vector3();
  return {
    update(dt) {
      for (const w of who) parents[w].update(dt);
      const h = g.hero.root.position, d = Math.hypot(h.x - FAMILY_HOUSE.x, h.z - FAMILY_HOUSE.z);
      if (g.busy || !g.started()) return;
      if (!near && d < HOME_NEAR) {
        // she comes home: the praise of the day, else a greeting
        if (!praise() && !tell(HELLO[turn % HELLO.length])) return;
        near = true; met = true; turn++;
      } else if (near && d > HOME_LEFT) {
        near = false;
        if (met) { tell(BYE[turn % BYE.length]); met = false; }
      }
    },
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
      state: () => ({ doing, near, said: [...said], at: { mom: [parents.mom.object.position.x, parents.mom.object.position.z], dad: [parents.dad.object.position.x, parents.dad.object.position.z] } }),
      talk,
    },
  };
}
