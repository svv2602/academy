/**
 * The chase with the dolphin in the scene (./dolphin.ts holds the rules, ./layout.ts DOLPHIN_WAY the water, ./dolphin-look.ts
 * the shapes; the customer's word of 2026-12-18). The dolphin waits at the start of the way; the cat asks once a day, a
 * button «🐬 Доганялки» is by it. Two draw calls: the dolphin and its trail of bubbles (one instanced mesh, 60 at most).
 * Drawn only when near. While a play lasts the boost is free (the seam of src/game/cat-race.ts, asked of the running
 * game each frame), the buttons up and down are hidden - the play holds her height - and nothing else offers a button.
 */
import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { camDistance } from '../../core/tuning';
import { setCatRace } from '../../game/cat-race';
import type { Game } from '../../game/context';
import { createDailyCard, dailyReward } from '../../game/daily-play';
import type { Spot } from '../../game/player';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import { t } from '../../ui/strings';
import { el } from '../../ui/ui';
import { DOLPHIN, WAY_END, WAY_START, createChase, projectWay, wayAt, type Chase, type Event } from './dolphin';
import { dolphinGeometry, dolphinMaterial } from './dolphin-look';
import { SPAWN } from './layout';

/** The seconds of a calm screen before the cat's card, and how near the start she is for it (m). */
export const ASK_WAIT_S = 6, ASK_NEAR = 40;
const CARD = { id: 'dolphinCard', who: '🐱', cls: 'dolphin-card', closeId: 'dolphinNo' } as const;
/** m: the dolphin is drawn this near. */
const SHOW = 70;
/** rad: the camera stands a little aside of the way, so that the one ahead is not hidden behind the one nearer. */
const CAM_ASIDE = 0.4;
/** The bubbles of the trail: most at once, s each lives, m/s it rises. */
const BUBBLES = 60, LIFE_S = 2.6, RISE = 0.5, EVERY_S = 0.07;

/** The walkthrough's lever (`__game.dolphin`, ?debug only): the game never pulls it. Held: no card. */
export const dolphinState: { held: boolean; day: string | null; wait: number | null } = { held: false, day: null, wait: null };

type SayKey = 'sea_dolphin_ask' | 'sea_dolphin_how' | 'sea_dolphin_swap' | 'sea_dolphin_end';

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
  g.scene.add(root, bubbles);
  root.visible = bubbles.visible = false;
  dolphinState.held = g.debug;   // under ?debug the card waits for the walkthrough (`__game.dolphin.release()`)

  /** The bubbles: a ring of the last ones, each with its age (≥ LIFE_S - free). */
  const pool = Array.from({ length: BUBBLES }, () => ({ x: 0, y: 0, z: 0, age: LIFE_S, s: 1 }));
  let next = 0, sinceBubble = 0, wasX = 0, wasZ = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(), pv = new THREE.Vector3();

  let run: Chase | null = null, plays = 0, finished = 0, touches = 0, quits = 0, camMine = false, camX = WAY_START.x, camZ = WAY_START.z, camYaw = 0;
  let y = 0, boostCue = false, idleT = 0, pictured = false, hidden = false;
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
    run = null; camera(false); setCatRace(g, null); cue(false);
    g.scene.remove(root, bubbles); geo.dispose(); look.material.dispose(); bubGeo.dispose(); bubMat.dispose(); bubbles.dispose();
  });
  function cue(on: boolean) {
    if (on !== boostCue) { boostCue = on; el.btnBoost?.classList.toggle('play-cue', on); }
  }

  const start = () => {
    if (run || g.busy) return;
    run = createChase(); plays++;
    say('sea_dolphin_how');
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
      if (run!.phase === 'flip') say('sea_dolphin_swap');
    } else if (e === 'finish') {
      finished++;
      g.sparks.burst(g.above(at, 0.6), '#ffffff', 26, 3); g.sparks.burst(g.above(at, 0.4), '#ffd24a', 20, 2.4); sfx('chime');
      say('sea_dolphin_end');
      if (dailyReward(g.save, 'dolphin', today()) > 0) g.addStars(3, g.above(hp, 1.4));   // a number in the call (src/game/no-penalties.test.ts)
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
  const bubble = (x: number, by: number, z: number, yaw: number) => {
    const b = pool[next]; next = (next + 1) % BUBBLES;
    b.x = x - Math.sin(yaw) * 1.5 + (Math.random() - 0.5) * 0.5; b.z = z - Math.cos(yaw) * 1.5 + (Math.random() - 0.5) * 0.5; b.y = by + (Math.random() - 0.5) * 0.3;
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
      let dx: number, dz: number, yaw: number, pitch = 0, roll = 0, lift = 0, wag = 0.1;
      if (run) {
        const d = run.dolphin;
        dx = d.x; dz = d.z; yaw = d.yaw; lift = run.lift; wag = run.phase === 'chase' || run.phase === 'lead' ? 0.22 : 0.14;
        if (run.phase === 'flip') pitch = d.t * Math.PI * 2;
        else if (run.phase === 'circle') roll = 0.45;
        else if (run.phase === 'jump') pitch = d.t > 0 ? 0.9 * (1 - 2 * d.t) : 0;
      } else {
        idleT += dt;
        const p = wayAt(0);
        dx = p.x + Math.sin(idleT * 0.7) * 0.6; dz = p.z + Math.cos(idleT * 0.5) * 0.6; yaw = p.yaw + Math.sin(idleT * 0.45) * 0.35; lift = 0.12 * Math.sin(idleT * 1.3);
      }
      const ground = g.groundY(dx, dz) + base();
      y += (ground - y) * Math.min(1, dt * (y === 0 ? 100 : 4));
      root.visible = (near || live) && !hidden;
      root.position.set(dx, y + lift, dz);
      root.rotation.set(-pitch, yaw, roll);
      look.wag.value = wag;
      // the trail: one bubble at the tail now and then while it swims
      sinceBubble += dt;
      const moved = Math.hypot(dx - wasX, dz - wasZ) / Math.max(dt, 1e-3);
      wasX = dx; wasZ = dz;
      if (sinceBubble >= EVERY_S && root.visible && (live ? moved > 0.8 : moved > 0.05 || Math.random() < 0.15)) { sinceBubble = 0; bubble(dx, y + lift, dz, yaw); }
      drawBubbles(dt, root.visible);

      // the camera: behind the pair, along the way, looking at the middle between her and the dolphin
      if (live && run && !g.busy) {
        const pr = projectWay(hp), d = run.dolphin, jt = run.jumpTo;
        // behind the pair along the way; at the touch and at the end from the side (the dolphin is to the right of the way there)
        const end = run.phase === 'jump' || run.phase === 'cheer', side = end || run.phase === 'flip' || (run.phase === 'lead' && Math.hypot(hp.x - d.x, hp.z - d.z) < 3.5);
        const tx = jt ? (hp.x + jt.x) / 2 : (hp.x + d.x) / 2, tz = jt ? (hp.z + jt.z) / 2 : (hp.z + d.z) / 2;
        const yawWant = side ? Math.atan2(-Math.cos(pr.yaw), Math.sin(pr.yaw)) : Math.atan2(-Math.sin(pr.yaw), -Math.cos(pr.yaw)) + CAM_ASIDE, k = Math.min(1, dt * 4);
        const turn = Math.atan2(Math.sin(yawWant - camYaw), Math.cos(yawWant - camYaw));
        camYaw += turn * k; camX += (tx - camX) * k; camZ += (tz - camZ) * k;
        camera(true, camX, camZ, camYaw, (hp.y + y) / 2 + (side ? 1.2 : 0), side ? 0.2 : DOLPHIN.camPitch, side ? (g.camera.aspect < 1 ? 1.4 : 1.05) : 1);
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
      state: () => ({ phase: run?.phase ?? null, swapped: run?.swapped ?? false, dolphin: run ? { x: +run.dolphin.x.toFixed(2), z: +run.dolphin.z.toFixed(2) } : null, plays, finished, touches, quits, free: run !== null, mark: g.save.dolphin ?? null, shown: root.visible, open: card.open, held: dolphinState.held, start: { ...WAY_START }, camLook: g.camLook !== null, cue: boostCue, jumpHidden: el.btnJump.classList.contains('hidden') }),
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
    start: { ...WAY_START }, meet: toward(8), near: toward(2.5), away: { x: WAY_START.x + 24, z: WAY_START.z }, end: { ...WAY_END },
    lines: { how: 'sea_dolphin_how', swap: 'sea_dolphin_swap', end: 'sea_dolphin_end' },
    get lookLabel() { return t('sea_dolphin_button'); },
    state: () => play.debug.state(),
  };
}
