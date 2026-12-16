/**
 * The frame of a game of motion (src/game/motion/course.ts has the place and the judging): a green star of addition or
 * take away, once a day in a world, is answered by moving - three targets stand in a row, a number on each, and the example
 * stands over them the whole time (its words in a card, a speaker beside it says it again). Through the right target the
 * star is solved; through a wrong one - it takes her softly back, the target goes dim and no longer holds her (the course
 * of a mistake is the frame's: ../worldtasks/core.ts `taskCore`, the hint of the task, its last rung lights the right
 * target). The cross takes the task back and nothing is taken or recorded; she is where she came from.
 *
 * She is held (`g.busy`) by the star's scene while the task goes on, so the game's own stick is dropped every frame: the
 * game reads her fingers (a stick wherever she touches) and the keys (W A S D, the arrows) itself.
 * The world gives the course, the targets and their look (`MotionView`); nothing of any world is named here.
 */
import * as THREE from 'three';
import type { WorldState } from '../../core/save';
import type { Game } from '../context';
import type { MysteryStar } from '../mystery';
import { markOf, setMark } from '../marks';
import { dayKey } from '../playtime';
import type { WorldScope } from '../scope';
import { generate as genAdd, type AddSpec } from '../tasks/add';
import { generate as genSub, type SubSpec } from '../tasks/sub';
import { conditionText } from '../tasks/condition';
import { typeOf } from '../tasks';
import { hintOf } from '../taskviews/flow';
import type { TaskResult } from '../taskviews/panel';
import { taskCore, type TaskCore } from '../worldtasks/core';
import { el, hideAnswers, showClose } from '../../ui/ui';
import { centres, drift, goalVelocity, holdsHeroAfterEnd, hop, freshDrift, pickTarget, run, subSteps, toArena, toWorld, type Course, type Spot } from './course';
import { slipOf, targetNumbers } from './numbers';

/** One target of the row, as the world draws it. */
export interface Target {
  object: THREE.Object3D;
  /** Every frame: `t` s since the game opened, `dt` the frame, `lit` - the hint lights the right one, `right` - this is the right one. */
  animate(t: number, dt: number, lit: boolean, right: boolean): void;
  /** A wrong one was tried: it goes dim, wobbles, no longer holds her. */
  wrong(): void;
  /** The right one was reached: it is gone (the view's effects come with `win`). */
  win(): void;
  /** Whatever the engine's sweep of the scene does not free (a sprite's texture and material). */
  dispose?(): void;
}

/** What a world gives to the game: the course, how the targets look, the view, the first show. */
export interface MotionView {
  course: Course;
  /** The mark of the world that says the game was played today (one star a day), and the name of the scene's root. */
  mark: string;
  name: string;
  /** The view from behind (arena places): what the camera looks at, its height over it, yaw (world), pitch, distance, and where the cat sits. */
  camera: { look: Spot; lookH: number; yaw: number; pitch: number; dist: number; cat: Spot };
  /** Draws target `i` of three with its number (`all`: the three numbers, for a view that draws them together); the engine adds it to the scene. */
  target(i: number, n: number, all: readonly number[]): Target;
  /** Her body for a frame: `moving`, `springing` back, standing at the `waiting` line of a drift. */
  pose(g: Game, o: { moving: boolean; springing: boolean; waiting: boolean; hopping?: boolean }): void;
  /** A hop's landing: the height of target `i` where she lands (the top of its stump), `heightAt` giving the edge's. */
  landY?(i: number): number;
  /** The first show, and the hint repeated after she has stood still a while (both may do nothing). */
  intro?(ctx: MotionCtx): void;
  hint?(ctx: MotionCtx): void;
  /** The right one reached: sparks, light (`at`: the world point behind the row). */
  win?(ctx: MotionCtx, i: number): void;
  /** ms the game stays open after the right answer (800 when absent): the time of a reward to be seen. */
  winHoldMs?: number;
  /** The floor at a world point for the camera, the cat and her feet, when it is not the ground's (a cloud over the empty sky: the sky's ground there is the sea of clouds far below). */
  floorAt?(x: number, z: number): number;
  /** Her height at a world point, when it is not the ground's (the water: over the floor). */
  heightAt?(x: number, z: number, groundY: number): number;
  /** Hidden while the game runs, to spare the draw calls of the world (the sky has none to spare). */
  hide?(): (() => void);
}

/** What the view may ask of the engine. */
export interface MotionCtx { g: Game; scope: WorldScope; course: Course; pos(): Spot; closed(): boolean; at(s: Spot): THREE.Vector3 }

export interface MotionHost { readonly g: Game; readonly ws: WorldState }

export interface MotionState { phase: string; wrong: number; numbers: number[]; right: number; tried: boolean[]; at: Spot; lit: boolean; rung: number; keys: string[]; spring: number; chosen?: number; held?: number; goal?: number }

const KEYS: Record<string, [number, number]> = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const IDLE_S = 6;

export function createMotion({ g, ws }: MotionHost, scope: WorldScope, view: MotionView) {
  const c = view.course;
  let live: null | { update(dt: number): void; state(): MotionState; solve(): void; wrong(): boolean; close(): void } = null;
  const today = () => dayKey(new Date());

  /** Whether this star is for the game: a green one of addition or take away, the first of the day in this world. */
  const wanted = (star: Pick<MysteryStar, 'kind'> & { step: string }, level: number) =>
    !live && star.kind === 'green' && markOf(ws, view.mark)?.day !== today() && ['add', 'sub'].includes(typeOf(star.step as never, level));

  function play(star: Pick<MysteryStar, 'kind'> & { step: string }, level: number): Promise<TaskResult> | null {
    if (!wanted(star, level)) return null;
    const type = typeOf(star.step as never, level) as 'add' | 'sub';
    const spec: AddSpec | SubSpec = type === 'add' ? genAdd(level, g.rng) : genSub(level, g.rng);
    const a = type === 'add' ? (spec as AddSpec).body.a : (spec as SubSpec).body.total, b = type === 'add' ? (spec as AddSpec).body.b : (spec as SubSpec).body.gone;
    const answer = spec.body.answer, numbers = targetNumbers(answer, slipOf(type, a, b), level, g.rng, spec.body.options);
    return open(spec, numbers, answer);
  }

  const floor = (x: number, z: number) => (view.floorAt ? view.floorAt(x, z) : g.groundY(x, z));
  const vec = new THREE.Vector3();
  const at = (s: Spot): THREE.Vector3 => { const w = toWorld(c, s); return vec.clone().set(w.x, floor(w.x, w.z), w.z); };

  function open(spec: AddSpec | SubSpec, numbers: number[], answer: number): Promise<TaskResult> {
    const hooks = g.hooksFor('🐱');
    const right = numbers.indexOf(answer);
    const origin = g.hero.root.position.clone(), originHeading = g.hero.heading;
    const stops: (() => void)[] = [];
    const root = new THREE.Group(); root.name = view.name;
    const targets: Target[] = centres(c).map((_, i) => view.target(i, numbers[i], numbers));
    const tried = targets.map(() => false);
    for (const t of targets) root.add(t.object);
    g.scene.add(root);

    let lit = false, t = 0, standStill = 0, spring = -1, from: Spot = { a: 0, d: 0 }, pos: Spot = { a: c.startA ?? 0, d: c.startD }, hintAt = -1, closed = false;
    let sr = 0, sf = 0, x0: number | null = null, y0 = 0;
    /** The target she was sent to by a press on it (-1: none); a finger that leads, a key or a wrong target takes it back. */
    let goal = -1;
    const flow = freshDrift();
    const keys = new Set<string>();
    const core: TaskCore = taskCore(scope, hooks, hintOf(spec.hint, () => { lit = true; }, {}), (solved) => finish(solved));
    const ctx: MotionCtx = { g, scope, course: c, pos: () => pos, closed: () => closed, at };

    // ---- the frame: fixed, all three targets and the whole way to them in the view
    // a hop (or the way back from a wrong target): her height goes from `y0` to `y1` over the arc, with the rise on top of it
    let arc: { y0: number; y1: number; u: number } | null = null, lastWrong = -1;
    const placeHero = (p: Spot) => {
      const w = toWorld(c, p), r = g.hero.root;
      const gy = floor(w.x, w.z);
      let y = view.heightAt ? view.heightAt(w.x, w.z, gy) : gy;
      if (arc && c.hop) y = arc.y0 + (arc.y1 - arc.y0) * arc.u + 4 * c.hop.h * arc.u * (1 - arc.u);
      r.position.set(w.x, y, w.z);
    };
    const cam = view.camera, look = toWorld(c, cam.look), catW = toWorld(c, cam.cat);
    pos = { a: c.startA ?? 0, d: c.startD }; placeHero(pos); g.hero.heading = c.yaw; g.hero.root.rotation.y = c.yaw;
    g.camTask = { target: new THREE.Vector3(look.x, floor(look.x, look.z) + cam.lookH, look.z), yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, catAt: new THREE.Vector3(catW.x, floor(catW.x, catW.z), catW.z) };

    // ---- the example, over the targets the whole time, with a speaker that says it again
    const card = document.createElement('div'); card.id = `${view.name}Card`;
    card.style.cssText = 'position:fixed;bottom:max(8px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);z-index:30;display:flex;align-items:center;gap:12px;background:radial-gradient(circle at 50% 40%,#fffaf0,#f8ecd4);border:3px solid #d9b36c;border-radius:22px;padding:4px 16px;font-weight:800;font-size:32px;line-height:1.1;font-family:inherit;color:#4a2c12;pointer-events:auto;white-space:nowrap;';
    const text = document.createElement('span'); text.textContent = conditionText(spec.prompt, spec.cond);
    const say = document.createElement('button');
    say.type = 'button'; say.textContent = '🔊'; say.setAttribute('aria-label', '🔊');
    say.style.cssText = 'width:48px;height:48px;border-radius:50%;border:3px solid #c99a5b;background:#fff;font-size:26px;line-height:1;font-family:inherit;touch-action:manipulation;';
    const speak = () => { void hooks.prompt(spec.prompt, spec.cond, true); };
    say.onclick = speak;
    card.append(text, say); document.body.append(card);
    showClose(() => core.close());
    const hide = [el.joy, el.btnJump, el.btnDown, el.hud], wasHidden = hide.map((n) => n.classList.contains('hidden'));
    for (const n of hide) n.classList.add('hidden');
    const unhide = view.hide?.();
    speak();

    // ---- her fingers and keys
    const stick = (e: PointerEvent) => {
      if (x0 === null) return;
      sr = Math.max(-1, Math.min(1, (e.clientX - x0) / 55)); sf = Math.max(-1, Math.min(1, -(e.clientY - y0) / 55));
      if (goal >= 0 && Math.hypot(e.clientX - x0, e.clientY - y0) > 14) goal = -1;     // she leads with the finger: the stick, as before
    };
    /** Where the targets stand on the screen across (px): a press near one means it. */
    const columns = () => centres(c).map((a) => { return (at({ a, d: c.rowD }).project(g.camera).x + 1) / 2 * window.innerWidth; });
    const onDown = (e: PointerEvent) => {
      const tg = e.target as HTMLElement | null;
      if (tg?.closest?.(`#${card.id}`) || tg?.closest?.('#answersClose')) return;
      e.preventDefault(); e.stopPropagation(); x0 = e.clientX; y0 = e.clientY; sr = sf = 0;
      const i = pickTarget(columns(), e.clientX);
      goal = i >= 0 && !tried[i] ? i : -1;
    };
    const onUp = () => { x0 = null; sr = sf = 0; };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') { if (e.type === 'keydown') { e.preventDefault(); e.stopPropagation(); core.close(); } return; }
      if (!KEYS[e.code]) return;
      if (e.type === 'keydown') { keys.add(e.code); goal = -1; } else keys.delete(e.code);
      e.preventDefault(); e.stopPropagation();
    };
    stops.push(
      scope.on(window, 'pointerdown', onDown, { capture: true }), scope.on(window, 'pointermove', stick), scope.on(window, 'pointerup', onUp), scope.on(window, 'pointercancel', onUp),
      scope.on(window, 'keydown', onKey, { capture: true }), scope.on(window, 'keyup', onKey, { capture: true }),
    );

    const fw = new THREE.Vector3(), rt = new THREE.Vector3(), sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
    /** The stick in the arena: up on the screen is away from the camera, right is to her right; in m/s along `a` and `d`. */
    const velocity = (): { a: number; d: number } => {
      let x = sr, y = sf;
      for (const k of keys) { x += KEYS[k][0]; y += KEYS[k][1]; }
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      g.camera.getWorldDirection(fw); fw.y = 0; fw.normalize(); rt.set(-fw.z, 0, fw.x);
      const wx = (rt.x * x + fw.x * y) * c.speed, wz = (rt.z * x + fw.z * y) * c.speed;
      return { a: wx * cy - wz * sy, d: wx * sy + wz * cy };
    };

    view.intro?.(ctx);

    const wrongTarget = (i: number) => {
      if (tried[i]) return;
      tried[i] = true; targets[i].wrong(); lastWrong = i;
      spring = 0; from = { ...pos }; goal = -1;
      flow.at = -1; flow.held = 0; flow.chosen = -1; flow.hopT = 0;
      void core.mistake();
    };

    /** A frame, in steps no longer than MAX_STEP: on a slow phone (1.5-8 s a frame) she neither flies past a target nor misses a dwell. */
    function step(dt: number) { for (const h of subSteps(dt)) { if (closed) return; stepOnce(h); } }
    function stepOnce(dt: number) {
      if (closed) return;
      t += dt;
      targets.forEach((tg, i) => tg.animate(t, dt, lit, i === right));
      // the game is over (solved or closed): she stays where the last frame left her - on a stump over the water, not on the floor under it
      if (!core.alive) { if (holdsHeroAfterEnd(view, arc !== null)) { placeHero(pos); if (c.way === 'hop') view.pose(g, { moving: false, springing: false, waiting: true, hopping: false }); } return; }
      let waiting = false, moving = false;
      if (spring >= 0) {
        spring += dt;
        const u = Math.min(1, spring / c.springS), e = 1 - (1 - u) * (1 - u);
        pos = { a: from.a, d: from.d + (c.springTo - from.d) * e };
        if (c.hop) { const w = toWorld(c, pos); arc = { y0: view.landY?.(lastWrong) ?? 0, y1: floor(w.x, w.z), u: e }; }
        if (u >= 1) { spring = -1; arc = null; }
        view.pose(g, { moving: false, springing: true, waiting: false, hopping: !!c.hop });
      } else {
        if (goal >= 0 && tried[goal]) goal = -1;
        const v = goal >= 0 ? goalVelocity(c, pos, goal, dt) : velocity();
        let s: { to: Spot; through: number };
        if (c.way === 'drift') {
          s = drift(c, pos, Math.max(-1, Math.min(1, v.a / c.speed)), dt, flow, tried);
          waiting = flow.chosen < 0 && s.to.d >= c.rowD - (c.waitD ?? 2.4) - 0.01;
          moving = !waiting;
          standStill = Math.abs(v.a) > 0.4 ? 0 : standStill + dt;
          g.hero.heading = c.yaw; g.hero.root.rotation.y = c.yaw;
        } else if (c.way === 'hop') {
          s = hop(c, pos, Math.max(-1, Math.min(1, v.a / c.speed)), dt, flow, tried);
          const hopping = flow.chosen >= 0;
          waiting = !hopping; moving = !hopping && Math.abs(v.a) > 0.4;
          standStill = Math.abs(v.a) > 0.4 || hopping ? 0 : standStill + dt;
          g.hero.heading = c.yaw; g.hero.root.rotation.y = c.yaw;
          if (hopping) arc = { y0: arc?.y0 ?? g.hero.root.position.y, y1: view.landY?.(flow.chosen) ?? g.hero.root.position.y, u: Math.min(1, flow.hopT / (c.hop?.s ?? 0.7)) };
          else arc = null;
        } else {
          moving = Math.hypot(v.a, v.d) > 0.4;
          s = run(c, pos, v, dt);
          if (moving) { g.hero.heading = Math.atan2(v.a, v.d) + c.yaw; g.hero.root.rotation.y = g.hero.heading; standStill = 0; } else { standStill += dt; g.hero.heading = c.yaw; g.hero.root.rotation.y = c.yaw; }      // at rest she faces the way (the game's frame turns her to the camera by itself)
        }
        pos = s.to;
        view.pose(g, { moving, springing: false, waiting, hopping: flow.chosen >= 0 && c.way === 'hop' });
        if (s.through >= 0) {
          if (s.through === right) solved(); else wrongTarget(s.through);
        }
      }
      placeHero(pos);
      if (spring < 0 && standStill > IDLE_S && t - hintAt > IDLE_S) { hintAt = t; standStill = 0; view.hint?.(ctx); }
    }

    function solved() {
      if (closed) return;
      hooks.good();
      view.win?.(ctx, right);
      targets[right].win(); lit = true;
      core.solve(view.winHoldMs ?? 800);
    }

    function finish(solvedNow: boolean) {
      if (closed) return;
      closed = true;
      for (const s of stops) s();
      card.remove(); hideAnswers();
      hide.forEach((n, i) => n.classList.toggle('hidden', wasHidden[i]));
      unhide?.();
      g.scene.remove(root);
      targets.forEach((tg) => tg.dispose?.());
      root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mm = m.material as THREE.Material | THREE.Material[]; (Array.isArray(mm) ? mm : [mm]).forEach((x) => { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); }); } });
      // she goes back to where she came from, as the star's scene left her
      g.hero.root.position.copy(origin); g.hero.heading = originHeading; g.hero.root.rotation.y = originHeading; g.camTask = null;
      if (solvedNow) { setMark(ws, view.mark, today(), today()); g.persist(); }
      live = null;
    }

    live = {
      update: step,
      state: () => ({ phase: core.phase, wrong: core.wrongs, numbers: [...numbers], right, tried: [...tried], at: { ...pos }, lit, rung: core.rung, keys: [...keys], spring, chosen: flow.chosen, held: flow.held, goal }),
      solve: () => solved(),
      wrong: () => { const i = [0, 1, 2].find((k) => k !== right && !tried[k]); if (i === undefined) return false; wrongTarget(i); return true; },
      close: () => core.close(),
    };
    scope.own(() => { if (!closed) { core.close(); finish(false); } });
    return core.done;
  }

  return {
    play,
    update(dt: number) { live?.update(dt); },
    get open() { return live !== null; },
    /** The walkthrough's door (?debug). */
    debug: {
      state: () => live?.state() ?? null,
      solve: () => { live?.solve(); return live !== null; },
      wrong: () => live?.wrong() ?? false,
      close: () => { live?.close(); return live !== null; },
      at: (a: number, d: number) => toWorld(c, { a, d }),
      /** The `a` of the centre of the target `i` (the walkthrough steers by it). */
      centre: (i: number) => centres(c)[i],
      /** How she moves in this game: `run` (forward and across), `drift` or `hop` (across only). */
      way: c.way,
      /** Where target `i` stands on the screen (px, across): a touch of the walkthrough lands there. */
      screen: (i: number) => { const w = at({ a: centres(c)[i], d: c.rowD }); const p = w.clone().setY(w.y + 1).project(g.camera); return { x: (p.x + 1) / 2 * window.innerWidth, y: (1 - p.y) / 2 * window.innerHeight }; },
      here: () => { const p = g.hero.root.position; return toArena(c, p.x, p.z); },
    },
  };
}
