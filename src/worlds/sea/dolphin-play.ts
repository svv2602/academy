/**
 * The chase with the dolphin in the scene (./dolphin.ts holds the rules, ./layout.ts DOLPHIN_WAY the water, ./dolphin-look.ts
 * the shapes; the customer's word of 2026-12-18). The dolphin waits at the start of the way; the cat asks once a day, a
 * button «🐬 Доганялки» is by it. Two draw calls: the dolphin and its trail of bubbles (one instanced mesh, 60 at most).
 * Drawn only when near. While a play lasts the boost is free (the seam of src/game/cat-race.ts, asked of the running
 * game each frame), the buttons up and down are hidden - the play holds her height - and nothing else offers a button.
 * The trail of yellow stars (one more instanced mesh, drawn only in a play): laid behind the dolphin as it leads, the ones of
 * the second half come out at the swap; one star each, taken as she swims through; a play has them once in `LANE.regrowS` s
 * of game time (as a lane of yellow stars grows again, src/game/star-lanes.ts).
 */
import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { LANE, camDistance } from '../../core/tuning';
import { setCatRace } from '../../game/cat-race';
import type { Game } from '../../game/context';
import { createDailyCard, dailyReward } from '../../game/daily-play';
import { noteRecord, recordCaption } from '../../game/records';
import { showRecordCaption } from '../../ui/record-caption';
import type { Spot } from '../../game/player';
import { dayKey } from '../../game/playtime';
import { lightGeometry } from '../../game/star-lanes';
import type { WorldScope } from '../../game/scope';
import { t } from '../../ui/strings';
import { el } from '../../ui/ui';
import { DOLPHIN, HALF_AT, WAY_END, WAY_LEN, WAY_START, createChase, offWay, projectWay, wayAt, type Chase, type Event } from './dolphin';
import { dolphinGeometry, dolphinMaterial } from './dolphin-look';
import { HALF, SPAWN } from './layout';

/** The seconds of a calm screen before the cat's card, and how near the start she is for it (m). */
export const ASK_WAIT_S = 6, ASK_NEAR = 40;
const CARD = { id: 'dolphinCard', who: '🐱', cls: 'dolphin-card', closeId: 'dolphinNo' } as const;
/** m: the dolphin is drawn this near. */
const SHOW = 70;
/** rad: the camera stands a little aside of the way, so that the one ahead is not hidden behind the one nearer. */
const CAM_ASIDE = 0.4;
/** The bubbles of the trail: most at once, s each lives, m/s it rises. */
const BUBBLES = 90, LIFE_S = 2.6, RISE = 0.5, EVERY_S = 0.07;
/** The trail of stars - m between two, m of the start and the end of the way without one, m she takes one at. */
export const TRAIL_STEP = 8, TRAIL_FROM = 6, TRAIL_TO = 3, TRAIL_TAKE = 1.3;
/** The places of the trail's stars, m along the way of each. */
export const TRAIL_AT: readonly number[] = Array.from({ length: Math.floor((WAY_LEN - TRAIL_FROM - TRAIL_TO) / TRAIL_STEP) + 1 }, (_, i) => TRAIL_FROM + i * TRAIL_STEP);
/** s: her spin when the dolphin tickles her. */
const SPIN_S = 1;

/** The walkthrough's lever (`__game.dolphin`, ?debug only): the game never pulls it. Held: no card. */
export const dolphinState: { held: boolean; day: string | null; wait: number | null } = { held: false, day: null, wait: null };

type SayKey = 'sea_dolphin_ask' | 'sea_dolphin_how' | 'sea_dolphin_swap' | 'sea_dolphin_end' | 'sea_dolphin_record';

/** The point of the way `m` m ahead of where she is against it (the walkthrough swims her along it, not across a bend). */
export const aheadOf = (p: { x: number; z: number }, m = 8): { x: number; z: number } => {
  const w = wayAt(projectWay(p).s + m);
  return { x: +w.x.toFixed(2), z: +w.z.toFixed(2) };
};

export function createDolphin(g: Game, scope: WorldScope) {
  const hp = g.hero.root.position;
  const geo = dolphinGeometry(), look = dolphinMaterial();
  const body = new THREE.Mesh(geo, look.material);
  body.name = 'sea-dolphin';
  const root = new THREE.Group();
  root.add(body);
  root.rotation.order = 'YXZ';
  const bubGeo = new THREE.SphereGeometry(0.2, 8, 6);
  const bubMat = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, roughness: 0.2, depthWrite: false });
  const bubbles = new THREE.InstancedMesh(bubGeo, bubMat, BUBBLES);
  bubbles.name = 'sea-dolphin-bubbles'; bubbles.frustumCulled = false; bubbles.count = 0;
  const starMat = new THREE.MeshStandardMaterial({ color: '#ffd54a', emissive: '#ffb300', emissiveIntensity: 0.6, roughness: 0.35 });
  const trail = new THREE.InstancedMesh(lightGeometry(g.starGeo), starMat, TRAIL_AT.length);
  trail.name = 'sea-dolphin-trail'; trail.frustumCulled = false; trail.castShadow = false; trail.count = 0;
  g.scene.add(root, bubbles, trail);
  root.visible = bubbles.visible = trail.visible = false;
  /** The stars of the trail: where, shown, taken. */
  const stars = TRAIL_AT.map((at) => { const p = wayAt(at); return { at, x: p.x, z: p.z, shown: false, taken: false }; });
  dolphinState.held = g.debug;   // under ?debug the card waits for the walkthrough (`__game.dolphin.release()`)

  /** The bubbles: a ring of the last ones, each with its age (≥ LIFE_S - free). */
  const pool = Array.from({ length: BUBBLES }, () => ({ x: 0, y: 0, z: 0, age: LIFE_S, s: 1 }));
  let next = 0, sinceBubble = 0, wasX = 0, wasZ = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  let run: Chase | null = null, plays = 0, finished = 0, touches = 0, tickles = 0, records = 0, quits = 0, teases = 0, leaps = 0, camMine = false, camX = WAY_START.x, camZ = WAY_START.z, camYaw = 0;
  let y = 0, liftS = 0, boostCue = false, idleT = 0, pictured = false, hidden = false;
  /** The trail: on in this play; the game seconds since the last play that had it; stars it has paid. */
  let trailOn = false, sinceTrail = Infinity, trailPaid = 0, spinT = -1;
  const base = () => g.world.move?.height ?? 1.1;
  const today = () => dolphinState.day ?? dayKey(new Date());
  const say = (key: SayKey) => { void g.speech.line(key, 'hint', 2500); };

  // the boost is free for the length of a play, and nothing else offers a button (src/game/player.ts)
  setCatRace(g, { free: () => run !== null, cat: () => null });
  const camera = (on: boolean, mx = 0, mz = 0, yaw = 0, ay = 0, pitch: number = DOLPHIN.camPitch, far = 1) => {
    if (on) {
      const tall = g.camera.aspect < 1;
      camMine = true; g.camOverride = Math.max(DOLPHIN.camM * (tall ? 1.6 : 1), camDistance(g.camera.aspect) * 0.95) * far;
      g.camLook = { pitch, y: ay + 0.6, yaw, x: mx, z: mz };
    } else if (camMine) { camMine = false; g.camOverride = null; g.camLook = null; }
  };
  scope.own(() => {
    run = null; camera(false); setCatRace(g, null); cue(false); g.hero.model.rotation.y = 0;
    g.scene.remove(root, bubbles, trail); geo.dispose(); look.material.dispose(); bubGeo.dispose(); bubMat.dispose(); bubbles.dispose(); starMat.dispose(); trail.dispose();
  });
  function cue(on: boolean) {
    if (on !== boostCue) { boostCue = on; el.btnBoost?.classList.toggle('play-cue', on); }
  }

  const start = () => {
    if (run || g.busy) return;
    run = createChase(); plays++;
    trailOn = sinceTrail >= LANE.regrowS;
    if (trailOn) sinceTrail = 0;
    for (const st of stars) { st.shown = false; st.taken = false; }
    tickles = 0;
    say('sea_dolphin_how');
    // her record, written under the cat's word (src/game/records.ts): not spoken
    const cap = recordCaption(g.save, 'dolphin');
    if (cap) showRecordCaption(cap);
  };
  const goOn = () => {
    if (g.busy || run) return;
    // swim to the dolphin; the play begins when she is by it (the card's button), or at once at its button
    g.auto = { x: WAY_START.x, z: WAY_START.z, stuck: 0, last: Infinity, then: () => start() };
  };

  const on = (e: Event) => {
    const d = run!.dolphin, at = pv.set(d.x, y + 0.3, d.z);
    if (e === 'touch') {
      touches++;
      g.sparks.burst(g.above(at, 0.2), '#ffd24a', run!.swapped && run!.phase === 'flip' ? 26 : 16, 2.6); sfx('good');
      if (run!.phase === 'flip') {
        say('sea_dolphin_swap');
        // the stars of the second half come out along the way ahead of her
        if (trailOn) for (const st of stars) if (st.at > HALF_AT) st.shown = true;
      } else {
        // the tickle: she spins, a cloud of bubbles round her; the dolphin caught up with her (her record counts them)
        spinT = 0; tickles++;
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; bubble(hp.x + Math.sin(a) * 1.2, hp.y + 1.3 + Math.random() * 0.9, hp.z + Math.cos(a) * 1.2, 0, 0); }
        g.sparks.burst(g.above(hp, 1.2), '#ffffff', 10, 2);
      }
    } else if (e === 'tease') {
      teases++;
    } else if (e === 'leap') {
      leaps++;
      for (let i = 0; i < 8; i++) bubble(d.x, y + 0.2, d.z, d.yaw, 0.8);
    } else if (e === 'land') {
      // the fountain of bubbles where it lands after the leap over her
      for (let i = 0; i < 30; i++) bubble(d.x + (Math.random() - 0.5) * 1.2, y + Math.random() * 0.8, d.z + (Math.random() - 0.5) * 1.2, Math.random() * 6.3, 0);
      g.sparks.burst(g.above(at, 0.8), '#ffffff', 26, 3.2);
    } else if (e === 'finish') {
      finished++;
      g.sparks.burst(g.above(hp, 0.6), '#ffd24a', 20, 2.4); sfx('chime');
      // fewer catches of the dolphin than ever: the word of the record instead of the end's, and two stars on any play
      const record = noteRecord(g.save, 'dolphin', tickles);
      say(record ? 'sea_dolphin_record' : 'sea_dolphin_end');
      if (dailyReward(g.save, 'dolphin', today()) > 0) g.addStars(3, g.above(hp, 1.4));   // a number in the call (src/game/no-penalties.test.ts)
      if (record) { records++; g.addStars(2, g.above(hp, 1.8)); }   // RECORD_STARS, a number in the call
      g.persist();
    } else if (e === 'quit') quits++;
  };

  const card = createDailyCard(g, {
    key: 'dolphin', card: CARD, yesId: 'dolphinYes', icon: '🐬', yes: () => t('sea_dolphin_yes'), say: () => say('sea_dolphin_ask'), go: () => goOn(),
    today, wait: () => dolphinState.wait ?? ASK_WAIT_S,
  });

  const startY = () => g.groundY(WAY_START.x, WAY_START.z) + base();
  const spot: Spot = { pos: new THREE.Vector3(WAY_START.x, startY(), WAY_START.z), r: 4.2, label: 'sea_dolphin_button', on: () => !run && !g.busy && !dolphinState.held, run: () => start() };

  /** One bubble at the dolphin's tail. */
  const bubble = (x: number, by: number, z: number, yaw: number, back = 1.5) => {
    const b = pool[next]; next = (next + 1) % BUBBLES;
    b.x = x - Math.sin(yaw) * back + (Math.random() - 0.5) * 0.5; b.z = z - Math.cos(yaw) * back + (Math.random() - 0.5) * 0.5; b.y = by + (Math.random() - 0.5) * 0.3;
    b.age = 0; b.s = 0.6 + Math.random() * 0.7;
  };
  const drawBubbles = (dt: number, show: boolean) => {
    let any = false;
    for (let i = 0; i < BUBBLES; i++) {
      const b = pool[i];
      if (b.age < LIFE_S) { b.age += dt; b.y += RISE * dt; }
      const f = b.age / LIFE_S, live = f < 1, k = live ? b.s * Math.min(1, f * 6) * (1 - f * f) : 0;
      if (live) any = true;
      m4.compose(pv.set(b.x, b.y, b.z), q, one.setScalar(Math.max(0.0001, k)));
      bubbles.setMatrixAt(i, m4);
    }
    bubbles.count = BUBBLES; bubbles.instanceMatrix.needsUpdate = true;
    bubbles.visible = show && any;
  };

  /** The trail of stars - laid behind the dolphin as it leads, taken as she swims through; drawn only in a play. */
  const drawTrail = (time: number, canMove: boolean) => {
    let n = 0;
    if (run && trailOn) {
      const led = run.led;
      stars.forEach((st, k) => {
        if (!st.shown && !run!.swapped && st.at <= led - 2) st.shown = true;
        if (!st.shown || st.taken) return;
        const sy = g.groundY(st.x, st.z) + base();
        if (canMove && Math.hypot(st.x - hp.x, st.z - hp.z) < TRAIL_TAKE) {
          st.taken = true; trailPaid++;
          g.addStars(1, pv.set(st.x, sy, st.z));
          return;
        }
        m4.compose(pv.set(st.x, sy + 0.08 * Math.sin(time * 2 + k), st.z), q.setFromAxisAngle(up, time * 1.8 + k), one.setScalar(0.7));
        trail.setMatrixAt(n++, m4);
      });
    }
    q.identity();
    trail.count = n; trail.instanceMatrix.needsUpdate = true;
    trail.visible = n > 0 && !g.busy && !hidden;
  };

  return {
    spot,
    update(dt: number, time: number, canMove: boolean) {
      const near = Math.hypot(hp.x - WAY_START.x, hp.z - WAY_START.z) < SHOW;
      look.time.value = time;
      if (run) {
        for (const e of run.step(dt, hp, g.busy)) on(e);
        if (run.phase === 'over') run = null;
      }
      const live = run !== null;
      // where the dolphin is: in a play by the rules, otherwise waiting by the start of the way, a little round and up and down
      sinceTrail += dt;
      let dx: number, dz: number, yaw: number, pitch = 0, roll = 0, lift = 0, wag = 0.1;
      if (run) {
        const d = run.dolphin;
        dx = d.x; dz = d.z; yaw = d.yaw; lift = run.lift; pitch = run.pitch; wag = run.phase === 'chase' || run.phase === 'lead' ? 0.22 : 0.14;
        if (run.phase === 'flip') pitch = d.t * Math.PI * 2;
        else if (run.phase === 'circle') roll = 0.45;
        else if (run.phase === 'tease') { roll = 0.55 * Math.sin(d.t * Math.PI * 4); yaw += 0.35 * Math.sin(d.t * Math.PI * 2); wag = 0.3; }
      } else {
        idleT += dt;
        const p = wayAt(0);
        dx = p.x + Math.sin(idleT * 0.7) * 0.6; dz = p.z + Math.cos(idleT * 0.5) * 0.6; yaw = p.yaw + Math.sin(idleT * 0.45) * 0.35; lift = 0.12 * Math.sin(idleT * 1.3);
      }
      const ground = g.groundY(dx, dz) + base();
      y += (ground - y) * Math.min(1, dt * (y === 0 ? 100 : 4));
      root.visible = (near || live) && !hidden;
      liftS += (lift - liftS) * Math.min(1, dt * 12);
      root.position.set(dx, y + liftS, dz);
      root.rotation.set(-pitch, yaw, roll);
      look.wag.value = wag;
      // the trail: one bubble at the tail now and then while it swims
      sinceBubble += dt;
      const moved = Math.hypot(dx - wasX, dz - wasZ) / Math.max(dt, 1e-3);
      wasX = dx; wasZ = dz;
      if (sinceBubble >= EVERY_S && root.visible && (live ? moved > 0.8 : moved > 0.05 || Math.random() < 0.15)) { sinceBubble = 0; bubble(dx, y + lift, dz, yaw); }
      drawBubbles(dt, root.visible);
      drawTrail(time, canMove);
      // her spin when it tickles her (her model turns round in her place; the player does not turn the model)
      if (spinT >= 0) {
        spinT += dt;
        const f = Math.min(1, spinT / SPIN_S);
        g.hero.model.rotation.y = Math.PI * 2 * f * f * (3 - 2 * f);
        if (f >= 1) { spinT = -1; g.hero.model.rotation.y = 0; }
      }

      // the camera: behind the pair, along the way, looking at the middle between her and the dolphin
      if (live && run && !g.busy) {
        const pr = projectWay(hp), d = run.dolphin, jt = run.jumpOver;
        // behind the pair along the way; at the touch and at the end from the side (the dolphin is to the right of the way there)
        const end = run.phase === 'jump' || run.phase === 'cheer', side = end || run.phase === 'flip' || (run.phase === 'lead' && Math.hypot(hp.x - d.x, hp.z - d.z) < 3.5);
        const tx = jt ? jt.x : (hp.x + d.x) / 2, tz = jt ? jt.z : (hp.z + d.z) / 2;
        const yawWant = side ? Math.atan2(-Math.cos(pr.yaw), Math.sin(pr.yaw)) : Math.atan2(-Math.sin(pr.yaw), -Math.cos(pr.yaw)) + CAM_ASIDE, k = Math.min(1, dt * 4);
        const turn = Math.atan2(Math.sin(yawWant - camYaw), Math.cos(yawWant - camYaw));
        camYaw += turn * k; camX += (tx - camX) * k; camZ += (tz - camZ) * k;
        // behind: farther as they are farther apart (a tease 10 m off keeps both in the frame)
        // (and nearer for the tickle: her spin is seen)
        const apart = run.phase === 'circle' ? 0.75 : Math.min(1.6, Math.max(1, Math.hypot(hp.x - d.x, hp.z - d.z) / 7));
        camera(true, camX, camZ, camYaw, (hp.y + y) / 2 + (side ? 1.2 : 0) + (end ? 0.8 : 0), side ? 0.2 : DOLPHIN.camPitch, side ? (g.camera.aspect < 1 ? 1.4 : 1.05) * (end ? 1.15 : 1) : apart);
        cue(!end);
        // her height is the play's: the buttons up and down are not needed (the player shows them again the next frame)
        el.btnJump.classList.add('hidden'); el.btnDown?.classList.add('hidden');
      } else {
        if (!pictured) camera(false);
        cue(false);
        const pr = projectWay(hp); camYaw = Math.atan2(-Math.sin(pr.yaw), -Math.cos(pr.yaw)); camX = hp.x; camZ = hp.z;
      }
      card.update(dt, canMove, !run && !dolphinState.held && Math.hypot(hp.x - WAY_START.x, hp.z - WAY_START.z) < ASK_NEAR);
    },
    debug: {
      state: () => ({ phase: run?.phase ?? null, swapped: run?.swapped ?? false, dolphin: run ? { x: +run.dolphin.x.toFixed(2), z: +run.dolphin.z.toFixed(2) } : null, ahead: aheadOf(hp), lift: +liftS.toFixed(2), plays, finished, touches, tickles, records, best: g.save.records?.dolphin ?? null, quits, teases, leaps, trail: trailOn, trailPaid, trailShown: stars.filter((st) => st.shown && !st.taken).length, spin: spinT >= 0, free: run !== null, mark: g.save.dolphin ?? null, shown: root.visible, open: card.open, held: dolphinState.held, start: { ...WAY_START }, camLook: g.camLook !== null, cue: boostCue, jumpHidden: el.btnJump.classList.contains('hidden') }),
      hold() { dolphinState.held = true; },
      release() { dolphinState.held = false; },
      busy(on: boolean) { g.busy = on; },
      day(key: string | null) { dolphinState.day = key; },
      wait(s: number | null) { dolphinState.wait = s; },
      /** Draws neither the dolphin nor its bubbles (?debug only: the count of draw calls it adds). */
      hide(on: boolean) { hidden = on; },
      /** Puts the camera where a picture wants it, or gives it back (null; ?debug only: the pictures of the play). */
      look(o: { pitch: number; y: number; yaw: number; x: number; z: number; dist: number } | null) {
        pictured = o !== null;
        if (o) { g.camLook = { pitch: o.pitch, y: o.y, yaw: o.yaw, x: o.x, z: o.z }; g.camOverride = o.dist; camMine = false; } else { g.camLook = null; g.camOverride = null; }
      },
      /** Takes the play (the walkthrough's lever): as if she had pressed the button by the dolphin. */
      begin() { start(); },
    },
  };
}

/** A place of open water about 16 m from the start of the way and more than DOLPHIN.leaveM + 2 m off it: leaving the play. */
function awayOf(): { x: number; z: number } {
  for (const r of [16, 20, 24]) for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, p = { x: WAY_START.x + Math.sin(a) * r, z: WAY_START.z + Math.cos(a) * r };
    if (offWay(p) > DOLPHIN.leaveM + 2 && Math.hypot(p.x, p.z) < HALF - 6) return p;
  }
  return { x: WAY_START.x + 24, z: WAY_START.z };
}

/** The play as an episode of the world for the walkthrough (?debug, `__game.episodes`; the kind "dolphin", tools/world-pass.mjs). */
export function dolphinEpisode(play: ReturnType<typeof createDolphin>) {
  const back = { x: SPAWN.x - WAY_START.x, z: SPAWN.z - WAY_START.z }, l = Math.hypot(back.x, back.z) || 1;
  /** A place `m` m from the start of the way toward where she appears: open water, off the way. */
  const toward = (m: number) => ({ x: WAY_START.x + (back.x / l) * m, z: WAY_START.z + (back.z / l) * m });
  return {
    id: 'dolphin',
    kind: 'dolphin',
    due: () => true,
    /** where she stands for the cat's card, by the dolphin's button, far off the way, and at the end of the way. */
    start: { ...WAY_START }, meet: toward(8), near: toward(2.5), away: awayOf(), end: { ...WAY_END },
    lines: { how: 'sea_dolphin_how', swap: 'sea_dolphin_swap', end: 'sea_dolphin_end' },
    get lookLabel() { return t('sea_dolphin_button'); },
    state: () => play.debug.state(),
  };
}
