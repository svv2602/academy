// @vitest-environment happy-dom
/**
 * «Житель — одна задача» (src/game/CLAUDE.md, the customer's plan of 2026-12-11, item 1) for «Заповідник»: a world made
 * after the rule has no chains of before it (no OLD_STEPS: src/worlds/one-task.test.ts reads the five older worlds'), so
 * it is held to the rule itself (the lead's decision of 2026-12-11): each resident's chain opens with its own story, has
 * it once, then its deed in the world and, for two of them, the feather in the world; its games again (`plays`) are
 * panel games; its line before the story, once it has lines, is `<id>_tale`.
 */
import { describe, expect, it, vi } from 'vitest';
import { TALE_STEP } from '../../game/own-tale';
import { isSkillStep } from '../../game/tasks/index';
import { SKILL } from '../../game/taskviews/panel';
import { FEATHERS, FRIENDS, LATER_IN_WORLD } from '.';

// the world's module draws the glow of the sparks on a canvas as it loads (src/game/fx.ts): not needed for its chains
vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

/** A game of the panel: a task of the panel's list, or a step of a skill (as src/worlds/one-task.test.ts reads it). */
const isPanel = (s: string) => s in SKILL || isSkillStep(s);
const IDS = ['burmylo', 'leleka', 'shustriachka', 'povilna', 'kovzanchyk'];
/** A3c (2026-12-15, fewer tasks): only one of the five keeps its story - the badger keeper's, the first the child meets; the others tell their trouble by the deed. */
const TELLS = ['burmylo'];

describe('«Заповідник»: one task a resident (its own story, then its deed)', () => {
  it('the five residents of docs/worlds/world-6.md, in its order', () => {
    expect(FRIENDS.map((c) => c.id)).toEqual(IDS);
  });

  it.each(IDS)('%s: its story once, first, only if it is the one that tells; then one deed in the world (and a feather in the world, if it lies there)', (id) => {
    const c = FRIENDS.find((x) => x.id === id)!, tells = TELLS.includes(id);
    expect(c.steps.filter((s) => s === TALE_STEP)).toHaveLength(tells ? 1 : 0);
    if (tells) expect(c.steps[0]).toBe(TALE_STEP);
    const deed = LATER_IN_WORLD.filter((l) => l.owner === id);
    expect(deed, 'one deed in the world').toHaveLength(1);
    expect(c.steps[deed[0].step]).toBe(deed[0].now);
    const feather = FEATHERS.some((f) => f.owner === id);
    const lead = tells ? [TALE_STEP] : [];
    expect(c.steps).toEqual(feather ? [...lead, deed[0].now, 'part'] : [...lead, deed[0].now]);
  });

  it.each(IDS)('%s: its games again are panel games, at least one, none of them a story, a deed or a feather', (id) => {
    const c = FRIENDS.find((x) => x.id === id)!;
    expect(c.plays?.length ?? 0).toBeGreaterThan(0);
    for (const p of c.plays!) { expect([TALE_STEP, 'part']).not.toContain(p); expect(isPanel(p), p).toBe(true); }
  });

  it.each(IDS)('%s: its line before the story, when it has lines, is <id>_tale', (id) => {
    const c = FRIENDS.find((x) => x.id === id)!;
    if (!c.asks) return;
    expect(c.asks).toHaveLength(c.steps.length);
    if (c.steps.includes(TALE_STEP)) expect(c.asks[c.steps.indexOf(TALE_STEP)]).toBe(`${id}_tale`);
  });
});
