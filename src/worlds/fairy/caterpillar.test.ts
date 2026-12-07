/** The unicorn and the fifth butterfly (./caterpillar.ts): the places off the things of the valley, the days, the mark. */
import { describe, expect, it } from 'vitest';
import { BED_R } from './bed';
import {
  BRANCHES, BRANCH_AT, BRANCH_R, CARRY_MAX, TALK_R, FIFTH, FLOWERS, FLOWER_R, STAGES, dayBefore, dayStep, readState, valueOf, type State,
} from './caterpillar';
import { SMALL_R } from './caterpillar-play';
import { SEEDBED, SEEDBED_REACH } from './early-bed';
import { CRYSTAL, EASEL, MYSTERY_SPOTS, PATCH, POND, UNICORN } from './layout';
import { QUESTS, SHRINE } from './quests';
import { height, pathDist } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the unicorn and the fifth butterfly', () => {
  it('puts five flowers by the unicorn, off him, his crystal, the patch, the pond and the path', () => {
    expect(FLOWERS).toHaveLength(5);
    expect(FIFTH).toBe(FLOWERS[4]);
    for (const f of FLOWERS) {
      expect(d(f, UNICORN)).toBeGreaterThan(2.2); expect(d(f, UNICORN)).toBeLessThan(4.5);
      expect(d(f, CRYSTAL)).toBeGreaterThan(2); expect(d(f, PATCH)).toBeGreaterThan(3);
      expect(d(f, POND)).toBeGreaterThan(POND.r + 1);
      expect(pathDist(f.x, f.z)).toBeGreaterThan(1);
    }
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) expect(d(FLOWERS[i], FLOWERS[j])).toBeGreaterThan(0.6);
  });

  it('puts the two branches by the pond and by the gazebo, on dry ground, off the bed, the easel, the stars and the path', () => {
    const { pond, gazebo } = BRANCH_AT;
    expect(d(pond, POND)).toBeGreaterThan(POND.r + 0.8); expect(d(pond, POND)).toBeLessThan(POND.r + 3);
    expect(d(gazebo, SHRINE)).toBeGreaterThan(BED_R[1] + 0.8); expect(d(gazebo, SHRINE)).toBeLessThan(6);
    expect(gazebo.x).toBeGreaterThan(SHRINE.x);   // its east side: she comes in from the west
    for (const b of [pond, gazebo]) {
      expect(height(b.x, b.z)).toBeGreaterThan(-0.2);
      expect(d(b, EASEL)).toBeGreaterThan(3);
      for (const m of MYSTERY_SPOTS) expect(d(b, m)).toBeGreaterThan(2.5);
      expect(pathDist(b.x, b.z)).toBeGreaterThan(1);
      expect(d(b, UNICORN)).toBeLessThan(CARRY_MAX - 4);   // she can carry the leaf there
    }
    expect(d(FIFTH, UNICORN) + FLOWER_R).toBeLessThan(CARRY_MAX);
  });

  it('keeps every button of the scene out of every character\'s talk', () => {
    const buttons = [{ at: FIFTH, r: FLOWER_R }, ...BRANCHES.map((b) => ({ at: BRANCH_AT[b], r: BRANCH_R }))];
    for (const q of QUESTS) for (const b of buttons) expect(d(b.at, q), `${q.id} by ${JSON.stringify(b.at)}`).toBeGreaterThan(TALK_R + b.r);
    // and off the bed by the wicket (./early-bed.ts): its «Посадити» shows at the same time, after his chain
    for (const b of buttons) expect(d(b.at, SEEDBED)).toBeGreaterThan(SEEDBED_REACH + b.r + 2);
  });

  it('draws its small things by the unicorn only close: not from the other characters, the heaviest points', () => {
    for (const q of QUESTS.filter((x) => x.id !== 'unicorn')) for (const p of [UNICORN, FIFTH]) expect(d(q, p), q.id).toBeGreaterThan(SMALL_R + 2);
  });

  it('reads the mark of a branch and a stage, nothing else', () => {
    for (const b of BRANCHES) for (const s of STAGES) expect(readState({ v: valueOf(b, s), day: '2026-12-07' })).toEqual({ branch: b, stage: s, day: '2026-12-07' });
    for (const v of ['pond', 'pond:egg', 'tree:leaf', '', 'gazebo:flown:x']) expect(readState({ v, day: '2026-12-07' })).toBeNull();
    expect(readState(null)).toBeNull();
  });

  it('brings the chrysalis a day later, the butterfly a day after that, nothing on the same day or an earlier one', () => {
    const at = (stage: State['stage'], day = '2026-12-07'): State => ({ branch: 'pond', stage, day });
    expect(dayStep(null, '2026-12-08')).toBeNull();
    expect(dayStep(at('leaf'), '2026-12-07')).toBeNull();
    expect(dayStep(at('leaf'), '2026-12-06')).toBeNull();
    expect(dayStep(at('leaf'), '2026-12-08')).toBe('cocoon');
    expect(dayStep(at('cocoon'), '2026-12-07')).toBeNull();
    expect(dayStep(at('cocoon'), '2027-01-02')).toBe('hatch');
    expect(dayStep(at('flown'), '2027-01-02')).toBeNull();
    expect(dayBefore('2026-12-01')).toBe('2026-11-30');
    expect(dayBefore('2027-01-01')).toBe('2026-12-31');
  });
});
