// The two goals after the final while the next arch dozes (./explore-goals.ts): a kind each, a point first.
import { describe, expect, it } from 'vitest';
import { goalsOf, twoGoals, type GoalPlaces } from './explore-goals';

const p = (x: number, z: number) => ({ x, z });
const hero = p(0, 0);
const none: GoalPlaces<{ x: number; z: number }> = { secrets: [], finds: [], setKinds: ['cone'], mysteries: [], starStep: false };

describe('the goals the cat offers', () => {
  it('one of each kind, the nearest; a secret and a piece of the picture before a find and a star', () => {
    const at = { ...none, secrets: [p(30, 0), p(10, 0)], finds: [{ kind: 'piece', pos: p(5, 0) }, { kind: 'cone', pos: p(3, 0) }, { kind: 'cone', pos: p(2, 0) }], mysteries: [p(1, 0)] };
    expect(goalsOf(hero, at).map((g) => [g.kind, g.pos.x, g.point])).toEqual([['secret', 10, true], ['piece', 5, false], ['find', 2, false], ['star', 1, false]]);
    expect(twoGoals(hero, at).map((g) => g.kind)).toEqual(['secret', 'piece']);
  });

  it('a goal that brings a point comes first: the last find of a set, the star that makes a step', () => {
    const last = { ...none, finds: [{ kind: 'piece', pos: p(1, 0) }, { kind: 'cone', pos: p(40, 0) }, { kind: 'shell', pos: p(2, 0) }] };
    // the one cone left completes its set; a shell is not a set of this world
    expect(twoGoals(hero, last).map((g) => [g.kind, g.pos.x, g.point])).toEqual([['find', 40, true], ['piece', 1, false]]);
    const step = { ...none, finds: [{ kind: 'piece', pos: p(1, 0) }], mysteries: [p(9, 0)], starStep: true };
    expect(twoGoals(hero, step).map((g) => [g.kind, g.point])).toEqual([['star', true], ['piece', false]]);
  });

  it('one goal when only one kind is left, none when nothing is', () => {
    expect(twoGoals(hero, { ...none, mysteries: [p(3, 0), p(1, 0)] }).map((g) => [g.kind, g.pos.x])).toEqual([['star', 1]]);
    expect(twoGoals(hero, none)).toEqual([]);
  });
});
