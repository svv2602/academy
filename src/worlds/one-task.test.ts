// @vitest-environment happy-dom
/**
 * The chains of every world after item 1 «житель — одна задача» (the customer's plan of 2026-12-11), against the table
 * of each world's chains before it (OLD_STEPS, src/game/chains.ts): the new chain is the old one with its questions of
 * the panel made one story (TALE_STEP, where the first of them stood) and every deed of the world kept in its order;
 * the questions are its games again (CharacterDef.plays); its words before each step are the old ones, the story's its
 * own `<id>_tale`. A save of any count of old steps moves to a count of the new chain, finished stays finished.
 */
import { describe, expect, it, vi } from 'vitest';
import { isSkillStep } from '../game/tasks/index';
import { SKILL } from '../game/taskviews/panel';
import { newChain, stepsDone, type OldChain } from '../game/chains';
import { TALE_STEP } from '../game/own-tale';
import type { CharacterDef } from '../game/world';
import { FRIENDS as FAIRY } from './fairy/characters';
import { OLD_STEPS as FAIRY_OLD } from './fairy/quests';
import { FRIENDS as FOREST, OLD_STEPS as FOREST_OLD } from './forest/index';
import { FRIENDS as SEA, OLD_STEPS as SEA_OLD } from './sea/index';
import { FRIENDS as SWEET, OLD_STEPS as SWEET_OLD } from './sweet/index';
import { FRIENDS as SKY, OLD_STEPS as SKY_OLD } from './sky/index';

// a world's module draws the glow of the sparks on a canvas as it loads (src/game/fx.ts): not needed for its chains
vi.mock('../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const isPanel = (s: string) => s in SKILL || isSkillStep(s);
const WORLDS: [string, readonly CharacterDef[], Readonly<Record<string, OldChain>>][] = [
  ['fairy', FAIRY as unknown as readonly CharacterDef[], FAIRY_OLD], ['forest', FOREST, FOREST_OLD], ['sea', SEA, SEA_OLD],
  ['sweet', SWEET, SWEET_OLD], ['sky', SKY, SKY_OLD],
];

describe.each(WORLDS)('the chains of %s (item 1 of 2026-12-11)', (_w, friends, old) => {
  it('every resident has its old chain, and no other', () => {
    expect(Object.keys(old).sort()).toEqual(friends.map((f) => f.id).sort());
  });

  it('the new chain is the old one with its questions one story; the questions are its games again', () => {
    for (const f of friends) {
      const o = old[f.id];
      // the questions are the panel's (the first world's sorting, order and comparing in the world are questions too)
      expect(o.asked.length, f.id).toBeGreaterThan(0);
      for (const i of o.asked) expect(isPanel(String(o.steps[i])), `${f.id} ${String(o.steps[i])}`).toBe(true);
      o.steps.forEach((s, i) => { if (!o.asked.includes(i)) expect(isPanel(String(s)), `${f.id} keeps ${String(s)}`).toBe(false); });
      expect(f.steps, f.id).toEqual(newChain(o.steps, o.asked).map((n) => n.step));
      expect(f.plays, f.id).toEqual(o.asked.map((i) => o.steps[i]));
      expect(f.steps.filter((s) => s === TALE_STEP), f.id).toHaveLength(1);
    }
  });

  it('its words before each step: the story\'s its own, the others as before', () => {
    for (const f of friends) {
      expect(f.asks?.length, f.id).toBe(f.steps.length);
      f.steps.forEach((s, k) => { if (s === TALE_STEP) expect(f.asks?.[k], f.id).toBe(`${f.id}_tale`); });
    }
  });

  it('a save of any count of old steps moves into the new chain: in order, finished stays finished', () => {
    for (const f of friends) {
      const o = old[f.id];
      let before = 0;
      for (let done = 0; done <= o.steps.length; done++) {
        const now = stepsDone(o.steps, o.asked, done);
        expect(now, `${f.id} ${done}`).toBeGreaterThanOrEqual(before);
        expect(now, `${f.id} ${done}`).toBeLessThanOrEqual(f.steps.length);
        before = now;
      }
      expect(stepsDone(o.steps, o.asked, 0), f.id).toBe(0);
      expect(stepsDone(o.steps, o.asked, o.steps.length), f.id).toBe(f.steps.length);
    }
  });
});
