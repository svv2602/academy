/**
 * Pip in the hub (Season 2, part G; layout §1): he sits on a root of the Great Tree, on the side she comes in from the
 * fairies. The first time she is in the hub with the first world finished - and English on - he is met: his lines in
 * English, the cat's translation after each (src/game/pip.ts MEETING), the controls held as a scene holds them. Then
 * the words of the hub lie in the book and he stays on his root: the hub has no request of his (no task in the hub).
 */
import { speaking } from '../../core/audio';
import type { Game } from '../../game/context';
import { MEETING, createPip, meetPip, meetsPip, pipShown, readMs, type PipFigure, type PipPlace } from '../../game/pip';
import type { WorldScope } from '../../game/scope';
import { playScene } from '../../game/stage';
import { loadPip } from '../../game/pip-load';
import { enVoice } from '../../s2/types';
import { EN } from '../../s2/strings-en';
import * as THREE from 'three';
import { arrivalAt, trunkR } from './layout';
import { GRANDPA_FACE, grandpaPlace } from '../../game/grandpa-world';
import { balloonOf, buildAirship, createGrandpa, removeAirship, type GrandpaFigure } from '../../game/grandpa-figure';
import { farewellDue, flyHome, playedDays, visit, visitDue } from '../../game/grandpa';
import { loadGrandpa } from '../../game/pip-load';
import { dayKey } from '../../game/playtime';

/** His root: between the Tree and where she comes in from the fairies, facing her. */
export function pipHubPlace(): PipPlace {
  const from = arrivalAt(0), a = Math.atan2(from.x, from.z), d = trunkR(0) + 0.55;
  return { x: Math.sin(a) * d, z: Math.cos(a) * d, heading: a };
}

/** ms a line of his stays at least, for reading it (src/game/pip.ts, shared with his request in the worlds). */
export { readMs };

export interface HubPip {
  /** His root (where he sits, whether his model has come or not). */
  readonly place: PipPlace;
  /** His figure once his model has come; null before, and for good without it (no network: met another time). */
  figure(): PipFigure | null;
  /** Every frame, with whether she is free (no scene, the arches not waking, the tour not flying): the meeting when due. */
  update(dt: number, time: number, free: boolean): void;
  /** Debug: the state of the meeting, of the farewell and of a visit (Season 2, step 3: PLAY-43, PLAY-44). */
  state(): { met: boolean; meeting: boolean; shown: boolean; farewell: boolean; home: string | null; visit: string | null; airship: boolean };
}

/**
 * Pip on his root when the save has him or his meeting, null otherwise. His model is asked here and never waited for
 * (src/game/pip-load.ts): it comes - he sits there and, if due, is met; it does not - no Pip this time, the meeting waits
 * for another entry, nothing of the hub waits or fails.
 */
export function hubPip(g: Game, firstWorldDone: boolean, scope: WorldScope): HubPip | null {
  const { save } = g;
  const today = dayKey(new Date());
  if (!pipWanted(save, firstWorldDone, today)) return null;
  const place = pipHubPlace();
  let figure: PipFigure | null = null, gone = false;
  scope.own(() => { gone = true; figure?.dispose(); figure = null; });
  void loadPip().then((rig) => {
    if (!rig || gone) return;
    figure = createPip(g.scene, rig, place, () => 0);
    // flown home he is not on his root (a visit brings him with the airship); before that - there, met or to be met
    figure.show(typeof save.pip.home !== 'string');
  });
  // his grandpa and the airship (PLAY-43, PLAY-44): asked only when the farewell or a visit is due here
  const ends = createHubEnds(g, scope, place, today);
  let meeting = false;
  const meet = (pip: PipFigure) => {
    meeting = true;
    void import('../../game/context').then(({ createStage }) => playScene(createStage(g, () => {}), 'pip meet', async () => {
      g.cam.focus = g.above(pip.pos, 0.5);
      for (const step of MEETING) {
        if ('pip' in step) {
          if (pip.actor.has('Talk')) pip.actor.once('Talk', 'Idle');
          await Promise.all([g.speech.english(step.pip), scope.wait(readMs(EN.get(step.pip)?.text ?? ''))]);
        } else {
          await g.speech.line(step.cat, 'story');
        }
      }
      if (pip.actor.has('Yes')) pip.actor.once('Yes', 'Idle');
      // the words of the hub in the book: "a new word!" said once for them all (Isabella, the book's voice)
      if (meetPip(save) > 0) void enVoice().say('wb_new');
      g.persist();
    })).finally(() => { g.cam.focus = null; meeting = false; });
  };
  return {
    place,
    figure: () => figure,
    update: (dt, time, free) => {
      if (!figure) return;
      figure.update(dt, time, g.hero.root.position);
      ends.update(dt);
      if (meeting || !free || speaking()) return;
      if (meetsPip(save, firstWorldDone)) meet(figure);
      else ends.due(figure);
    },
    state: () => ({ met: save.pip.met, meeting, shown: figure !== null && figure.actor.root.visible, ...ends.state() }),
  };
}

/**
 * The end of Pip's story and his visits at the Great Tree (PLAY-43, PLAY-44; the plan of step 3, part B, §4-5): scenes
 * with no task (R5), each started once she is free in the hub.
 * - The farewell: the map whole, English on, Pip not home yet. The airship comes down by his root, his grandpa stands by
 *   him and salutes; "Goodbye, my friend! I'll come back. I promise!", "Goodbye! Thank you, little friend!"; both wave,
 *   go aboard and the airship goes up over the crown; the cat: "Pip flew home. But he promised to come back!".
 *   `save.pip.home` = the day: from then on neither is at his place (./../../game/grandpa.ts `pipHere`, `grandpaShown`).
 * - A visit: every VISIT_EVERY-th day of play after it, at the first entry of the day - the airship comes down, "I'm back!
 *   Did you miss me?", "We came to visit you!", the cat: "Look who came to visit!"; `save.pip.visit` = the day; then they
 *   fly on to the world of the day, where they wait by Pip's place (a new story, a question).
 * No model of the grandpa (no network): neither scene plays this time - nothing waits or fails.
 */
function createHubEnds(g: Game, scope: WorldScope, pip: PipPlace, today: string) {
  const { save } = g;
  const visitNow = () => visitDue(save, today, playedDays(save));
  let grandpa: GrandpaFigure | null = null, airship: THREE.Group | null = null, playing = false;
  let flight: { from: number; to: number; t: number; done: () => void } | null = null;
  const gp = grandpaPlace(pip);
  // the airship's place: beside his root, out of the way she comes in (a quarter turn round the Tree from it)
  const a = Math.atan2(pip.x, pip.z) - 0.75, r = Math.hypot(pip.x, pip.z) + 4.5;
  const ship = { x: Math.sin(a) * r, z: Math.cos(a) * r, heading: a + Math.PI / 2 };
  scope.own(() => { grandpa?.dispose(); if (airship) removeAirship(g.scene, airship); });
  if (farewellDue(save) || visitNow()) {
    void loadGrandpa().then((m) => {
      if (!m || scope.disposed) return;
      grandpa = createGrandpa(g.scene, m.rig, gp, () => 0);
      grandpa.show(false);
      airship = buildAirship(m.hull, balloonOf(save));
      airship.position.set(ship.x, HIGH, ship.z); airship.rotation.y = ship.heading; airship.visible = false;
      g.scene.add(airship);
    });
  }
  const fly = (down: boolean) => new Promise<void>((done) => {
    if (!airship) { done(); return; }
    airship.visible = true;
    flight = { from: down ? HIGH : 0, to: down ? 0 : HIGH, t: 0, done };
  });
  const say = (id: string, face: string) => g.speech.english(id, face);
  const scene = (name: string, body: () => Promise<void>) => {
    playing = true;
    void import('../../game/context').then(({ createStage }) => playScene(createStage(g, () => {}), name, body))
      .finally(() => { g.cam.focus = null; playing = false; });
  };
  return {
    update(dt: number) {
      if (flight && airship) {
        flight.t = Math.min(FLY_S, flight.t + dt);
        const u = flight.t / FLY_S, e = u * u * (3 - 2 * u);
        airship.position.y = flight.from + (flight.to - flight.from) * e;
        if (u >= 1) { const done = flight.done; flight = null; done(); }
      }
      grandpa?.update(dt, g.hero.root.position);
    },
    /** With her free and nothing said: the farewell or the visit, if due and the grandpa's model is there. */
    due(figure: PipFigure) {
      if (playing || !grandpa || !airship) return;
      const gpf = grandpa;
      if (farewellDue(save)) {
        scene('pip farewell', async () => {
          g.cam.focus = g.above(figure.pos, 0.6);
          await fly(true);
          gpf.show(true);
          gpf.once('Salute');
          if (figure.actor.has('Talk')) figure.actor.once('Talk', 'Idle');
          await say('pip_bye', '🐦');
          await say('gp_bye', GRANDPA_FACE);
          if (figure.actor.has('Flap')) figure.actor.once('Flap', 'Idle');
          gpf.once('Wave');
          await scope.wait(1200);
          figure.show(false); gpf.show(false);
          flyHome(save, today);
          g.persist();
          await fly(false);
          if (airship) airship.visible = false;
          await g.speech.line('pip_cat_bye', 'story');
        });
      } else if (visitNow()) {
        scene('pip visit', async () => {
          g.cam.focus = g.above(figure.pos, 0.6);
          await fly(true);
          figure.show(true); gpf.show(true);
          if (figure.actor.has('Flap')) figure.actor.once('Flap', 'Idle');
          await say('pip_back', '🐦');
          gpf.once('Wave');
          await say('gp_visit', GRANDPA_FACE);
          await g.speech.line('pip_cat_visit', 'story');
          visit(save, today);
          g.persist();
          figure.show(false); gpf.show(false);
          await fly(false);
          if (airship) airship.visible = false;
        });
      }
    },
    state: () => ({ farewell: playing, home: save.pip.home ?? null, visit: save.pip.visit ?? null, airship: airship?.visible === true }),
  };
}

/** m over its place the airship comes from and goes to; s of game time it takes. */
const HIGH = 16, FLY_S = 3;

/**
 * Whether the hub has Pip to show: met already and not home, his meeting due, or a visit due today (the model is asked
 * only then).
 */
export const pipWanted = (save: Game['save'], firstWorldDone: boolean, today = dayKey(new Date())) =>
  pipShown(save) || meetsPip(save, firstWorldDone) || visitDue(save, today, playedDays(save));
