// @vitest-environment happy-dom
/**
 * The reserve's feeding clock (./feeding.ts, WORLD-33): three steps by the row «Час» - a whole hour, half past, two hours
 * later; four little clocks, one of them the time of the feeding, the mistakes offered the ones a child makes; the right
 * clock goes onto the big face and its hands are set, a wrong one rocks and goes the way of every task; the hint shows on
 * the big face; the face stands under the cat's bubble; nothing is left once closed.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../../core/audio';
import { fovFor } from '../../core/renderer';
import { createRng } from '../../core/rng';
import { t, tf, type Key, type SpokenKey } from '../../ui/strings';
import { createWorldScope } from '../scope';
import { next } from '../tasks/time';
import type { TaskHooks } from '../taskviews/panel';
import { taskFrame } from './core';
import { FEED_LATER, FEED_STEPS, feedLevel, generateFeeding, showFeedingInWorld, type FeedTime } from './feeding';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

const SEEDS = Array.from({ length: 200 }, (_, i) => `feed-${i}`);
const same = (a: FeedTime, b: FeedTime) => a.h === b.h && a.m === b.m;

describe('the steps of the feeding clock', () => {
  it('are three, on the levels 2, 3 and 4 of «Час»', () => {
    expect(FEED_STEPS).toBe(3);
    expect([1, 2, 3].map(feedLevel)).toEqual([2, 3, 4]);
  });

  it('four different clocks, the time of the feeding once among them and the answer', () => {
    for (let step = 1; step <= FEED_STEPS; step++) {
      for (const seed of SEEDS) {
        const s = generateFeeding(step, createRng(seed)), b = s.body;
        expect(b.choices).toHaveLength(4);
        expect(b.choices.filter((c, i) => b.choices.findIndex((x) => same(x, c)) === i)).toHaveLength(4);
        expect(same(b.choices[b.answer], b.want)).toBe(true);
        expect(b.choices.filter((c) => same(c, b.want))).toHaveLength(1);
        for (const c of b.choices) { expect(c.h).toBeGreaterThanOrEqual(1); expect(c.h).toBeLessThanOrEqual(12); }
      }
    }
  });

  it('a whole hour, half past as «пів на» the next hour, two hours after the time the big clock shows', () => {
    for (const seed of SEEDS) {
      const one = generateFeeding(1, createRng(seed)).body;
      expect(one.want.m).toBe(0);
      expect(one.choices).toContainEqual({ h: 12, m: one.want.h * 5 });        // the hands taken one for the other
      const half = generateFeeding(2, createRng(seed));
      expect(half.body.want.m).toBe(30);
      expect(half.cond).toEqual({ key: 'cond_feed_half', vars: { t: t(`half_${next(half.body.want.h)}` as Key) } });
      expect(half.body.choices).toContainEqual({ h: next(half.body.want.h), m: 30 });   // «пів на» named by the hour passed
      const later = generateFeeding(3, createRng(seed)).body;
      expect(later.n).toBe(FEED_LATER);
      expect(later.want).toEqual({ h: next(later.now.h, FEED_LATER), m: 0 });
      expect(later.choices).toContainEqual(later.now);                          // the time now: the mistake offered
    }
  });

  it('the condition is written: the time of the feeding in it, no key shown as itself', () => {
    for (let step = 1; step <= FEED_STEPS; step++) {
      const s = generateFeeding(step, createRng(`w${step}`));
      const text = tf(s.cond.key, s.cond.vars ?? {});
      expect(text).not.toContain('{');
      expect(text).toContain(String(s.cond.vars!.t));
      expect(t(s.prompt)).not.toBe(s.prompt);
    }
  });
});

function listen() {
  const heard = { prompts: [] as Key[], hints: [] as (SpokenKey | null)[], wrong: 0, good: 0 };
  const quick = () => Promise.resolve() as Spoken;
  const hooks: TaskHooks = {
    prompt: (k) => { heard.prompts.push(k); }, number: () => {}, good: () => { heard.good++; },
    wrong: () => { heard.wrong++; return quick(); }, hint: (k) => { heard.hints.push(k); return quick(); },
  };
  return { hooks, heard };
}
const AT = { x: 1, z: 2, y: 0.5, facing: Math.PI };
const opts = () => ({ reach: 60, scope: createWorldScope(new THREE.Scene()) });

describe('the feeding clock in the world', () => {
  const tapOn = (w: ReturnType<typeof showFeedingInWorld>, v: number) => {
    const c = w.choices.find((x) => x.userData.v === v)!;
    return w.tap((p) => (Math.hypot(p.x - c.position.x, p.z - c.position.z) < 1e-6 ? 0 : 1000));
  };
  const play = (w: { update(t: number): void }, t0: number, s: number) => { for (let k = t0; k <= t0 + s; k += 0.05) w.update(k); };

  it('a wrong clock rocks and is counted; the right one goes onto the big face, and the big clock shows its time', async () => {
    const spec = generateFeeding(2, createRng('show')), { hooks, heard } = listen();
    const w = showFeedingInWorld(new THREE.Scene(), spec, AT, hooks, opts());
    expect(heard.prompts).toEqual(['t_feed']);
    expect(w.shows).toEqual({ h: 12, m: 0 });
    tapOn(w, (spec.body.answer + 1) % 4);
    expect(w.state()).toMatchObject({ kind: 'feeding', phase: 'mistake', wrongs: 1 });
    await vi.runAllTimersAsync();
    expect(heard.wrong).toBe(1);
    expect(heard.hints).toEqual([]);                  // rung 1 says nothing: no line of the clock is recorded
    tapOn(w, spec.body.answer);
    play(w, 0, 1);
    expect(w.placed).toBe(true);
    expect(w.shows).toEqual(spec.body.want);
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: true, wrong: 1 });
  });

  it('two hours later: the big clock shows the time now; rung 2 steps its short hand on hour by hour to the feeding', async () => {
    const spec = generateFeeding(3, createRng('later')), { hooks } = listen();
    const w = showFeedingInWorld(new THREE.Scene(), spec, AT, hooks, opts());
    expect(w.shows).toEqual(spec.body.now);
    const wrong = [0, 1, 2, 3].filter((i) => i !== spec.body.answer);
    tapOn(w, wrong[0]); await vi.runAllTimersAsync(); play(w, 0, 1);
    tapOn(w, wrong[1]); await vi.runAllTimersAsync();
    const seen: number[] = [], from = 1.05;
    for (let k = from; k <= from + FEED_LATER * 0.8 + 0.1; k += 0.1) { w.update(k); if (!seen.includes(w.shows.h)) seen.push(w.shows.h); }
    expect(seen).toEqual([spec.body.now.h, next(spec.body.now.h), spec.body.want.h]);
    w.close();
  });

  it('closed: ends unsolved and leaves nothing in the scene', async () => {
    const scene = new THREE.Scene();
    const w = showFeedingInWorld(scene, generateFeeding(1, createRng('close')), AT, listen().hooks, opts());
    expect(scene.children).toHaveLength(1);
    w.close();
    expect(scene.children).toHaveLength(0);
    await expect(w.done).resolves.toEqual({ solved: false, wrong: 0 });
  });

  // the share of the screen's height the bubble takes from the top, with a margin (./hands-frame.test.ts)
  it.each([[1280, 720, 0.16], [1280, 800, 0.16], [832, 384, 0.31]] as const)('%ix%i: the top of the big face under the bubble', (w, h, under) => {
    for (let step = 1; step <= FEED_STEPS; step++) {
      const cam = new THREE.PerspectiveCamera(fovFor(w / h), w / h, 0.3, 600);
      const show = showFeedingInWorld(new THREE.Scene(), generateFeeding(step, createRng(`frame-${step}`)), { x: 0, z: 0, y: 0, facing: 0 }, listen().hooks, opts());
      const c = taskFrame(show, cam).cam;
      cam.position.set(c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
      cam.lookAt(c.target); cam.updateMatrixWorld();
      const top = Math.min(...show.shown!().map((s) => 0.5 - s.pos.clone().setY(s.pos.y + s.r).project(cam).y * 0.5));
      expect(top, `step ${step}`).toBeGreaterThan(under);
    }
  });
});
