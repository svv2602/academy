/**
 * The catch-up with the cat in the first world (src/game/cat-race.ts holds the rules): a ball of yarn by the spawn with
 * the button «Доганялки», six lights along the paths to the unicorn and on towards the king, and - until she has played it
 * once, at most once a day - the cat's own card asking her. Two meshes, drawn only when near or running.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import { speaking } from '../../core/voice';
import { CAT_RACE, catRaceState, createRun, raceAsks, raceReward, setCatRace, type CatRun, type RaceEvent } from '../../game/cat-race';
import type { Game } from '../../game/context';
import { camDistance } from '../../core/tuning';
import { offers } from '../../game/offers';
import type { Spot } from '../../game/player';
import { dayKey } from '../../game/playtime';
import { calmScreen } from '../../game/say-later';
import type { WorldScope } from '../../game/scope';
import { RING_R } from '../../game/star-flight';
// the rings of the flight, standing across the path with the bottom at the grass, another colour
import { ringGeometry } from '../../game/star-flight-play';
import { laneSpots } from '../../game/star-lanes';
import { actionShown, actionsNow, cardsBusy, cardsHeld, chooseOne, withdrawCard } from '../../ui/choice-card';
import { t } from '../../ui/strings';
import { noteRecord, recordCaption } from '../../game/records';
import { showRecordCaption } from '../../ui/record-caption';

/** The ball of yarn: ahead and left of the spawn, off the path, the stars of the lanes and the signboard. */
export const BALL = { x: -2, z: 8.5 };
export const BALL_REACH = 1.4;
/** The way of the run: the path from the spawn past the unicorn, then towards the king of mushrooms (as ./lanes.ts). */
export const RACE_WAY: readonly (readonly [number, number])[] = [[0, 12], [1, 5], [3.5, -5], [4.5, -9], [1, -14], [-8, -17], [-16, -20]];
/** m between two lights. */
const STEP = 7.4;
export const raceLights = (): { x: number; z: number }[] => laneSpots(RACE_WAY, STEP).slice(1, 7);

/** The seconds of a calm screen before the cat's card. */
export const ASK_WAIT_S = 6;
const CARD = { id: 'catRaceCard', who: '🐱', cls: 'cat-race-card', closeId: 'catRaceNo' } as const;
/** m: the ball is drawn this near; m over the ground a light hangs. */
const BALL_SHOW = 30;

function ballGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.28, 14, 10).toNonIndexed()];
  // the threads wound round it, and the loose end lying on the grass
  for (const [rx, ry] of [[0.3, 0], [1.4, 0.5], [0.9, 1.9], [2.2, 1.1]]) {
    parts.push(new THREE.TorusGeometry(0.282, 0.022, 4, 24).rotateX(rx).rotateY(ry).toNonIndexed());
  }
  const tail = new THREE.CatmullRomCurve3([[0.2, -0.1, 0.15], [0.45, -0.26, 0.2], [0.6, -0.26, -0.05], [0.85, -0.26, 0.05]].map((p) => new THREE.Vector3(...p)));
  parts.push(new THREE.TubeGeometry(tail, 16, 0.02, 4).toNonIndexed());
  return mergeGeometries(parts, false)!;
}

export function createCatRace(g: Game, scope: WorldScope) {
  const lights = raceLights(), way = RACE_WAY.map(([x, z]) => ({ x, z }));
  const ballPos = new THREE.Vector3(BALL.x, g.groundY(BALL.x, BALL.z), BALL.z);
  const ballGeo = ballGeometry(), ballMat = new THREE.MeshStandardMaterial({ color: '#e2557b', roughness: 0.9 });
  const ball = new THREE.Mesh(ballGeo, ballMat);
  ball.name = 'yarn-ball';
  ball.position.set(BALL.x, ballPos.y + 0.28, BALL.z);
  const lightMat = new THREE.MeshStandardMaterial({ color: '#8ff0ff', emissive: '#27c8e8', emissiveIntensity: 0.9, roughness: 0.3 });
  const ringGeo = ringGeometry();
  const light = new THREE.Mesh(ringGeo, lightMat);
  light.name = 'race-ring';
  /** The ring's turn at each light: across the way from the light before to the light after. */
  const turns = lights.map((_, i) => {
    const a = i ? lights[i - 1] : way[0], b = lights[i + 1] ?? way[way.length - 1];
    return Math.atan2(b.x - a.x, b.z - a.z);
  });
  ball.visible = light.visible = false;
  g.scene.add(ball, light);
  let camMine = false;
  /** The camera stands back while a run lasts; any end of it gives it back. */
  const camera = (on: boolean) => {
    if (on) { camMine = true; g.camOverride = Math.max(CAT_RACE.camM, camDistance(g.camera.aspect)); g.camPitchMin = CAT_RACE.camPitch; }
    else if (camMine) { camMine = false; g.camOverride = null; g.camPitchMin = null; }
  };
  let run: CatRun | null = null, runCaught = 0, records = 0, caught = 0, finished = 0, quits = 0, calm = 0, open = false, actionsAt = '';
  setCatRace(g, {
    free: () => run !== null,   // the gladness at the end is the run's too: ⚡ still held there takes none of the stars just won
    cat: () => (!run ? null : run.phase === 'run' ? 'chase' : run.phase === 'cheer' ? 'glad' : 'sit'),
  });
  scope.own(() => { run = null; camera(false); setCatRace(g, null); g.scene.remove(ball, light); ringGeo.dispose(); ballGeo.dispose(); ballMat.dispose(); lightMat.dispose(); });

  const today = () => catRaceState.day ?? dayKey(new Date());
  /** Not in the first minutes of a new game: once a request of a resident is done. */
  const helped = () => Object.values(g.ws.quests).some((n) => (n ?? 0) > 0);
  const offered = () => !catRaceState.held && helped();
  const say = (key: 'cat_race_ask' | 'cat_race_go' | 'cat_race_catch' | 'cat_race_far' | 'cat_race_end' | 'cat_race_record') => { void g.speech.line(key, 'hint', 2500); };

  const start = () => {
    if (run || g.busy) return;
    run = createRun(lights, way); runCaught = 0;
    say('cat_race_go');
    // her record, written under the cat's word (src/game/records.ts): not spoken
    const cap = recordCaption(g.save, 'cat');
    if (cap) showRecordCaption(cap);
  };

  const on = (e: RaceEvent) => {
    const hp = g.hero.root.position;
    if (e === 'light') { g.sparks.burst(g.above(hp, 0.8), '#8ff0ff', 24, 2.5); sfx('pop'); }
    else if (e === 'catch') { caught++; runCaught++; g.sparks.burst(g.above(hp, 0.6), '#ffb0d8', 16, 2); say('cat_race_catch'); }
    else if (e === 'far') say('cat_race_far');
    else if (e === 'quit') quits++;
    else if (e === 'finish') {
      finished++;
      // fewer catches than ever before: the cat's word of the record instead of the end's, and two stars on any run
      const record = noteRecord(g.save, 'cat', runCaught);
      say(record ? 'cat_race_record' : 'cat_race_end');
      if (raceReward(g.save, today()) > 0) g.addStars(3, g.above(hp, 1.4));   // CAT_RACE.reward, a number in the call (src/game/no-penalties.test.ts)
      if (record) { records++; g.addStars(2, g.above(hp, 1.8)); }   // RECORD_STARS, a number in the call
      g.persist();
    }
  };

  const ask = () => {
    g.save.catRace = { ...g.save.catRace, asked: today() };
    g.persist();
    open = true; actionsAt = actionsNow(); offers.took('card');
    say('cat_race_ask');
    void chooseOne(CARD, [{ id: 'catRaceYes', icon: '🏃', text: t('cat_race_yes') }]).then((i) => {
      open = false; calm = 0;
      if (i === -2) { delete g.save.catRace?.asked; g.persist(); return; }   // taken away: asked again at the next calm moment
      if (i >= 0) start();
    });
  };

  const spot: Spot = { pos: ballPos, r: BALL_REACH, label: 'cat_race_button', on: () => offered() && !run, run: start };

  return {
    spot,
    update(dt: number, time: number, canMove: boolean) {
      const hp = g.hero.root.position;
      ball.visible = offered() && Math.hypot(hp.x - BALL.x, hp.z - BALL.z) < BALL_SHOW;
      if (run) {
        for (const e of run.step(dt, hp, g.cat.root.position, g.busy)) on(e);
        if (run.phase === 'over') run = null;
      }
      camera(run !== null);
      light.visible = run !== null && run.phase !== 'cheer';
      if (run && light.visible) {
        const l = lights[run.light];
        light.position.set(l.x, g.groundY(l.x, l.z) + RING_R, l.z);
        light.rotation.y = turns[run.light];
        light.scale.setScalar(1 + 0.05 * Math.sin(time * 4));
      }
      if (open) {
        if (!calmScreen(g, canMove) || actionsNow() !== actionsAt || cardsHeld(CARD.id)) withdrawCard(CARD.id);
        return;
      }
      const due = !run && offered() && offers.may('card') && raceAsks(g.save, today(), helped());
      if (!due || !calmScreen(g, canMove) || cardsBusy() || cardsHeld() || actionShown() || speaking()) { calm = 0; return; }
      if ((calm += dt) >= (catRaceState.wait ?? ASK_WAIT_S)) ask();
    },
    debug: {
      state: () => ({ free: run !== null, phase: run?.phase ?? null, light: run?.light ?? 0, open, held: catRaceState.held, ball: { ...BALL }, lights, caught, runCaught, records, best: g.save.records?.cat ?? null, finished, quits, mark: g.save.catRace ?? null, shown: ball.visible }),
    },
  };
}
