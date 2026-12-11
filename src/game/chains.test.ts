import { describe, expect, it } from 'vitest';
import { CHAINS_FLAG, moveChains, newChain, partOwed, stepsDone, type OldChain } from './chains';

// made-up chains of the kinds the worlds have (the shared code names no resident)
const A: OldChain = { steps: ['pattern', 'odd', 'pairs', 'part'], asked: [0, 1, 2] };          // questions, then a part
const B: OldChain = { steps: ['pattern', 'deed', 'compare', 'part'], asked: [0, 2] };          // a deed between questions
const C: OldChain = { steps: ['compare', 'missing', 'lock'], asked: [0, 1] };                  // a deed at the end
const D: OldChain = { steps: ['simon', 'compare', 'sub'], asked: [0, 1, 2] };                  // questions only
const E: OldChain = { steps: ['half', 'simon', 'sub', 'part'], asked: [1, 2] };                // a deed first

describe('the chains moved to one story (item 1 of 2026-12-11, src/game/chains.ts)', () => {
  it('the new chain: the story where the first question stood, the others gone, every other step kept in its order', () => {
    expect(newChain(A.steps, A.asked).map((x) => x.step)).toEqual(['tale', 'part']);
    expect(newChain(B.steps, B.asked).map((x) => x.step)).toEqual(['tale', 'deed', 'part']);
    expect(newChain(C.steps, C.asked).map((x) => x.step)).toEqual(['tale', 'lock']);
    expect(newChain(D.steps, D.asked).map((x) => x.step)).toEqual(['tale']);
    expect(newChain(E.steps, E.asked).map((x) => x.step)).toEqual(['half', 'tale', 'part']);
  });
  it('every count of old steps done: the new count (the plan\'s cases: 2 of 4 -> 1 of 2, 2 of 4 -> 2 of 3, 2 of 3 -> 1 of 2)', () => {
    expect([0, 1, 2, 3, 4].map((n) => stepsDone(A.steps, A.asked, n))).toEqual([0, 1, 1, 1, 2]);
    expect([0, 1, 2, 3, 4].map((n) => stepsDone(B.steps, B.asked, n))).toEqual([0, 1, 2, 2, 3]);
    expect([0, 1, 2, 3].map((n) => stepsDone(C.steps, C.asked, n))).toEqual([0, 1, 1, 2]);
    expect([0, 1, 2, 3].map((n) => stepsDone(D.steps, D.asked, n))).toEqual([0, 1, 1, 1]);
    expect([0, 1, 2, 3, 4].map((n) => stepsDone(E.steps, E.asked, n))).toEqual([0, 1, 2, 2, 3]);
    // more than the old chain had (a damaged count): finished
    expect(stepsDone(A.steps, A.asked, 9)).toBe(2);
  });
  it('the move: once (its flag), each count moved, none begun left alone; a chain the move finishes owes its part', () => {
    const residents = [{ id: 'a', steps: ['tale', 'part'] }, { id: 'd', steps: ['tale'] }, { id: 'c', steps: ['tale', 'lock'] }, { id: 'e', steps: ['half', 'tale', 'part'] }];
    const old = { a: A, d: D, c: C, e: E };
    const ws = { quests: { a: 2, d: 1, c: 3, e: 0 } as Record<string, number>, flags: {} as Record<string, unknown> };
    expect(moveChains(ws, residents, old)).toBe(true);
    expect(ws.quests).toEqual({ a: 1, d: 1, c: 2, e: 0 });
    // d: one question of three done, its story is the whole chain now - its part is owed; c was finished before - nothing owed
    expect(ws.flags).toEqual({ [CHAINS_FLAG]: true, [partOwed('d')]: true });
    const after = JSON.stringify(ws);
    expect(moveChains(ws, residents, old)).toBe(false);
    expect(JSON.stringify(ws)).toBe(after);
  });
  it('a world first entered after the change: nothing to move, the flag set - a count of the new chains is never moved again', () => {
    const ws = { quests: {} as Record<string, number>, flags: {} as Record<string, unknown> };
    expect(moveChains(ws, [{ id: 'a', steps: ['tale', 'part'] }], { a: A })).toBe(true);
    expect(ws).toEqual({ quests: {}, flags: { [CHAINS_FLAG]: true } });
    ws.quests.a = 1;
    expect(moveChains(ws, [{ id: 'a', steps: ['tale', 'part'] }], { a: A })).toBe(false);
    expect(ws.quests.a).toBe(1);
  });
});
