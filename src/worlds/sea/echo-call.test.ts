// @vitest-environment happy-dom
// Bulk's call on the echo shells (PLAY-59): his places, the course of a game in game time (./echo-call.ts), and the game
// in the world - a free game: no stars, no skill, the shells' secret as it was (./echo-call-play.ts).
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { defaultSave, defaultWorld } from '../../core/save';
import type { Game } from '../../game/context';
import { createWorldScope } from '../../game/scope';
import type { Npc } from '../../game/world';
import {
  AGAIN_S, AWAY_R, BEHIND, CALL_PAUSE_S, CALM_S, GLAD_S, IDLE_S, NOTE_S, OFFER_R, ROUNDS, SEEN_R, SHELL_YAW,
  callOf, createEcho, hideSpot, peekSpot, type EchoHost,
} from './echo-call';
import { ECHO_ASK, ECHO_FOUND, ECHO_MARK, ECHO_PLAYED, createEchoPlay } from './echo-call-play';
import { BULCHIK, FRIENDS } from './index';
import { LANDMARKS } from './layout';
import { SHELLS_FLAG, shellsOf } from './secrets';

// the sea's module draws a glow on a canvas when it loads; happy-dom has none (as ./pet.test.ts)
vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const rng = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe('where Bulk hides and swims out (./echo-call.ts)', () => {
  const L = LANDMARKS.garden, { front } = shellsOf(), bulkHome = FRIENDS.find((c) => c.id === 'bulk')!;
  it('hides behind the great shell as seen from the shells: the shell\'s hollow faces them, he is on its far side', () => {
    const into = { x: Math.sin(SHELL_YAW), z: Math.cos(SHELL_YAW) }, h = hideSpot();
    expect(near(h, L)).toBeCloseTo(BEHIND, 5);
    // the shells and where she listens are on the hollow's side, he on the other
    expect((front.x - L.x) * into.x + (front.z - L.z) * into.z).toBeGreaterThan(0);
    expect((h.x - L.x) * into.x + (h.z - L.z) * into.z).toBeLessThan(0);
    // the line from where she listens to him passes the shell's foot: the 4.2 m disc stands between
    const dx = h.x - front.x, dz = h.z - front.z, l = Math.hypot(dx, dz);
    expect(Math.abs((L.x - front.x) * dz - (L.z - front.z) * dx) / l).toBeLessThan(1);
  });
  it('swims out beside it, seen from where she listens, away from Bulchik\'s spot and the shells', () => {
    const p = peekSpot(), side = { x: Math.cos(SHELL_YAW), z: -Math.sin(SHELL_YAW) };
    expect(Math.abs((p.x - L.x) * side.x + (p.z - L.z) * side.z)).toBeGreaterThan(4.2);    // past the disc's edge
    expect(near(p, BULCHIK)).toBeGreaterThan(4);
    for (const s of shellsOf().at) expect(near(p, s)).toBeGreaterThan(2);
    expect(near(p, front)).toBeLessThan(AWAY_R);
  });
  it('his home is far from the shells: he goes unseen; the ring of the offer is within that of the end', () => {
    expect(near(bulkHome, front)).toBeGreaterThan(SEEN_R + OFFER_R);
    expect(OFFER_R).toBeLessThan(AWAY_R);
  });
});

describe('a call (./echo-call.ts callOf)', () => {
  it('has its notes, never the same shell twice running, so at least two shells', () => {
    const r = rng(3);
    for (let k = 0; k < 200; k++) for (const n of ROUNDS) {
      const c = callOf(n, r);
      expect(c).toHaveLength(n);
      expect(c.every((i) => i >= 0 && i <= 2)).toBe(true);
      for (let j = 1; j < c.length; j++) expect(c[j]).not.toBe(c[j - 1]);
    }
  });
});

/** A course with a host that records what it is asked. */
function course() {
  const sung: number[] = [], moves: { at: { x: number; z: number }; face: number | null }[] = [], said: string[] = [];
  let won = 0;
  const host: EchoHost = { sing: (i) => sung.push(i), move: (at, face) => moves.push({ at: { ...at }, face }), say: (k) => said.push(k), won: () => { won++; } };
  return { echo: createEcho(host, rng()), sung, moves, said, won: () => won };
}
const at = { fromShells: 1, unseen: false, busy: false };
const run = (e: ReturnType<typeof createEcho>, s: number, o: { fromShells: number; unseen: boolean; busy: boolean; hold?: boolean } = at, dt = 0.05) => { for (let t = 0; t < s; t += dt) e.update(dt, o); };
/** Runs until her turn and answers the call right. */
const answer = (c: ReturnType<typeof course>) => { run(c.echo, CALL_PAUSE_S + 5 * NOTE_S); expect(c.echo.phase()).toBe('listen'); for (const i of c.echo.state().seq) c.echo.touch(i); };

describe('the course of a game (./echo-call.ts createEcho), in game time', () => {
  it('starts hidden: his ask, after CALL_PAUSE_S his call note by note NOTE_S apart, then her turn', () => {
    const c = course();
    c.echo.start(true);
    expect(c.said).toEqual(['ask']);
    expect(near(c.moves[0].at, hideSpot())).toBeLessThan(1e-9);
    expect(c.echo.phase()).toBe('call');
    run(c.echo, CALL_PAUSE_S - 0.1);
    expect(c.sung).toEqual([]);
    run(c.echo, 0.15);
    expect(c.sung).toHaveLength(1);
    run(c.echo, NOTE_S * 2);
    expect(c.sung).toEqual(c.echo.state().seq);
    expect(c.echo.phase()).toBe('listen');
  });
  it('waits for a line to end before the first note of a call', () => {
    const c = course();
    c.echo.start(true);
    run(c.echo, 5, { ...at, hold: true });
    expect(c.sung).toEqual([]);
    run(c.echo, CALL_PAUSE_S + 0.1);
    expect(c.sung).toHaveLength(1);
  });
  it('the rounds: 2, 3, then 4 notes answered right - out beside the great shell, glad, his found line, won once', () => {
    const c = course();
    c.echo.start(false);
    for (const n of ROUNDS) { expect(c.echo.state().seq).toHaveLength(n); answer(c); }
    expect(c.echo.phase()).toBe('glad');
    expect(c.said).toEqual(['found']);
    expect(c.won()).toBe(1);
    expect(near(c.moves[c.moves.length - 1].at, peekSpot())).toBeLessThan(1e-9);
    run(c.echo, GLAD_S + 0.1);
    expect(c.echo.phase()).toBe('out');
    expect(c.echo.state().wrongs).toBe(0);
  });
  it('another order: the shell sounds, no mistake counted against her - after AGAIN_S the same call again', () => {
    const c = course();
    c.echo.start(false);
    run(c.echo, CALL_PAUSE_S + 3 * NOTE_S);
    const seq = [...c.echo.state().seq], wrong = [0, 1, 2].find((i) => i !== seq[0])!;
    const n0 = c.sung.length;
    c.echo.touch(wrong);
    expect(c.sung.length).toBe(n0 + 1);                      // it sounded
    expect(c.echo.phase()).toBe('again');
    run(c.echo, AGAIN_S + CALL_PAUSE_S + 3 * NOTE_S);
    expect(c.echo.state().seq).toEqual(seq);
    expect(c.echo.state().round).toBe(0);
    expect(c.echo.phase()).toBe('listen');
    expect(c.echo.state().repeats).toBe(1);
  });
  it('nothing touched for IDLE_S: his call again; during his call a touch does nothing', () => {
    const c = course();
    c.echo.start(false);
    run(c.echo, CALL_PAUSE_S + 0.1);
    const n0 = c.sung.length;
    c.echo.touch(0);
    expect(c.sung.length).toBe(n0);
    run(c.echo, 3 * NOTE_S + IDLE_S + 0.1);
    expect(c.echo.state().repeats).toBe(1);
  });
  it('over as the heroine swims past AWAY_R or something else begins: he stays hidden, home once nobody sees', () => {
    for (const o of [{ fromShells: AWAY_R + 1, unseen: false, busy: false }, { fromShells: 1, unseen: false, busy: true }]) {
      const c = course();
      c.echo.start(false);
      run(c.echo, 0.1, o);
      expect(c.echo.phase()).toBe('hidden');
      expect(c.echo.state().end).toBe(o.busy ? 'busy' : 'away');
      run(c.echo, 0.1, { ...o, unseen: true });
      expect(c.echo.phase()).toBe('home');
      expect(c.moves[c.moves.length - 1].face).toBeNull();
    }
  });
  it('home(): at once, whatever he does', () => {
    const c = course();
    c.echo.start(false);
    run(c.echo, 1);
    c.echo.home('recalled');
    expect(c.echo.phase()).toBe('home');
    expect(c.echo.state().end).toBe('recalled');
    expect(c.echo.away()).toBe(false);
  });
});

/** A game of what the play reads, the save a child has with the sea done, the heroine where she listens. */
function world() {
  const save = defaultSave(), ws = defaultWorld();
  const def = FRIENDS.find((c) => c.id === 'bulk')!;
  ws.quests.bulk = def.steps.length;
  ws.flags[SHELLS_FLAG] = true;
  save.worlds.sea = ws;
  const said: string[] = [], sang: number[] = [], stars: number[] = [];
  const scene = new THREE.Scene(), hero = { root: new THREE.Object3D() };
  const front = shellsOf().front;
  hero.root.position.set(front.x, 0, front.z);
  const g = {
    scene, hero, save, ws, busy: false, paused: false, touch: true, groundY: () => 0, persist: () => {}, sparks: { burst: () => {} },
    addStars: (n: number) => { stars.push(n); },
    speech: { line: (k: string) => { said.push(k); return Promise.resolve(); } },
  };
  const actor = { root: new THREE.Object3D(), heading: 0, has: () => true, once: () => {} };
  const bulk = { def, actor, pos: new THREE.Vector3(def.x, 0, def.z), mark: new THREE.Object3D() } as unknown as Npc;
  actor.root.position.copy(bulk.pos);
  const shells = { sing: (i: number) => { sang.push(i); }, flash: () => 1, middle: shellsOf().at.map((p) => new THREE.Vector3(p.x, 0.6, p.z)) };
  const scope = createWorldScope(scene);
  const play = createEchoPlay({ g: g as unknown as Game, ws, bulk, steps: def.steps.length, middle: 1.4, shells, tuneOn: () => false }, scope, rng(11));
  const step = (s: number) => { for (let t = 0; t < s; t += 0.05) play.update(0.05, true); };
  return { save, ws, g, play, said, sang, stars, step, bulk, scope };
}

describe('Bulk\'s call in the world (./echo-call-play.ts)', () => {
  it('a free game: a whole game won leaves no star, no skill, the shells\' secret and every flag as they were - its mark only', () => {
    const w = world();
    const before = JSON.stringify({ skills: w.save.skills, stars: w.save.stars, flags: w.ws.flags, quests: w.ws.quests });
    w.step(CALM_S + 0.2);
    expect(w.play.debug.state().phase).toBe('call');
    expect(w.said).toEqual([ECHO_ASK]);
    expect(w.play.claims()).toBe(true);
    for (let r = 0; r < ROUNDS.length; r++) {
      w.step(CALL_PAUSE_S + 5 * NOTE_S);
      if (r === 0) { w.play.touch((w.play.debug.state().seq[0] + 1) % 3); w.step(AGAIN_S + CALL_PAUSE_S + 5 * NOTE_S); }
      for (const i of w.play.debug.state().seq) w.play.touch(i);
    }
    const st = w.play.debug.state();
    expect(st.phase).toBe('glad');
    expect(st.wrongs).toBe(1);
    expect(w.said).toEqual([ECHO_ASK, ECHO_FOUND]);
    expect(st.mark).toBe(ECHO_PLAYED);
    expect(w.ws.marks?.[ECHO_MARK]?.v).toBe(ECHO_PLAYED);
    // every note of his calls flashed its shell
    expect(st.flashes.length).toBeGreaterThanOrEqual(2 + 2 + 3 + 4);
    expect(st.flashes.every((f) => f.flash === 1 && ['pink', 'blue', 'violet'][f.shell] === f.colour)).toBe(true);
    expect(w.stars).toEqual([]);
    expect(JSON.stringify({ skills: w.save.skills, stars: w.save.stars, flags: w.ws.flags, quests: w.ws.quests })).toBe(before);
    w.scope.dispose();
  });

  it('starts only with his chain done and the shells\' secret found, she at the shells, after a calm moment', () => {
    for (const change of [(w: ReturnType<typeof world>) => { w.ws.quests.bulk = 1; }, (w: ReturnType<typeof world>) => { delete w.ws.flags[SHELLS_FLAG]; },
      (w: ReturnType<typeof world>) => { w.g.hero.root.position.x += OFFER_R + 1; }, (w: ReturnType<typeof world>) => { w.g.busy = true; }]) {
      const w = world();
      change(w);
      w.step(CALM_S * 3);
      expect(w.play.debug.state().phase).toBe('home');
      w.scope.dispose();
    }
    const w = world();
    w.step(CALM_S - 0.2);
    expect(w.play.debug.state().phase).toBe('home');
    w.step(0.4);
    expect(w.play.debug.state().phase).toBe('call');
    w.scope.dispose();
  });

  it('away from home his talk is off; out, a tap on him says his line again and opens nothing; at his home a moment - home', () => {
    const w = world();
    w.step(CALM_S + 0.2);
    expect(w.play.home()).toBe(false);
    // hidden: a tap on him is no tap (he is behind the great shell)
    expect(w.play.tap(() => 0)).toBe(false);
    for (let r = 0; r < ROUNDS.length; r++) { w.step(CALL_PAUSE_S + 5 * NOTE_S); for (const i of w.play.debug.state().seq) w.play.touch(i); }
    expect(w.play.tap(() => 0)).toBe(true);
    expect(w.said.filter((k) => k === ECHO_FOUND)).toHaveLength(2);
    expect(w.play.tap(() => 500)).toBe(false);
    w.g.hero.root.position.set(w.bulk.pos.x + 1, 0, w.bulk.pos.z);
    w.step(1.2);
    expect(w.play.home()).toBe(true);
    expect(w.play.debug.state().end).toBe('recalled');
    expect(near(w.play.debug.state().bulk, w.bulk.pos)).toBeLessThan(1e-9);
    w.scope.dispose();
  });

  it('a game over, the next comes silently once she has swum away from the shells and back', () => {
    const w = world();
    w.step(CALM_S + 0.2);
    w.play.recall();
    w.step(CALM_S * 2);
    expect(w.play.debug.state().phase).toBe('home');
    const front = shellsOf().front;
    w.g.hero.root.position.set(front.x + AWAY_R + 5, 0, front.z);
    w.step(0.2);
    w.g.hero.root.position.set(front.x, 0, front.z);
    w.step(CALM_S + 0.2);
    expect(w.play.debug.state().phase).toBe('call');
    expect(w.said).toEqual([ECHO_ASK]);
    w.scope.dispose();
  });
});
