// @vitest-environment happy-dom
/**
 * Tyanuchka's free scales (./scales-free.ts, PLAY-47): on once his chain is done; the day's bag and its packets, a tap
 * puts a packet on the pan or takes it back; the first way found asks for another one, the second is praised; the way
 * balanced last is the world's mark, and the scales stand so - after the world is built anew and after his task of the
 * scales played again. His chain is the one it was (B7).
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defaultWorld } from '../../core/save';
import type { Spoken } from '../../core/audio';
import type { Game } from '../../game/context';
import { markOf } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import { createWorldScope } from '../../game/scope';
import type { TaskResult } from '../../game/taskviews/panel';
import type { Npc } from '../../game/world';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { freeMark, freeSetOf, freeWay, freeWays } from '../../game/worldtasks/scales';
import type { WorldTaskPlayer } from '../../game/worldtasks/play';
import { addStrings } from '../../ui/strings';
import { ZONES } from './layout';
import { SCALES_STEP, createScales } from './scales';
import { FREE_AT, SCALES_MARK, createFreeScales, freeDue, freeScalesEpisode } from './scales-free';
import { strings } from './strings';

addStrings(strings, false);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

const STEPS = 3;

function world(chainDone = true) {
  const quick = () => Promise.resolve() as Spoken;
  const ws = defaultWorld();
  if (chainDone) ws.quests.tyanuchka = STEPS;
  const lines: string[] = [];
  const g = {
    scene: new THREE.Scene(), groundY: () => 0, ground: { block: () => {} }, hero: { root: new THREE.Object3D() }, ws, touch: true,
    rng: () => 0.5, persist: () => {}, sparks: { burst: () => {} }, task: (open: () => Promise<TaskResult>) => open(),
    speech: { caption: () => {}, line: (key: string) => { lines.push(key); return quick(); } },
    hooksFor: () => ({ prompt: () => {}, number: () => {}, good: () => {}, wrong: quick, hint: quick }),
  } as unknown as Game;
  let open: WorldTaskShow | null = null;
  const player = {
    play: (show: WorldTaskShow) => { open = show; return show.done.finally(() => { open = null; }); },
    get open() { return open; }, tap: () => false, update: () => {},
  } as WorldTaskPlayer;
  const scope = createWorldScope(new THREE.Scene());
  const scales = createScales(g, player, scope, () => free.rest());
  const free = createFreeScales({ g, ws, steps: STEPS, player, scales }, scope);
  free.rest();
  /** Frames of game time: the packets fly, the beam swings. */
  const run = (s = 2) => { for (let t = 0; t <= s; t += 1 / 30) scales.update(1 / 30, (time += 1 / 30)); };
  let time = 0;
  return { g, ws, lines, player, scales, free, run, open: () => player.open };
}

describe('Tyanuchka\'s free scales', () => {
  it('are on only once his whole chain is done', () => {
    const ws = defaultWorld();
    for (const n of [0, 1, 2]) { ws.quests.tyanuchka = n; expect(freeDue(ws, STEPS)).toBe(false); }
    ws.quests.tyanuchka = STEPS;
    expect(freeDue(ws, STEPS)).toBe(true);
    const t = world(false);
    expect(t.free.spot.on()).toBe(false);
    expect(t.scales.drawing.free).toBeNull();
  });

  it('stand with the day\'s bag and an empty pan till she plays them, the bag\'s pan down', () => {
    const t = world();
    t.run();
    expect(t.scales.drawing.free).toBe(freeSetOf(dayKey(new Date())));
    expect(t.scales.drawing.angle).toBeGreaterThan(0.1);
    expect(t.free.spot.on()).toBe(true);
  });

  it('a tap puts a packet on the pan and takes it back; the first way asks for another, the second is praised, the mark the last way', async () => {
    const t = world();
    t.free.spot.run();
    await vi.advanceTimersByTimeAsync(10);
    const show = t.open()!;
    expect(show.kind).toBe('scales-free');
    expect(t.free.spot.on()).toBe(false);
    const set = t.free.debug.set, [w1, w2] = freeWays(set);
    // a tap on the screen nearest a packet: it goes on the pan, a second tap on it takes it back
    const tapOn = (i: number) => show.tap((p) => (p.distanceTo(t.scales.drawing.choice(i).pos) < 1e-6 ? 0 : 1000));
    tapOn(w1.on[0]); t.run(1);
    expect(t.free.debug.state().on).toEqual([w1.on[0]]);
    expect(t.scales.drawing.angle).not.toBe(0);
    tapOn(w1.on[0]); t.run(1);
    expect(t.free.debug.state().on).toEqual([]);
    // the first way: level, the mark, «another way?»
    for (const i of w1.on) tapOn(i);
    t.run(2); await vi.advanceTimersByTimeAsync(700);
    expect(Math.abs(t.scales.drawing.angle)).toBeLessThan(1e-3);
    expect(markOf(t.ws, SCALES_MARK)?.v).toBe(freeMark(set, w1.way));
    expect(t.lines).toEqual(['tyanuchka_scales_more']);
    // the second: his word of a balance; the first again - nothing more said
    show.solve(); t.run(2); await vi.advanceTimersByTimeAsync(700);
    expect(freeWay(set, t.free.debug.state().on)).toBe(w2.way);
    expect(markOf(t.ws, SCALES_MARK)?.v).toBe(freeMark(set, w2.way));
    expect(t.lines).toEqual(['tyanuchka_scales_more', 'tyanuchka_scales_finish']);
    show.solve(); t.run(2); await vi.advanceTimersByTimeAsync(700);
    expect(t.lines).toHaveLength(2);
    // nothing is wrong here: no skill, no wrong move, ✕ closes them
    expect(show.wrong()).toBe(false);
    expect(show.mistakes).toBe(0);
    show.close();
    await vi.runAllTimersAsync();
    expect(t.open()).toBeNull();
    expect(t.ws.quests.tyanuchka).toBe(STEPS);
  });

  it('stand as she left them: in a world built anew, and after his task of the scales played again', async () => {
    const t = world();
    const set = t.free.debug.set, w = freeWays(set)[1];
    t.free.spot.run();
    await vi.advanceTimersByTimeAsync(10);
    for (const i of w.on) t.open()!.tap((p) => (p.distanceTo(t.scales.drawing.choice(i).pos) < 1e-6 ? 0 : 1000));
    t.run(2); await vi.advanceTimersByTimeAsync(700);
    t.open()!.close();
    await vi.runAllTimersAsync();
    t.run(2);
    expect(freeWay(set, t.free.debug.state().on)).toBe(w.way);
    expect(Math.abs(t.scales.drawing.angle)).toBeLessThan(1e-3);

    // built anew with the mark: level, her way on the pan
    const again = world();
    again.ws.marks = t.ws.marks;
    again.free.rest(); again.run(3);
    expect(again.scales.drawing.free?.bag).toBe(set.bag);
    expect(Math.abs(again.scales.drawing.angle)).toBeLessThan(1e-3);

    // his task again: its own candies and weights while it is open, the button off; then her way stands again
    const npc = { def: { emoji: '🍬' } } as unknown as Npc;
    const task = again.scales.run!(npc, 2);
    await vi.advanceTimersByTimeAsync(10);
    expect(again.scales.drawing.free).toBeNull();
    expect(again.scales.spec?.body.mode).toBe('weight');
    expect(again.free.spot.on()).toBe(false);
    again.open()!.close();
    await task;
    again.run(3);
    expect(again.scales.drawing.free?.bag).toBe(set.bag);
    expect(Math.abs(again.scales.drawing.angle)).toBeLessThan(1e-3);
  });

  it('its button stands out of the reach of Tyanuchka\'s talk (3 m round him) and off the scales\' post', () => {
    const src = readFileSync(join(__dirname, 'index.ts'), 'utf8');
    const m = /id: 'tyanuchka', emoji: '🍬', x: ZONES\.market\.x - ([\d.]+), z: ZONES\.market\.z \+ ([\d.]+)/.exec(src)!;
    const tx = ZONES.market.x - +m[1], tz = ZONES.market.z + +m[2];
    expect(Math.hypot(FREE_AT.x - tx, FREE_AT.z - tz)).toBeGreaterThan(3 + FREE_AT.r);
    // his chain is the one it was (B7)
    expect(src).toContain(`steps: ['sub', 'sort', SCALES_STEP]`);
    expect(SCALES_STEP).toBe('scales');
  });

  it('the episode for the walkthrough: two ways, each its mark, the lines that answer them', () => {
    const t = world();
    const ep = freeScalesEpisode(t.free);
    expect(ep.kind).toBe('play');
    expect(ep.ways).toHaveLength(2);
    for (const w of ep.ways) expect(w.value).toBe(freeMark(t.free.debug.set, freeWay(t.free.debug.set, w.on)!));
    expect(ep.packets()).toHaveLength(4);
  });

  it('the button is a word of both languages; his line is spoken, joyful', () => {
    for (const lang of ['uk', 'ru'] as const) {
      expect(strings.table[lang].sweet_scales_free).toBeTruthy();
      expect(strings.table[lang].tyanuchka_scales_more).toMatch(/\?$/);
    }
    expect(strings.spoken.tyanuchka_scales_more).toBe('joy');
    expect(Object.keys(strings.spoken)).not.toContain('sweet_scales_free');
  });
});
