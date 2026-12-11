// @vitest-environment happy-dom
/**
 * Burmylo's tracks as a step (./tracks.ts): the finds taken in their order record nothing (LEARN-02); the cards
 * «Чий це слід?» open at the last find and go to «Класифікація»; from the second level of the measures the ruler's
 * question follows on the panel and goes to the measures - a step in centimetres, by the paw - and only then is the step
 * done; below it the step is done with the cards. A ruler's question closed waits and is asked again.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { defaultSave, worldState } from '../../core/save';
import { createRng } from '../../core/rng';
import { createWorldScope } from '../../game/scope';
import type { TaskResult } from '../../game/taskviews/panel';
import type { WorldTaskShow } from '../../game/worldtasks/core';

let answer: TaskResult = { solved: true, wrong: 0 };
const asked: { type: string; thing: string; unit: string }[] = [];
vi.mock('../../game/taskviews/panel', () => ({
  showTask: async (spec: { type: string; body: { thing: string; unit: string } }) => { asked.push({ type: spec.type, thing: spec.body.thing, unit: spec.body.unit }); return answer; },
  answerOf: () => ({}),
}));
vi.mock('../../core/audio', async (orig) => ({ ...(await orig<object>()), sfx: vi.fn() }));

const { addStrings } = await import('../../ui/strings');
addStrings((await import('./strings')).strings, false);
const { createTracksStep, FIND_R } = await import('./tracks');
const { HOMES } = await import('./layout');

function host(classify: number, measure: number) {
  const save = defaultSave();
  // a late skill is not in a new save until its first task (src/game/skills.ts statOf)
  save.skills.classify = { level: classify, streak: 0, tasks: 0, first: 0, errors: 0 };
  save.skills.measure = { level: measure, streak: 0, tasks: 0, first: 0, errors: 0 };
  const g = {
    scene: new THREE.Scene(), save, ws: worldState(save, 'reserve'), groundY: () => 0, rng: createRng('tracks'), touch: true, busy: false,
    ground: { resolve: () => {} }, hero: { root: new THREE.Object3D() }, sparks: { burst: vi.fn() },
    speech: { caption: vi.fn(), line: vi.fn(() => Promise.resolve()), shown: null },
    task: (open: () => Promise<TaskResult>) => open(), hooksFor: () => ({ prompt: () => {}, good: () => {}, wrong: () => Promise.resolve(), hint: () => Promise.resolve(), number: () => {} }), persist: vi.fn(),
  };
  g.hero.root.position.set(999, 0, 999);
  // the shared player: the cards solved at once, as the walkthrough's door does
  const opened: WorldTaskShow[] = [];
  const player = { play: async (show: WorldTaskShow) => { opened.push(show); show.solve(); return show.done; } };
  return { g, player, opened };
}
const BURMYLO = { def: { id: 'burmylo', emoji: '🦡' }, pos: new THREE.Vector3(HOMES.burmylo.x, 0, HOMES.burmylo.z) };

/** She walks into each find in turn; the cards open at the last one. */
function walk(g: ReturnType<typeof host>['g'], s: ReturnType<typeof createTracksStep>) {
  for (const [i, f] of s.state.finds.entries()) { g.hero.root.position.set(f.at.x + FIND_R * 0.5, 0, f.at.z); s.update(0.016, i, true); }
  s.update(0.016, 9, true);
}

describe('Burmylo\'s tracks as a step', () => {
  it('measures at 2: the finds record nothing, the cards go to classification, the ruler to the measures, then done', async () => {
    answer = { solved: true, wrong: 0 }; asked.length = 0;
    const { g, player, opened } = host(3, 2), s = createTracksStep(g as never, player as never, createWorldScope(new THREE.Scene())), done = vi.fn();
    const classify0 = g.save.skills.classify!.tasks, measure0 = g.save.skills.measure!.tasks;
    s.start!(BURMYLO as never, done);
    expect(s.state.finds).toHaveLength(4);
    for (const [i, f] of s.state.finds.entries()) {
      g.hero.root.position.set(f.at.x, 0, f.at.z); s.update(0.016, i, true);
      if (i < s.state.finds.length - 1) { expect(g.save.skills.classify!.tasks).toBe(classify0); expect(opened).toHaveLength(0); }
    }
    s.update(0.016, 9, true);
    expect(opened.map((o) => o.kind)).toEqual(['whose']);
    await vi.waitFor(() => expect(done).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(g.save.skills.classify!.tasks).toBe(classify0 + 1);
    expect(asked).toEqual([{ type: 'measure', thing: '🐾', unit: 'cm' }]);
    expect(g.save.skills.measure!.tasks).toBe(measure0 + 1);
    expect(s.active!()).toBe(false);
  });

  it('measures at 1: done with the cards, no ruler, the measures untouched', async () => {
    answer = { solved: true, wrong: 0 }; asked.length = 0;
    const { g, player } = host(1, 1), s = createTracksStep(g as never, player as never, createWorldScope(new THREE.Scene())), done = vi.fn();
    const measure0 = g.save.skills.measure!.tasks;
    s.start!(BURMYLO as never, done);
    walk(g, s);
    await vi.waitFor(() => expect(done).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(asked).toEqual([]);
    expect(g.save.skills.measure!.tasks).toBe(measure0);
  });

  it('the ruler closed waits: not done, nothing in the measures; asked again, answered, done', async () => {
    answer = { solved: false, wrong: 0 }; asked.length = 0;
    const { g, player } = host(2, 3), s = createTracksStep(g as never, player as never, createWorldScope(new THREE.Scene())), done = vi.fn();
    const measure0 = g.save.skills.measure!.tasks;
    s.start!(BURMYLO as never, done);
    walk(g, s);
    await vi.waitFor(() => expect(asked).toHaveLength(1), { timeout: 3000 });
    expect(done).not.toHaveBeenCalled();
    expect(g.save.skills.measure!.tasks).toBe(measure0);
    expect(s.goal()).toBeNull();
    answer = { solved: true, wrong: 1 };
    await s.reask!(BURMYLO as never);
    expect(done).toHaveBeenCalledTimes(1);
    expect(g.save.skills.measure!.tasks).toBe(measure0 + 1);
  });
});
