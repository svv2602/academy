/**
 * The gates with a number in the world (./gates.ts has the place, the numbers and the judging of a run): a green star of
 * addition or take away, once a day, is answered by running - three gates stand in a row on level ground, a number on each,
 * and the example stands over them the whole time (its words in a card, a speaker beside it says it again). Through the
 * right gate - the star is solved; through a wrong one - it springs her softly back, the gate goes dim and no longer holds her
 * (the course of a mistake is the frame's: ../../game/worldtasks/core.ts `taskCore`, the hint of the task, its last rung lights
 * the right gate). The cross takes the task back and nothing is taken or recorded; she is where she came from.
 *
 * She is held (`g.busy`) by the star's scene while the task goes on, so the game's own stick is dropped every frame:
 * the run reads her fingers (a stick wherever she touches) and the keys (W A S D, the arrows) itself, as the star flower's flight does.
 * Our own figures, no shadow; the three gates are on the scene only while the task is open.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasFont, labelTexture } from '../../core/canvas-text';
import { sfx } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import type { MysteryStar } from '../../game/mystery';
import { setMark, markOf } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import { generate as genAdd, type AddSpec } from '../../game/tasks/add';
import { generate as genSub, type SubSpec } from '../../game/tasks/sub';
import { conditionText } from '../../game/tasks/condition';
import { typeOf } from '../../game/tasks';
import { hintOf } from '../../game/taskviews/flow';
import type { TaskResult } from '../../game/taskviews/panel';
import { taskCore, type TaskCore } from '../../game/worldtasks/core';
import { el, hideAnswers, showClose } from '../../ui/ui';
import { ARENA, GAP, OPEN, ROW_D, RUN, SPRING_S, SPRING_TO, START_D, gateCentres, gateNumbers, run, slipOf, toArena, toWorld } from './gates';

/** The mark of the world that says the gates were run today (one star a day). */
export const GATES_MARK = 'gates';
const ARCH_H = 1.5, ARCH_R = OPEN / 2 + 0.1, BADGE_R = 0.95;
/** The two paints of the gates (pink and blue by turns), the garland, the flowers; the dim of a tried gate and the light of the right one. */
const PAINT = [{ post: '#ff8fc7', arch: '#ffb7dd' }, { post: '#6fc3ff', arch: '#a8dcff' }];
const C = { garland: '#fff3a8', stem: '#4f9b4a', flower: ['#ffd24a', '#ffffff', '#ff6fb1', '#b58cff'], tried: '#8b8794', lit: '#ffe066' };
/** s the first show waits before the gates hop one by one, and the gap between hops; s of standing still before the trail of sparks repeats. */
const HOP_FROM = 0.5, HOP_GAP = 0.45, HOP_S = 0.5, IDLE_S = 6;

export interface GatesHost { readonly g: Game; readonly ws: WorldState }

interface Gate { group: THREE.Group; mats: THREE.MeshStandardMaterial[]; badge: THREE.MeshBasicMaterial; sign: THREE.Mesh; n: number; tried: boolean; wobble: number; base: number }

export function createGates({ g, ws }: GatesHost, scope: WorldScope) {
  let live: null | { update(dt: number): void; state(): GatesState; solve(): void; wrong(): boolean; close(): void } = null;
  const today = () => dayKey(new Date());

  /** Whether this star is for the gates: a green one of addition or take away, the first of the day. */
  const wanted = (star: Pick<MysteryStar, 'kind'> & { step: string }, level: number) =>
    !live && star.kind === 'green' && markOf(ws, GATES_MARK)?.day !== today() && ['add', 'sub'].includes(typeOf(star.step as never, level));

  function play(star: Pick<MysteryStar, 'kind'> & { step: string }, level: number): Promise<TaskResult> | null {
    if (!wanted(star, level)) return null;
    const type = typeOf(star.step as never, level) as 'add' | 'sub';
    const spec: AddSpec | SubSpec = type === 'add' ? genAdd(level, g.rng) : genSub(level, g.rng);
    const a = type === 'add' ? (spec as AddSpec).body.a : (spec as SubSpec).body.total, b = type === 'add' ? (spec as AddSpec).body.b : (spec as SubSpec).body.gone;
    const answer = spec.body.answer, numbers = gateNumbers(answer, slipOf(type, a, b), level, g.rng, spec.body.options);
    return open(spec, numbers, answer);
  }

  function open(spec: AddSpec | SubSpec, numbers: number[], answer: number): Promise<TaskResult> {
    const hooks = g.hooksFor('🐱');
    const right = numbers.indexOf(answer);
    const origin = g.hero.root.position.clone(), originHeading = g.hero.heading;
    const stops: (() => void)[] = [];
    const root = new THREE.Group(); root.name = 'gates';
    const gates: Gate[] = gateCentres().map((c, i) => buildGate(c, numbers[i], i));
    for (const gt of gates) root.add(gt.group);
    g.scene.add(root);

    let lit = false, t = 0, standStill = 0, spring = -1, from = { a: 0, d: 0 }, pos = { a: 0, d: START_D }, trailAt = -1, closed = false;
    let sr = 0, sf = 0, x0: number | null = null, y0 = 0;
    const keys = new Set<string>();
    const core: TaskCore = taskCore(scope, hooks, hintOf(spec.hint, () => { lit = true; }, {}), (solved) => finish(solved));

    // ---- the frame: fixed, all three gates and the whole way to them in the view
    const placeHero = (p: { a: number; d: number }) => {
      const w = toWorld(p), r = g.hero.root;
      r.position.set(w.x, g.groundY(w.x, w.z), w.z);
    };
    // the view from behind, nearly at her height: the gates are arches with the road in them, in the middle third of the screen
    const look = toWorld({ a: 0, d: 4.4 }), catW = toWorld({ a: 2.2, d: 0.6 });
    pos = { a: 0, d: START_D }; placeHero(pos); g.hero.heading = 0; g.hero.root.rotation.y = 0;
    g.camTask = { target: new THREE.Vector3(look.x, g.groundY(look.x, look.z) + 1.5, look.z), yaw: Math.PI, pitch: 0.2, dist: 8.2, catAt: new THREE.Vector3(catW.x, g.groundY(catW.x, catW.z), catW.z) };

    // ---- the example, over the gates the whole time, with a speaker that says it again
    const card = document.createElement('div'); card.id = 'gatesCard';
    card.style.cssText = 'position:fixed;bottom:max(8px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);z-index:30;display:flex;align-items:center;gap:12px;background:#fff8ec;border:3px solid #c99a5b;border-radius:18px;padding:4px 16px;font:800 32px/1.1 Nunito,system-ui,sans-serif;color:#4a2c12;pointer-events:auto;white-space:nowrap;';
    const text = document.createElement('span'); text.textContent = conditionText(spec.prompt, spec.cond);
    const say = document.createElement('button');
    say.type = 'button'; say.textContent = '🔊'; say.setAttribute('aria-label', '🔊');
    say.style.cssText = 'width:48px;height:48px;border-radius:50%;border:3px solid #c99a5b;background:#fff;font:26px/1 sans-serif;touch-action:manipulation;';
    const speak = () => { void hooks.prompt(spec.prompt, spec.cond, true); };
    say.onclick = speak;
    card.append(text, say); document.body.append(card);
    showClose(() => core.close());
    const hide = [el.joy, el.btnJump, el.btnDown, el.hud], wasHidden = hide.map((n) => n.classList.contains('hidden'));
    for (const n of hide) n.classList.add('hidden');
    speak();

    // ---- her fingers and keys
    const stick = (e: PointerEvent) => {
      if (x0 === null) return;
      sr = Math.max(-1, Math.min(1, (e.clientX - x0) / 55)); sf = Math.max(-1, Math.min(1, -(e.clientY - y0) / 55));
    };
    const onDown = (e: PointerEvent) => {
      const tg = e.target as HTMLElement | null;
      if (tg?.closest?.('#gatesCard') || tg?.closest?.('#answersClose')) return;
      e.preventDefault(); e.stopPropagation(); x0 = e.clientX; y0 = e.clientY; sr = sf = 0;
    };
    const onUp = () => { x0 = null; sr = sf = 0; };
    const KEYS: Record<string, [number, number]> = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') { if (e.type === 'keydown') { e.preventDefault(); e.stopPropagation(); core.close(); } return; }
      if (!KEYS[e.code]) return;
      if (e.type === 'keydown') keys.add(e.code); else keys.delete(e.code);
      e.preventDefault(); e.stopPropagation();
    };
    stops.push(
      scope.on(window, 'pointerdown', onDown, { capture: true }), scope.on(window, 'pointermove', stick), scope.on(window, 'pointerup', onUp), scope.on(window, 'pointercancel', onUp),
      scope.on(window, 'keydown', onKey, { capture: true }), scope.on(window, 'keyup', onKey, { capture: true }),
    );

    const fw = new THREE.Vector3(), rt = new THREE.Vector3();
    /** The stick in the world: up on the screen is away from the camera, right is to her right. */
    const velocity = (): { a: number; d: number } => {
      let x = sr, y = sf;
      for (const k of keys) { x += KEYS[k][0]; y += KEYS[k][1]; }
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      g.camera.getWorldDirection(fw); fw.y = 0; fw.normalize(); rt.set(-fw.z, 0, fw.x);
      return { a: (rt.x * x + fw.x * y) * RUN, d: (rt.z * x + fw.z * y) * RUN };
    };

    // ---- the first show: the gates hop one by one and a trail of sparks runs forward from her feet; again after IDLE_S standing
    const trail = () => {
      for (let k = 0; k < 5; k++) scope.timeout(() => {
        if (closed) return;
        const p = toWorld({ a: pos.a, d: Math.min(ROW_D - 1, pos.d + 0.8 + k * 1.1) });
        g.sparks.burst(new THREE.Vector3(p.x, g.groundY(p.x, p.z) + 0.15, p.z), '#ffe066', 8, 1.2);
      }, k * 110);
    };
    scope.timeout(trail, 300);

    const wrongGate = (i: number) => {
      const gt = gates[i];
      if (gt.tried) return;
      gt.tried = true; gt.wobble = 1;
      for (const m of gt.mats) { m.color.set(C.tried); m.transparent = true; m.opacity = 0.4; }
      gt.badge.opacity = 0.35;
      spring = 0; from = { ...pos };
      void core.mistake();
    };

    function step(dt: number) {
      if (closed) return;
      t += dt;
      // gates: the first show, the wobble of a wrong one, the light of the right one when the hint says so
      gates.forEach((gt, i) => {
        const hop = t - HOP_FROM - i * HOP_GAP, hopped = hop > 0 && hop < HOP_S ? Math.sin((hop / HOP_S) * Math.PI) * 0.5 : 0;
        gt.group.position.y = gt.base + hopped;
        gt.wobble = Math.max(0, gt.wobble - dt * 1.8);
        gt.group.rotation.z = Math.sin(t * 28) * 0.07 * gt.wobble;
        if (i === right && lit) { const k = 0.5 + 0.5 * Math.sin(t * 6); for (const m of gt.mats) { m.emissive.set(C.lit); m.emissiveIntensity = 0.3 + 0.7 * k; } }
      });
      if (!core.alive) return;
      if (spring >= 0) {
        spring += dt;
        const u = Math.min(1, spring / SPRING_S), e = 1 - (1 - u) * (1 - u);
        pos = { a: from.a, d: from.d + (SPRING_TO - from.d) * e };
        if (u >= 1) spring = -1;
        g.hero.play('Idle', 0.2);
      } else {
        const v = velocity(), moving = Math.hypot(v.a, v.d) > 0.4;
        const s = run(pos, v, dt); pos = s.to;
        if (moving) { g.hero.heading = Math.atan2(v.a, v.d); g.hero.root.rotation.y = g.hero.heading; g.hero.play('Run', 0.15); standStill = 0; } else { g.hero.play('Idle', 0.2); standStill += dt; }
        if (s.through >= 0) {
          if (s.through === right) { solved(); } else wrongGate(s.through);
        }
      }
      placeHero(pos);
      if (spring < 0 && standStill > IDLE_S && t - trailAt > IDLE_S) { trailAt = t; standStill = 0; trail(); }
    }

    function solved() {
      sfx('chime'); hooks.good();
      const w = toWorld({ a: gateCentres()[right], d: ROW_D + 0.6 });
      g.sparks.burst(new THREE.Vector3(w.x, g.groundY(w.x, w.z) + 1.4, w.z), '#ffe066', 40, 4);
      gates[right].wobble = 0; lit = true;
      for (let k = 0; k < 4; k++) { const q = toWorld({ a: gateCentres()[right] + (k - 1.5) * 0.7, d: ROW_D }); g.sparks.burst(new THREE.Vector3(q.x, g.groundY(q.x, q.z) + 0.8 + k * 0.7, q.z), k % 2 ? '#ff8fc7' : '#8fd0ff', 18, 3); }
      gates[right].group.visible = false;
      core.solve(800);
    }

    function finish(solvedNow: boolean) {
      if (closed) return;
      closed = true;
      for (const s of stops) s();
      card.remove(); hideAnswers();
      hide.forEach((n, i) => n.classList.toggle('hidden', wasHidden[i]));
      g.scene.remove(root);
      root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mm = m.material as THREE.Material | THREE.Material[]; (Array.isArray(mm) ? mm : [mm]).forEach((x) => { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); }); } });
      // she goes back to where she came from, as the star's scene left her
      g.hero.root.position.copy(origin); g.hero.heading = originHeading; g.hero.root.rotation.y = originHeading; g.camTask = null;
      if (solvedNow) { setMark(ws, GATES_MARK, today(), today()); g.persist(); }
      live = null;
    }

    live = {
      update: step,
      state: () => ({ phase: core.phase, wrong: core.wrongs, numbers: [...numbers], right, tried: gates.map((x) => x.tried), at: { ...pos }, lit, rung: core.rung, keys: [...keys], spring }),
      solve: () => solved(),
      wrong: () => { const i = [0, 1, 2].find((k) => k !== right && !gates[k].tried); if (i === undefined) return false; wrongGate(i); return true; },
      close: () => core.close(),
    };
    scope.own(() => { if (!closed) { core.close(); finish(false); } });
    return core.done;
  }

  /** The number of a gate: a round light card with a big dark number, facing the camera (not slanted: a plane across the way). */
  const numberLabel = (n: number) => labelTexture(256, 256, canvasFont(800, n >= 10 ? 130 : 170), String(n), (x) => {
    x.fillStyle = '#ffe9b0'; x.beginPath(); x.arc(128, 128, 120, 0, Math.PI * 2); x.fill();
    x.lineWidth = 10; x.strokeStyle = '#c99a5b'; x.stroke();
    x.fillStyle = '#2a1a5e'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(String(n), 128, 138, 190);
  });

  /** A round arch on two posts, a garland on it and a few flowers at its sides: one mesh, the colours in the vertices. */
  function archGeometry(paint: { post: string; arch: string }): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const add = (geo: THREE.BufferGeometry, hex: string) => {
      const g2 = geo.index ? geo.toNonIndexed() : geo, col = new THREE.Color(hex), n = g2.getAttribute('position').count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
      g2.setAttribute('color', new THREE.BufferAttribute(arr, 3)); g2.deleteAttribute('uv'); parts.push(g2);
    };
    for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.19, 0.23, ARCH_H, 10).translate(sx * ARCH_R, ARCH_H / 2, 0), paint.post);
    add(new THREE.TorusGeometry(ARCH_R, 0.2, 8, 24, Math.PI).translate(0, ARCH_H, 0), paint.arch);
    for (const k of [1, 5]) {      // the garland: a bead low on each side of the arch (none under the number card)
      const an = (k / 6) * Math.PI;
      add(new THREE.SphereGeometry(0.16, 6, 5).translate(Math.cos(an) * ARCH_R, ARCH_H + Math.sin(an) * ARCH_R, -0.2), C.garland);
    }
    for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) {      // flowers on stems at the sides of the posts
      const x = sx * (ARCH_R + 0.55 + k * 0.45), h = 0.45 + k * 0.2;
      add(new THREE.CylinderGeometry(0.04, 0.05, h, 5).translate(x, h / 2, -0.1 - k * 0.2), C.stem);
      add(new THREE.SphereGeometry(0.2, 7, 5).translate(x, h + 0.1, -0.1 - k * 0.2), C.flower[(k + (sx > 0 ? 1 : 0)) % 4]);
    }
    const merged = mergeGeometries(parts, false)!;
    parts.forEach((x) => x.dispose());
    return merged;
  }

  function buildGate(c: number, n: number, i: number): Gate {
    const w = toWorld({ a: c, d: ROW_D }), y = g.groundY(w.x, w.z);
    const group = new THREE.Group(); group.position.set(w.x, y, w.z);
    const main = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: '#000000' });
    group.add(new THREE.Mesh(archGeometry(PAINT[i % 2]), main));
    const badge = new THREE.MeshBasicMaterial({ map: numberLabel(n), transparent: true, depthWrite: false, color: '#b8b8b8' });   // dimmed: a full white blooms away its number
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(BADGE_R * 2, BADGE_R * 2).rotateY(Math.PI).translate(0, ARCH_H + ARCH_R + 0.15, -0.3), badge);
    group.add(sign);
    return { group, mats: [main], badge, sign, n, tried: false, wobble: 0, base: y };
  }

  // each frame of the world
  return {
    play,
    update(dt: number) { live?.update(dt); },
    get open() { return live !== null; },
    /** The walkthrough's door (?debug, `__game.gates`). */
    debug: {
      state: () => live?.state() ?? null,
      solve: () => { live?.solve(); return live !== null; },
      wrong: () => live?.wrong() ?? false,
      close: () => { live?.close(); return live !== null; },
      /** For a probe on its own: puts the arena's place in the world. */
      arena: () => ({ x: ARENA.x, z: ARENA.z, rowD: ROW_D, gap: GAP }),
      /** The world position of a place in the arena. */
      at: (a: number, d: number) => toWorld({ a, d }),
      here: () => { const p = g.hero.root.position; return toArena(p.x, p.z); },
    },
  };
}

export interface GatesState { phase: string; wrong: number; numbers: number[]; right: number; tried: boolean[]; at: { a: number; d: number }; lit: boolean; rung: number; keys?: string[]; spring?: number }
