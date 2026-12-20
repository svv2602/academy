/**
 * The jelly trampoline in the scene (./jelly.ts holds the place and the rules): one raspberry jelly with a sloping rim she
 * walks up onto, a ring on its top that closes as she comes down (the moment to press jump: the jelly squashes and turns
 * mint too), three wrapped sweets hanging over it, the cat hopping beside her, lower. Four meshes and a ring, drawn only
 * when near. Nothing is lost, nothing is timed: she steps off and the play ends.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import { camDistance } from '../../core/tuning';
import { handsAt } from '../../game/collections';
import type { Game } from '../../game/context';
import { createDailyCard } from '../../game/daily-play';
import type { Spot } from '../../game/player';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import { el } from '../../ui/ui';
import { t } from '../../ui/strings';
import { noteRecord, recordCaption } from '../../game/records';
import { showRecordCaption } from '../../ui/record-caption';
import { JELLY, JELLY_AT, LEVEL_SPEED, PRESS_WINDOW, SWEETS, SWEET_R, SWEET_SLACK, TOP_LEVEL, jellyReward, jellyState, landed, profile, timeToTouch } from './jelly';
import { jellyGround } from './terrain';
import { dayPlay } from '../../game/potion-anywhere';

/** The seconds of a calm screen before the cat's card, and how near the jelly she is for it (m). */
export const ASK_WAIT_S = 6, ASK_NEAR = 24;
const CARD = { id: 'jellyCard', who: '🐱', cls: 'jelly-card', closeId: 'jellyNo' } as const;
/** m: the jelly and its sweets are drawn this near. */
const SHOW = 45;
/**
 * The camera of a play: close, nearly from the side, so that the height of a jump reads against the sky; it looks at a
 * point `mid` m over the jelly and climbs after her `follow` of her height over it, the jelly staying in sight below.
 */
const CAM = { dist: 9, pitch: 0.16, mid: 2.9, follow: 0.5 } as const;
const PINK = new THREE.Color('#ff5f9e'), MINT = new THREE.Color('#3df5b0'), GLOW_PINK = new THREE.Color('#ff2f80'), GLOW_MINT = new THREE.Color('#00e090');

type SayKey = 'sweet_jelly_ask' | 'sweet_jelly_how' | 'sweet_jelly_high' | 'sweet_jelly_top' | 'sweet_jelly_end';

/** The jelly: a lathe over the profile of `profile`, with a skirt down to `skirt` m under its rim so no gap shows on a slope. */
function jellyGeometry(skirt: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, JELLY.rise)];
  const n = 18;
  for (let i = 0; i <= n; i++) { const d = (i / n) * JELLY.r; pts.push(new THREE.Vector2(d, profile(d))); }
  pts.push(new THREE.Vector2(JELLY.r, -skirt), new THREE.Vector2(0, -skirt));
  return new THREE.LatheGeometry(pts.reverse(), 32);
}

/** A wrapped sweet: a bead and a twist of wrapper at each end. */
function sweetGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.3, 12, 8).scale(1.25, 1, 1).toNonIndexed()];
  for (const s of [-1, 1]) parts.push(new THREE.ConeGeometry(0.26, 0.4, 8).rotateZ((-s * Math.PI) / 2).translate(s * 0.55, 0, 0).toNonIndexed());
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

export function createJelly(g: Game, scope: WorldScope) {
  const C = JELLY_AT;
  // the base: the highest ground under the jelly, so that nothing of the land stands up through it
  let base = -Infinity;
  for (let a = 0; a < 16; a++) for (const r of [0, JELLY.r * 0.5, JELLY.r]) base = Math.max(base, g.groundY(C.x + Math.cos(a) * r, C.z + Math.sin(a) * r));
  const top = base + JELLY.rise;
  const lowest = (() => { let lo = Infinity; for (let a = 0; a < 16; a++) lo = Math.min(lo, g.groundY(C.x + Math.cos(a) * JELLY.r, C.z + Math.sin(a) * JELLY.r)); return lo; })();

  const jellyMat = new THREE.MeshStandardMaterial({ color: PINK, roughness: 0.18, metalness: 0, transparent: true, opacity: 0.9, emissive: '#ff2f80', emissiveIntensity: 0.12 });
  const jellyGeo = jellyGeometry(Math.max(0.1, base - lowest) + 0.3);
  const jelly = new THREE.Mesh(jellyGeo, jellyMat);
  jelly.name = 'jelly-pad';
  jelly.position.set(C.x, base, C.z);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#c8ffe6', transparent: true, opacity: 0, depthWrite: false });
  const ringGeo = new THREE.TorusGeometry(1, 0.045, 6, 40).rotateX(Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.name = 'jelly-ring';
  ring.position.set(C.x, top + 0.06, C.z);
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#5a0f33', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const shadowGeo = new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.name = 'jelly-shadow';
  const sweetGeo = sweetGeometry();
  const sweets = SWEETS.map((s, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: s.tint, roughness: 0.35, emissive: s.tint, emissiveIntensity: 0.55 });
    const mesh = new THREE.Mesh(sweetGeo, mat);
    mesh.name = `jelly-sweet-${i}`;
    const x = C.x + Math.cos(s.turn) * s.off, z = C.z + Math.sin(s.turn) * s.off, y = top + s.h;
    mesh.position.set(x, y, z);
    return { mesh, mat, x, y, z, glow: 0, cool: 0, size: s.size };
  });
  jelly.visible = ring.visible = false;
  sweets.forEach((s) => (s.mesh.visible = false));
  g.scene.add(jelly, ring, shadow, ...sweets.map((s) => s.mesh));
  jellyState.held = g.debug;

  // the play: the level of the bounce (0 - not playing), what she touched, what the cat has said of it
  let level = 0, active = false, wobble = 0, cue = 0, topDone = false, highSaid = false, howSaid = false, plays = 0, tops = 0, bounces = 0, goods = 0, lastGood = false;
  // her record (src/game/records.ts): the bounces of the highest level one after another, now and the most of this play
  let streak = 0, playBest = 0, records = 0;
  let prevY = 0, vy = 0;
  let camMine = false, lookY = top + CAM.mid;
  const say = (key: SayKey) => { void g.speech.line(key, 'hint', 2500); };
  const today = () => jellyState.day ?? dayKey(new Date());

  const camera = (on: boolean) => {
    if (on) {
      if (!camMine) lookY = top + CAM.mid;
      camMine = true; g.camOverride = Math.max(CAM.dist, camDistance(g.camera.aspect) * 0.8);
      g.camLook = { pitch: CAM.pitch, y: lookY };
    } else if (camMine) { camMine = false; g.camOverride = null; g.camLook = null; }
  };

  jellyGround.support = (x, z, feet) => {
    const d = Math.hypot(x - C.x, z - C.z);
    if (d >= JELLY.r) return null;
    const h = base + profile(d);
    return feet >= h - 0.5 ? h : null;
  };
  jellyGround.bounce = (x, z, sincePress) => {
    if (Math.hypot(x - C.x, z - C.z) >= JELLY.r) return null;
    const r = landed(level, sincePress);
    level = r.level; lastGood = r.good; bounces++; wobble = 1;
    streak = level === TOP_LEVEL ? streak + 1 : 0; playBest = Math.max(playBest, streak);
    if (r.good) { goods++; g.sparks.burst(g.above(g.hero.root.position, 0.3), '#8ffff0', 14, 2.2); sfx('good'); } else sfx('soft');
    if (!highSaid && level >= 3) { highSaid = true; say('sweet_jelly_high'); }
    return LEVEL_SPEED[level];
  };
  scope.own(() => { dayPlay('jelly', false); });
  scope.own(() => {
    active = false; camera(false);
    delete jellyGround.support; delete jellyGround.bounce;
    g.scene.remove(jelly, ring, shadow, ...sweets.map((s) => s.mesh)); el.btnJump.classList.remove('play-cue');
    jellyGeo.dispose(); jellyMat.dispose(); ringGeo.dispose(); ringMat.dispose(); shadowGeo.dispose(); shadowMat.dispose(); sweetGeo.dispose(); sweets.forEach((s) => s.mat.dispose());
  });

  const begin = () => {
    active = true; level = 0; topDone = false; highSaid = false; plays++; wobble = 0; streak = 0; playBest = 0;
    const cap = recordCaption(g.save, 'jelly');
    if (cap) showRecordCaption(cap);
    sweets.forEach((s) => { s.glow = 0; });
    if (!howSaid && !g.save.jelly?.played) { howSaid = true; say('sweet_jelly_how'); }
  };
  /** The play ends: she stepped off, or something took the game (a task, a talk, a scene) - then without the word of the end. */
  const finish = (word = true) => {
    active = false; level = 0; cue = 0;
    // more highest bounces one after another than ever: two stars, and the word of the record instead of the end's
    const record = playBest > 0 && noteRecord(g.save, 'jelly', playBest);
    playBest = 0; streak = 0;
    if (record) { records++; g.addStars(2, g.above(g.hero.root.position, 1.4)); g.persist(); }   // RECORD_STARS, a number in the call (src/game/no-penalties.test.ts)
    // a new best is said with the end word (its own line waits for the voice: the day's quota ran out on 2026-12-20)
    if (word && (record || topDone)) say('sweet_jelly_end');
  };

  const touched = (i: number) => {
    const s = sweets[i];
    s.glow = 1; s.cool = 0.9;
    g.sparks.burst(s.mesh.position, SWEETS[i].tint, 22, 2.6); sfx('chime');
    if (i === SWEETS.length - 1 && !topDone) {
      topDone = true; tops++;
      say('sweet_jelly_top');
      if (jellyReward(g.save, today()) > 0) g.addStars(3, g.above(g.hero.root.position, 1.4));   // a number in the call (src/game/no-penalties.test.ts)
      g.persist();
    }
  };

  const goOn = () => {
    if (g.busy) return;
    // the rule is told on the way, before the first jump: the banner is gone by the time she jumps
    if (!howSaid && !g.save.jelly?.played) { howSaid = true; say('sweet_jelly_how'); }
    g.auto = { x: C.x, z: C.z, stuck: 0, last: Infinity };
  };

  const card = createDailyCard(g, {
    key: 'jelly', card: CARD, yesId: 'jellyYes', icon: '🍮', yes: () => t('sweet_jelly_yes'), say: () => say('sweet_jelly_ask'), go: () => goOn(),
    today, wait: () => jellyState.wait ?? ASK_WAIT_S,
  });

  const spot: Spot = { pos: new THREE.Vector3(C.x, base, C.z), r: JELLY.r + 1.2, label: 'sweet_jelly_button', on: () => !active && !g.busy, run: goOn };

  return {
    spot,
    update(dt: number, time: number, canMove: boolean) {
      const hp = g.hero.root.position, cp = g.cat.root.position;
      const dist = Math.hypot(hp.x - C.x, hp.z - C.z);
      const near = dist < SHOW;
      jelly.visible = ring.visible = near;
      sweets.forEach((s) => (s.mesh.visible = near));
      // the speed up she has now, from her height
      vy = dt > 0 ? (hp.y - prevY) / dt : 0; prevY = hp.y;
      const onJelly = dist < JELLY.r + 0.2 && hp.y >= base + profile(Math.min(dist, JELLY.r)) - 0.3;
      if (onJelly && !active && canMove && !g.busy) begin();
      else if (active && g.busy) finish(false);
      else if (active && (dist > JELLY.r + 1.2 || (!onJelly && hp.y < base + 0.35))) finish();
      if (active) lookY += (top + CAM.mid + CAM.follow * Math.max(0, hp.y - top) - lookY) * Math.min(1, dt * 3);
      camera(active);
      dayPlay('jelly', active);   // no potion bends her jump on the trampoline (src/game/potion-anywhere.ts)
      // the boost button is not needed here and lay over her and her shadow (the player shows it again the next frame)
      if (active) el.btnBoost?.classList.add('hidden');

      // the cue: the ring closes and the jelly squashes and turns mint as she comes down within the press window
      const top0 = base + profile(Math.min(dist, JELLY.r));
      let target = 0;
      if (active && onJelly && vy < -0.2 && hp.y > top0 + 0.12) {
        const tl = timeToTouch(hp.y, vy, top0);
        target = tl > PRESS_WINDOW ? 0 : 1 - tl / PRESS_WINDOW;
        ringMat.opacity = 0.35 + 0.65 * target;
        ring.scale.setScalar(1.0 + (1 - target) * 1.3);
      } else ringMat.opacity = Math.max(0, ringMat.opacity - dt * 5);
      cue += (target - cue) * Math.min(1, dt * 14);
      wobble = Math.max(0, wobble - dt * 1.6);
      const sq = cue * cue * 0.22, w = Math.sin(time * 22) * 0.07 * wobble;
      jelly.scale.set(1 + sq * 0.5 + w, 1 - sq - w * 1.4, 1 + sq * 0.5 + w);
      // pink to mint over a short stretch of the cue, not along all of it: half way between the two is sand, the colour of
      // the ground, and the moment to press must read mint (the customer's pictures of the first play, 2026-12-17)
      const mintness = Math.min(1, Math.max(0, (cue - 0.3) / 0.3));
      jellyMat.color.copy(PINK).lerp(MINT, mintness);
      jellyMat.emissive.copy(GLOW_PINK).lerp(GLOW_MINT, mintness);
      jellyMat.emissiveIntensity = 0.12 + 0.5 * cue + (lastGood ? 0.5 * wobble : 0);
      ring.position.y = top + 0.06;
      // the shadow under her on the jelly: it shrinks and pales as she rises (the height reads against it), and the jump button lights with the ring
      const up = Math.max(0, hp.y - top0);
      shadow.visible = active && onJelly;
      shadow.position.set(hp.x, top0 + 0.025, hp.z);
      shadow.scale.setScalar(Math.max(0.5, 1.3 - 0.16 * up));
      shadowMat.opacity = Math.max(0.12, 0.5 - 0.07 * up);
      el.btnJump.classList.toggle('play-cue', active && cue > 0.35);

      // the sweets: bobbing, turning, ringing and glowing when touched
      sweets.forEach((s, i) => {
        s.mesh.position.y = s.y + Math.sin(time * 2 + i * 2) * 0.12;
        s.mesh.rotation.y = time * 1.2 + i; s.mesh.rotation.z = Math.sin(time * 1.5 + i) * 0.25;
        s.glow = Math.max(0, s.glow - dt * 1.7); s.cool = Math.max(0, s.cool - dt);
        s.mat.emissiveIntensity = 0.55 + 0.7 * s.glow;
        s.mesh.scale.setScalar(s.size * (1 + 0.25 * s.glow));
        if (active && s.cool <= 0 && Math.hypot(hp.x - s.x, hp.z - s.z) < SWEET_R && s.y - SWEET_SLACK <= handsAt(hp.y, 1) && s.y + SWEET_SLACK >= hp.y) touched(i);
      });

      // the cat hops beside her on the jelly, lower than she is
      if (Math.hypot(cp.x - C.x, cp.z - C.z) < JELLY.r) {
        const dc = Math.hypot(cp.x - C.x, cp.z - C.z), hop = active ? 0.42 * Math.max(0, hp.y - top) + 0.3 * Math.abs(Math.sin(time * 5.5)) : 0;
        cp.y = base + profile(dc) + hop;
        if (active) g.cat.play(hop > 0.12 ? 'Jump' : 'Idle', 0.1);
      }
      // the pet that follows her stands on the jelly too (it stands on the ground under it otherwise, only its head showing)
      const pet = g.pets.follower;
      if (pet) {
        const pp = pet.root.position, dp = Math.hypot(pp.x - C.x, pp.z - C.z);
        if (dp < JELLY.r) pp.y = base + profile(dp) + (active ? 0.3 * Math.abs(Math.sin(time * 5.5 + 1)) : 0);
      }

      card.update(dt, canMove, !active && !jellyState.held && dist < ASK_NEAR);
    },
    debug: {
      state: () => ({ active, level, topLevel: TOP_LEVEL, plays, bounces, goods, tops, topDone, streak, playBest, records, best: g.save.records?.jelly ?? null, at: { x: C.x, z: C.z }, base, top, open: card.open, held: jellyState.held, mark: g.save.jelly ?? null, sweets: sweets.map((s) => ({ x: s.x, y: s.y, z: s.z })), cue, shown: jelly.visible, camLook: g.camLook !== null, camOver: g.camOverride }),
      hold() { jellyState.held = true; },
      release() { jellyState.held = false; },
      day(key: string | null) { jellyState.day = key; },
      wait(s: number | null) { jellyState.wait = s; },
    },
  };
}

/** The play as an episode of the world for the walkthrough (?debug, `__game.episodes`; the kind "jelly", tools/world-pass.mjs). */
export function jellyEpisode(play: ReturnType<typeof createJelly>) {
  const C = JELLY_AT;
  return {
    id: 'jelly',
    kind: 'jelly',
    due: () => true,
    /** where she stands for the cat's card (near enough, no button yet) and where the button stands. */
    meet: { x: C.x, z: C.z + JELLY.r + 7 },
    edge: { x: C.x, z: C.z + JELLY.r + 0.5 },
    away: { x: C.x, z: C.z + JELLY.r + 14 },
    get lookLabel() { return t('sweet_jelly_button' as never); },
    state: () => play.debug.state(),
  };
}
