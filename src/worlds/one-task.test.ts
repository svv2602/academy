// @vitest-environment happy-dom
/**
 * The chains of every world after item 1 «житель — одна задача» (the customer's plan of 2026-12-11), against the table
 * of each world's chains before it (OLD_STEPS, src/game/chains.ts): the new chain is the old one with its questions of
 * the panel made one story (TALE_STEP, where the first of them stood) and every deed of the world kept in its order;
 * the questions are its games again (CharacterDef.plays); its words before each step are the old ones, the story's its
 * own `<id>_tale`. A save of any count of old steps moves to a count of the new chain, finished stays finished.
 *
 * Since A3c (the customer's word of 2026-12-15, fewer tasks) a resident with a deed of its own in the world has no story:
 * the chain of item 1 is what `CharacterDef.was` keeps, the chain in play is it without the story. Only a resident without
 * a deed keeps it (and, in the reserve, the one the lead chose) - but the first world's queen, whose story gave its place to
 * a deed (the customer's word of 2026-12-22): as many steps as before, the story's stars the deed's. The second move of a save (`moveDropped`) is tried here for
 * every resident at every count of steps of the chain of item 1 and of the first one.
 */
import { describe, expect, it, vi } from 'vitest';
import { isSkillStep } from '../game/tasks/index';
import { SKILL } from '../game/taskviews/panel';
import { CHAINS_FLAG, DROPPED_FLAG, moveAll, newChain, partOwed, stepsDone, type OldChain } from '../game/chains';
import { TALE_STEP, hasDeed, stepPays, taleQuestions, talePaidFlag } from '../game/own-tale';
import type { CharacterDef } from '../game/world';
import { FRIENDS as FAIRY } from './fairy/characters';
import { OLD_STEPS as FAIRY_OLD } from './fairy/quests';
import { FRIENDS as FOREST, OLD_STEPS as FOREST_OLD } from './forest/index';
import { FRIENDS as SEA, OLD_STEPS as SEA_OLD } from './sea/index';
import { FRIENDS as SWEET, OLD_STEPS as SWEET_OLD } from './sweet/index';
import { FRIENDS as SKY, OLD_STEPS as SKY_OLD } from './sky/index';

// a world's module draws the glow of the sparks on a canvas as it loads (src/game/fx.ts): not needed for its chains
vi.mock('../game/fx', () => ({ glowTex: null, Sparks: class {} }));

/** A story whose place a deed took: the chain had no deed beside it. */
const swapped = (f: Pick<CharacterDef, 'was'>) => !!f.was && !hasDeed({ steps: f.was });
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
      expect(f.was ?? f.steps, f.id).toEqual(newChain(o.steps, o.asked).map((n) => n.step));
      expect(f.plays, f.id).toEqual(o.asked.map((i) => o.steps[i]));
      expect((f.was ?? f.steps).filter((s) => s === TALE_STEP), f.id).toHaveLength(1);
    }
  });

  it('its words before each step: none before the story (the greeting has invited), the others as before', () => {
    for (const f of friends) {
      expect(f.asks?.length, f.id).toBe(f.steps.length);
      f.steps.forEach((s, k) => { if (s === TALE_STEP) expect(f.asks?.[k] ?? null, f.id).toBeNull(); });
    }
  });

  it('A3c: a resident with a deed has no story; one without keeps it (the reserve: the one chosen); the stars of the story are the deed\'s', () => {
    for (const f of friends) {
      const full = f.was ?? f.steps;
      if (f.was) {
        expect(f.was.includes(TALE_STEP), f.id).toBe(true);
        expect(f.steps, f.id).not.toContain(TALE_STEP);
        if (swapped(f)) {
          expect(f.steps, f.id).toHaveLength(f.was.length);
          expect(hasDeed(f), f.id).toBe(true);
          expect(f.taleStars, f.id).toBe(3 * taleQuestions(f) - 3);      // the deed's own three are the rest
        } else {
          expect(hasDeed({ steps: f.was }), f.id).toBe(true);
          expect(f.steps, f.id).toEqual(f.was.filter((s) => s !== TALE_STEP));
          expect(f.taleStars, f.id).toBe(3 * taleQuestions(f));
        }
      } else {
        expect(f.steps.includes(TALE_STEP) && f.taleStars === undefined, f.id).toBe(true);
      }
      // the chain pays what it paid: three a step, three for each question the story stood for
      const paid = f.steps.reduce((n, _s, k) => n + 3 * stepPays(f, k), 0);
      const was = full.reduce((n, s) => n + (s === TALE_STEP ? 3 * taleQuestions(f) : 3), 0);
      expect(f.was ? paid : was, f.id).toBe(was);
      // its words before each step: one for each step left
      if (f.asks) expect(f.asks.length, f.id).toBe(f.steps.length);
    }
  });

  it('of the residents only the queen of the first world has a deed in the place of her story', () => {
    expect(friends.filter(swapped).map((f) => f.id)).toEqual(_w === 'fairy' ? ['queen'] : []);
  });

  it('A3c: a save of every count of the steps of the chain of item 1 - and of the first chain - comes out right: nothing lost, no part twice', () => {
    for (const f of friends) {
      const o = old[f.id], was = f.was ?? f.steps;
      // the save of the chain before A3c: `chains1` already set (the first move done)
      for (let done = 0; done <= was.length; done++) {
        const ws = { quests: done ? { [f.id]: done } : {}, flags: { [CHAINS_FLAG]: true } as Record<string, unknown> };
        expect(moveAll(ws, friends, old), `${f.id} ${done}`).toBe(true);
        const now = ws.quests[f.id] ?? 0, owed = ws.flags[partOwed(f.id)] === true;
        expect(ws.flags[DROPPED_FLAG], f.id).toBe(true);
        expect(now, `${f.id} ${done}`).toBeLessThanOrEqual(f.steps.length);
        if (!f.was) { expect(now, `${f.id} ${done}`).toBe(done); expect(owed).toBe(false); continue; }
        const at = was.indexOf(TALE_STEP);
        // every step of the new chain that was done stays done, the story's place only drops out
        expect(now, `${f.id} ${done}`).toBe(done === 0 ? 0 : done >= was.length ? f.steps.length : done > at ? done - 1 : done);
        // finished stays finished; one the move finishes owes its part (once), one finished before owes none
        if (done >= was.length) { expect(now).toBe(f.steps.length); expect(owed, `${f.id} ${done}`).toBe(false); }
        else if (now >= f.steps.length) expect(owed, `${f.id} ${done}`).toBe(true);
        else expect(owed, `${f.id} ${done}`).toBe(false);
        // the story done and paid before it left: the first deed to come does not pay it again (stepPays, talePaidFlag)
        expect(ws.flags[talePaidFlag(f.id)] === true, `${f.id} ${done}`).toBe(done > at && now < f.steps.length);
        // the move is once: a second entry changes nothing
        const copy = JSON.stringify(ws);
        expect(moveAll(ws, friends, old), `${f.id} ${done}`).toBe(false);
        expect(JSON.stringify(ws)).toBe(copy);
      }
      // the save of the first chain (before «житель — одна задача»): both moves at once, to the same place as the two apart
      for (let done = 0; done <= o.steps.length; done++) {
        const both = { quests: done ? { [f.id]: done } : {}, flags: {} as Record<string, unknown> };
        moveAll(both, friends, old);
        const mid = stepsDone(o.steps, o.asked, done);
        const apart = { quests: mid ? { [f.id]: mid } : {}, flags: { [CHAINS_FLAG]: true } as Record<string, unknown> };
        moveAll(apart, friends, old);
        expect(both.quests[f.id] ?? 0, `${f.id} first-chain ${done}`).toBe(apart.quests[f.id] ?? 0);
        if (done >= o.steps.length) expect(both.quests[f.id], `${f.id} finished stays finished`).toBe(f.steps.length);
      }
    }
  });

  it('a save of any count of old steps moves into the new chain: in order, finished stays finished', () => {
    for (const f of friends) {
      const o = old[f.id];
      let before = 0;
      for (let done = 0; done <= o.steps.length; done++) {
        const now = stepsDone(o.steps, o.asked, done);
        expect(now, `${f.id} ${done}`).toBeGreaterThanOrEqual(before);
        expect(now, `${f.id} ${done}`).toBeLessThanOrEqual((f.was ?? f.steps).length);
        before = now;
      }
      expect(stepsDone(o.steps, o.asked, 0), f.id).toBe(0);
      expect(stepsDone(o.steps, o.asked, o.steps.length), f.id).toBe((f.was ?? f.steps).length);
    }
  });
});
