/**
 * A flight through rings of stars in the world (./star-flight.ts has the arc, the rings and the rules of the day): a
 * button by the thing she takes off from («Летіти»). Pressed, she is lifted to the start of the arc and flies along it; the stick or the arrow keys (A, D) move her
 * across it, a ring she passes through is a star (a flight again the same day: it rings, and one star comes at the landing,
 * ./star-flight.ts), a ring she misses is nothing at all. A cross (or Esc) lands her at once
 * and what she caught stays. At the end she lands softly where she took off and a «+N ⭐» shows for a moment.
 *
 * She is held (`g.busy`) the whole time, as in the tour of the world (src/game/flyover.ts), so the game's own stick is
 * dropped every frame; the flight reads her fingers and keys itself. The rings are one instanced mesh drawn only in the
 * air; the thing she takes off from is the world's own.
 */
import * as THREE from 'three';
import { sfx } from '../core/audio';
import { angleDiff, damp } from '../core/util';
import type { WorldState } from '../core/save';
import type { Key } from '../ui/strings';
import { noteRecord, recordCaption } from './records';
import { showRecordCaption } from '../ui/record-caption';
import { bubble, el, hideAnswers, setAct, showClose } from '../ui/ui';
import type { Game } from './context';
import { createParty } from './final-party';
import { dayKey } from './playtime';
import type { Spot } from './player';
import type { WorldScope } from './scope';
import { FLIGHT_S, LAND_S, LIFT_S, RING_R, STEER, caught, follow, landed, moodOf, takeOff, type Arc, type Mood } from './star-flight';

/** The ring: a torus across the heading, lying in x-y with its hole along z. */
export const ringGeometry = (): THREE.BufferGeometry => new THREE.TorusGeometry(RING_R, 0.13, 6, 20);

/** m: the camera's distance behind her in the air. */
const CAM = 8;
/** s: the white fade over a landing from afar, out and back. */
const FADE_S = 0.3;

export interface StarFlightHost {
  readonly g: Game;
  readonly ws: WorldState;
}

/** What a world's flight is: its own mark of the day, its arc and rings, where its button is and what it says. */
export interface StarFlightPlan {
  mark: string;
  path: Arc;
  ringAt: readonly number[];
  ringOff: readonly number[];
  /** The button: where, how near it shows, and its word. */
  at: THREE.Vector3;
  r: number;
  label: Key;
  /** m: a cross pressed farther than this from where she lands takes her there under a short white fade, not through what stands between. Without it she glides there. */
  fadeBeyond?: number;
  /** m: how far behind her the camera stays in the air; CAM m without it. */
  cam?: number;
  /** Her record of this flight (src/game/records.ts): the rings of a flight flown to its end. */
  record?: 'flower' | 'leaf';
  /** The thing that carries her, if one does: every frame in the air with her place and heading, null once she has landed. */
  carry?: (at: THREE.Vector3 | null, heading: number) => void;
}

export function createStarFlight({ g, ws }: StarFlightHost, scope: WorldScope, plan: StarFlightPlan) {
  const { path } = plan;
  const all = path.rings(plan.ringAt, plan.ringOff);
  const ringMesh = new THREE.InstancedMesh(ringGeometry(), new THREE.MeshStandardMaterial({ color: '#ffd84a', emissive: '#ffb300', emissiveIntensity: 0.7, roughness: 0.4 }), all.length);
  ringMesh.frustumCulled = false; ringMesh.castShadow = false; ringMesh.visible = false; ringMesh.name = 'star-rings';
  g.scene.add(ringMesh);

  type Phase = 'idle' | 'lift' | 'fly' | 'land';
  let phase: Phase = 'idle', t = 0, u = 0, o = 0, caughtN = 0, whole = false, records = 0, stick = 0, gone = false, lean = 0, clock = 0;
  const judged: (null | 'got' | 'miss')[] = all.map(() => null), shown: number[] = all.map(() => 1), past: number[] = all.map(() => 0);
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  const today = () => dayKey(new Date());
  const mood = () => moodOf(ws, today(), plan.mark);
  let kind: Mood = 'first';      // what the flight under way is (./star-flight.ts)
  const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  // ---- the controls of the flight: her fingers and keys, read here (the game's stick is dropped while she is held)
  let x0: number | null = null, keyAxis = 0;
  const keys = new Set<string>();
  const onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement | null)?.closest?.('#answersClose')) return;
    e.preventDefault(); e.stopPropagation(); x0 = e.clientX;
  };
  const onMove = (e: PointerEvent) => { if (x0 !== null) stick = Math.max(-1, Math.min(1, (e.clientX - x0) / 70)); };
  const onUp = () => { x0 = null; stick = 0; };
  const onKey = (e: KeyboardEvent) => {
    if (e.code === 'Escape') { if (e.type === 'keydown') { e.preventDefault(); e.stopPropagation(); land(); } return; }
    const k = e.code;
    if (k === 'ArrowLeft' || k === 'KeyA' || k === 'ArrowRight' || k === 'KeyD') {
      if (e.type === 'keydown') keys.add(k); else keys.delete(k);
      keyAxis = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      e.preventDefault(); e.stopPropagation();
    }
  };
  let closeOn = false, gain: HTMLElement | null = null;
  const hide = [el.joy, el.btnJump, el.btnDown], was: boolean[] = [];
  /** The fingers and keys of the flight, through the scope (it takes them off with the world). */
  let stops: (() => void)[] = [];
  const listen = (on: boolean) => {
    for (const stop of stops) stop();
    stops = [];
    if (!on) return;
    stops = [
      scope.on(window, 'pointerdown', onDown, { capture: true }), scope.on(window, 'pointermove', onMove), scope.on(window, 'pointerup', onUp), scope.on(window, 'pointercancel', onUp),
      scope.on(window, 'keydown', onKey, { capture: true }), scope.on(window, 'keyup', onKey, { capture: true }),
    ];
  };
  // the cross is the game's own (src/ui/ui.ts showClose: the white round button at the top right, as in the games of motion and the windows)
  const overlay = () => { showClose(() => land()); closeOn = true; };
  const unshow = () => { if (closeOn) { closeOn = false; hideAnswers(); } };
  const showGain = (n: number) => {
    if (n <= 0 || gone) return;
    // only the last one is held for the dispose below: one still up from the flight before would outlive the world
    gain?.remove();
    gain = document.createElement('div');
    gain.textContent = `+${n} ⭐`;
    gain.style.cssText = 'position:fixed;left:50%;top:38%;transform:translate(-50%,0);z-index:30;font-weight:800;font-size:54px;line-height:1;font-family:inherit;color:#ffe066;text-shadow:0 3px 0 #b8860b,0 0 18px #ffb300;pointer-events:none;transition:opacity .8s,transform 1.6s;opacity:1;';
    document.body.appendChild(gain);
    const gg = gain;
    scope.timeout(() => { gg.style.transform = 'translate(-50%,-40px)'; }, 30);
    scope.timeout(() => { gg.style.opacity = '0'; }, 1400);
    scope.timeout(() => gg.remove(), 2400);
  };

  function start() {
    if (phase !== 'idle' || g.busy) return;
    kind = takeOff(ws, today(), plan.mark, party.pays());
    g.persist();
    g.busy = true; g.auto = null; setAct(null);
    hide.forEach((e, i) => { was[i] = e.classList.contains('hidden'); e.classList.add('hidden'); });
    listen(true); overlay();
    g.camOverride = plan.cam ?? CAM; g.camPitchMin = 0.3;
    from.copy(g.hero.root.position);
    phase = 'lift'; t = 0; u = 0; o = 0; caughtN = 0; whole = false; stick = 0; keyAxis = 0; keys.clear(); lean = 0;
    // the scroll of the last line goes, over the first rings it would lie; the voice says it to its end
    bubble(null);
    // her record, written for a moment as she takes off (src/game/records.ts): not spoken
    const cap = plan.record ? recordCaption(g.save, plan.record, all.length) : null;
    if (cap) showRecordCaption(cap);
    judged.fill(null); shown.fill(1); past.fill(0);
    ringMesh.visible = true;
    g.hero.play('Jump', 0.15);
    sfx('pop');
  }

  // the short fade to and from white over a landing from afar (`fadeBeyond`), as the change of place into a room
  let veil: HTMLElement | null = null, faded = false, moved = false;
  if (plan.fadeBeyond !== undefined) {
    veil = document.createElement('div');
    veil.style.cssText = `position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity ${FADE_S}s;z-index:30`;
    document.body.appendChild(veil);
  }

  /** Lands where she is - at once, softly, where she took off; what she caught stays. */
  function land() {
    if (phase === 'idle' || phase === 'land') return;
    phase = 'land'; t = 0; from.copy(g.hero.root.position);
    const a = path.arcAt(1);
    to.set(a.x, g.groundY(a.x, a.z), a.z);
    faded = veil !== null && Math.hypot(to.x - from.x, to.z - from.z) > plan.fadeBeyond!;
    moved = false;
    if (faded) veil!.style.opacity = '1';
  }

  function finish() {
    phase = 'idle';
    listen(false);
    unshow();
    hide.forEach((e, i) => e.classList.toggle('hidden', was[i]));
    g.camOverride = null; g.camPitchMin = null;
    ringMesh.visible = false;
    plan.carry?.(null, 0);
    g.hero.model.rotation.z = 0;
    g.hero.root.position.copy(to);
    g.hero.play('Idle', 0.2);
    g.busy = false;
    landed(ws, today(), plan.mark);
    g.persist();
    sfx('soft');
    // a flight again: one star at the landing, not one a ring (./star-flight.ts)
    let gained = caughtN;
    if (kind === 'again') {
      gained = caughtN > 0 ? 1 : 0;
      if (gained) { g.addStars(1, g.above(g.hero.root.position, 1.4)); g.persist(); }
    }
    // a flight flown to its end with more rings than ever: two stars and the cat's word (a flight landed early is no record)
    if (plan.record && whole && noteRecord(g.save, plan.record, caughtN)) {
      gained += 2;
      records++;
      g.addStars(2, g.above(g.hero.root.position, 1.4));   // RECORD_STARS, a number in the call (src/game/no-penalties.test.ts)
      g.persist();
      void g.speech.line('flight_record', 'hint', 4000);
    } else if (plan.record && whole) g.persist();
    showGain(gained);      // what the counter truly grew by, not the number of the rings
  }

  scope.own(() => {
    gone = true;
    if (phase !== 'idle') { listen(false); unshow(); hide.forEach((e, i) => e.classList.toggle('hidden', was[i])); g.camOverride = null; g.camPitchMin = null; g.hero.model.rotation.z = 0; g.busy = false; }
    veil?.remove();
    gain?.remove();
    g.scene.remove(ringMesh);
    ringMesh.geometry.dispose(); (ringMesh.material as THREE.Material).dispose(); ringMesh.dispose();
  });

  // the party after the world's final leads here (./final-party.ts)
  const party = createParty(g, scope, { at: plan.at, flying: () => phase !== 'idle' });

  const spots: Spot[] = [{ pos: plan.at, r: plan.r, label: plan.label, on: () => phase === 'idle' && !g.busy, run: start }];

  function draw(dt: number) {
    clock += dt;
    for (let i = 0; i < all.length; i++) {
      const r = all[i];
      if (judged[i]) past[i] += dt;
      const gone = judged[i] === 'got' ? Math.max(0, 1 - past[i] / 0.25) : judged[i] === 'miss' ? Math.max(0, 1 - Math.max(0, past[i] - 0.8) / 0.6) : 1;
      shown[i] = gone;
      const pulse = 1 + 0.05 * Math.sin(clock * 4 + i);
      q.setFromAxisAngle(up, r.heading);
      pos.set(r.x, r.y, r.z); sc.setScalar(Math.max(0.0001, gone * pulse));
      ringMesh.setMatrixAt(i, mat.compose(pos, q, sc));
    }
    ringMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    spots,
    update(dt: number) {
      if (gone) return;
      if (phase === 'idle') return;
      const hero = g.hero, cam = g.cam;
      t += dt;
      if (phase === 'lift') {
        const k = Math.min(1, t / LIFT_S), e = k * k * (3 - 2 * k), a = path.placeOf(0, 0);
        to.set(a.x, a.y, a.z);
        hero.root.position.lerpVectors(from, to, e);
        hero.heading = hero.root.rotation.y = a.heading;
        if (k >= 1) { phase = 'fly'; t = 0; }
      } else if (phase === 'fly') {
        u = Math.min(1, t / FLIGHT_S);
        o = follow(o, Math.abs(keyAxis) > 0.01 ? keyAxis : stick, dt);
        const p = path.placeOf(u, o);
        hero.root.position.set(p.x, p.y, p.z);
        hero.heading = hero.root.rotation.y = p.heading;
        for (let i = 0; i < all.length; i++) {
          if (judged[i] || u < all[i].u) continue;
          if (caught(o, plan.ringOff[i])) {
            judged[i] = 'got'; caughtN++;
            const above = hero.root.position.clone().setY(hero.root.position.y + 1);
            if (kind !== 'again') g.addStars(1, above);
            else { sfx('chime'); g.sparks.burst(above, '#fff2a8', 10, 1.4); }      // it rings; its star comes at the landing
          } else judged[i] = 'miss';   // nothing: no sound, no word
        }
        if (u >= 1) { whole = true; land(); }
      } else if (faded) {
        // behind the white: she is put where she lands, the camera with her, and the white goes
        if (!moved && t >= FADE_S) {
          moved = true;
          hero.root.position.copy(to);
          cam.target.set(to.x, to.y + 1.5, to.z); cam.yaw = hero.heading + Math.PI;
          veil!.style.opacity = '0';
        }
        if (t >= FADE_S * 2) { finish(); draw(dt); return; }
      } else {
        const k = Math.min(1, t / (LAND_S + 0.4)), e = k * k * (3 - 2 * k);
        hero.root.position.lerpVectors(from, to, e);
        if (k >= 1) { finish(); draw(dt); return; }
      }
      // she leans into the way she goes: by how fast the cross offset moves, and levels out again
      const side = phase === 'fly' ? (follow(o, Math.abs(keyAxis) > 0.01 ? keyAxis : stick, 0.05) - o) / 0.05 : 0;
      lean += (Math.max(-0.5, Math.min(0.5, -side * 0.12)) - lean) * damp(10, dt);
      hero.model.rotation.z = lean;
      plan.carry?.(hero.root.position, hero.heading);
      // the camera behind her, along the arc
      const want = hero.heading + Math.PI;
      cam.yaw += angleDiff(want, cam.yaw) * damp(4, dt);
      draw(dt);
    },
    /** ?debug: the walkthrough's levers. */
    debug: {
      start, land,
      state: () => ({ phase, u, o, caught: caughtN, mood: mood(), whole, records, best: plan.record ? g.save.records?.[plan.record] ?? null : null }),
      steer: (v: number) => { stick = Math.max(-1, Math.min(1, v)); },
      /** The rings she has: where, at what share of the arc, how far across it. */
      rings: () => all.map((r, i) => ({ x: r.x, y: r.y, z: r.z, u: r.u, off: plan.ringOff[i] })),
      max: STEER,
      flight: FLIGHT_S,
    },
  };
}
